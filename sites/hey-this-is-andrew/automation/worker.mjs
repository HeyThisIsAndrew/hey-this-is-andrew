// This site's social distribution Worker. The engine is shared
// (packages/automation); the accounts are in wrangler.jsonc and the wording
// is in templates.json, both beside this file.
import { createSocialWorker } from '@andrew/automation/worker';
import templates from './templates.json';

const { handler, BlastState } = createSocialWorker({ templates });
export { BlastState };
export default handler;
