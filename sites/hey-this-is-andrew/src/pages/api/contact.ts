import type { APIRoute } from 'astro';
import { getSecret } from 'astro:env/server';
import { createContactHandlers } from '@andrew/content-pipeline/security/contact-handler';

const CCC_EMAIL = 'capturecreatecaffeinate@gmail.com';
const DEFAULT_EMAIL = 'heythisisandrewb@gmail.com';
const CANONICAL_WORKERS_HOST = 'hey-this-is-andrew.heythisisandrewb.workers.dev';

// Secrets come through astro:env, which reads the Worker's bindings on
// Cloudflare and process.env elsewhere. (Astro.locals.runtime.env was
// removed in Astro 6, and reading it throws.)
function getEnvVar(key: string): string | undefined {
  try {
    return getSecret(key) || undefined;
  } catch {
    return undefined;
  }
}

const handlers = createContactHandlers({
  canonicalWorkersHost: CANONICAL_WORKERS_HOST,
  allowedOrigins: [
    CANONICAL_WORKERS_HOST,
    'heythisisandrew.github.io',
    'heythisisandrew.com',
    'www.heythisisandrew.com',
  ],
  defaultRecipient: DEFAULT_EMAIL,
  allowedRecipients: [DEFAULT_EMAIL, CCC_EMAIL],
  siteLabel: 'HEY_THISISANDREW',
  recipientLabels: {
    [CCC_EMAIL]: 'Capture Create Caffeinate',
    [DEFAULT_EMAIL]: 'HEY_THISISANDREW',
  },
  defaultFrom: 'HEY_THISISANDREW <onboarding@resend.dev>',
  maxRequestsPerMinute: 5,
});

export const GET: APIRoute = async ({ request }) => {
  return handlers.GET({
    request,
    getEnv: getEnvVar,
  });
};

export const POST: APIRoute = async ({ request }) => {
  return handlers.POST({
    request,
    getEnv: getEnvVar,
  });
};
