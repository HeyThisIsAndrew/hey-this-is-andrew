/**
 * The social distribution engine. Offline: every platform is a fake.
 *
 *   1. NOTHING POSTS BY DEFAULT. Dry run unless LIVE_PLATFORMS names the
 *      platform, and live posts use approved templates only.
 *   2. ONE STORY, ONE POST PER PLATFORM. A re-run never reposts; a failure
 *      that might have posted is never retried; the first run announces
 *      nothing (it would blast the back catalogue).
 *   3. A failure on one platform never blocks the others.
 *   4. The copy engine never guesses: a missing variable blocks the template,
 *      rotation never repeats the last variant on a platform, one story gets
 *      different variants on different platforms.
 *   5. Platform limits and wire formats (Bluesky graphemes and byte-offset
 *      facets, X's 23-character links, Threads' link card).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  pickVariant, renderTemplate, validateTemplates, contentTypeOf, platformLength, graphemeLength,
  PLATFORM_LIMITS, ALL_PLATFORMS, trackedLink, titleHashtag, withHashtag, HASHTAG_PLATFORMS,
  LIVE_PLATFORMS, DRAFT_PLATFORMS, PARKED_PLATFORMS, SAME_TEXT_AS, sharedVariant, threadsTopic,
} from '../src/copy-engine.mjs';
import { runBlast, runAndReport, validateFeed, livePlatforms, MAX_ATTEMPTS, requeueForLive, summarizeEntries } from '../src/blast.mjs';
import { blueskyFacets, postBluesky, postThreads, postFacebook, postInstagram, postBuffer, postX, postSubstack, postLinkedin, postTiktok, PostError, scrub, instagramPicture } from '../src/platforms.mjs';
import { buildReport } from '../src/report.mjs';

const variants = (type) => [
  `${type} one: {{title}}`, `${type} two. {{title}}`, `${type} three\n{{title}}`, `${type} four, {{title}}`,
  `${type} five\n\n{{summary}}\n\n{{title}}`, `{{title}}\n\n{{summary}}\n\n${type} six`, `${type} seven: {{title}}. More inside.`, `${type} eight {{title}} {{url}}`,
].map((text, i) => ({ id: `${type}-0${i + 1}`, approved: false, text })).concat([
  { id: `${type}-yt-01`, approved: false, text: `${type}: {{title}}\n{{url}}\n\nWhat did you think?`, platforms: ['youtube'] },
  { id: `${type}-yt-02`, approved: false, text: '{{summary}}\n\n{{title}}\n{{url}}', platforms: ['youtube'] },
]);
/** Wording for the tests only. A site's own is in sites/<site>/automation/templates.json. */
const TEMPLATES = {
  version: 1,
  typeMap: { Review: 'review', Analysis: 'analysis', News: 'news', Editorial: 'story', Video: 'video' },
  sectionMap: { Events: 'event' },
  fallbackType: 'story',
  templates: Object.fromEntries(['review', 'analysis', 'news', 'event', 'video', 'story'].map((type) => [type, variants(type)])),
};
const NOW = Date.parse('2026-10-31T12:00:00Z');

const item = (over = {}) => ({
  guid: 'https://creator.test/writing/a-story',
  kind: 'article',
  title: 'A Story',
  link: 'https://creator.test/writing/a-story',
  summary: 'The standfirst, which says what the piece is about.',
  pubDate: '2026-10-31T10:00:00.000Z',
  categories: ['Review', 'TV'],
  imageUrl: 'https://creator.test/dispatch/images/abc.jpg',
  ...over,
});

/** templates.json with every template approved, for the live-path tests. */
const approved = () => {
  const doc = structuredClone(TEMPLATES);
  for (const list of Object.values(doc.templates)) for (const t of list) t.approved = true;
  return doc;
};

const memoryStore = () => {
  const map = new Map();
  return {
    map,
    get: async (k) => structuredClone(map.get(k)),
    put: async (k, v) => { map.set(k, structuredClone(v)); },
    delete: async (k) => { map.delete(k); },
  };
};

const SECRETS = {
  BLUESKY_IDENTIFIER: 'creator.example', BLUESKY_APP_PASSWORD: 'app-pass-123456',
  THREADS_USER_ID: '42', THREADS_ACCESS_TOKEN: 'threads-token-abcdef',
  FB_PAGE_ID: '99', FB_PAGE_ACCESS_TOKEN: 'fb-token-abcdef',
  IG_USER_ID: '77', IG_ACCESS_TOKEN: 'ig-token-abcdef',
  BUFFER_API_KEY: 'buffer-key-abcdef', BUFFER_X_CHANNEL_ID: 'chan-x', BUFFER_SUBSTACK_CHANNEL_ID: 'chan-substack',
  BUFFER_LINKEDIN_CHANNEL_ID: 'chan-linkedin',
  BUFFER_TIKTOK_CHANNEL_ID: 'chan-tiktok',
};

/** Fake publishers that record every call. `fail` maps platform -> error to throw. */
function fakePublishers(fail = {}) {
  const calls = [];
  const make = (platform) => async ({ item: story, text }) => {
    calls.push({ platform, guid: story.guid, link: story.link, text });
    if (fail[platform]) throw fail[platform]();
    return { id: `${platform}-1`, url: `https://${platform}.example/post/1` };
  };
  return { calls, publishers: Object.fromEntries(['bluesky', 'threads', 'facebook', 'instagram', 'x', 'substack', 'linkedin', 'tiktok'].map((p) => [p, make(p)])) };
}

async function seededStore(items = []) {
  const store = memoryStore();
  await store.put('seeded', { at: NOW, count: items.length });
  return store;
}

function deps({ store, items, env = {}, templates = TEMPLATES, publishers, now = NOW }) {
  return {
    store, env, templates, publishers, now: () => now,
    fetchFeed: async () => ({ version: 1, items }),
    fetchImpl: async () => { throw new Error('no network in tests'); },
    getImage: async () => null,
    threadsToken: async () => 'threads-token-abcdef',
    blueskySession: async () => ({ service: 'https://bsky.test', accessJwt: 'jwt', did: 'did:plc:abc' }),
  };
}

// ─── templates.json ──────────────────────────────────────────────────────

test('a paused template keeps its approval but is never picked, and every type still posts everywhere', () => {
  const story = (type) => ({
    kind: type === 'video' ? 'video' : 'article', title: 'A Story | Its Second Line', summary: 'One plain sentence about it.',
    link: 'https://creator.test/writing/a-story',
    categories: { review: ['Review', 'Film'], analysis: ['Analysis', 'TV'], news: ['News', 'Games'], event: ['News', 'Events'], video: ['Video', 'Film'], story: ['Editorial', 'Film'] }[type],
  });
  const doc = approved();
  for (const list of Object.values(doc.templates)) list[1].paused = '2026-12-22';
  for (const [type, list] of Object.entries(doc.templates)) {
    for (const platform of ['bluesky', 'threads', 'facebook', 'instagram', 'x', 'substack']) {
      // A full lap of the rotation: every pick posts, none is paused, none repeats back to back.
      let lastUsed = null;
      for (let i = 0; i <= list.length; i++) {
        const pick = pickVariant(doc, story(type), platform, { lastUsed, live: true });
        assert.equal(pick.type, type);
        assert.ok(pick.text, `${type} on ${platform}: ${pick.blocked}`);
        assert.ok(!pick.template.paused, `${pick.template.id} is paused`);
        assert.notEqual(pick.template.id, lastUsed);
        lastUsed = pick.template.id;
      }
    }
  }
  const only = { ...TEMPLATES, templates: { ...TEMPLATES.templates, review: [{ id: 'r', approved: true, approvedOn: '2026-12-22', paused: '2026-12-22', text: '{{title}}' }] } };
  assert.ok(pickVariant(only, story('review'), 'threads', { live: true }).blocked);
});

