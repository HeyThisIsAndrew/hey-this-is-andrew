/**
 * The feed, the approval step, and every site's own posting files: a new site
 * ships with everything off, and no site can go live on wording nobody approved.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDispatchFeed, jpegRendition } from '../src/feed.mjs';
import { serializeTemplates, setApproved, templateProblems } from '../src/templates.mjs';
import { ALL_PLATFORMS, itemVariables, pickVariant, validateTemplates } from '../src/copy-engine.mjs';
import { livePlatforms } from '../src/blast.mjs';
import { createSocialWorker } from '../src/worker.mjs';
import { signAutomationRequest, verifyAutomationRequest } from '../src/auth.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const readJsonc = (file) => JSON.parse(fs.readFileSync(file, 'utf8')
  .replace(/"(?:[^"\\]|\\.)*"|\/\/[^\n]*/g, (m) => (m.startsWith('"') ? m : '')));

const folders = [
  path.join(ROOT, 'templates/site-starter/automation'),
  ...fs.readdirSync(path.join(ROOT, 'sites')).map((site) => path.join(ROOT, 'sites', site, 'automation')),
].filter((dir) => fs.existsSync(dir));

for (const dir of folders) {
  const name = path.relative(ROOT, dir);
  const raw = fs.readFileSync(path.join(dir, 'templates.json'), 'utf8');
  const doc = JSON.parse(raw);
  const config = readJsonc(path.join(dir, 'wrangler.jsonc'));

  test(`${name}: wording is valid and every platform gets a post, with or without a summary`, () => {
    validateTemplates(doc);
    assert.deepEqual(templateProblems(doc), []);
    assert.equal(serializeTemplates(doc), raw, 'approving one template must change one line');
    for (const kind of ['video', 'article']) {
      for (const summary of ['One plain sentence about it.', '']) {
        const item = { kind, title: 'A Title', summary, link: 'https://creator.test/a', categories: [kind === 'video' ? 'Video' : 'Article'] };
        assert.ok(itemVariables(item).title);
        for (const platform of ALL_PLATFORMS) {
          const pick = pickVariant(doc, item, platform);
          assert.ok(pick.text, `${kind} on ${platform}: ${pick.blocked}`);
          assert.ok(!pick.text.includes('{{'));
        }
      }
    }
  });

  test(`${name}: only posts live where approved wording exists, from its own accounts`, () => {
    const live = livePlatforms(config.vars);
    const approved = Object.values(doc.templates).flat().filter((t) => t.approved === true);
    if (live.size) assert.ok(approved.length, 'a platform is on but no wording is approved');
    assert.ok(config.name.endsWith('-social'));
    assert.equal(config.name, `${config.services[0].service}-social`, 'the Worker reads its own site');
    for (const key of Object.keys(config.vars)) {
      assert.ok(!/(_KEY|_TOKEN|_PASSWORD|_SECRET)$/.test(key), `${key} is a secret and must not be in this file`);
    }
  });

  if (doc.templates.short) {
    test(`${name}: short templates render cleanly across all platforms with or without a summary`, () => {
      for (const summary of ['Quick clip summary.', '']) {
        const item = { kind: 'video', title: 'Quick Short', summary, link: 'https://www.youtube.com/shorts/abc123def45', categories: ['Short', 'Shorts'] };
        for (const platform of ALL_PLATFORMS) {
          const pick = pickVariant(doc, item, platform);
          assert.ok(pick.text, `short on ${platform}: ${pick.blocked}`);
          assert.ok(!pick.text.includes('{{'));
        }
      }
    });
  }

  const newsletterConfigFile = path.join(dir, 'newsletter-wrangler.jsonc');
  if (fs.existsSync(newsletterConfigFile)) {
    test(`${name}: newsletter Worker config is isolated and carries no secrets`, () => {
      const nlConfig = readJsonc(newsletterConfigFile);
      assert.ok(nlConfig.name.endsWith('-newsletter'));
      assert.equal(nlConfig.name, `${nlConfig.services[0].service}-newsletter`, 'the newsletter Worker reads its own site');
      for (const key of Object.keys(nlConfig.vars)) {
        assert.ok(!/(_KEY|_TOKEN|_PASSWORD|_SECRET)$/.test(key), `${key} is a secret and must not be in this file`);
      }
    });
  }
}

test('the starter ships with every platform off, no wording approved, and newsletter drafts off', () => {
  const config = readJsonc(path.join(folders[0], 'wrangler.jsonc'));
  const nlConfig = readJsonc(path.join(ROOT, 'sites/hey-this-is-andrew/automation/newsletter-wrangler.jsonc'));
  const doc = JSON.parse(fs.readFileSync(path.join(folders[0], 'templates.json'), 'utf8'));
  assert.equal(config.vars.LIVE_PLATFORMS, '');
  assert.ok(Object.values(doc.templates).flat().every((t) => t.approved === false));
  for (const [key, value] of Object.entries(config.vars)) if (key.endsWith('_CHANNEL_ID')) assert.equal(value, '', key);
  assert.equal(nlConfig.vars.CREATE_DRAFTS, 'false');
  assert.equal(nlConfig.vars.KIT_EMAIL_TEMPLATE_ID, '');
});

test('no two sites share a Buffer channel', () => {
  const owners = new Map();
  for (const dir of folders) {
    for (const [key, value] of Object.entries(readJsonc(path.join(dir, 'wrangler.jsonc')).vars)) {
      if (!key.endsWith('_CHANNEL_ID') || !value) continue;
      assert.ok(!owners.has(value), `${dir} and ${owners.get(value)} both post to ${key}`);
      owners.set(value, dir);
    }
  }
});

