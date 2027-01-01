import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatTopics,
  parseTopics,
  saveKitTopics,
  signPrefsToken,
  verifyPrefsToken,
} from '../src/newsletter/kit.ts';
import {
  createNewsletterPrefsHandlers,
  createSubscribeHandlers,
} from '../src/newsletter/subscribe-handler.ts';

function envFrom(obj) {
  return (key) => obj[key];
}

function makeKv() {
  const map = new Map();
  return {
    map,
    get: async (k) => (map.has(k) ? map.get(k) : null),
    put: async (k, v) => { map.set(k, v); },
  };
}

test('parseTopics and formatTopics fall back to all allowed topics', () => {
  const allowed = ['film', 'tv', 'games'];
  assert.deepEqual(parseTopics('', allowed), allowed);
  assert.deepEqual(parseTopics(['TV', 'unknown', 'tv'], allowed), ['tv']);
  assert.equal(formatTopics('film,games', allowed), 'film,games');
});

test('signPrefsToken and verifyPrefsToken enforce tamper and expiry checks', async () => {
  const now = Date.parse('2027-01-01T00:00:00Z');
  const token = await signPrefsToken('secret-key', 'Reader@Example.com', { domain: 'TEST_V1', now, ttlHours: 1 });
  assert.equal(await verifyPrefsToken('secret-key', token, { domain: 'TEST_V1', now: now + 1000 }), 'reader@example.com');
  assert.equal(await verifyPrefsToken('other-key', token, { domain: 'TEST_V1', now }), null);
  assert.equal(await verifyPrefsToken('secret-key', token, { domain: 'OTHER', now }), null);
  assert.equal(await verifyPrefsToken('secret-key', token, { domain: 'TEST_V1', now: now + 2 * 3600000 }), null);
});

test('saveKitTopics creates new subscribers inactive before adding to form (double opt-in)', async () => {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    calls.push({ url, method: init.method || 'GET', body: init.body ? JSON.parse(init.body) : null });
    if (url.includes('/subscribers?')) return new Response(JSON.stringify({ subscribers: [] }), { status: 200 });
    return new Response(JSON.stringify({ subscriber: { id: 9 } }), { status: 201 });
  };
  const outcome = await saveKitTopics(
    { apiKey: 'k-123456', field: 'topics', formId: '55' },
    'New@Example.com',
    ['film'],
    { addToForm: true, allowedTopics: ['film', 'tv'], fetchImpl },
  );
  assert.equal(outcome, 'invited');
  assert.equal(calls[1].body.state, 'inactive');
  assert.equal(calls[1].body.fields.topics, 'film');
  assert.ok(calls[2].url.endsWith('/forms/55/subscribers'));
});

test('createSubscribeHandlers enforces method, origin, honeypot, preview kill-switch, KV + Kit sync', async () => {
  const kitCalls = [];
  const fetchImpl = async (url, init = {}) => {
    kitCalls.push({ url, method: init.method || 'GET', body: init.body ? JSON.parse(init.body) : null });
    if (url.includes('/subscribers?')) return new Response(JSON.stringify({ subscribers: [] }), { status: 200 });
    return new Response(JSON.stringify({ subscriber: { id: 1 } }), { status: 201 });
  };
  const handlers = createSubscribeHandlers({
    canonicalWorkersHost: 'creator.heythisisandrewb.workers.dev',
    allowedOrigins: ['creator.test'],
    productionHosts: ['creator.test'],
    newsletterName: 'Creator Dispatch',
    topics: ['news', 'videos'],
    kitTopicsField: 'topics',
    maxRequestsPerMinute: 20,
    fetchImpl,
  });

  const getRes = await handlers.GET({
    request: new Request('https://creator.test/api/subscribe'),
    getEnv: envFrom({}),
  });
  assert.equal(getRes.status, 405);

  const badOrigin = await handlers.POST({
    request: new Request('https://creator.test/api/subscribe', {
      method: 'POST',
      headers: { Origin: 'https://evil.test', 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'a@b.com' }),
    }),
    getEnv: envFrom({}),
  });
  assert.equal(badOrigin.status, 403);

  // Honeypot silently drops without calling Kit.
  const botRes = await handlers.POST({
    request: new Request('https://creator.test/api/subscribe', {
      method: 'POST',
      headers: { Origin: 'https://creator.test', 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'bot@spam.test', website: 'https://spam.test' }),
    }),
    getEnv: envFrom({ KIT_API_KEY: 'k-123456', KIT_FORM_ID: '10', KIT_SYNC_SIGNUPS: 'true' }),
  });
  assert.equal(botRes.status, 200);
  assert.equal(kitCalls.length, 0);

  // Preview host blocks live Kit writes.
  const previewRes = await handlers.POST({
    request: new Request('https://pr-1-creator.heythisisandrewb.workers.dev/api/subscribe', {
      method: 'POST',
      headers: { Origin: 'https://pr-1-creator.heythisisandrewb.workers.dev', 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'a@example.com' }),
    }),
    getEnv: envFrom({ KIT_API_KEY: 'k-123456', KIT_FORM_ID: '10', KIT_SYNC_SIGNUPS: 'true' }),
  });
  assert.equal((await previewRes.json()).preview, true);
  assert.equal(kitCalls.length, 0);

  // Live request saves KV and invites in Kit.
  const kv = makeKv();
  const okRes = await handlers.POST({
    request: new Request('https://creator.test/api/subscribe', {
      method: 'POST',
      headers: { Origin: 'https://creator.test', 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'Reader@Example.com', topics: ['videos'] }),
    }),
    kv,
    getEnv: envFrom({ KIT_API_KEY: 'k-123456', KIT_FORM_ID: '10', KIT_SYNC_SIGNUPS: 'true' }),
  });
  const okBody = await okRes.json();
  assert.equal(okRes.status, 200);
  assert.equal(okBody.kit, 'invited');
  assert.ok(kv.map.has('subscriber:reader@example.com'));
  assert.equal(kitCalls.length, 3);
});

