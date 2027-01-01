import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDispatchFeed } from '../src/feed.mjs';
import {
  EDITOR_NOTE_TOKEN,
  ISSUE_MARKER_TOKEN,
  buildKitEmailTemplate,
  renderNewsletterPreviewDocument,
} from '../src/newsletter-boxes.mjs';
import {
  KIT_DESCRIPTION_MAX,
  KitError,
  buildNotice,
  dedupeStories,
  draftMarker,
  fillSlots,
  kitDescription,
  matchesPick,
  personalizedSlots,
  planDraft,
  previewText,
  runKitDraft,
  validateKitFeed,
  validateNote,
} from '../src/newsletter.mjs';
import { createNewsletterWorker } from '../src/newsletter-worker.mjs';
import { signAutomationRequest } from '../src/auth.mjs';

const NOW = Date.parse('2027-01-07T16:00:00Z');
const RECENT = (hoursAgo) => new Date(NOW - hoursAgo * 3600000).toISOString();

function makeFeed(entries, theme = { brandName: 'Creator', newsletterName: 'Creator Weekly' }) {
  return buildDispatchFeed({
    siteUrl: 'https://creator.test/',
    title: 'Creator',
    newsletter: theme,
    entries,
  });
}

function memStore() {
  const map = new Map();
  return {
    map,
    get: async (k) => map.get(k),
    put: async (k, v) => { map.set(k, v); },
    delete: async (k) => { map.delete(k); },
  };
}

test('buildDispatchFeed with newsletter generates hardened boxes and outer Kit template', () => {
  const feed = makeFeed([
    {
      id: 'article:1',
      kind: 'article',
      title: 'Building a Pipeline <Live>',
      link: '/writing/pipeline/',
      summary: 'One clear sentence about shipping automation.',
      pubDate: RECENT(4),
      imageUrl: 'https://img.test/hero.jpg',
    },
    {
      id: 'youtube:abcdefghijk',
      kind: 'video',
      title: 'No Summary Video',
      link: 'https://www.youtube.com/watch?v=abcdefghijk',
      summary: '',
      pubDate: RECENT(8),
      imageUrl: 'https://i.ytimg.com/vi/abcdefghijk/maxresdefault.jpg',
    },
  ]);
  validateKitFeed(feed);
  assert.ok(feed.issueMarkerHtml.includes(ISSUE_MARKER_TOKEN));
  assert.ok(feed.editorNoteHtml.includes(EDITOR_NOTE_TOKEN));
  assert.ok(feed.items[0].featuredHtml.includes('Building a Pipeline &lt;Live&gt;'));
  assert.ok(!feed.items[0].featuredHtml.includes('<Live>'));
  assert.deepEqual(feed.items[1].newsletter.missing, ['subtitle', 'blurb']);

  const shell = buildKitEmailTemplate({ brandName: 'Creator', newsletterName: 'Creator Weekly', siteUrl: 'https://creator.test' });
  assert.ok(shell.includes('{{ message_content }}'));
  assert.ok(shell.includes('{{ unsubscribe_url }}'));
  assert.ok(shell.includes('Creator Weekly'));
});

test('planDraft classic layout handles dedupe, featured pick, editor note, and missing copy', () => {
  const feed = makeFeed([
    { id: 'yt:1', kind: 'video', title: 'Godzilla Minus Zero | Review', link: 'https://www.youtube.com/watch?v=11111111111', summary: 'My review summary.', pubDate: RECENT(2) },
    { id: 'art:1', kind: 'article', title: 'Godzilla Minus Zero: LA Premiere Reaction', link: '/writing/godzilla/', summary: 'Premiere reaction summary.', pubDate: RECENT(4) },
    { id: 'art:2', kind: 'article', title: 'Second Story', link: '/writing/second/', summary: '', pubDate: RECENT(6) },
  ]);
  const { main, also } = dedupeStories(feed.items, 6, 4);
  assert.equal(main.length, 2);
  assert.equal(also.length, 1);

  assert.equal(matchesPick(feed.items[1], 'godzilla'), true);
  assert.equal(matchesPick(feed.items[0], '11111111111'), true);

  const plan = planDraft(feed, null, { NEWSLETTER_NAME: 'Creator Weekly', NEWSLETTER_TIMEZONE: 'America/Los_Angeles' }, NOW, {
    editorNote: 'Happy Thursday.\nLots of news this week.',
    featuredPick: 'second',
    publishYmd: '2027-01-04',
  });
  assert.equal(plan.issueMarker, '2027 | WEEK 01');
  assert.equal(plan.featuredPicked, true);
  assert.equal(plan.stories[0].title, 'Second Story');
  assert.ok(plan.content.includes('Happy Thursday.<br>Lots of news this week.'));
  assert.ok(plan.content.includes('2027 | WEEK 01'));
  assert.ok(plan.missing.some((m) => m.title === 'Second Story' && m.field.includes('subtitle')));

  const previewHtml = renderNewsletterPreviewDocument(plan, { brandName: 'Creator', newsletterName: 'Creator Weekly' });
  assert.ok(!previewHtml.includes('{{ message_content }}'));
  assert.ok(previewHtml.includes('Second Story'));
});

