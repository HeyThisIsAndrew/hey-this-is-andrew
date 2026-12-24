import type { APIRoute } from 'astro';
import { getSecret } from 'astro:env/server';
import { createDesignAssistantHandlers } from '@andrew/content-pipeline/design-assistant/handler';
import { MAX_ANSWER, QUESTIONS } from '@andrew/ui/site-designer/questions';

const CANONICAL_WORKERS_HOST = 'hey-this-is-andrew.heythisisandrewb.workers.dev';

const getEnv = (key: string): string | undefined => {
  try {
    return getSecret(key) || undefined;
  } catch {
    return undefined;
  }
};

const handlers = createDesignAssistantHandlers({
  ownerName: 'Andrew',
  questions: QUESTIONS,
  maxAnswer: MAX_ANSWER,
  canonicalWorkersHost: CANONICAL_WORKERS_HOST,
  allowedOrigins: [CANONICAL_WORKERS_HOST, 'heythisisandrew.com', 'www.heythisisandrew.com'],
});

export const GET: APIRoute = ({ request }) => handlers.GET({ request, getEnv });
export const POST: APIRoute = ({ request }) => handlers.POST({ request, getEnv });
