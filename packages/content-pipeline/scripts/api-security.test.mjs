import test from 'node:test';
import assert from 'node:assert/strict';
import { createContactHandlers } from '../src/security/contact-handler.ts';
import { createMemoryRateLimiter } from '../src/security/api-guards.ts';
import {
  handleYouTubeWebhookGet,
  handleYouTubeWebhookPost,
  verifyWebSubSignature,
  youtubeTopicUrls,
} from '../src/youtube/websub.ts';

const CANONICAL_HOST = 'hey-this-is-andrew.heythisisandrewb.workers.dev';
const DEFAULT_EMAIL = 'owner@example.com';
const BRAND_EMAIL = 'brand@example.com';

async function hmacHex(algorithm, secret, payload) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: algorithm },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function makeEnv(vars = {}) {
  return (key) => vars[key];
}

test('contact API preview kill-switch blocks Resend for env flags and preview workers.dev alias', async () => {
  let resendCalls = 0;
  const handlers = createContactHandlers({
    canonicalWorkersHost: CANONICAL_HOST,
    allowedOrigins: [CANONICAL_HOST, 'example.com'],
    defaultRecipient: DEFAULT_EMAIL,
    allowedRecipients: [DEFAULT_EMAIL, BRAND_EMAIL],
    siteLabel: 'TEST_SITE',
    rateLimiter: createMemoryRateLimiter(100, 60_000),
    fetchImpl: async () => {
      resendCalls += 1;
      return new Response(JSON.stringify({ id: 'should-not-send' }), { status: 200 });
    },
  });

  const cases = [
    { url: `https://${CANONICAL_HOST}/api/contact`, env: { ENVIRONMENT: 'preview', RESEND_API_KEY: 're_fake' } },
    { url: `https://${CANONICAL_HOST}/api/contact`, env: { PUBLIC_NOINDEX: '1', RESEND_API_KEY: 're_fake' } },
    { url: `https://${CANONICAL_HOST}/api/contact`, env: { CF_PREVIEW: '1', RESEND_API_KEY: 're_fake' } },
    { url: `https://pr-42-${CANONICAL_HOST}/api/contact`, env: { RESEND_API_KEY: 're_fake' } },
  ];

  for (const c of cases) {
    const getRes = await handlers.GET({ request: new Request(c.url), getEnv: makeEnv(c.env) });
    assert.equal(getRes.status, 200);
    assert.equal(getRes.headers.get('x-preview-mode'), 'active');
    assert.equal(getRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(getRes.headers.get('x-robots-tag'), 'noindex, nofollow');
    const getBody = await getRes.json();
    assert.equal(getBody.previewDryRun, true);

    const postRes = await handlers.POST({
      request: new Request(c.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Andrew', email: 'a@example.com', notes: 'Shoot inquiry' }),
      }),
      getEnv: makeEnv(c.env),
    });
    assert.equal(postRes.status, 200);
    const postBody = await postRes.json();
    assert.equal(postBody.success, true);
    assert.equal(postBody.previewDryRun, true);
  }

  assert.equal(resendCalls, 0, 'Preview kill-switch must never call Resend');
});

test('contact API redacts upstream Resend error bodies and thrown exception messages', async () => {
  const failingHandlers = createContactHandlers({
    canonicalWorkersHost: CANONICAL_HOST,
    allowedOrigins: [CANONICAL_HOST],
    defaultRecipient: DEFAULT_EMAIL,
    allowedRecipients: [DEFAULT_EMAIL],
    siteLabel: 'TEST_SITE',
    rateLimiter: createMemoryRateLimiter(10, 60_000),
    fetchImpl: async () =>
      new Response(JSON.stringify({ message: 'SECRET_UPSTREAM_RESEND_DETAIL' }), { status: 403 }),
  });

  const res502 = await failingHandlers.POST({
    request: new Request(`https://${CANONICAL_HOST}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'caller@example.com', message: 'Hello' }),
    }),
    getEnv: makeEnv({ RESEND_API_KEY: 're_fake' }),
  });
  assert.equal(res502.status, 502);
  const body502 = await res502.json();
  assert.equal(body502.error, 'send_failed');
  assert.equal('details' in body502, false);
  assert.equal(JSON.stringify(body502).includes('SECRET_UPSTREAM_RESEND_DETAIL'), false);

  const throwingHandlers = createContactHandlers({
    canonicalWorkersHost: CANONICAL_HOST,
    allowedOrigins: [CANONICAL_HOST],
    defaultRecipient: DEFAULT_EMAIL,
    allowedRecipients: [DEFAULT_EMAIL],
    siteLabel: 'TEST_SITE',
    rateLimiter: createMemoryRateLimiter(10, 60_000),
    fetchImpl: async () => {
      throw new Error('INTERNAL_SOCKET_SECRET_TRACE');
    },
  });

  const resErr = await throwingHandlers.POST({
    request: new Request(`https://${CANONICAL_HOST}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'caller@example.com', message: 'Hello' }),
    }),
    getEnv: makeEnv({ RESEND_API_KEY: 're_fake' }),
  });
  assert.equal(resErr.status, 502);
  const bodyErr = await resErr.json();
  assert.equal(bodyErr.error, 'network_error');
  assert.equal(JSON.stringify(bodyErr).includes('INTERNAL_SOCKET_SECRET_TRACE'), false);
});