test('createNewsletterPrefsHandlers handles request-link, get, save, and unsubscribe', async () => {
  const sent = [];
  const kv = makeKv();
  await kv.put('subscriber:reader@example.com', JSON.stringify({ email: 'reader@example.com', topics: 'news' }));
  const fetchImpl = async (url, init = {}) => {
    sent.push({ url, body: init.body ? JSON.parse(init.body) : null });
    return new Response(JSON.stringify({ id: 'mail-1' }), { status: 200 });
  };
  const env = envFrom({
    NEWSLETTER_LINK_SECRET: 'link-secret-123456',
    RESEND_API_KEY: 'resend-key-123456',
    RESEND_FROM_EMAIL: 'noreply@creator.test',
  });
  const handlers = createNewsletterPrefsHandlers({
    canonicalWorkersHost: 'creator.heythisisandrewb.workers.dev',
    allowedOrigins: ['creator.test'],
    newsletterName: 'Creator Dispatch',
    topics: ['news', 'videos'],
    maxRequestsPerMinute: 20,
    fetchImpl,
  });

  const reqLink = await handlers.POST({
    request: new Request('https://creator.test/api/newsletter-prefs', {
      method: 'POST',
      headers: { Origin: 'https://creator.test', 'Content-Type': 'application/json' },
      body: JSON.stringify({ op: 'request-link', email: 'reader@example.com' }),
    }),
    kv,
    getEnv: env,
  });
  assert.equal(reqLink.status, 200);
  assert.equal(sent.length, 1);

  const token = await signPrefsToken('link-secret-123456', 'reader@example.com');
  const getRes = await handlers.POST({
    request: new Request('https://creator.test/api/newsletter-prefs', {
      method: 'POST',
      headers: { Origin: 'https://creator.test', 'Content-Type': 'application/json' },
      body: JSON.stringify({ op: 'get', token }),
    }),
    kv,
    getEnv: env,
  });
  assert.deepEqual((await getRes.json()).topics, ['news']);

  const saveRes = await handlers.POST({
    request: new Request('https://creator.test/api/newsletter-prefs', {
      method: 'POST',
      headers: { Origin: 'https://creator.test', 'Content-Type': 'application/json' },
      body: JSON.stringify({ op: 'save', token, topics: ['videos'] }),
    }),
    kv,
    getEnv: env,
  });
  assert.deepEqual((await saveRes.json()).topics, ['videos']);

  const unsubRes = await handlers.POST({
    request: new Request('https://creator.test/api/newsletter-prefs', {
      method: 'POST',
      headers: { Origin: 'https://creator.test', 'Content-Type': 'application/json' },
      body: JSON.stringify({ op: 'unsubscribe', token }),
    }),
    kv,
    getEnv: env,
  });
  assert.equal((await unsubRes.json()).unsubscribed, true);
  assert.ok(JSON.parse(kv.map.get('subscriber:reader@example.com')).unsubscribedAt);
});