test('validation lists bad variables, platforms, duplicate ids and dangling maps', () => {
  const bad = {
    fallbackType: 'story', typeMap: { Review: 'nope' },
    templates: { story: [{ id: 'a', text: '{{titel}}' }, { id: 'a', text: 'x', platforms: ['myspace'] }] },
  };
  assert.throws(() => validateTemplates(bad), (e) =>
    /\{\{titel\}\}/.test(e.message) && /duplicate/.test(e.message) && /myspace/.test(e.message) && /"nope"/.test(e.message));
});

// ─── copy engine ─────────────────────────────────────────────────────────

test('content type: video is always video, Events section is event coverage, else by type', () => {
  assert.equal(contentTypeOf(item(), TEMPLATES), 'review');
  assert.equal(contentTypeOf(item({ categories: ['Editorial', 'Film'] }), TEMPLATES), 'story', 'an editorial never goes out in news wording');
  assert.equal(contentTypeOf(item({ categories: ['Story', 'Film'] }), TEMPLATES), 'story');
  assert.equal(contentTypeOf(item({ categories: ['Review', 'Events'] }), TEMPLATES), 'event');
  assert.equal(contentTypeOf(item({ kind: 'video', categories: ['Video', 'Events'] }), TEMPLATES), 'video');
  assert.equal(contentTypeOf(item({ categories: ['Mystery'] }), TEMPLATES), 'story');
});

test('a missing variable makes a template ineligible, never guessed', () => {
  const vars = { title: 'T', url: 'https://x.test/a' };
  assert.equal(renderTemplate({ id: 't', text: '{{title}}: {{section}}' }, vars, 'bluesky'), null);
  assert.equal(renderTemplate({ id: 't', text: 'New: {{title}}' }, vars, 'bluesky'), 'New: T');
  // With only templates that need a section, a story with none is BLOCKED.
  const doc = { fallbackType: 'story', templates: { story: [{ id: 's1', text: '{{section}}: {{title}}' }] } };
  const pick = pickVariant(doc, item({ categories: ['Story'] }), 'bluesky');
  assert.match(pick.blocked, /no section/);
});

test('card platforms leave the link to the card; X and YouTube drafts get it appended', () => {
  const vars = { title: 'T', url: 'https://x.test/a' };
  const t = { id: 't', text: 'New: {{title}}' };
  assert.equal(renderTemplate(t, vars, 'threads'), 'New: T');
  assert.equal(renderTemplate(t, vars, 'x'), 'New: T\n\nhttps://x.test/a');
  assert.equal(renderTemplate({ id: 'u', text: '{{title}} {{url}}' }, vars, 'x'), 'T https://x.test/a');
});

test('rotation: never the same variant twice in a row on one platform', () => {
  let last = null;
  for (let run = 0; run < 25; run++) {
    const pick = pickVariant(TEMPLATES, item({ title: `Story ${run}` }), 'threads', { lastUsed: last });
    assert.notEqual(pick.template.id, last);
    last = pick.template.id;
  }
});

test('one story gets a different variant on each platform', () => {
  const used = new Set();
  for (const platform of ALL_PLATFORMS) {
    const pick = pickVariant(TEMPLATES, item(), platform, { usedNow: used });
    assert.ok(!used.has(pick.template.id), `${platform} reused ${pick.template.id}`);
    used.add(pick.template.id);
  }
});

test('a platform with templates of its own uses only those (YouTube question variants)', () => {
  const pick = pickVariant(TEMPLATES, item({ kind: 'video', categories: ['Video', 'Film'] }), 'youtube');
  assert.ok(pick.template.platforms?.includes('youtube'), `${pick.template.id} is not a YouTube template`);
  const x = pickVariant(TEMPLATES, item({ kind: 'video', categories: ['Video', 'Film'] }), 'x');
  assert.equal(x.template.platforms, undefined);
});

test('YouTube: a story with no summary still gets text, whichever template was used last', () => {
  const categories = { review: ['Review', 'Film'], analysis: ['Analysis', 'TV'], news: ['News', 'Games'], event: ['News', 'Events'], video: ['Video', 'Film'], story: ['Editorial', 'Film'] };
  for (const [type, list] of Object.entries(TEMPLATES.templates)) {
    const story = item({ kind: type === 'video' ? 'video' : 'article', categories: categories[type], summary: '' });
    for (const last of [null, ...list.filter((t) => t.platforms).map((t) => t.id)]) {
      const pick = pickVariant(TEMPLATES, story, 'youtube', { lastUsed: last });
      assert.equal(pick.type, type);
      assert.ok(pick.text, `${type} after ${last}: ${pick.blocked}`);
      assert.ok(!pick.text.includes('{{'));
      assert.equal(pick.text.split(story.link).length, 2, 'one link');
    }
  }
});

test('live picks use approved templates only, and block when none are', () => {
  const doc = structuredClone(TEMPLATES);
  for (const list of Object.values(doc.templates)) for (const t of list) t.approved = false;
  assert.match(pickVariant(doc, item(), 'bluesky', { live: true }).blocked, /no approved "review" template/);
  const one = doc.templates.review.find((t) => !t.retired && !t.paused && !t.platforms);
  one.approved = true;
  assert.equal(pickVariant(doc, item(), 'bluesky', { live: true }).template.id, one.id);
});

test('lengths: Bluesky counts graphemes, X weighs a link as 23', () => {
  assert.equal(graphemeLength('👩‍👩‍👧‍👦 ok'), 4);
  assert.equal(platformLength('x', `hi https://example.com/${'a'.repeat(200)}`), 3 + 23);
});

test('a long summary is trimmed to fit, at a word, with an ellipsis', () => {
  const long = 'word '.repeat(200).trim();
  const vars = { title: 'T', url: 'https://x.test/a', summary: long };
  const text = renderTemplate({ id: 't', text: '{{title}}\n\n{{summary}}' }, vars, 'bluesky');
  assert.ok(graphemeLength(text) <= PLATFORM_LIMITS.bluesky);
  assert.match(text, /word…$/);
  // A title too long for the platform is never cut: the template is skipped.
  assert.equal(renderTemplate({ id: 't', text: '{{title}}' }, { ...vars, title: 'T'.repeat(400) }, 'bluesky'), null);
});

// ─── the run ─────────────────────────────────────────────────────────────

test('the first run records the feed and announces NOTHING', async () => {
  const store = memoryStore();
  const { calls, publishers } = fakePublishers();
  const result = await runBlast(deps({ store, items: [item(), item({ guid: 'g2', title: 'B' })], env: { ...SECRETS, LIVE_PLATFORMS: 'bluesky,threads,facebook' }, templates: approved(), publishers }));
  assert.equal(result.action, 'seeded');
  assert.equal(calls.length, 0);
  // ...and the next run finds nothing new.
  const again = await runBlast(deps({ store, items: [item(), item({ guid: 'g2', title: 'B' })], env: { ...SECRETS, LIVE_PLATFORMS: 'bluesky' }, templates: approved(), publishers }));
  assert.equal(again.action, 'nothing-new');
  assert.equal(calls.length, 0);
});

