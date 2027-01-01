import type { APIRoute } from 'astro';
import { getSecret } from 'astro:env/server';
import { createNewsletterPrefsHandlers } from '@andrew/content-pipeline/newsletter/subscribe-handler';

const CANONICAL_WORKERS_HOST = 'hey-this-is-andrew.heythisisandrewb.workers.dev';

function getEnvVar(key: string): string | undefined {
  try {
    return getSecret(key) || undefined;
  } catch {
    return undefined;
  }
}

const handlers = createNewsletterPrefsHandlers({
  canonicalWorkersHost: CANONICAL_WORKERS_HOST,
  allowedOrigins: [
    CANONICAL_WORKERS_HOST,
    'heythisisandrew.github.io',
  ],
  productionHosts: [CANONICAL_WORKERS_HOST],
  newsletterName: 'Coffee Talk',
  tokenDomain: 'HTIA_NEWSLETTER_PREFS_V1',
  prefsPath: '/#newsletter',
  maxRequestsPerMinute: 5,
});

export const GET: APIRoute = async ({ request }) => {
  if (import.meta.env.PUBLIC_NEWSLETTER_PROVIDER !== 'direct') return new Response(null, { status: 404 });
  return handlers.GET({ request, getEnv: getEnvVar });
};

export const POST: APIRoute = async ({ request }) => {
  if (import.meta.env.PUBLIC_NEWSLETTER_PROVIDER !== 'direct') return new Response(null, { status: 404 });
  return handlers.POST({ request, getEnv: getEnvVar });
};