test('topics layout and personalizedSlots emit safe Liquid blocks', () => {
  const feed = makeFeed([
    { id: 'f1', kind: 'article', title: 'Lead Story', link: '/lead/', summary: 'Lead summary.', pubDate: RECENT(1), topic: 'film' },
    { id: 't1', kind: 'article', title: 'TV Pick', link: '/tv/', summary: 'TV summary.', pubDate: RECENT(2), topic: 'tv' },
    { id: 'g1', kind: 'article', title: 'Game Pick', link: '/game/', summary: 'Game summary.', pubDate: RECENT(3), topic: 'games' },
    { id: 'f2', kind: 'article', title: 'Film Pick', link: '/film/', summary: 'Film summary.', pubDate: RECENT(4), topic: 'film' },
  ]);
  const picks = fillSlots({ film: [feed.items[3]], tv: [feed.items[1]], games: [feed.items[2]] }, ['film', 'tv', 'games'], ['tv', 'games']);
  assert.deepEqual(picks.map((p) => p.title), ['TV Pick', 'Game Pick']);

  const liquid = personalizedSlots({ film: [feed.items[3]], tv: [feed.items[1]] }, ['film', 'tv'], feed.latestHeadingHtml, 'my_topics');
  assert.ok(liquid.includes('subscriber.my_topics'));
  assert.ok(liquid.includes('{% raw %}'));
  assert.throws(() => personalizedSlots({}, ['film'], '<h2></h2>', 'bad-key'), /Kit field key/);

  const plan = planDraft(feed, null, {
    NEWSLETTER_NAME: 'Weekly',
    LAYOUT: 'topics',
    NEWSLETTER_TOPICS: 'film,tv,games',
    PERSONALIZE: 'true',
    KIT_TOPICS_FIELD: 'my_topics',
  }, NOW);
  assert.equal(plan.layout, 'topics-personalized');
  assert.ok(plan.content.includes('subscriber.my_topics'));
});

test('kitDescription caps UTF-8 bytes to 250 and always keeps marker last', () => {
  const marker = draftMarker('article:very-long-id-123');
  const desc = ['2027 | WEEK 01', ...Array.from({ length: 12 }, (_, i) => `- Story ${i + 1} with a fairly long headline that uses curly ‘quotes’`), marker].join('\n');
  const capped = kitDescription(desc);
  assert.ok(new TextEncoder().encode(capped).length <= KIT_DESCRIPTION_MAX);
  assert.ok(capped.endsWith(marker));
  assert.ok(capped.includes('(more in the draft-ready email)'));
});

test('previewText and validateNote enforce house style', () => {
  assert.equal(previewText('Short subtitle.'), 'Short subtitle.');
  assert.equal(previewText('First sentence fits. ' + 'x'.repeat(200)), 'First sentence fits.');
  assert.equal(previewText('x'.repeat(200)), '');
  assert.equal(validateNote('  Clean note.  '), 'Clean note.');
  assert.throws(() => validateNote('Bad \u2014 dash'), /em dash/);
  assert.throws(() => validateNote('a'.repeat(601)), /600/);
});

