#!/usr/bin/env node
/**
 * pnpm social <command> <site>
 *
 *   status    <site>                    what is on, which keys each account needs, how much wording is approved
 *   check     <site> [--live]           verify account identities without publishing (all by default)
 *   templates <site> [--type video]     every post template, filled in with a sample story
 *   simulate  <site>                    dry-run the built dist/dispatch.json offline (no network, no secrets)
 *   approve   <site> <id,id,...>        allow templates to be used in real posts
 *   unapprove <site> <id,id,...>
 *   review-instagram <site> <guid> [auto|3:4|4:3] [videoId]   inspect hosted card and approved wording
 *   approve-instagram <site> <guid> <revision> [auto|3:4|4:3] [videoId]   PUBLISH that review when enabled
 *   channels                            the channels on a Buffer account (needs BUFFER_API_KEY)
 *   preview   <site>                    ask the running Worker what it would post now (needs AUTOMATION_SECRET)
 *   run       <site>                    run the Worker now instead of waiting for its schedule
 *   repost    <site> <guid>             re-queue one story on live platforms (never re-posts what went up)
 *
 * No command here switches a platform on. That is LIVE_PLATFORMS in
 * sites/<site>/automation/wrangler.jsonc, changed by the owner.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkAccounts } from '../src/accounts.mjs';
import { LIVE_PLATFORMS, ALL_PLATFORMS, itemVariables, renderTemplate, validateTemplates } from '../src/copy-engine.mjs';
import { BUFFER_API, PLATFORM_SECRETS } from '../src/platforms.mjs';
import { livePlatforms, runBlast } from '../src/blast.mjs';
import { serializeTemplates, setApproved, templateProblems } from '../src/templates.mjs';
import { signAutomationRequest } from '../src/auth.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const [command, site, ...rest] = process.argv.slice(2);

function fail(message) {
  console.error(message);
  process.exit(1);
}

function usage() {
  const source = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8');
  fail(source.slice(source.indexOf('/**') + 4, source.indexOf(' */')).replace(/^ \* ?/gm, ''));
}

/** wrangler.jsonc without its comments. Only whole-line and trailing comments are used in ours. */
export function readJsonc(file) {
  const text = fs.readFileSync(file, 'utf8')
    .replace(/"(?:[^"\\]|\\.)*"|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m) => (m.startsWith('"') ? m : ''))
    .replace(/,(\s*[}\]])/g, '$1');
  return JSON.parse(text);
}

function load(name) {
  if (!name || !/^[a-z0-9][a-z0-9-]*$/.test(name)) usage();
  const siteDir = name === 'site-starter'
    ? path.join(ROOT, 'templates', 'site-starter')
    : path.join(ROOT, 'sites', name);
  const dir = path.join(siteDir, 'automation');
  if (!fs.existsSync(path.join(dir, 'wrangler.jsonc'))) fail(`${name} has no automation folder. New sites get one from "pnpm new-site".`);
  const templatesFile = path.join(dir, 'templates.json');
  return {
    siteDir,
    config: readJsonc(path.join(dir, 'wrangler.jsonc')),
    templatesFile,
    templates: validateTemplates(JSON.parse(fs.readFileSync(templatesFile, 'utf8'))),
  };
}

async function buffer(query) {
  if (!process.env.BUFFER_API_KEY) fail('Set BUFFER_API_KEY first (Buffer: Settings, then API).');
  const response = await fetch(BUFFER_API, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.BUFFER_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || body?.errors?.length) fail(`Buffer answered HTTP ${response.status}: ${JSON.stringify(body?.errors ?? null)}`);
  return body.data;
}

async function callWorker(config, name, payload, endpoint = 'blast') {
  if (!process.env.AUTOMATION_SECRET) fail(`Set AUTOMATION_SECRET first (the same value the ${name} Worker has).`);
  const origin = process.env.SOCIAL_WORKER_URL || `https://${config.name}.${new URL(config.vars.SITE_URL).hostname.split('.').slice(1).join('.')}`;
  const body = JSON.stringify(payload);
  const response = await fetch(`${origin}/${endpoint}`, { redirect: 'error', method: 'POST', headers: await signAutomationRequest(process.env.AUTOMATION_SECRET, body), body });
  const text = await response.text();
  if (!response.ok) fail(`${origin} answered HTTP ${response.status}: ${text.slice(0, 300)}`);
  return JSON.parse(text);
}