test('dry run by default: previews for live platforms, drafts for X and YouTube, no publisher called', async () => {
  const store = await seededStore();
  const { calls, publishers } = fakePublishers();
  const result = await runBlast(deps({ store, items: [item()], env: SECRETS, publishers }));
  assert.equal(calls.length, 0);
  const r = result.entries[0].results;
  for (const p of ['bluesky', 'threads', 'facebook', 'instagram']) assert.equal(r[p].status, 'previewed', p);
  for (const p of ['x', 'substack', 'linkedin', 'youtube']) assert.equal(r[p].status, 'drafted', p);
  // A preview is final: a later live switch does not post this old story.
  const live = await runBlast(deps({ store, items: [item()], env: { ...SECRETS, LIVE_PLATFORMS: 'bluesky' }, templates: approved(), publishers }));
  assert.equal(live.action, 'nothing-new');
  assert.equal(calls.length, 0);
});

test('live: one post per live platform, and a re-run posts nothing again', async () => {
  const store = await seededStore();
  const { calls, publishers } = fakePublishers();
  const env = { ...SECRETS, LIVE_PLATFORMS: 'bluesky,threads,facebook' };
  const result = await runBlast(deps({ store, items: [item()], env, templates: approved(), publishers }));
  assert.deepEqual(calls.map((c) => c.platform), ['bluesky', 'threads', 'facebook']);
  assert.equal(result.entries[0].results.threads.url, 'https://threads.example/post/1');
  assert.equal(new Set(calls.map((c) => c.text)).size, 3, 'three platforms, three different variants');
  await runBlast(deps({ store, items: [item()], env, templates: approved(), publishers }));
  assert.equal(calls.length, 3);
});

test('LIVE_PLATFORMS switches on only the platforms it names', async () => {
  const store = await seededStore();
  const { calls, publishers } = fakePublishers();
  const result = await runBlast(deps({ store, items: [item()], env: { ...SECRETS, LIVE_PLATFORMS: ' Bluesky , myspace' }, templates: approved(), publishers }));
  assert.deepEqual(calls.map((c) => c.platform), ['bluesky']);
  assert.equal(result.entries[0].results.threads.status, 'previewed');
  // YouTube Community has no posting API, so it can never be live.
  assert.deepEqual([...livePlatforms({ LIVE_PLATFORMS: 'x,youtube,facebook,instagram,substack' })], ['x', 'facebook', 'instagram', 'substack']);
});

test('Instagram, X and Substack go live like the others; the link is in the text on all three', async () => {
  const store = await seededStore();
  const { calls, publishers } = fakePublishers();
  const env = { ...SECRETS, LIVE_PLATFORMS: 'instagram,x,substack' };
  const result = await runBlast(deps({ store, items: [item()], env, templates: approved(), publishers }));
  assert.deepEqual(calls.map((c) => c.platform), ['instagram', 'x', 'substack']);
  for (const c of calls) assert.ok(c.text.includes(item().link), `${c.platform} text carries the link`);
  // Substack keeps its link card (Buffer's linkAttachment) AND has the link in
  // its text.
  const vars = { title: 'T', url: 'https://x.test/a' };
  assert.equal(renderTemplate({ id: 't', text: 'New: {{title}}' }, vars, 'substack'), 'New: T\n\nhttps://x.test/a');
  assert.equal(renderTemplate({ id: 't', text: 'New: {{title}} {{url}}' }, vars, 'substack'), 'New: T https://x.test/a', 'never twice');
  assert.equal(renderTemplate({ id: 't', text: 'New: {{title}}' }, vars, 'instagram'), 'New: T\n\nhttps://x.test/a');
  const r = result.entries[0].results;
  assert.equal(r.youtube.status, 'drafted');
  assert.equal(r.bluesky.status, 'previewed');
});

test('a platform added later never reaches back to stories seen before it existed', async () => {
  const store = await seededStore();
  await store.put(`item:${item().guid}`, {
    guid: item().guid, planned: ['bluesky', 'threads', 'facebook', 'x', 'youtube'], platforms: {
      bluesky: { status: 'posted' }, threads: { status: 'previewed' }, facebook: { status: 'previewed' },
      x: { status: 'drafted' }, youtube: { status: 'drafted' },
    },
  });
  const { calls, publishers } = fakePublishers();
  const result = await runBlast(deps({ store, items: [item()], env: { ...SECRETS, LIVE_PLATFORMS: 'instagram,substack' }, templates: approved(), publishers }));
  assert.equal(result.action, 'nothing-new');
  assert.equal(calls.length, 0);
  // A new story plans every platform the engine knows today.
  const fresh = await runBlast(deps({ store, items: [item(), item({ guid: 'g2', title: 'B' })], env: SECRETS, publishers }));
  assert.deepEqual(Object.keys(fresh.entries[0].results), ALL_PLATFORMS);
});

test('a failure on one platform leaves the others posted, and retries with the same text', async () => {
  const store = await seededStore();
  const env = { ...SECRETS, LIVE_PLATFORMS: 'bluesky,threads,facebook' };
  const failing = fakePublishers({ threads: () => new PostError('Threads container: HTTP 500 oops', { status: 500 }) });
  const first = await runBlast(deps({ store, items: [item()], env, templates: approved(), publishers: failing.publishers }));
  const r = first.entries[0].results;
  assert.equal(r.bluesky.status, 'posted');
  assert.equal(r.facebook.status, 'posted');
  assert.equal(r.threads.status, 'failed');
  assert.equal(first.problems, 1);
  const failedText = failing.calls.find((c) => c.platform === 'threads').text;

  const healthy = fakePublishers();
  const second = await runBlast(deps({ store, items: [item()], env, templates: approved(), publishers: healthy.publishers }));
  assert.deepEqual(healthy.calls.map((c) => c.platform), ['threads'], 'only the failed platform is retried');
  assert.equal(healthy.calls[0].text, failedText);
  assert.equal(second.entries[0].results.threads.status, 'posted');
});

test(`retries stop after ${MAX_ATTEMPTS} attempts`, async () => {
  const store = await seededStore();
  const env = { ...SECRETS, LIVE_PLATFORMS: 'facebook' };
  const failing = fakePublishers({ facebook: () => new PostError('HTTP 400', { status: 400 }) });
  let last;
  for (let i = 0; i < MAX_ATTEMPTS + 2; i++) last = await runBlast(deps({ store, items: [item()], env, templates: approved(), publishers: failing.publishers }));
  assert.equal(failing.calls.length, MAX_ATTEMPTS);
  assert.equal(last.action, 'nothing-new');
  const record = await store.get(`item:${item().guid}`);
  assert.equal(record.platforms.facebook.status, 'failed-final');
});

test('a failure that MIGHT have posted is reported unknown and never retried', async () => {
  const store = await seededStore();
  const env = { ...SECRETS, LIVE_PLATFORMS: 'facebook' };
  const failing = fakePublishers({ facebook: () => new PostError('Facebook post: timed out', { maybePosted: true }) });
  const first = await runBlast(deps({ store, items: [item()], env, templates: approved(), publishers: failing.publishers }));
  assert.equal(first.entries[0].results.facebook.status, 'unknown');
  await runBlast(deps({ store, items: [item()], env, templates: approved(), publishers: failing.publishers }));
  assert.equal(failing.calls.length, 1);
});

test('an in-flight mark left by a dead run becomes unknown, not a second post', async () => {
  const store = await seededStore();
  await store.put(`item:${item().guid}`, {
    guid: item().guid, planned: ['bluesky', 'threads', 'facebook', 'x', 'youtube'], platforms: {
      bluesky: { status: 'in-flight', attempts: 1, text: 't', templateId: 'review-01' },
      threads: { status: 'posted' }, facebook: { status: 'posted' }, x: { status: 'drafted' }, youtube: { status: 'drafted' },
    },
  });
  const { calls, publishers } = fakePublishers();
  const result = await runBlast(deps({ store, items: [item()], env: { ...SECRETS, LIVE_PLATFORMS: 'bluesky' }, templates: approved(), publishers }));
  assert.equal(calls.length, 0);
  assert.equal(result.entries[0].results.bluesky.status, 'unknown');
});