test('runKitDraft supports dry run, live draft creation, duplicate guard, retry, and clears one-shot state', async () => {
  const feed = makeFeed([
    { id: 'article:new', kind: 'article', title: 'Fresh Post', link: '/writing/fresh/', summary: 'Fresh summary.', pubDate: RECENT(2) },
  ]);
  const store = memStore();
  await store.put('editorNote', { text: 'One-shot note.' });
  await store.put('featuredPick', { pick: 'fresh' });
  await store.put('publishDate', { ymd: '2027-01-04' });

  const envDry = { NEWSLETTER_NAME: 'Coffee Talk', CREATE_DRAFTS: 'false' };
  const preview = await runKitDraft({ store, env: envDry, fetchFeed: async () => feed, now: () => NOW });
  assert.equal(preview.action, 'preview');
  const notice = buildNotice(preview, envDry);
  assert.match(notice.subject, /dry run/);
  assert.equal((await store.get('editorNote')).text, 'One-shot note.', 'dry run keeps note');

  const broadcasts = [];
  let postAttempts = 0;
  const fakeFetch = async (url, init = {}) => {
    if (url.endsWith('/broadcasts?per_page=500')) {
      return new Response(JSON.stringify({ broadcasts }), { status: 200 });
    }
    if (url.endsWith('/broadcasts') && init.method === 'POST') {
      postAttempts++;
      const payload = JSON.parse(init.body);
      assert.equal(payload.public, false);
      assert.equal(payload.send_at, null);
      if (postAttempts === 1) {
        // Simulate uncertain network failure after server actually created draft.
        broadcasts.push({ id: 77, description: payload.description });
        throw new TypeError('socket hang up');
      }
      throw new Error('should not retry POST after marker found');
    }
    throw new Error(`unexpected ${url}`);
  };
  const envLive = {
    NEWSLETTER_NAME: 'Coffee Talk',
    CREATE_DRAFTS: 'true',
    KIT_API_KEY: 'kit-secret-123456',
    KIT_EMAIL_TEMPLATE_ID: '42',
  };
  const created = await runKitDraft({ store, env: envLive, fetchFeed: async () => feed, fetchImpl: fakeFetch, sleep: async () => {}, now: () => NOW });
  assert.equal(created.action, 'created');
  assert.equal(created.broadcastId, 77);
  assert.equal(postAttempts, 1);
  assert.equal(await store.get('editorNote'), null);
  assert.equal(await store.get('featuredPick'), null);
  assert.equal(await store.get('publishDate'), null);

  // Re-run with fresh store still sees existing marker in Kit.
  const exists = await runKitDraft({ store: memStore(), env: envLive, fetchFeed: async () => feed, fetchImpl: fakeFetch, now: () => NOW });
  assert.equal(exists.action, 'exists');
  assert.equal(buildNotice(exists, envLive), null);
  assert.ok(new KitError('x', { retryable: true }).retryable);
});

test('createNewsletterWorker enforces HMAC auth and stores note/pick/date in Durable Object', async () => {
  const { handler, NewsletterState } = createNewsletterWorker();
  const secret = 'test-automation-secret';
  const req = (body, headers = {}) => new Request('https://nl.test/draft', { method: 'POST', headers, body });
  assert.equal((await handler.fetch(req('{}'), { AUTOMATION_SECRET: secret })).status, 403);
  assert.equal((await handler.fetch(new Request('https://nl.test/'), {})).status, 404);

  const store = memStore();
  const env = { AUTOMATION_SECRET: secret, SITE_URL: 'https://creator.test', NEWSLETTER_NAME: 'Weekly', CREATE_DRAFTS: 'false' };
  const stateObj = new NewsletterState({ storage: store }, env);
  env.NEWSLETTER_STATE = { idFromName: () => 'id', get: () => stateObj };

  const noteBody = JSON.stringify({ setNote: 'Hello readers.' });
  const res = await handler.fetch(req(noteBody, await signAutomationRequest(secret, noteBody)), env);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.action, 'note-saved');
  assert.equal((await store.get('editorNote')).text, 'Hello readers.');

  const badDate = JSON.stringify({ setPublishDate: '2027-02-30' });
  const badRes = await handler.fetch(req(badDate, await signAutomationRequest(secret, badDate)), env);
  assert.equal((await badRes.json()).ok, false);
});
