#!/usr/bin/env node
/**
 * pnpm social <command> <site>
 *
 *   status    <site>                    what is on, which keys each account needs, how much wording is approved
 *   templates <site> [--type video]     every post template, filled in with a sample story
 *   approve   <site> <id,id,...>        allow templates to be used in real posts
 *   unapprove <site> <id,id,...>
 *   channels                            the channels on a Buffer account (needs BUFFER_API_KEY)
 *   preview   <site>                    ask the running Worker what it would post now (needs AUTOMATION_SECRET)
 *   run       <site>                    run the Worker now instead of waiting for its schedule
 *
 * No command here switches a platform on. That is LIVE_PLATFORMS in
 * sites/<site>/automation/wrangler.jsonc, changed by the owner.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL_PLATFORMS, itemVariables, renderTemplate, validateTemplates } from '../src/copy-engine.mjs';
import { BUFFER_API, PLATFORM_SECRETS } from '../src/platforms.mjs';
import { livePlatforms } from '../src/blast.mjs';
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
  const dir = path.join(ROOT, 'sites', name, 'automation');
  if (!fs.existsSync(path.join(dir, 'wrangler.jsonc'))) fail(`sites/${name} has no automation folder. New sites get one from "pnpm new-site".`);
  const templatesFile = path.join(dir, 'templates.json');
  return {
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

async function callWorker(config, name, payload) {
  if (!process.env.AUTOMATION_SECRET) fail(`Set AUTOMATION_SECRET first (the same value the ${name} Worker has).`);
  const origin = process.env.SOCIAL_WORKER_URL || `https://${config.name}.${new URL(config.vars.SITE_URL).hostname.split('.').slice(1).join('.')}`;
  const body = JSON.stringify(payload);
  const response = await fetch(`${origin}/blast`, { method: 'POST', headers: await signAutomationRequest(process.env.AUTOMATION_SECRET, body), body });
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
} else if (command === 'channels') {
  const { account } = await buffer('query { account { organizations { id name } } }');
  for (const org of account?.organizations ?? []) {
    const { channels } = await buffer(`query { channels(input: { organizationId: ${JSON.stringify(org.id)} }) { id name displayName service } }`);
    console.log(org.name ?? org.id);
    for (const channel of channels ?? []) console.log(`  ${channel.service.padEnd(12)} ${channel.id}  ${channel.displayName || channel.name}`);
  }
} else if (command === 'preview' || command === 'run') {
  const { config } = load(site);
  const result = await callWorker(config, site, command === 'preview' ? { inspect: true } : {});
  console.log(result.report?.text ?? JSON.stringify(result, null, 2));
  if (!result.ok) process.exitCode = 1;
} else {
  usage();
}