test('contact API validates email, strips CRLF, enforces Origin, honeypot, size, and rate limits', async () => {
  let lastPayload = null;
  const handlers = createContactHandlers({
    canonicalWorkersHost: CANONICAL_HOST,
    allowedOrigins: [CANONICAL_HOST],
    defaultRecipient: DEFAULT_EMAIL,
    allowedRecipients: [DEFAULT_EMAIL, BRAND_EMAIL],
    siteLabel: 'TEST_SITE',
    maxRequestsPerMinute: 2,
    fetchImpl: async (_url, init) => {
      lastPayload = JSON.parse(init.body);
      return new Response(JSON.stringify({ id: 'msg_1' }), { status: 200 });
    },
  });
  const env = makeEnv({ RESEND_API_KEY: 're_fake' });

  // Cross-origin blocked
  const badOrigin = await handlers.POST({
    request: new Request(`https://${CANONICAL_HOST}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example', 'cf-connecting-ip': '1.1.1.1' },
      body: JSON.stringify({ email: 'a@example.com', message: 'hi' }),
    }),
    getEnv: env,
  });
  assert.equal(badOrigin.status, 403);

  // Oversized payload blocked
  const big = await handlers.POST({
    request: new Request(`https://${CANONICAL_HOST}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '2.2.2.2' },
      body: JSON.stringify({ email: 'a@example.com', message: 'x'.repeat(20_000) }),
    }),
    getEnv: env,
  });
  assert.equal(big.status, 413);

  // Invalid email rejected (uses 2nd slot for 2.2.2.2)
  const badEmail = await handlers.POST({
    request: new Request(`https://${CANONICAL_HOST}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '2.2.2.2' },
      body: JSON.stringify({ email: 'not-an-email', message: 'hi' }),
    }),
    getEnv: env,
  });
  assert.equal(badEmail.status, 400);

  // 3rd request from same IP hits rate limit
  const limited = await handlers.POST({
    request: new Request(`https://${CANONICAL_HOST}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '2.2.2.2' },
      body: JSON.stringify({ email: 'a@example.com', message: 'hi' }),
    }),
    getEnv: env,
  });
  assert.equal(limited.status, 429);
  assert.ok(limited.headers.get('retry-after'));

  // Honeypot silently drops without calling Resend
  const hp = await handlers.POST({
    request: new Request(`https://${CANONICAL_HOST}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '3.3.3.3' },
      body: JSON.stringify({ email: 'bot@example.com', message: 'spam', website: 'https://spam.example' }),
    }),
    getEnv: env,
  });
  assert.equal(hp.status, 200);
  assert.equal(lastPayload, null);

  // Foreign recipient falls back strictly to defaultRecipient; CRLF stripped from subject
  const ok = await handlers.POST({
    request: new Request(`https://${CANONICAL_HOST}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '4.4.4.4' },
      body: JSON.stringify({
        email: 'real@example.com',
        subject: 'Hello\r\nBcc: evil@example.com',
        recipient: 'victim@thirdparty.example',
        message: 'Legit message',
      }),
    }),
    getEnv: env,
  });
  assert.equal(ok.status, 200);
  assert.deepEqual(lastPayload.to, [DEFAULT_EMAIL]);
  assert.equal(lastPayload.subject.includes('\r'), false);
  assert.equal(lastPayload.subject.includes('\n'), false);
});

test('WebSub verifier enforces constant-time SHA-256 & SHA-1 HMAC and fails closed on missing secret', async () => {
  const secret = 'test-websub-secret';
  const payload = '<feed><entry><yt:videoId>abc12345678</yt:videoId></entry></feed>';
  const buf = new TextEncoder().encode(payload);

  const sha256 = `sha256=${await hmacHex('SHA-256', secret, payload)}`;
  const sha1 = `sha1=${await hmacHex('SHA-1', secret, payload)}`;

  assert.equal((await verifyWebSubSignature({ secret: '', bodyBuffer: buf, signature256: sha256 })).valid, false);
  assert.equal((await verifyWebSubSignature({ secret, bodyBuffer: buf })).reason, 'missing_signature');
  assert.equal((await verifyWebSubSignature({ secret, bodyBuffer: buf, signature256: 'sha256=bad' })).reason, 'malformed_signature');
  assert.equal((await verifyWebSubSignature({ secret, bodyBuffer: buf, signature256: `sha256=${'0'.repeat(64)}` })).reason, 'mismatch');

  const ok256 = await verifyWebSubSignature({ secret, bodyBuffer: buf, signature256: sha256 });
  assert.deepEqual(ok256, { valid: true, algorithm: 'SHA-256' });

  const ok1 = await verifyWebSubSignature({ secret, bodyBuffer: buf, signature1: sha1 });
  assert.deepEqual(ok1, { valid: true, algorithm: 'SHA-1' });
});

