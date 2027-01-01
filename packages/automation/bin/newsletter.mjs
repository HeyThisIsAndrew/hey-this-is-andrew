#!/usr/bin/env node
/**
 * pnpm newsletter <command> [site]
 *
 *   status        <site>                 config, Kit readiness, and required secrets
 *   preview       <site> [--out <file>]  offline dry run against built dist/dispatch.json
 *   draft         <site> [--execute] [--test-failure]
 *                                        call the deployed newsletter Worker (needs AUTOMATION_SECRET)
 *   note          <site> "<text>"        save or clear ("") the next issue's editor note
 *   feature       <site> "<pick>"        save or clear ("") the next issue's FEATURED story
 *   publish-date  <site> <YYYY-MM-DD>    save or clear ("") the planned publish day
 *   kit-templates                        list Kit email template IDs (needs KIT_API_KEY)
 *   kit-forms                            list active Kit form IDs (needs KIT_API_KEY)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { signAutomationRequest } from '../src/auth.mjs';
import { listKitForms, listKitTemplates, planDraft, validateKitFeed } from '../src/newsletter.mjs';
import { renderNewsletterPreviewDocument } from '../src/newsletter-boxes.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const [command, ...args] = process.argv.slice(2);

function fail(message) {
  console.error(message);
  process.exit(1);
}

function usage() {
  const source = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8');
  fail(source.slice(source.indexOf('/**') + 4, source.indexOf(' */')).replace(/^ \* ?/gm, ''));
}

export function readJsonc(file) {
  const text = fs.readFileSync(file, 'utf8')
    .replace(/"(?:[^"\\]|\\.)*"|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m) => (m.startsWith('"') ? m : ''))
    .replace(/,(\s*[}\]])/g, '$1');
  return JSON.parse(text);
}

function loadSite(name) {
  if (!name || !/^[a-z0-9][a-z0-9-]*$/.test(name)) usage();
  const siteDir = name === 'site-starter'
    ? path.join(ROOT, 'templates', 'site-starter')
    : path.join(ROOT, 'sites', name);
  const configFile = path.join(siteDir, 'automation', 'newsletter-wrangler.jsonc');
  if (!fs.existsSync(configFile)) {
    fail(`${name} has no automation/newsletter-wrangler.jsonc. New sites get one from "pnpm new-site".`);
  }
  return { siteDir, config: readJsonc(configFile) };
}

async function callWorker(config, name, payload) {
  if (!process.env.AUTOMATION_SECRET) {
    fail(`Set AUTOMATION_SECRET first (the same value the ${name} newsletter Worker has).`);
  }
  const origin = process.env.NEWSLETTER_WORKER_URL
    || `https://${config.name}.${new URL(config.vars.SITE_URL).hostname.split('.').slice(1).join('.')}`;
  const body = JSON.stringify(payload);
  const response = await fetch(`${origin}/draft`, {
    method: 'POST',
    headers: await signAutomationRequest(process.env.AUTOMATION_SECRET, body),
    body,
    signal: AbortSignal.timeout(120000),
  });
  const text = await response.text();
  if (!response.ok) fail(`${origin} answered HTTP ${response.status}: ${text.slice(0, 300)}`);
  return JSON.parse(text);
}