test('approving dates the template, unapproving removes the date, and a wrong id stops everything', () => {
  const doc = { fallbackType: 'a', templates: { a: [{ id: 'a-1', approved: false, text: 'x {{title}}' }, { id: 'a-2', approved: false, text: 'y {{title}}' }] } };
  assert.deepEqual(setApproved(doc, ['a-1'], { date: '2026-12-24' }), ['a-1']);
  assert.deepEqual(doc.templates.a[0], { id: 'a-1', approved: true, approvedOn: '2026-12-24', text: 'x {{title}}' });
  assert.deepEqual(setApproved(doc, ['a-1']), [], 'already approved: date kept');
  assert.deepEqual(setApproved(doc, ['a-1'], { approved: false }), ['a-1']);
  assert.equal('approvedOn' in doc.templates.a[0], false);
  assert.throws(() => setApproved(doc, ['a-2', 'nope']), /No template with id nope/);
  assert.equal(doc.templates.a[1].approved, false);
  assert.deepEqual(templateProblems({ templates: { a: [{ id: 'b', approved: true, text: 'x \u2014 y #Tag' }] } }).length, 3);
});

test('the feed: absolute links, newest first, incomplete and repeated entries dropped', () => {
  const feed = buildDispatchFeed({
    siteUrl: 'https://creator.test/', title: 'Creator',
    entries: [
      { id: 'a', kind: 'article', title: ' Old ', link: '/writing/old/', summary: 'two\n lines', pubDate: '2026-01-01', imageUrl: 'https://img.test/a.png' },
      { id: 'b', kind: 'video', title: 'New', link: 'https://www.youtube.com/watch?v=b', pubDate: '2026-02-01', imageUrl: 'https://i.ytimg.com/vi/b/maxresdefault.jpg' },
      { id: 'b', kind: 'video', title: 'Again', link: '/x', pubDate: '2026-03-01' },
      { id: 'c', kind: 'article', title: 'No date', link: '/c/', pubDate: '' },
    ],
  });
  assert.deepEqual(feed.items.map((i) => i.guid), ['b', 'a']);
  assert.equal(feed.items[1].link, 'https://creator.test/writing/old/');
  assert.equal(feed.items[1].title, 'Old');
  assert.equal(feed.items[1].summary, 'two lines');
  assert.equal(feed.items[1].imageUrl, null, 'Instagram refuses a PNG, so none is offered');
  assert.equal(feed.items[0].imageUrl, 'https://i.ytimg.com/vi/b/maxresdefault.jpg');
});

test('a Substack picture becomes a JPEG at a size every platform accepts', () => {
  const original = 'https://substack-post-media.s3.amazonaws.com/public/images/abc.png';
  const nested = `https://substackcdn.com/image/fetch/$s_!x!,f_auto/${encodeURIComponent(original)}`;
  for (const url of [original, nested]) {
    assert.match(jpegRendition(url), /w_1200,h_675,c_fill,f_jpg/);
    assert.ok(jpegRendition(url).endsWith(encodeURIComponent(original)));
  }
  assert.equal(jpegRendition('http://img.test/a.jpg'), null);
  assert.equal(jpegRendition(undefined), null);
});

test('the Worker refuses a request that is unsigned, stale, altered, or signed when no secret is set', async () => {
  const secret = 'a-test-only-secret';
  const body = '{"inspect":true}';
  const request = (headers) => new Request('https://w.test/blast', { method: 'POST', headers, body });
  const signed = await signAutomationRequest(secret, body);
  assert.equal(await verifyAutomationRequest(request(signed), body, secret), true);
  assert.equal(await verifyAutomationRequest(request(signed), '{}', secret), false);
  assert.equal(await verifyAutomationRequest(request(signed), body, undefined), false);
  assert.equal(await verifyAutomationRequest(request(await signAutomationRequest(secret, body, Date.now() - 600000)), body, secret), false);

  const { handler } = createSocialWorker({ templates: JSON.parse(fs.readFileSync(path.join(folders[0], 'templates.json'), 'utf8')) });
  assert.equal((await handler.fetch(request({}), { AUTOMATION_SECRET: secret })).status, 403);
  assert.equal((await handler.fetch(new Request('https://w.test/'), {})).status, 404);
});

test('each site keeps its own state: the Worker runs with its own templates and storage', async () => {
  const templates = JSON.parse(fs.readFileSync(path.join(folders[0], 'templates.json'), 'utf8'));
  const { BlastState } = createSocialWorker({ templates });
  const map = new Map();
  const storage = { get: async (k) => map.get(k), put: async (k, v) => { map.set(k, v); }, delete: async (k) => { map.delete(k); } };
  const feed = { items: [{ guid: 'a', kind: 'article', title: 'A', link: 'https://creator.test/a', pubDate: new Date().toISOString(), categories: ['Article'] }] };
  const env = { SITE_URL: 'https://creator.test', LIVE_PLATFORMS: '', SITE: { fetch: async () => Response.json(feed) } };
  const run = async () => (await new BlastState({ storage }, env).fetch(new Request('https://x.internal/run', { method: 'POST', body: '{}' }))).json();
  assert.equal((await run()).action, 'seeded');
  feed.items.push({ guid: 'b', kind: 'video', title: 'B', link: 'https://creator.test/b', pubDate: new Date().toISOString(), categories: ['Video'] });
  const second = await run();
  assert.equal(second.action, 'processed');
  assert.ok(Object.values(second.entries[0].results).every((r) => ['previewed', 'drafted'].includes(r.status)));
  assert.match(second.reportError, /not configured/, 'no email keys yet: the report waits');
  assert.equal(map.get('outbox').length, 1);
  assert.equal((await run()).action, 'nothing-new');
});
