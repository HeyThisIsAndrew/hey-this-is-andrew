#!/usr/bin/env node
/**
 * scripts/refresh-instagram-token.mjs: keep the Instagram tokens alive.
 *
 *   pnpm run refresh:token          (or the bi-weekly refresh-token.yml workflow)
 *
 * A long-lived Instagram token expires 60 days after it was issued or last
 * refreshed. Refreshing bi-weekly keeps tokens valid with retry headroom.
 *
 * Accounts (each token is a repository secret, never a file):
 *   CCC_INSTAGRAM_ACCESS_TOKEN  Capture Create Caffeinate. Required: the
 *                               "Shot on the Job" photos are synced with it.
 *   STM_INSTAGRAM_ACCESS_TOKEN  Sip the Magic. Optional: skipped until set.
 *   HEY_INSTAGRAM_ACCESS_TOKEN  Hey_ThisIsAndrew. Optional: refreshed when set.
 *
 * Nothing is written to disk and no part of a token is printed: a refreshed
 * token is not a registered secret, so GitHub would not mask it in the log.
 * If Meta ever hands back a DIFFERENT token string, the stored secret is no
 * longer the one being kept alive, so the run fails and says which secret to
 * replace.
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export const ACCOUNTS = Object.freeze([
  { env: 'CCC_INSTAGRAM_ACCESS_TOKEN', name: 'Capture Create Caffeinate', required: true },
  { env: 'STM_INSTAGRAM_ACCESS_TOKEN', name: 'Sip the Magic', required: false },
  { env: 'HEY_INSTAGRAM_ACCESS_TOKEN', name: 'Hey_ThisIsAndrew', required: false },
]);

export async function refreshAccount(
  { env, name, required },
  { envSource = process.env, fetchImpl = fetch, log = console.log, logError = console.error } = {},
) {
  const token = (envSource[env] || '').trim();
  if (!token) {
    if (required) {
      logError(`::error::${env} is not set. Add it under Settings > Secrets and variables > Actions.`);
      return { ok: false, skipped: false, env };
    }
    log(`- ${name}: ${env} not set, skipped.`);
    return { ok: true, skipped: true, env };
  }

  const url = `https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(token)}`;
  try {
    const res = await fetchImpl(url);
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.access_token) {
      const reason = data?.error?.message || `HTTP ${res.status}`;
      logError(`::error::${name}: refresh failed (${reason}). Generate a new long-lived token and replace the ${env} secret.`);
      return { ok: false, skipped: false, env };
    }
    const days = Math.round((data.expires_in || 5184000) / 86400);
    const expires = new Date(Date.now() + (data.expires_in || 5184000) * 1000).toISOString().slice(0, 10);
    if (data.access_token !== token) {
      logError(`::error::${name}: Meta returned a new token string, so the ${env} secret is now stale. Generate a new long-lived token and replace the secret.`);
      return { ok: false, skipped: false, env };
    }
    log(`- ${name}: refreshed, valid ~${days} days (until ${expires}).`);
    return { ok: true, skipped: false, env, days, expires };
  } catch (err) {
    logError(`::error::${name}: network error during refresh (${err.message}).`);
    return { ok: false, skipped: false, env };
  }
}

async function main() {
  let ok = true;
  for (const account of ACCOUNTS) {
    const result = await refreshAccount(account);
    ok = result.ok && ok;
  }
  process.exit(ok ? 0 : 1);
}

const isDirectRun =
  Boolean(process.argv[1]) &&
  fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
if (isDirectRun) {
  main();
}
