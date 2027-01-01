import { gated } from './paused.mjs';
// This site's weekly newsletter Kit draft Worker. The engine is shared
// (packages/automation); account settings live in newsletter-wrangler.jsonc.
import { createNewsletterWorker } from '@andrew/automation/newsletter-worker';
import { selectPersonalFeed } from './sources.mjs';

const { handler, NewsletterState: Base } = createNewsletterWorker({ selectFeed: selectPersonalFeed });
export class NewsletterState extends Base {
  async run(options) {
    if (this.env.AUTOMATION_ENABLED !== 'true') return { ok: false, error: 'Paused' };
    return super.run(options);
  }
}
export default gated(handler);
