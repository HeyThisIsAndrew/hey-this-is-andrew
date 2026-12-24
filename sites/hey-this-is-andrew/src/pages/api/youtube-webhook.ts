import type { APIRoute } from 'astro';
import { getSecret } from 'astro:env/server';
import {
  handleYouTubeWebhookGet,
  handleYouTubeWebhookPost,
  youtubeTopicUrls,
} from '@andrew/content-pipeline/youtube/websub';

export const prerender = false;

const CHANNEL_ID = 'UCNn5badDO7pbspeS6noInCw';
const CANONICAL_WORKERS_HOST = 'hey-this-is-andrew.heythisisandrewb.workers.dev';
const DEFAULT_REPO = 'HeyThisIsAndrew/hey-this-is-andrew';
const ALLOWED_TOPICS = youtubeTopicUrls(CHANNEL_ID);

// Read secrets via astro:env/server (Cloudflare Worker bindings + Node process.env).
function getEnvVar(key: string): string | undefined {
  try {
    return getSecret(key) || undefined;
  } catch {
    return undefined;
  }
}

/**
 * YouTube WebSub webhook endpoint for real-time video upload notifications.
 *
 * GET: Validates WebSub hub handshake (hub.mode + hub.challenge + exact hub.topic).
 * POST: Fails closed without WEBSUB_SECRET / GITHUB_DISPATCH_TOKEN, blocks
 *       previews, verifies X-Hub-Signature-256 or X-Hub-Signature with
 *       constant-time HMAC verification, and dispatches `content-published`.
 */
export const GET: APIRoute = async ({ request }) => {
  return handleYouTubeWebhookGet({
    request,
    getEnv: getEnvVar,
    allowedTopics: ALLOWED_TOPICS,
    canonicalWorkersHost: CANONICAL_WORKERS_HOST,
  });
};

export const POST: APIRoute = async ({ request }) => {
  return handleYouTubeWebhookPost({
    request,
    getEnv: getEnvVar,
    allowedTopics: ALLOWED_TOPICS,
    canonicalWorkersHost: CANONICAL_WORKERS_HOST,
    defaultRepo: DEFAULT_REPO,
    userAgent: 'HeyThisIsAndrew-WebSub/1.0',
  });
};
