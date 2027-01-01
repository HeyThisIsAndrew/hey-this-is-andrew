import { createSocialWorker, socialState } from '@andrew/automation/worker';
import { verifyAutomationRequest } from '@andrew/automation/auth';
import templates from './templates.json' with { type: 'json' };
import { selectPersonalFeed } from './sources.mjs';
import { gated } from './paused.mjs';
import { instagramReview } from './instagram-review.mjs';

const { handler, BlastState: Base } = createSocialWorker({
  templates,
  selectFeed(feed, site) {
    const selected = selectPersonalFeed(feed, site);
    for (const item of selected.items) item.requireInstagramCard = true;
    return selected;
  },
});

export class BlastState extends Base {
  constructor(state, env) {
    super(state, { ...env, INSTAGRAM_REVIEW: 'required' });
  }
  async run(options = {}) {
    if (this.env.AUTOMATION_ENABLED !== 'true') return { ok: false, error: 'Paused' };
    if (!options.instagram) return super.run(options);
    const tokens = await this.metaTokens(false);
    return instagramReview(this.state.storage, { ...this.env, ...tokens }, this.templates, options.instagram);
  }
}

export default gated({
  ...handler,
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/instagram') return handler.fetch(request, env);
    if (request.method !== 'POST') return new Response('Not found', { status: 404 });
    const body = await request.text();
    if (body.length > 1024 || !await verifyAutomationRequest(request, body, env.AUTOMATION_SECRET)) {
      return new Response('Invalid authentication', { status: 403 });
    }
    let input;
    try { input = JSON.parse(body); } catch { return new Response('Invalid JSON', { status: 400 }); }
    if (!['review-instagram','approve-instagram'].includes(input?.action) || typeof input.guid !== 'string') {
      return new Response('Invalid review', { status: 400 });
    }
    return socialState(env).fetch(new Request('https://social-blast.internal/run', {
      method: 'POST', body: JSON.stringify({ instagram: input }),
    }));
  },
});