test('a live platform with missing credentials is reported, never attempted', async () => {
  const store = await seededStore();
  const { calls, publishers } = fakePublishers();
  const env = { LIVE_PLATFORMS: 'threads' };
  const result = await runBlast(deps({ store, items: [item()], env, templates: approved(), publishers }));
  assert.equal(calls.length, 0);
  assert.match(result.entries[0].results.threads.reason, /THREADS_USER_ID, THREADS_ACCESS_TOKEN/);
});

test('a new story older than MAX_AGE_HOURS is skipped and reported, not posted', async () => {
  const store = await seededStore();
  const { calls, publishers } = fakePublishers();
  const old = item({ pubDate: '2026-10-20T00:00:00Z' });
  const result = await runBlast(deps({ store, items: [old], env: { ...SECRETS, LIVE_PLATFORMS: 'bluesky' }, templates: approved(), publishers }));
  assert.equal(calls.length, 0);
  assert.match(result.entries[0].skipped, /72 hours/);
});

test('MAX_ITEMS_PER_RUN caps a run, oldest first; the rest wait for the next run', async () => {
  const store = await seededStore();
  const { publishers } = fakePublishers();
  const items = [3, 1, 2].map((n) => item({ guid: `g${n}`, title: `S${n}`, pubDate: `2026-10-31T0${n}:00:00Z` }));
  const first = await runBlast(deps({ store, items, env: { MAX_ITEMS_PER_RUN: '2' }, publishers }));
  assert.deepEqual(first.entries.map((e) => e.item.guid), ['g1', 'g2']);
  const second = await runBlast(deps({ store, items, env: { MAX_ITEMS_PER_RUN: '2' }, publishers }));
  assert.deepEqual(second.entries.map((e) => e.item.guid), ['g3']);
});

test('inspect mode saves nothing and posts nothing', async () => {
  const store = await seededStore();
  const { calls, publishers } = fakePublishers();
  const before = [...store.map.keys()];
  const result = await runAndReport({ ...deps({ store, items: [item()], env: { ...SECRETS, LIVE_PLATFORMS: 'bluesky' }, templates: approved(), publishers }), inspect: true, send: async () => { throw new Error('must not send'); } });
  assert.equal(calls.length, 0);
  assert.deepEqual([...store.map.keys()], before);
  assert.match(result.report.text, /Inspection only/);
});

test('an unsent report waits in the outbox and goes out on the next run', async () => {
  const store = await seededStore();
  const { publishers } = fakePublishers();
  const sent = [];
  const base = deps({ store, items: [item()], env: { BRAND_NAME: 'Creator' }, publishers });
  const first = await runAndReport({ ...base, send: async () => { throw new Error('Resend is down'); } });
  assert.match(first.reportError, /Resend is down/);
  assert.equal((await store.get('outbox')).length, 1);
  await runAndReport({ ...base, send: async (r) => { sent.push(r); } });
  assert.equal(sent.length, 1);
  assert.match(sent[0].subject, /Creator social: 1 story \(dry run\)/);
  assert.deepEqual(await store.get('outbox'), []);
});

test('a malformed feed stops the run before anything is decided', async () => {
  assert.throws(() => validateFeed({ items: [{ guid: 'g', title: 'T', link: 'not a url', pubDate: '2026-10-31' }] }), /incomplete item/);
  assert.throws(() => validateFeed({}), /no items/);
});

// ─── report ──────────────────────────────────────────────────────────────

test('the report carries each draft with a one-tap X composer link', () => {
  const report = buildReport([{ item: item(), type: 'review', results: {
    x: { status: 'drafted', templateId: 'review-01', text: 'New review: A Story\n\nhttps://creator.test/writing/a-story' },
    threads: { status: 'failed', error: 'HTTP 500', templateId: 'review-02', text: 't' },
  } }], { BRAND_NAME: 'Creator', LIVE_PLATFORMS: 'threads' });
  assert.match(report.subject, /^Creator social: 1 story, 1 needs attention$/);
  assert.match(report.html, /https:\/\/x\.com\/intent\/post\?text=New%20review%3A%20A%20Story/);
  assert.doesNotMatch(report.html, /—/);
});

test('a post sent through Buffer says so and links to Buffer, not a post', () => {
  const report = buildReport([{ item: item(), type: 'review', results: {
    substack: { status: 'posted', via: 'buffer', url: 'https://publish.buffer.com', templateId: 'review-03', text: 't' },
  } }], { BRAND_NAME: 'Creator', LIVE_PLATFORMS: 'substack' });
  assert.match(report.html, /Substack Notes<\/strong>: Sent to Buffer, which posts it now/);
  assert.match(report.html, />Open Buffer</);
});

// ─── platform wire formats ───────────────────────────────────────────────

/** A fetch that answers each call from `answers` in order and records the requests. */
function scriptedFetch(answers) {
  const requests = [];
  const fetchImpl = async (url, init = {}) => {
    requests.push({ url: String(url), init });
    const answer = answers.shift() ?? { status: 500, body: {} };
    return new Response(JSON.stringify(answer.body ?? {}), { status: answer.status ?? 200 });
  };
  return { requests, fetchImpl };
}

test('Bluesky facets use UTF-8 byte offsets (emoji before the link)', () => {
  const text = '🎬 New: https://creator.test/a #Marvel';
  const [link, tag] = blueskyFacets(text);
  const bytes = new TextEncoder().encode(text);
  const slice = (f) => new TextDecoder().decode(bytes.slice(f.index.byteStart, f.index.byteEnd));
  assert.equal(slice(link), 'https://creator.test/a');
  assert.equal(link.features[0].uri, 'https://creator.test/a');
  assert.equal(slice(tag), '#Marvel');
  assert.equal(tag.features[0].tag, 'Marvel');
});

test('Bluesky: uploads the dispatch image as the link card thumbnail, then creates the post', async () => {
  const { requests, fetchImpl } = scriptedFetch([
    { body: { blob: { $type: 'blob', ref: { $link: 'bafy' }, mimeType: 'image/jpeg', size: 3 } } },
    { body: { uri: 'at://did:plc:abc/app.bsky.feed.post/3kxyz', cid: 'c' } },
  ]);
  const session = { service: 'https://bsky.social', accessJwt: 'jwt', did: 'did:plc:abc' };
  const posted = await postBluesky({
    item: item(), text: 'New review: A Story', env: SECRETS, fetchImpl, session,
    getImage: async () => ({ bytes: new Uint8Array([1, 2, 3]).buffer, type: 'image/jpeg' }),
  });
  assert.equal(posted.url, 'https://bsky.app/profile/did:plc:abc/post/3kxyz');
  assert.match(requests[0].url, /uploadBlob$/);
  const record = JSON.parse(requests[1].init.body).record;
  assert.equal(record.embed.external.uri, item().link);
  assert.equal(record.embed.external.thumb.ref.$link, 'bafy');
});