if (command === 'status') {
  const { config, templates } = load(site);
  const live = livePlatforms(config.vars);
  console.log(`${config.vars.BRAND_NAME} (${config.name})\n`);
  for (const platform of ALL_PLATFORMS) {
    const keys = PLATFORM_SECRETS[platform] ?? [];
    const missingIds = keys.filter((key) => key.endsWith('_CHANNEL_ID') && !config.vars[key]);
    const secrets = keys.filter((key) => !key.endsWith('_CHANNEL_ID'));
    const state = platform === 'youtube' ? 'draft only' : live.has(platform) ? 'LIVE' : 'off';
    console.log(`  ${platform.padEnd(10)} ${state.padEnd(11)}${secrets.length ? `keys: ${secrets.join(', ')}` : 'no posting API'}${missingIds.length ? `; fill in ${missingIds.join(', ')}` : ''}`);
  }
  console.log('');
  for (const [type, list] of Object.entries(templates.templates)) {
    console.log(`  ${type}: ${list.filter((t) => t.approved === true).length} of ${list.length} templates approved`);
  }
  for (const problem of templateProblems(templates)) console.log(`  problem: ${problem}`);
} else if (command === 'check') {
  const { config } = load(site);
  const env = { ...process.env, ...config.vars };
  if (site === 'hey-this-is-andrew' && !env.IG_ACCESS_TOKEN && !env.IG_USER_ID) {
    env.IG_USER_ID = env.HEY_INSTAGRAM_USER_ID;
    env.IG_ACCESS_TOKEN = env.HEY_INSTAGRAM_ACCESS_TOKEN;
  }
  const platforms = rest.includes('--live') ? livePlatforms(config.vars) : LIVE_PLATFORMS;
  for (const result of await checkAccounts(platforms, env)) {
    console.log(`${result.platform}: ${result.message}`);
    if (!result.ok) process.exitCode = 1;
  }
} else if (command === 'templates') {
  const { config, templates } = load(site);
  const only = rest[rest.indexOf('--type') + 1];
  for (const [type, list] of Object.entries(templates.templates)) {
    if (rest.includes('--type') && type !== only) continue;
    const vars = itemVariables({
      title: 'A sample title', summary: 'One plain sentence that says what it is about.',
      link: new URL('/sample/', config.vars.SITE_URL).href, categories: [type, 'Sample'],
    });
    console.log(`\n=== ${type}`);
    for (const template of list) {
      const platforms = template.platforms ?? ALL_PLATFORMS;
      const text = platforms.map((platform) => renderTemplate(template, vars, platform)).find(Boolean);
      console.log(`\n[${template.approved === true ? 'approved' : 'draft'}] ${template.id}${template.platforms ? ` (only ${template.platforms.join(', ')})` : ''}`);
      console.log((text ?? '(does not fit any platform)').replace(/^/gm, '    '));
    }
  }
} else if (command === 'approve' || command === 'unapprove') {
  const { templates, templatesFile } = load(site);
  if (!rest[0]) usage();
  const changed = setApproved(templates, rest[0].split(',').map((id) => id.trim()).filter(Boolean), { approved: command === 'approve' });
  fs.writeFileSync(templatesFile, serializeTemplates(templates));
  console.log(changed.length ? `${command === 'approve' ? 'Approved' : 'Unapproved'}: ${changed.join(', ')}` : 'Nothing changed.');
} else if (command === 'review-instagram' || command === 'approve-instagram') {
  const { config } = load(site);
  const guid = rest.shift();
  const revision = command === 'approve-instagram' ? rest.shift() : undefined;
  const [ratio = 'auto', video] = rest;
  if (site !== 'hey-this-is-andrew' || !guid || rest.length > 2 || !['auto','3:4','4:3'].includes(ratio) ||
      (command === 'approve-instagram' && !/^[a-f0-9]{64}$/.test(revision))) usage();
  if (config.vars.AUTOMATION_ENABLED !== 'true') fail('Personal automation is paused.');
  const result = await callWorker(config, site, { action: command, guid, revision, ratio, video }, 'instagram');
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) process.exitCode = 1;
} else if (command === 'channels') {
  const { account } = await buffer('query { account { organizations { id name } } }');
  for (const org of account?.organizations ?? []) {
    const { channels } = await buffer(`query { channels(input: { organizationId: ${JSON.stringify(org.id)} }) { id name displayName service } }`);
    console.log(org.name ?? org.id);
    for (const channel of channels ?? []) console.log(`  ${channel.service.padEnd(12)} ${channel.id}  ${channel.displayName || channel.name}`);
  }
} else if (command === 'simulate') {
  const { siteDir, config, templates } = load(site);
  const clientFeed = path.join(siteDir, 'dist', 'client', 'dispatch.json');
  const feedPath = fs.existsSync(clientFeed) ? clientFeed : path.join(siteDir, 'dist', 'dispatch.json');
  if (!fs.existsSync(feedPath)) fail(`Missing ${path.relative(ROOT, feedPath)}. Build ${site} first.`);
  const feed = JSON.parse(fs.readFileSync(feedPath, 'utf8'));
  const sample = [];
  const seenTypes = new Set();
  for (const item of feed.items) {
    const key = `${item.kind}:${item.categories?.[0] ?? ''}`;
    if (seenTypes.has(key)) continue;
    seenTypes.add(key);
    sample.push(item);
    if (sample.length >= 3) break;
  }
  if (!sample.length) fail(`${path.relative(ROOT, feedPath)} has no items to simulate.`);
  const memory = new Map();
  const denied = () => { throw new Error('No network in simulate mode'); };
  const exec = (items) => runBlast({
    env: { SITE_URL: feed.home || config.vars.SITE_URL, LIVE_PLATFORMS: '' },
    templates,
    store: { get: (k) => memory.get(k), put: (k, v) => memory.set(k, v), delete: (k) => memory.delete(k) },
    fetchFeed: async () => ({ ...feed, items }),
    fetchImpl: denied,
    getImage: denied,
    publishers: new Proxy({}, { get: denied }),
  });
  const baseline = await exec(feed.items.filter((item) => !sample.includes(item)));
  if (baseline.action !== 'seeded') fail(`Expected seeded baseline, got ${baseline.action}`);
  const simulated = feed.items.map((item) => (sample.includes(item) ? { ...item, pubDate: new Date().toISOString() } : item));
  const result = await exec(simulated);
  console.log(`${config.vars.BRAND_NAME} offline social simulation (${feed.items.length} feed items, ${sample.length} simulated releases)\n`);
  for (const { item, type, results } of result.entries) {
    console.log(`## ${item.title} [${type}]`);
    for (const platform of ALL_PLATFORMS) {
      const r = results[platform];
      console.log(`  [${platform}] (${r.status}${r.templateId ? ` / ${r.templateId}` : ''}) ${String(r.text ?? r.reason ?? '').replace(/\n/g, '\n    ')}`);
    }
    console.log('');
  }
  const repeat = await exec(simulated);
  if (repeat.action !== 'nothing-new') fail(`Expected nothing-new on repeat, got ${repeat.action}`);
  console.log(`Verified ${sample.length} simulated releases across ${ALL_PLATFORMS.length} destinations. Repeat run: nothing-new.`);
} else if (command === 'repost') {
  if (!rest[0]) usage();
  const { config } = load(site);
  const result = await callWorker(config, site, { repost: rest[0] });
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) process.exitCode = 1;
} else if (command === 'preview' || command === 'run') {
  const { config } = load(site);
  const result = await callWorker(config, site, command === 'preview' ? { inspect: true } : {});
  console.log(result.report?.text ?? JSON.stringify({
    ok: result.ok,
    action: result.action,
    problems: result.problems ?? 0,
    ...(Array.isArray(result.summary) && result.summary.length ? { summary: result.summary } : {}),
    error: result.error,
    reportError: result.reportError,
  }, null, 2));
  if (!result.ok) process.exitCode = 1;
} else {
  usage();
}
