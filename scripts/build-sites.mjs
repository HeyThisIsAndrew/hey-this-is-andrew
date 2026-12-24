#!/usr/bin/env node
/**
 * pnpm build:sites [name...]
 *
 * Builds every site as it is served in production, at the root of its own
 * address, ready for `pnpm test:sites`. (`pnpm build` builds hey-this-is-andrew
 * for GitHub Pages, under a folder, and includes the old HQ copy.)
 */
import { spawnSync } from 'node:child_process';
import { ROOT, SITES } from '../e2e-sites/helpers/sites.mjs';
import { pnpmCommand } from './pnpm-command.mjs';

const only = process.argv.slice(2);
const names = SITES.map((site) => site.name).filter((name) => !only.length || only.includes(name));
const [bin, args] = pnpmCommand();
const { status } = spawnSync(bin, [...args, '--parallel', ...names.flatMap((name) => ['--filter', name]), 'build'], {
  cwd: ROOT,
  stdio: 'inherit',
  env: { ...process.env, BASE_PATH: '/', ASTRO_TELEMETRY_DISABLED: '1' },
});
process.exit(status ?? 1);