test('Threads: a TEXT container with the link as its card, then publish', async () => {
  const { requests, fetchImpl } = scriptedFetch([
    { body: { id: 'c1' } }, { body: { status: 'FINISHED' } }, { body: { id: 'm1' } }, { body: { permalink: 'https://www.threads.net/@creator/post/x' } },
  ]);
  const posted = await postThreads({ item: item(), text: 'New review: A Story', env: SECRETS, fetchImpl, token: 'threads-token-abcdef', sleep: async () => {} });
  assert.equal(posted.url, 'https://www.threads.net/@creator/post/x');
  const create = new URLSearchParams(requests[0].init.body);
  assert.equal(create.get('media_type'), 'TEXT');
  assert.equal(create.get('link_attachment'), item().link);
  assert.equal(create.get('topic_tag'), null, 'no work title, no topic');
  assert.match(requests[2].url, /\/42\/threads_publish$/);
  assert.equal(new URLSearchParams(requests[2].init.body).get('creation_id'), 'c1');
});

test('Threads: a publish that never answers might have posted', async () => {
  let n = 0;
  const fetchImpl = async () => {
    n++;
    if (n === 1) return Response.json({ id: 'c1' });
    if (n === 2) return Response.json({ status: 'FINISHED' });
    throw new Error('network down');
  };
  await assert.rejects(postThreads({ item: item(), text: 't', env: SECRETS, fetchImpl, sleep: async () => {} }), (e) => e.maybePosted === true);
});

test('Facebook: POST /{page}/feed with message and link; errors carry no token', async () => {
  const { requests, fetchImpl } = scriptedFetch([{ body: { id: '99_123' } }]);
  const posted = await postFacebook({ item: item(), text: 'Hello', env: SECRETS, fetchImpl });
  assert.equal(posted.url, 'https://www.facebook.com/99_123');
  assert.match(requests[0].url, /graph\.facebook\.com\/v\d+\.0\/99\/feed$/);
  assert.equal(new URLSearchParams(requests[0].init.body).get('link'), item().link);

  const echo = scriptedFetch([{ status: 400, body: { error: { message: 'bad token fb-token-abcdef' } } }]);
  await assert.rejects(postFacebook({ item: item(), text: 'x', env: SECRETS, fetchImpl: echo.fetchImpl }), (e) =>
    !e.message.includes('fb-token-abcdef') && e.message.includes('[redacted]') && e.maybePosted === false);
});

test('scrub removes every configured secret', () => {
  assert.equal(scrub('a app-pass-123456 b threads-token-abcdef', SECRETS), 'a [redacted] b [redacted]');
});

test('Instagram: image container, wait until FINISHED, publish, then the permalink', async () => {
  const { requests, fetchImpl } = scriptedFetch([
    { body: { id: 'c1' } }, { body: { status_code: 'IN_PROGRESS' } }, { body: { status_code: 'FINISHED' } },
    { body: { id: 'm1' } }, { body: { permalink: 'https://www.instagram.com/p/abc/' } },
  ]);
  const posted = await postInstagram({ item: item(), text: 'Caption https://creator.test/a', env: SECRETS, fetchImpl, sleep: async () => {} });
  assert.deepEqual(posted, { id: 'm1', url: 'https://www.instagram.com/p/abc/' });
  assert.match(requests[0].url, /^https:\/\/graph\.facebook\.com\/v\d+\.0\/77\/media$/);
  const body = new URLSearchParams(requests[0].init.body);
  assert.equal(body.get('image_url'), item().imageUrl);
  assert.equal(body.get('caption'), 'Caption https://creator.test/a');
  assert.match(requests[3].url, /\/77\/media_publish$/);
  assert.equal(new URLSearchParams(requests[3].init.body).get('creation_id'), 'c1');

  await assert.rejects(postInstagram({ item: item({ imageUrl: '' }), text: 't', env: SECRETS, fetchImpl }), /no image/);
  const broken = scriptedFetch([{ body: { id: 'c2' } }, { body: { status_code: 'ERROR' } }]);
  await assert.rejects(postInstagram({ item: item(), text: 't', env: SECRETS, fetchImpl: broken.fetchImpl }), (e) => /ERROR/.test(e.message) && !e.maybePosted);
});

test('Instagram posts the branded 4:5 card when the feed has one, else the plain picture', async () => {
  const card = 'https://creator.test/dispatch/instagram/abc.jpg';
  assert.equal(instagramPicture(item({ instagramImageUrl: card })), card);
  assert.equal(instagramPicture(item({ instagramImageUrl: null })), item().imageUrl, 'no current card: the plain picture');
  assert.equal(instagramPicture(item({ instagramImageUrl: 'http://creator.test/x.jpg' })), item().imageUrl, 'never a non-https card');
  assert.equal(instagramPicture(item({ instagramImageUrl: null, imageUrl: '' })), null);

  const { requests, fetchImpl } = scriptedFetch([
    { body: { id: 'c1' } }, { body: { status_code: 'FINISHED' } }, { body: { id: 'm1' } }, { body: { permalink: 'https://www.instagram.com/p/x/' } },
  ]);
  await postInstagram({ item: item({ instagramImageUrl: card }), text: 't', env: SECRETS, fetchImpl, sleep: async () => {} });
  assert.equal(new URLSearchParams(requests[0].init.body).get('image_url'), card);
});

test('report: Instagram shows the picture it posts, the card when there is one', async () => {
  const card = 'https://creator.test/dispatch/instagram/abc.jpg';
  const store = await seededStore();
  const { publishers } = fakePublishers();
  const env = { ...SECRETS, SITE_URL: 'https://creator.test', LIVE_PLATFORMS: '' };
  const result = await runBlast(deps({ store, items: [item({ instagramImageUrl: card })], env, templates: approved(), publishers }));
  assert.equal(result.entries[0].results.instagram.picture, card);
  const report = buildReport(result.entries, env);
  assert.ok(report.html.includes(`<img src="${card}"`), 'the card is shown in the email');
  assert.match(report.text, /Picture: https:\/\/creator\.test\/dispatch\/instagram\/abc\.jpg/);
});

