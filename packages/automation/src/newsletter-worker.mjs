/**
 * A site's weekly newsletter Kit draft Worker, as a factory.
 *
 *   import { createNewsletterWorker } from '@andrew/automation/newsletter-worker';
 *   const { handler, NewsletterState } = createNewsletterWorker();
 *   export { NewsletterState };
 *   export default handler;
 *
 *   cron          runs once a week (default Thursdays 16:00 UTC)
 *   POST /draft   signed with AUTOMATION_SECRET (auth.mjs). Body supports:
 *                 { dryRun: true }, { forceFailure: true },
 *                 { setNote: "..." }, { setFeatured: "<slug|url|ytId>" },
 *                 { setPublishDate: "YYYY-MM-DD" }.
 *
 * Runs go through one Durable Object (NEWSLETTER_STATE), one at a time.
 * Always creates drafts only; a human presses Send in Kit.
 */
import { verifyAutomationRequest } from './auth.mjs';
import { sendOwnerEmail } from './email.mjs';
import { buildNotice, runKitDraft, validateNote } from './newsletter.mjs';

const OBJECT_NAME = 'dispatch-kit-v1';

function siteFetch(env, url) {
  const sameSite = env.SITE_URL && new URL(url).origin === new URL(env.SITE_URL).origin;
  if (sameSite && env.FEED_ORIGIN) {
    const local = new URL(url);
    return fetch(new URL(local.pathname + local.search, env.FEED_ORIGIN));
  }
  return sameSite && env.SITE ? env.SITE.fetch(new Request(url)) : fetch(url);
}

function isRealYmd(ymd) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return false;
  const [y, m, d] = ymd.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

function stub(env) {
  return env.NEWSLETTER_STATE.get(env.NEWSLETTER_STATE.idFromName(OBJECT_NAME));
}

function scrubKit(error, env) {
  let msg = String(error?.message ?? error);
  for (const key of ['KIT_API_KEY', 'RESEND_API_KEY', 'AUTOMATION_SECRET']) {
    const value = env?.[key];
    if (value && value.length >= 6) msg = msg.split(value).join('[redacted]');
  }
  return msg.slice(0, 600);
}

export function createNewsletterWorker({ selectFeed = feed => feed } = {}) {
  const handler = {
    async fetch(request, env) {
      const url = new URL(request.url);
      if (url.pathname !== '/draft' || request.method !== 'POST') {
        return new Response('Not found', { status: 404 });
      }
      const body = await request.text();
      if (body.length > 4096 || !await verifyAutomationRequest(request, body, env.AUTOMATION_SECRET)) {
        return new Response('Invalid authentication', { status: 403 });
      }
      let options;
      try { options = JSON.parse(body || '{}'); } catch { return new Response('Invalid JSON', { status: 400 }); }
      return stub(env).fetch(new Request('https://newsletter.internal/run', {
        method: 'POST',
        body: JSON.stringify({
          dryRun: options.dryRun === true,
          forceFailure: options.forceFailure === true,
          ...(typeof options.setNote === 'string' ? { setNote: options.setNote } : {}),
          ...(typeof options.setFeatured === 'string' ? { setFeatured: options.setFeatured.slice(0, 300) } : {}),
          ...(typeof options.setPublishDate === 'string' ? { setPublishDate: options.setPublishDate.slice(0, 10) } : {}),
        }),
      }));
    },

    async scheduled(_event, env) {
      const response = await stub(env).fetch(new Request('https://newsletter.internal/run', {
        method: 'POST',
        body: '{}',
      }));
      const result = await response.json();
      console.log('[newsletter-kit]', JSON.stringify({ action: result.action, error: result.error }));
      if (!result.ok) throw new Error(result.error);
    },
  };

  class NewsletterState {
    constructor(state, env) {
      this.state = state;
      this.env = env;
      this.queue = Promise.resolve();
    }

    async fetch(request) {
      if (new URL(request.url).pathname !== '/run') {
        return new Response('Not found', { status: 404 });
      }
      const options = await request.json().catch(() => ({}));
      const run = this.queue.then(() => this.run(options));
      this.queue = run.catch(() => {});
      return Response.json(await run);
    }

    async run({ dryRun = false, forceFailure = false, setNote, setFeatured, setPublishDate } = {}) {
      const env = this.env;
      if (typeof setPublishDate === 'string') {
        const ymd = setPublishDate.trim();
        if (ymd && !isRealYmd(ymd)) {
          return { ok: false, error: `publish date must be a real YYYY-MM-DD, got "${ymd}"` };
        }
        await this.state.storage.put('publishDate', ymd ? { ymd, setAt: new Date().toISOString() } : null);
        return { ok: true, action: ymd ? 'publish-date-saved' : 'publish-date-cleared', ymd };
      }
      if (typeof setFeatured === 'string') {
        const pick = setFeatured.trim();
        await this.state.storage.put('featuredPick', pick ? { pick, setAt: new Date().toISOString() } : null);
        return { ok: true, action: pick ? 'featured-saved' : 'featured-cleared', pick };
      }
      if (typeof setNote === 'string') {
        try {
          const text = validateNote(setNote);
          await this.state.storage.put('editorNote', text ? { text, setAt: new Date().toISOString() } : null);
          return { ok: true, action: text ? 'note-saved' : 'note-cleared', note: text };
        } catch (error) {
          return { ok: false, error: String(error?.message ?? error) };
        }
      }

      const send = env.FEED_ORIGIN && !env.RESEND_API_KEY
        ? async (notice) => console.log(`[newsletter-kit] EMAIL (local, not sent): ${notice.subject}\n${notice.text}`)
        : (notice, key) => sendOwnerEmail(env, { ...notice, key: `newsletter-kit-${key}` });

      try {
        if (forceFailure) {
          throw new Error('Forced failure: testing the newsletter alert. No draft was attempted.');
        }
        const result = await runKitDraft({
          store: this.state.storage,
          env,
          dryRun,
          fetchImpl: (url, init) => fetch(url, init),
          fetchFeed: async () => {
            const response = await siteFetch(env, new URL('/dispatch.json', env.SITE_URL).toString());
            if (!response.ok) throw new Error(`dispatch.json answered HTTP ${response.status}`);
            return selectFeed(await response.json(), env.SITE_URL);
          },
        });
        const notice = buildNotice(result, env);
        let notified = false;
        if (notice) {
          const id = result.action === 'created' ? `created-${result.broadcastId}` : `${result.action}-${Date.now()}`;
          await send(notice, id);
          notified = true;
        }
        return {
          ok: true,
          action: result.action,
          broadcastId: result.broadcastId ?? null,
          url: result.url ?? null,
          subject: result.plan?.subject ?? null,
          issue: result.plan?.issueMarker ?? null,
          stories: result.plan?.stories.length ?? 0,
          alsoThisWeek: result.plan?.also.length ?? 0,
          missing: result.plan?.missing ?? [],
          notified,
        };
      } catch (error) {
        const message = scrubKit(error, env);
        let alerted = false;
        try {
          await send({
            subject: `${env.NEWSLETTER_NAME || 'Newsletter'}: the weekly Kit draft FAILED`,
            text: `${message}\n\nNo draft was created by this run. Fix the cause, then re-run with: pnpm newsletter draft <site> --execute`,
          }, `failure-${Date.now()}`);
          alerted = true;
        } catch { /* logged by worker */ }
        return { ok: false, error: message, alerted };
      }
    }
  }

  return { handler, NewsletterState };
}