test('WebSub GET validates topic and POST enforces secrets, preview block, signature, and dispatch check', async () => {
  const topics = youtubeTopicUrls('UCNn5badDO7pbspeS6noInCw');
  const secret = 'websub-sec';
  const payload = '<feed><entry><yt:videoId>ZAHS9X72oUQ</yt:videoId></entry></feed>';
  const sig256 = `sha256=${await hmacHex('SHA-256', secret, payload)}`;

  // GET rejects foreign topic
  const badTopic = await handleYouTubeWebhookGet({
    request: new Request(`https://${CANONICAL_HOST}/api/youtube-webhook?hub.mode=subscribe&hub.challenge=xyz&hub.topic=https://evil.example/feed`),
    getEnv: makeEnv({}),
    allowedTopics: topics,
    canonicalWorkersHost: CANONICAL_HOST,
  });
  assert.equal(badTopic.status, 400);

  // GET echoes valid topic challenge
  const goodTopic = await handleYouTubeWebhookGet({
    request: new Request(`https://${CANONICAL_HOST}/api/youtube-webhook?hub.mode=subscribe&hub.challenge=xyz&hub.topic=${encodeURIComponent(topics[0])}`),
    getEnv: makeEnv({}),
    allowedTopics: topics,
    canonicalWorkersHost: CANONICAL_HOST,
  });
  assert.equal(goodTopic.status, 200);
  assert.equal(await goodTopic.text(), 'xyz');

  // POST fails closed when secrets missing
  const noSecret = await handleYouTubeWebhookPost({
    request: new Request(`https://${CANONICAL_HOST}/api/youtube-webhook`, { method: 'POST', body: payload }),
    getEnv: makeEnv({}),
    allowedTopics: topics,
    canonicalWorkersHost: CANONICAL_HOST,
    defaultRepo: 'HeyThisIsAndrew/hey-this-is-andrew',
  });
  assert.equal(noSecret.status, 503);

  // POST blocked in preview
  const previewBlocked = await handleYouTubeWebhookPost({
    request: new Request(`https://pr-9-${CANONICAL_HOST}/api/youtube-webhook`, {
      method: 'POST',
      headers: { 'x-hub-signature-256': sig256 },
      body: payload,
    }),
    getEnv: makeEnv({ WEBSUB_SECRET: secret, GITHUB_DISPATCH_TOKEN: 'gh_fake' }),
    allowedTopics: topics,
    canonicalWorkersHost: CANONICAL_HOST,
    defaultRepo: 'HeyThisIsAndrew/hey-this-is-andrew',
  });
  assert.equal(previewBlocked.status, 403);

  // POST rejects missing signature
  const unsigned = await handleYouTubeWebhookPost({
    request: new Request(`https://${CANONICAL_HOST}/api/youtube-webhook`, { method: 'POST', body: payload }),
    getEnv: makeEnv({ WEBSUB_SECRET: secret, GITHUB_DISPATCH_TOKEN: 'gh_fake' }),
    allowedTopics: topics,
    canonicalWorkersHost: CANONICAL_HOST,
    defaultRepo: 'HeyThisIsAndrew/hey-this-is-andrew',
  });
  assert.equal(unsigned.status, 403);

  // POST dispatches on valid signature + video event and surfaces GitHub failure as 500
  let dispatchedUrl = '';
  const okPost = await handleYouTubeWebhookPost({
    request: new Request(`https://${CANONICAL_HOST}/api/youtube-webhook`, {
      method: 'POST',
      headers: { 'x-hub-signature-256': sig256 },
      body: payload,
    }),
    getEnv: makeEnv({ WEBSUB_SECRET: secret, GITHUB_DISPATCH_TOKEN: 'gh_fake' }),
    allowedTopics: topics,
    canonicalWorkersHost: CANONICAL_HOST,
    defaultRepo: 'HeyThisIsAndrew/hey-this-is-andrew',
    fetchImpl: async (url) => {
      dispatchedUrl = url;
      return new Response(null, { status: 204 });
    },
  });
  assert.equal(okPost.status, 200);
  assert.equal(dispatchedUrl, 'https://api.github.com/repos/HeyThisIsAndrew/hey-this-is-andrew/dispatches');

  const failDispatch = await handleYouTubeWebhookPost({
    request: new Request(`https://${CANONICAL_HOST}/api/youtube-webhook`, {
      method: 'POST',
      headers: { 'x-hub-signature-256': sig256 },
      body: payload,
    }),
    getEnv: makeEnv({ WEBSUB_SECRET: secret, GITHUB_DISPATCH_TOKEN: 'gh_fake' }),
    allowedTopics: topics,
    canonicalWorkersHost: CANONICAL_HOST,
    defaultRepo: 'HeyThisIsAndrew/hey-this-is-andrew',
    fetchImpl: async () => new Response('upstream secret error', { status: 502 }),
  });
  assert.equal(failDispatch.status, 500);
  assert.equal((await failDispatch.text()).includes('upstream secret'), false);
});
