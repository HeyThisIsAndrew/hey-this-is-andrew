/**
 * A site's social distribution Worker, as a factory. The site's own entry
 * (sites/<site>/automation/worker.mjs) passes in its templates:
 *
 *   import { createSocialWorker } from '@andrew/automation/worker';
 *   import templates from './templates.json';
 *   const { handler, BlastState } = createSocialWorker({ templates });
 *   export { BlastState };
 *   export default handler;
 *
 *   cron            runs a blast, and refreshes long-lived Meta tokens
 *   POST /blast     the same run on demand, signed with AUTOMATION_SECRET
 *                   (auth.mjs). Body {"inspect":true} returns the would-be
 *                   report as JSON and changes nothing.
 *
 * Every run goes through ONE Durable Object, which runs them one at a time:
 * that is what makes "one story, one post per platform" hold when the cron
 * and a trigger fire together (see blast.mjs). Each site has its own Worker,
 * so its own state, its own accounts and its own keys.
 */
import { verifyAutomationRequest } from './auth.mjs';
import { runAndReport, digest, livePlatforms } from './blast.mjs';
import { PUBLISHERS, refreshMetaToken, scrub } from './platforms.mjs';
import { sendEmail } from './report.mjs';
import { validateTemplates } from './copy-engine.mjs';

const OBJECT_NAME = 'social-blast-v1';
const REFRESH_EVERY_MS = 24 * 3600 * 1000;
/** A broken feed is reported at most this often, not every fifteen minutes. */
const FATAL_ALERT_EVERY_MS = 6 * 3600 * 1000;

function siteFetch(env, url) {
  // The service binding reaches the site's Worker directly: bot protection on
  // a custom domain refuses datacenter addresses, and a Worker cannot fetch
  // another workers.dev address on the same account.
  const sameSite = env.SITE_URL && new URL(url).origin === new URL(env.SITE_URL).origin;
  // Local test mode: FEED_ORIGIN points the site's URLs at a local copy
  // (`astro preview`), e.g. `wrangler dev --var FEED_ORIGIN:http://localhost:4321`.
  // Never set in wrangler.jsonc.
  if (sameSite && env.FEED_ORIGIN) {
    const local = new URL(url);
    return fetch(new URL(local.pathname + local.search, env.FEED_ORIGIN));
  }
  return sameSite && env.SITE ? env.SITE.fetch(new Request(url)) : fetch(url);
}

const handler = {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/blast' || request.method !== 'POST') return new Response('Not found', { status: 404 });
    const body = await request.text();
    if (body.length > 1024 || !await verifyAutomationRequest(request, body, env.AUTOMATION_SECRET)) {
      return new Response('Invalid authentication', { status: 403 });
    }
    let options;
    try { options = JSON.parse(body || '{}'); } catch { return new Response('Invalid JSON', { status: 400 }); }
    if (options?.action || !options) return new Response('Invalid blast', { status: 400 });
    return stub(env).fetch(new Request('https://social-blast.internal/run', {
      method: 'POST', body: JSON.stringify({
        inspect: options.inspect === true, source: 'trigger',
        ...(typeof options.repost === 'string' && options.repost ? { repost: options.repost } : {}),
      }),
    }));
  },

  async scheduled(_event, env) {
    const response = await stub(env).fetch(new Request('https://social-blast.internal/run', {
      method: 'POST', body: JSON.stringify({ source: 'cron', refreshTokens: true }),
    }));
    const result = await response.json();
    console.log('[social-blast]', JSON.stringify({
      action: result.action,
      problems: result.problems ?? 0,
      ...(Array.isArray(result.summary) && result.summary.length ? { summary: result.summary } : {}),
      error: result.error,
    }));
    if (!result.ok) throw new Error(result.error);
  },
};

export { stub as socialState };
function stub(env) {
  return env.BLAST_STATE.get(env.BLAST_STATE.idFromName(OBJECT_NAME));
}