test('Buffer: one createPost, shared now, refusals read from the 200 body', async () => {
  const ok = scriptedFetch([{ body: { data: { createPost: { __typename: 'PostActionSuccess', post: { id: 'b1' } } } } }]);
  const text = 'Line one "quoted"\nhttps://creator.test/a';
  const posted = await postBuffer({ text, env: SECRETS, fetchImpl: ok.fetchImpl, channelId: 'chan-x', label: 'X via Buffer' });
  assert.equal(posted.id, 'b1');
  assert.equal(posted.via, 'buffer');
  const sent = ok.requests[0];
  assert.equal(sent.url, 'https://api.buffer.com');
  assert.equal(sent.init.headers.Authorization, 'Bearer buffer-key-abcdef');
  const { query, variables } = JSON.parse(sent.init.body);
  assert.match(query, /^mutation CreatePost\(\$input: CreatePostInput!\) \{ createPost\(input: \$input\)/);
  assert.match(query, /\.\.\. on MutationError \{ message \}/);
  // Variables, not text spliced into the query: no escaping to get wrong.
  assert.deepEqual(variables, { input: { text, channelId: 'chan-x', schedulingType: 'automatic', mode: 'shareNow', assets: [] } });

  const refused = scriptedFetch([{ body: { data: { createPost: { __typename: 'MutationError', message: 'Channel is disconnected' } } } }]);
  await assert.rejects(postBuffer({ text: 't', env: SECRETS, fetchImpl: refused.fetchImpl, channelId: 'c', label: 'X via Buffer' }),
    (e) => /Channel is disconnected/.test(e.message) && e.maybePosted === false);
  const down = async () => { throw new Error('socket hang up'); };
  await assert.rejects(postBuffer({ text: 't', env: SECRETS, fetchImpl: down, channelId: 'c', label: 'X via Buffer' }), (e) => e.maybePosted === true);
});

test('Buffer: X sends no metadata; a Substack Note carries the story as a link card', async () => {
  const success = { body: { data: { createPost: { __typename: 'PostActionSuccess', post: { id: 'b2' } } } } };
  const x = scriptedFetch([success]);
  await postX({ item: item(), text: 't https://creator.test/a', env: SECRETS, fetchImpl: x.fetchImpl });
  const xInput = JSON.parse(x.requests[0].init.body).variables.input;
  assert.equal(xInput.channelId, 'chan-x');
  assert.equal(xInput.metadata, undefined);

  const sub = scriptedFetch([structuredClone(success)]);
  await postSubstack({ item: item(), text: 'New review', env: SECRETS, fetchImpl: sub.fetchImpl });
  const subInput = JSON.parse(sub.requests[0].init.body).variables.input;
  assert.equal(subInput.channelId, 'chan-substack');
  assert.deepEqual(subInput.assets, [], 'a link card and a non-empty assets array are mutually exclusive');
  assert.deepEqual(subInput.metadata, { substack: { linkAttachment: { url: item().link, title: item().title, description: item().summary } } });
  const bare = scriptedFetch([structuredClone(success)]);
  await postSubstack({ item: item({ summary: '' }), text: 'New review', env: SECRETS, fetchImpl: bare.fetchImpl });
  assert.equal(JSON.parse(bare.requests[0].init.body).variables.input.metadata.substack.linkAttachment.description, undefined);
});

// ─── Link tracking, the title hashtag, LinkedIn, parked TikTok (2026-12) ──────────────────

test('UTM: site links name the platform; YouTube links and existing tags are left alone', () => {
  const site = 'https://creator.test';
  assert.equal(
    trackedLink('https://creator.test/writing/a-story', 'threads', site),
    'https://creator.test/writing/a-story?utm_source=threads&utm_medium=social&utm_campaign=autopost',
  );
  assert.equal(trackedLink('https://www.youtube.com/watch?v=abc', 'x', site), 'https://www.youtube.com/watch?v=abc');
  assert.match(trackedLink('https://creator.test/a?utm_source=newsletter', 'x', site), /utm_source=newsletter&utm_medium=social/);
  assert.equal(trackedLink('not a url', 'x', site), 'not a url');
});

test('UTM: every platform posts its own tagged link, in the card and in the text', async () => {
  const store = await seededStore();
  const { calls, publishers } = fakePublishers();
  const env = { ...SECRETS, SITE_URL: 'https://creator.test', LIVE_PLATFORMS: 'bluesky,threads,facebook,instagram,x,substack,linkedin' };
  await runBlast(deps({ store, items: [item()], env, templates: approved(), publishers }));
  assert.equal(calls.length, 7);
  for (const c of calls) {
    assert.equal(c.link, `${item().link}?utm_source=${c.platform}&utm_medium=social&utm_campaign=autopost`, c.platform);
    if (['instagram', 'x', 'linkedin'].includes(c.platform)) assert.ok(c.text.includes(c.link), `${c.platform} text carries the tagged link`);
  }
});

test('hashtag: one, from the work title, on Instagram only (TikTok too, once unparked); Threads gets a topic instead', async () => {
  assert.equal(titleHashtag('Coyote Vs Acme'), '#CoyoteVsAcme');
  assert.equal(titleHashtag('avengers doomsday'), '#AvengersDoomsday');
  assert.equal(titleHashtag("Ocean's Eleven"), '#OceansEleven');
  assert.equal(titleHashtag(''), null);
  assert.equal(titleHashtag(null), null);
  assert.deepEqual([...HASHTAG_PLATFORMS].sort(), ['instagram', 'tiktok']);

  const store = await seededStore();
  const { calls, publishers } = fakePublishers();
  const env = { ...SECRETS, LIVE_PLATFORMS: 'bluesky,threads,facebook,instagram,x,substack,linkedin' };
  await runBlast(deps({ store, items: [item({ workTitle: 'Godzilla Minus Zero' })], env, templates: approved(), publishers }));
  for (const c of calls) {
    const tagged = c.text.includes('#GodzillaMinusZero');
    assert.equal(tagged, HASHTAG_PLATFORMS.has(c.platform), `${c.platform}: hashtag ${tagged ? 'present' : 'absent'}`);
    if (tagged) assert.equal(c.text.match(/#\w+/g).length, 1, `${c.platform}: exactly one hashtag`);
  }
});

test('hashtag: none without a work title, and never past the limit', () => {
  assert.equal(withHashtag('Text', item(), 'instagram'), 'Text');
  assert.equal(withHashtag('Text', item({ workTitle: 'Dune' }), 'bluesky'), 'Text');
  const full = 'x'.repeat(PLATFORM_LIMITS.threads - 3);
  assert.equal(withHashtag(full, item({ workTitle: 'Dune' }), 'threads'), full, 'does not fit, left off');
});

test('LinkedIn via Buffer: a text post on its own channel, link in the text, no metadata', async () => {
  const success = { body: { data: { createPost: { __typename: 'PostActionSuccess', post: { id: 'l1' } } } } };
  const t = scriptedFetch([success]);
  const posted = await postLinkedin({ item: item(), text: 'post text https://example.com', env: SECRETS, fetchImpl: t.fetchImpl });
  assert.equal(posted.via, 'buffer');
  const input = JSON.parse(t.requests[0].init.body).variables.input;
  assert.equal(input.channelId, 'chan-linkedin');
  assert.equal(input.text, 'post text https://example.com');
  assert.deepEqual(input.assets, []);
  assert.equal(input.metadata, undefined);
});

test('a platform is off until the owner names it: a draft, never a post', async () => {
  const store = await seededStore();
  const { calls, publishers } = fakePublishers();
  const result = await runBlast(deps({ store, items: [item()], env: { ...SECRETS, LIVE_PLATFORMS: 'bluesky' }, templates: approved(), publishers }));
  assert.deepEqual(calls.map((c) => c.platform), ['bluesky']);
  assert.equal(result.entries[0].results.linkedin.status, 'drafted');
});

test('LinkedIn posts the Facebook text, word for word, with its own link (no templates of its own)', async () => {
  const doc = approved();
  for (const list of Object.values(doc.templates)) assert.ok(!list.some((t) => t.platforms?.includes('linkedin')), 'no LinkedIn templates');
  assert.equal(SAME_TEXT_AS.linkedin, 'facebook');
  assert.ok(ALL_PLATFORMS.indexOf('facebook') < ALL_PLATFORMS.indexOf('linkedin'), 'Facebook is picked first');

  const site = 'https://creator.test';
  for (const live of ['', 'facebook,linkedin']) {
    const store = await seededStore();
    const { calls, publishers } = fakePublishers();
    const result = await runBlast(deps({ store, items: [item()], env: { ...SECRETS, SITE_URL: site, LIVE_PLATFORMS: live }, templates: approved(), publishers }));
    const r = result.entries[0].results;
    const liLink = `${item().link}?utm_source=linkedin&utm_medium=social&utm_campaign=autopost`;
    /* Whichever template came up: one that writes the link has it swapped for
       LinkedIn's own, any other gets it added at the end. Never both. */
    const fbLink = liLink.replace('utm_source=linkedin', 'utm_source=facebook');
    const expected = r.facebook.text.includes(fbLink) ? r.facebook.text.replace(fbLink, liLink) : `${r.facebook.text}\n\n${liLink}`;
    assert.equal(r.linkedin.text, expected, `live="${live}"`);
    assert.equal(r.linkedin.text.split(liLink).length, 2, 'exactly one link');
    assert.equal(r.linkedin.templateId, r.facebook.templateId);
    assert.ok(!r.linkedin.text.includes('utm_source=facebook'));
    if (live) assert.deepEqual(calls.map((c) => c.platform), ['facebook', 'linkedin']);
    else assert.equal(r.linkedin.status, 'drafted');
  }
});

test('LinkedIn: a Facebook template that writes {{url}} gets the LinkedIn link in its place, never two links', () => {
  const doc = { fallbackType: 'story', templates: { story: [{ id: 's', approved: true, text: '{{title}} {{url}}' }] } };
  const fbLink = 'https://creator.test/a?utm_source=facebook';
  const liLink = 'https://creator.test/a?utm_source=linkedin';
  const out = sharedVariant(doc, item({ link: liLink }), 'linkedin', { text: `A Story ${fbLink}`, templateId: 's' }, { sourceLink: fbLink, live: true });
  assert.equal(out.text, `A Story ${liLink}`);
});

test('LinkedIn live is blocked when the Facebook text has no approved template, or there is none', () => {
  const doc = { fallbackType: 'story', templates: { story: [{ id: 's', approved: false, text: '{{title}}' }] } };
  assert.match(sharedVariant(doc, item(), 'linkedin', { text: 'A Story', templateId: 's' }, { live: true }).blocked, /not from an approved template/);
  assert.equal(sharedVariant(doc, item(), 'linkedin', { text: 'A Story', templateId: 's' }, { live: false }).text, `A Story\n\n${item().link}`);
  assert.match(sharedVariant(doc, item(), 'linkedin', { status: 'blocked' }, { live: true }).blocked, /facebook post has no text/);
});

test('no stray full stop after a title that already ends a sentence', () => {
  const vars = { title: 'Coyote vs. Acme | Looking Back Was It Worth The Drama?', url: 'https://x.test/a' };
  const out = renderTemplate({ id: 't', text: 'Fresh today: {{title}}. Worth it? {{url}}' }, vars, 'youtube');
  assert.equal(out, 'Fresh today: Coyote vs. Acme | Looking Back Was It Worth The Drama? Worth it? https://x.test/a');
  assert.equal(renderTemplate({ id: 't', text: '{{title}}. Next' }, { title: 'Done.', url: 'u' }, 'bluesky'), 'Done. Next');
  assert.equal(renderTemplate({ id: 't', text: '{{title}}. Next' }, { title: 'Plain', url: 'u' }, 'bluesky'), 'Plain. Next');
  assert.equal(renderTemplate({ id: 't', text: '{{title}}... Next' }, { title: 'Plain', url: 'u' }, 'bluesky'), 'Plain... Next');
});

test('TikTok via Buffer (parked): a photo post of the dispatch image, titled, on its own channel', async () => {
  const success = { body: { data: { createPost: { __typename: 'PostActionSuccess', post: { id: 't1' } } } } };
  const t = scriptedFetch([success]);
  const posted = await postTiktok({ item: item({ title: 'T'.repeat(120) }), text: 'caption', env: SECRETS, fetchImpl: t.fetchImpl });
  assert.equal(posted.via, 'buffer');
  const input = JSON.parse(t.requests[0].init.body).variables.input;
  assert.equal(input.channelId, 'chan-tiktok');
  assert.deepEqual(input.assets, [{ image: { url: item().imageUrl } }]);
  assert.equal(input.metadata.tiktok.title.length, 90);
  await assert.rejects(postTiktok({ item: item({ imageUrl: '' }), text: 'c', env: SECRETS, fetchImpl: t.fetchImpl }), /no image/);
});

test('TikTok is parked: kept, but never posted or drafted, even if named live', async () => {
  assert.deepEqual(PARKED_PLATFORMS, ['tiktok']);
  for (const list of [ALL_PLATFORMS, LIVE_PLATFORMS, DRAFT_PLATFORMS]) assert.ok(!list.includes('tiktok'));
  const store = await seededStore();
  const { calls, publishers } = fakePublishers();
  const result = await runBlast(deps({ store, items: [item()], env: { ...SECRETS, LIVE_PLATFORMS: 'bluesky,tiktok' }, templates: approved(), publishers }));
  assert.deepEqual(calls.map((c) => c.platform), ['bluesky']);
  assert.equal(result.entries[0].results.tiktok, undefined);
});

test('Threads: the work title is the post\'s TOPIC (topic_tag), never a hashtag in the text', async () => {
  assert.equal(threadsTopic('Spider-Man: Beyond the Spider-Verse'), 'Spider-Man: Beyond the Spider-Verse');
  assert.equal(threadsTopic('Coyote vs. Acme'), 'Coyote vs Acme', 'no full stops');
  assert.equal(threadsTopic('Dungeons & Dragons'), 'Dungeons and Dragons', 'no ampersands');
  assert.equal(threadsTopic('x'.repeat(51)), null, 'over 50 characters: none');
  assert.equal(threadsTopic(''), null);
  assert.equal(threadsTopic(null), null);

  const { requests, fetchImpl } = scriptedFetch([{ body: { id: 'c1' } }, { body: { status: 'FINISHED' } }, { body: { id: 'm1' } }, { body: {} }]);
  await postThreads({ item: item({ workTitle: 'Coyote vs. Acme' }), text: 't', env: SECRETS, fetchImpl, token: 'tok', sleep: async () => {} });
  assert.equal(new URLSearchParams(requests[0].init.body).get('topic_tag'), 'Coyote vs Acme');

  const store = await seededStore();
  const { calls, publishers } = fakePublishers();
  const result = await runBlast(deps({ store, items: [item({ workTitle: 'Godzilla Minus Zero' })], env: { ...SECRETS, LIVE_PLATFORMS: 'threads' }, templates: approved(), publishers }));
  const threads = calls.find((c) => c.platform === 'threads');
  assert.ok(!threads.text.includes('#'), 'no hashtag in the Threads text');
  assert.equal(result.entries[0].results.threads.topic, 'Godzilla Minus Zero');
});

test('report: a card platform shows the link it attaches, and Threads shows its topic', async () => {
  const store = await seededStore();
  const { publishers } = fakePublishers();
  const env = { ...SECRETS, SITE_URL: 'https://creator.test', LIVE_PLATFORMS: '' };
  const result = await runBlast(deps({ store, items: [item({ workTitle: 'Dune' })], env, templates: approved(), publishers }));
  const r = result.entries[0].results;
  for (const p of ['bluesky', 'threads', 'facebook']) assert.match(r[p].card, /utm_source=/, p);
  assert.equal(r.x.card, undefined, 'X has its link in the text');
  const report = buildReport(result.entries, env);
  assert.match(report.html, /Link card \(attached, not in the text\): <a href="https:\/\/creator\.test\/writing\/a-story\?utm_source=bluesky/);
  assert.match(report.html, /Threads topic: <strong>Dune<\/strong>/);
  assert.match(report.text, /Link card: https:\/\/creator\.test\/writing\/a-story\?utm_source=facebook/);
});

test('repost: a previewed story is posted on the platforms switched on since, and nothing posted goes up twice', async () => {
  const store = await seededStore();
  const story = item();
  const first = fakePublishers();
  await runBlast(deps({ store, items: [story], env: { ...SECRETS, LIVE_PLATFORMS: 'bluesky' }, templates: approved(), publishers: first.publishers }));
  assert.deepEqual(first.calls.map((c) => c.platform), ['bluesky']);

  // Switched on: a plain run leaves the story alone, it already ran.
  const env = { ...SECRETS, LIVE_PLATFORMS: 'bluesky,threads,facebook,instagram' };
  const quiet = fakePublishers();
  await runBlast(deps({ store, items: [story], env, templates: approved(), publishers: quiet.publishers }));
  assert.deepEqual(quiet.calls, []);

  const again = fakePublishers();
  await runBlast({ ...deps({ store, items: [story], env, templates: approved(), publishers: again.publishers }), repost: story.guid });
  assert.deepEqual(again.calls.map((c) => c.platform).sort(), ['facebook', 'instagram', 'threads'], 'never Bluesky again');

  const once = fakePublishers();
  await runBlast({ ...deps({ store, items: [story], env, templates: approved(), publishers: once.publishers }), repost: story.guid });
  assert.deepEqual(once.calls, [], 'a second repost posts nothing');

  await assert.rejects(runBlast({ ...deps({ store, items: [story], env, templates: approved(), publishers: once.publishers }), repost: 'https://x.test/nope' }), /not in dispatch\.json/);
});

test('requeueForLive keeps posted and unknown results, clears only what never went up (failures included)', () => {
  const record = { guid: 'g', skipped: 'old', planned: ['bluesky', 'threads'], platforms: {
    bluesky: { status: 'posted' }, threads: { status: 'previewed' }, x: { status: 'drafted' },
    facebook: { status: 'unknown' }, instagram: { status: 'failed-final', attempts: 3 }, linkedin: { status: 'failed', attempts: 1 },
  } };
  const out = requeueForLive(record, new Set(['bluesky', 'threads', 'x', 'facebook', 'instagram', 'linkedin']));
  assert.deepEqual(Object.keys(out.platforms).sort(), ['bluesky', 'facebook'], 'posted and unknown are kept; failures start over');
  assert.equal(out.skipped, undefined);
  assert.ok(['threads', 'x', 'facebook', 'instagram'].every((p) => out.planned.includes(p)));
});

// ─── stories the site keeps off social ───────────────────────────────────

test('a story marked noSocial is skipped and reported, never posted, on any platform', async () => {
  const store = await seededStore();
  const { calls, publishers } = fakePublishers();
  const vlog = item({ guid: 'https://www.youtube.com/watch?v=yVA4_YMuFgI', kind: 'video', noSocial: true });
  const env = { ...SECRETS, LIVE_PLATFORMS: ALL_PLATFORMS.join(',') };
  const result = await runBlast(deps({ store, items: [vlog], env, templates: approved(), publishers }));
  assert.equal(calls.length, 0);
  assert.match(result.entries[0].skipped, /noSocial/);
  assert.deepEqual(result.entries[0].results, {});

  const again = await runBlast(deps({ store, items: [vlog], env, templates: approved(), publishers }));
  assert.equal(again.action, 'nothing-new', 'reported once, then left alone');
  assert.equal(calls.length, 0);

  await runBlast({ ...deps({ store, items: [vlog], env, templates: approved(), publishers }), repost: vlog.guid });
  assert.equal(calls.length, 0, 'a repost cannot override it');
});

test('a story marked noSocial after it partly posted: pending retries stop, what went up is kept', async () => {
  const store = await seededStore();
  const guid = 'https://www.youtube.com/watch?v=yVA4_YMuFgI';
  await store.put(`item:${guid}`, {
    guid, title: 'A Story', link: guid, firstSeenAt: NOW, planned: ['bluesky', 'threads'],
    platforms: {
      bluesky: { status: 'posted', id: 'b-1', url: 'https://bsky.example/1' },
      threads: { status: 'failed', attempts: 1, error: 'temporary' },
    },
  });
  const { calls, publishers } = fakePublishers();
  const env = { ...SECRETS, LIVE_PLATFORMS: 'bluesky,threads' };
  const result = await runBlast(deps({ store, items: [item({ guid, link: guid, noSocial: true })], env, templates: approved(), publishers }));
  assert.equal(calls.length, 0, 'the Threads retry is not attempted');
  assert.match(result.entries[0].skipped, /noSocial/);
  const record = await store.get(`item:${guid}`);
  assert.equal(record.platforms.bluesky.status, 'posted');
});

test('summarizeEntries returns compact non-secret outcomes and Short maps to short templates', () => {
  const doc = {
    typeMap: { Video: 'video', Short: 'short', Article: 'article' },
    sectionMap: { Events: 'event' },
    fallbackType: 'article',
    templates: {
      video: [{ id: 'v1', approved: true, text: 'Video: {{title}}' }],
      short: [{ id: 's1', approved: true, text: 'Short: {{title}}' }],
      article: [{ id: 'a1', approved: true, text: 'Article: {{title}}' }],
      event: [{ id: 'e1', approved: true, text: 'Event: {{title}}' }],
    },
  };
  assert.equal(contentTypeOf(item({ kind: 'video', categories: ['Short', 'Shorts'] }), doc), 'short');
  assert.equal(contentTypeOf(item({ kind: 'video', categories: ['Video', 'Events'] }), doc), 'video');
  assert.equal(contentTypeOf(item({ kind: 'article', categories: ['Article', 'Events'] }), doc), 'event');
  const summary = summarizeEntries([
    { item: { guid: 'youtube:abc' }, results: { bluesky: { status: 'posted', text: 'secret-free' }, x: { status: 'posted', via: 'buffer' } } },
    { item: { guid: 'youtube:skip' }, skipped: 'old', results: {} },
  ]);
  assert.deepEqual(summary, [
    { guid: 'youtube:abc', platforms: [{ platform: 'bluesky', status: 'posted' }, { platform: 'x', status: 'posted', via: 'buffer' }] },
    { guid: 'youtube:skip', skipped: true, platforms: [] },
  ]);
});

test('Facebook: an interrupted, incomplete or 5xx publish result is never safe to retry', async () => {
  for (const response of [Response.json({}), new Response('timeout', { status: 504 }),
    { text: async () => { throw new Error('interrupted'); } }]) {
    await assert.rejects(postFacebook({ item: item(), text: 'Hello', env: SECRETS, fetchImpl: async () => response }),
      e => e.maybePosted === true);
  }
});

test('personal baseline rejects late imports, manual retries stay scoped, duplicate guids post once', async () => {
  const store = await seededStore();
  const { calls, publishers } = fakePublishers();
  const env = { ...SECRETS, LIVE_PLATFORMS: 'facebook', FUTURE_RELEASES_ONLY: 'true' };
  const fresh = item({ guid: 'fresh', pubDate: new Date(NOW + 1).toISOString() });
  const run = items => deps({ store, items, env, templates: approved(), publishers, now: NOW + 2 });
  await runBlast(run([item()]));
  await runBlast({ ...run([item(), fresh]), repost: item().guid });
  assert.deepEqual(calls, []);
  await runBlast(run([fresh, fresh]));
  assert.deepEqual(calls.map(c => c.guid), ['fresh']);
});

test('a cached retry loses permission when the template is unapproved', async () => {
  const store = await seededStore();
  const env = { ...SECRETS, LIVE_PLATFORMS: 'facebook' };
  const failing = fakePublishers({ facebook: () => new PostError('refused') });
  await runBlast(deps({ store, items: [item()], env, templates: approved(), publishers: failing.publishers }));
  const { calls, publishers } = fakePublishers();
  const next = await runBlast(deps({ store, items: [item()], env, publishers }));
  assert.equal(next.entries[0].results.facebook.status, 'blocked');
  assert.deepEqual(calls, []);
});