if (command === 'status') {
  const { config } = loadSite(args[0]);
  const v = config.vars;
  console.log(`${v.NEWSLETTER_NAME || v.BRAND_NAME} (${config.name})\n`);
  console.log(`  Site URL              ${v.SITE_URL}`);
  console.log(`  Create drafts         ${v.CREATE_DRAFTS === 'true' ? 'ENABLED (drafts only, manual send)' : 'DRY RUN (off)'}`);
  console.log(`  Kit template ID       ${v.KIT_EMAIL_TEMPLATE_ID || '(unset)'}`);
  console.log(`  Layout                ${v.LAYOUT || 'classic'}`);
  console.log(`  Topics                ${v.NEWSLETTER_TOPICS || '(none)'}`);
  console.log(`  Personalize           ${v.PERSONALIZE || 'false'}`);
  console.log(`  Topics field          ${v.KIT_TOPICS_FIELD || '(none)'}`);
  console.log(`  Alert email           ${v.ALERT_EMAIL || '(unset)'}`);
  console.log(`  Alert from            ${v.ALERT_FROM || '(unset)'}`);
  console.log(`  Cron                  ${config.triggers?.crons?.join(', ') || '(none)'}`);
  console.log('\n  Required secrets (GitHub env newsletter-<site>): AUTOMATION_SECRET, RESEND_API_KEY, KIT_API_KEY');
} else if (command === 'preview') {
  const { siteDir, config } = loadSite(args[0]);
  const clientFeed = path.join(siteDir, 'dist', 'client', 'dispatch.json');
  const feedPath = fs.existsSync(clientFeed) ? clientFeed : path.join(siteDir, 'dist', 'dispatch.json');
  if (!fs.existsSync(feedPath)) fail(`Missing ${path.relative(ROOT, feedPath)}. Build ${args[0]} first.`);
  const feed = validateKitFeed(JSON.parse(fs.readFileSync(feedPath, 'utf8')));
  let plan = planDraft(feed, null, config.vars, Date.now());
  let windowNote = '';
  if (!plan) {
    plan = planDraft(feed, null, { ...config.vars, FIRST_WINDOW_DAYS: '3650' }, Date.now());
    windowNote = ' (expanded window: no items in the last ' + (config.vars.FIRST_WINDOW_DAYS || '7') + ' days)';
  }
  if (!plan) fail(`${path.relative(ROOT, feedPath)} has no items to preview.`);
  console.log(`${config.vars.NEWSLETTER_NAME} offline preview${windowNote}`);
  console.log(`Issue:   ${plan.issueMarker}`);
  console.log(`Layout:  ${plan.layout}`);
  console.log(`Subject: ${plan.subject}`);
  console.log(`Preview: ${plan.previewText || '(none)'}`);
  console.log(`\nStories (${plan.stories.length}):`);
  for (const [i, s] of plan.stories.entries()) console.log(`  ${i === 0 ? 'FEATURED:' : '-'} ${s.title} (${s.guid})`);
  if (plan.also.length) {
    console.log(`\nAlso this week (${plan.also.length}):`);
    for (const a of plan.also) console.log(`  - ${a.item.title} (${a.reason} as "${a.sameAs.title}")`);
  }
  if (plan.missing.length) {
    console.log('\nMissing copy checklist:');
    for (const m of plan.missing) console.log(`  - ${m.title}: ${m.field}`);
  }
  const outIdx = args.indexOf('--out');
  if (outIdx > 0 && args[outIdx + 1]) {
    const outPath = path.resolve(args[outIdx + 1]);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    const html = renderNewsletterPreviewDocument(plan, {
      brandName: config.vars.BRAND_NAME || feed.title,
      newsletterName: config.vars.NEWSLETTER_NAME || `${feed.title} Dispatch`,
      siteUrl: config.vars.SITE_URL || feed.home,
    });
    fs.writeFileSync(outPath, html);
    console.log(`\nWrote HTML preview to ${outPath}`);
  }
} else if (command === 'draft') {
  const { config } = loadSite(args[0]);
  const execute = args.includes('--execute');
  const forceFailure = args.includes('--test-failure');
  const result = await callWorker(config, args[0], { dryRun: !execute, forceFailure });
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) process.exitCode = 1;
} else if (command === 'note') {
  const { config } = loadSite(args[0]);
  const result = await callWorker(config, args[0], { setNote: args[1] ?? '' });
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) process.exitCode = 1;
} else if (command === 'feature') {
  const { config } = loadSite(args[0]);
  const result = await callWorker(config, args[0], { setFeatured: args[1] ?? '' });
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) process.exitCode = 1;
} else if (command === 'publish-date') {
  const { config } = loadSite(args[0]);
  const result = await callWorker(config, args[0], { setPublishDate: args[1] ?? '' });
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) process.exitCode = 1;
} else if (command === 'kit-templates') {
  if (!process.env.KIT_API_KEY) fail('Set KIT_API_KEY first.');
  const templates = await listKitTemplates({ KIT_API_KEY: process.env.KIT_API_KEY });
  for (const t of templates) console.log(`  ${String(t.id).padEnd(10)} ${t.name}${t.is_default ? ' (default)' : ''}`);
} else if (command === 'kit-forms') {
  if (!process.env.KIT_API_KEY) fail('Set KIT_API_KEY first.');
  const forms = await listKitForms({ KIT_API_KEY: process.env.KIT_API_KEY });
  for (const f of forms) console.log(`  ${String(f.id).padEnd(10)} ${f.name} (${f.type ?? 'form'})`);
} else {
  usage();
}