class BlastEngine {
  templates = null;

  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.queue = Promise.resolve();
  }

  async fetch(request) {
    if (new URL(request.url).pathname !== '/run') return new Response('Not found', { status: 404 });
    const options = await request.json().catch(() => ({}));
    // One run at a time, whatever triggered it.
    const run = this.queue.then(() => this.run(options));
    this.queue = run.catch(() => {});
    return Response.json(await run);
  }

  async run({ inspect = false, refreshTokens = false, repost = null } = {}) {
    const env = this.env;
    const store = this.state.storage;
    // Local test mode without a Resend key prints the report instead.
    const send = env.FEED_ORIGIN && !env.RESEND_API_KEY
      ? async (report) => console.log(`[social-blast] EMAIL (local, not sent): ${report.subject}\n${report.text}`)
      : (report) => sendEmail(env, report);
    try {
      const tokens = await this.metaTokens(refreshTokens && !inspect, send);
      const credentials = { ...env, ...tokens, __extraSecrets: Object.values(tokens) };
      const result = await runAndReport({
        store, env: credentials, templates: this.templates, send, inspect, repost,
        publishers: PUBLISHERS,
        fetchImpl: (url, init) => fetch(url, init),
        fetchFeed: async () => {
          const response = await siteFetch(env, new URL('/dispatch.json', env.SITE_URL).toString());
          if (!response.ok) throw new Error(`dispatch.json answered HTTP ${response.status}`);
          return this.selectFeed(await response.json(), env.SITE_URL);
        },
        getImage: async (url) => {
          const response = await siteFetch(env, url);
          if (!response.ok) return null;
          return { bytes: await response.arrayBuffer(), type: response.headers.get('Content-Type') || 'image/jpeg' };
        },
      });
      return { ok: true, ...result };
    } catch (error) {
      const message = scrub(error?.message ?? error, env);
      if (!inspect) await this.alertFatal(message, send);
      return { ok: false, error: message };
    }
  }

  // A redeploy with the same initial secret keeps the rotated token. A
  // replacement secret resets the clock. Never refresh a Facebook Page token.
  async metaTokens(refresh, send) {
    const tokens = {};
    const accounts = [['threads', 'THREADS_ACCESS_TOKEN', 'THREADS_USER_ID']];
    if (this.env.IG_GRAPH_HOST === 'graph.instagram.com') {
      accounts.push(['instagram', 'IG_ACCESS_TOKEN', 'IG_USER_ID']);
    }
    for (const [platform, key, user] of accounts) {
      const initial = this.env[key];
      if (!initial || !this.env[user] || !livePlatforms(this.env).has(platform)) continue;
      const storageKey = `${platform}:token`;
      const saved = await this.state.storage.get(storageKey);
      const source = await digest(initial);
      if (saved?.source !== source) {
        if (refresh) await this.state.storage.put(storageKey, { source, refreshedAt: Date.now() });
        continue;
      }
      if (saved.token) tokens[key] = saved.token;
      if (!refresh || Date.now() - saved.refreshedAt < REFRESH_EVERY_MS) continue;
      try {
        const updated = await refreshMetaToken(platform, saved.token || initial, this.env, fetch);
        await this.state.storage.put(storageKey, { ...updated, source, refreshedAt: Date.now() });
        tokens[key] = updated.token;
      } catch {
        await this.state.storage.put(storageKey, { ...saved, refreshedAt: Date.now(), error: true });
        await send({
          subject: `${this.env.BRAND_NAME || 'Site'} social: ${platform} token refresh failed`,
          text: `Check ${platform} access and replace ${key} if needed.`,
          key: `${platform}-refresh-${new Date().toISOString().slice(0, 10)}`,
        }).catch(() => {});
      }
    }
    return tokens;
  }

  async alertFatal(message, send) {
    const last = await this.state.storage.get('alert:fatal');
    if (last && Date.now() - last < FATAL_ALERT_EVERY_MS) return;
    await this.state.storage.put('alert:fatal', Date.now());
    await send({
      subject: `${this.env.BRAND_NAME || 'Site'} social: distribution run failed`,
      text: `${message}\n\nNothing was posted by this run. It retries every 15 minutes; this alert repeats at most every 6 hours while the problem lasts.`,
      key: `fatal-${await digest(message)}-${Math.floor(Date.now() / FATAL_ALERT_EVERY_MS)}`,
    }).catch(() => {});
  }
}

export function createSocialWorker({ templates, selectFeed = feed => feed }) {
  // Fail when the Worker is built or started, not at the first story.
  validateTemplates(templates);
  class BlastState extends BlastEngine {
    templates = templates;
    selectFeed = selectFeed;
  }
  return { handler, BlastState };
}
