/**
 * Every site in this repo, found by itself: a folder under sites/ or
 * templates/ that deploys (a "cloudflare" block in its package.json), so a
 * new site is tested the day it is created. BE Unconventional HQ is not one:
 * its copy here is out of date, and it has its own repository (AGENTS.md).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const PORT = Number(process.env.SITES_PORT || 4400);

export const SITES = ['sites', 'templates'].flatMap((group) =>
  fs.readdirSync(path.join(ROOT, group), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(ROOT, group, entry.name, 'package.json')))
    .map((entry) => ({ name: entry.name, dir: path.join(ROOT, group, entry.name) }))
    .filter(({ dir }) => JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).cloudflare),
);

/** Each site gets its own address, so each has its own cookies and storage. */
export const address = (site, page = '') => `http://${site}.localhost:${PORT}/${page}`;

/** The same site with TEST_TRACKERS in place of its own list, for consent.spec.ts. */
export const trackedAddress = (site, page = '') => `http://${site}.tracked.localhost:${PORT}/${page}`;
export const TEST_TRACKERS = [
  {
    id: 'gtm-test', name: 'Google Tag Manager', purpose: 'Test',
    load: { kind: 'gtm', container: 'GTM-TEST' },
    hosts: ['www.googletagmanager.com', 'www.google-analytics.com', 'connect.facebook.net'],
    cookies: ['_ga', '_ga_*', '_fbp'], storage: ['_test_*'],
  },
  { id: 'extra', name: 'One plain script', purpose: 'Test', load: { kind: 'script', src: 'https://static.tracker.test/t.js' }, hosts: ['static.tracker.test'], cookies: ['_extra'] },
];

const walk = (dir, prefix = '') => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (
  entry.isDirectory() ? walk(path.join(dir, entry.name), `${prefix}${entry.name}/`)
    : entry.name.endsWith('.html') ? [`${prefix}${entry.name}`] : []));

/** Every built page a visitor can land on: not the redirects. */
export function pagesOf(site) {
  const dist = path.join(site.dir, 'dist');
  if (!fs.existsSync(dist)) throw new Error(`${site.name} is not built. Run "pnpm build:sites" first.`);
  return walk(dist)
    .filter((file) => {
      const html = fs.readFileSync(path.join(dist, file), 'utf8');
      // A redirect, or a fragment another page fetches (Venom Lab's record templates).
      return !/http-equiv="?refresh/i.test(html) && !html.includes('data-view-library-source');
    })
    .map((file) => file.replace(/(^|\/)index\.html$/, '$1'));
}
