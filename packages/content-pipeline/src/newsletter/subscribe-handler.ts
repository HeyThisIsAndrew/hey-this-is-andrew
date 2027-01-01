/**
 * Hardened direct newsletter subscribe and preference-management API factories.
 *
 * Reuses packages/content-pipeline/src/security/api-guards.ts:
 *   - Strict Origin allowlist, JSON body size cap, per-IP rate limiting
 *   - Silent honeypot drop (`website` / `company`)
 *   - Optional Cloudflare Turnstile verification (fails closed on productionHosts)
 *   - Preview-environment kill-switch (never writes live Kit subscribers from previews)
 *   - Optional Cloudflare KV persistence + Kit v4 double opt-in sync
 *   - Secret-redacted error logging
 */
import {
  buildApiSecurityHeaders,
  createMemoryRateLimiter,
  extractClientIp,
  isAllowedOrigin,
  isPreviewEnvironment,
  isValidEmail,
  sanitizeText,
  type RateLimiter,
} from '../security/api-guards.ts';
import type { CloudflareRateLimitBinding } from '../security/contact-handler.ts';
import {
  findKitSubscriber,
  formatTopics,
  normalizeEmail,
  parseTopics,
  prefsEmail,
  prefsLink,
  saveKitTopics,
  signPrefsToken,
  topicsOf,
  unsubscribeKit,
  verifyPrefsToken,
  type KitConfig,
} from './kit.ts';

export const MAX_SUBSCRIBE_BODY_BYTES = 4096;
const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export interface KvLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

export interface SubscribeHandlerConfig {
  canonicalWorkersHost: string;
  allowedOrigins: readonly string[];
  productionHosts?: readonly string[];
  newsletterName: string;
  topics?: readonly string[];
  kitTopicsField?: string;
  requireTurnstileInProduction?: boolean;
  maxRequestsPerMinute?: number;
  rateLimiter?: RateLimiter;
  fetchImpl?: typeof fetch;
}

export interface SubscribeRequestContext {
  request: Request;
  getEnv: (key: string) => string | undefined;
  kv?: KvLike;
  rateLimitBinding?: CloudflareRateLimitBinding;
}

function jsonResponse(
  payload: Record<string, unknown>,
  status: number,
  options: { isPreview: boolean; isHttps: boolean; extraHeaders?: Record<string, string> },
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: buildApiSecurityHeaders({
      contentType: 'application/json',
      isPreview: options.isPreview,
      isHttps: options.isHttps,
      extra: options.extraHeaders,
    }),
  });
}

function readKitConfig(getEnv: (key: string) => string | undefined, defaultField?: string): KitConfig | null {
  const apiKey = getEnv('KIT_API_KEY')?.trim();
  if (!apiKey) return null;
  const field = getEnv('KIT_TOPICS_FIELD')?.trim() || defaultField || undefined;
  const formId = getEnv('KIT_FORM_ID')?.trim() || undefined;
  return { apiKey, field, formId };
}

function scrub(message: unknown, getEnv: (key: string) => string | undefined): string {
  let out = String(message ?? '');
  for (const name of ['KIT_API_KEY', 'RESEND_API_KEY', 'TURNSTILE_SECRET_KEY', 'NEWSLETTER_LINK_SECRET']) {
    const val = getEnv(name)?.trim();
    if (val && val.length >= 6) out = out.split(val).join('[redacted]');
  }
  return out.slice(0, 300);
}

function isProductionHost(requestUrl: string, hosts?: readonly string[]): boolean {
  if (!hosts?.length) return false;
  try {
    const host = new URL(requestUrl).hostname.toLowerCase();
    return hosts.some((h) => h.toLowerCase() === host);
  } catch {
    return false;
  }
}

async function checkRateLimit(
  prefix: string,
  ctx: SubscribeRequestContext,
  limiter: RateLimiter,
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const ip = extractClientIp(ctx.request);
  if (ctx.rateLimitBinding) {
    const outcome = await ctx.rateLimitBinding.limit({ key: `${prefix}:${ip}` });
    return { allowed: outcome.success, retryAfterSec: 60 };
  }
  return limiter.check(`${prefix}:${ip}`);
}

async function verifyTurnstile(
  ctx: SubscribeRequestContext,
  token: string,
  config: SubscribeHandlerConfig,
  fetchImpl: typeof fetch,
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  const secret = ctx.getEnv('TURNSTILE_SECRET_KEY')?.trim();
  const siteKey = ctx.getEnv('PUBLIC_TURNSTILE_SITE_KEY')?.trim();
  const configured = Boolean(secret && siteKey);
  if (!configured) {
    if (config.requireTurnstileInProduction && isProductionHost(ctx.request.url, config.productionHosts)) {
      return { ok: false, status: 503, message: 'Sign-ups are briefly unavailable. Please try again soon.' };
    }
    return { ok: true };
  }
  if (!token) {
    return { ok: false, status: 400, message: 'Please complete the verification challenge.' };
  }
  const body = new URLSearchParams({ secret: secret!, response: token });
  const ip = ctx.request.headers.get('cf-connecting-ip')?.trim();
  if (ip) body.set('remoteip', ip);
  try {
    const res = await fetchImpl(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    const json = (await res.json().catch(() => null)) as { success?: boolean } | null;
    if (!json?.success) {
      return { ok: false, status: 400, message: 'Verification failed. Please try again.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, status: 503, message: 'Could not reach the verification service. Please try again.' };
  }
}

async function readJsonBody(
  request: Request,
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; status: number; error: string; message: string }> {
  const contentType = request.headers.get('content-type') || '';
  if (contentType && !contentType.toLowerCase().includes('application/json')) {
    return { ok: false, status: 415, error: 'unsupported_media_type', message: 'Expected application/json.' };
  }
  const lenHeader = request.headers.get('content-length');
  if (lenHeader) {
    const len = parseInt(lenHeader, 10);
    if (!Number.isNaN(len) && len > MAX_SUBSCRIBE_BODY_BYTES) {
      return { ok: false, status: 413, error: 'payload_too_large', message: 'Request body is too large.' };
    }
  }
  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return { ok: false, status: 400, error: 'invalid_json', message: 'Request body must be valid JSON.' };
  }
  if (new TextEncoder().encode(raw).byteLength > MAX_SUBSCRIBE_BODY_BYTES) {
    return { ok: false, status: 413, error: 'payload_too_large', message: 'Request body is too large.' };
  }
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Expected object');
    }
    return { ok: true, data: parsed as Record<string, unknown> };
  } catch {
    return { ok: false, status: 400, error: 'invalid_json', message: 'Request body must be valid JSON.' };
  }
}

export function createSubscribeHandlers(config: SubscribeHandlerConfig) {
  const limiter = config.rateLimiter ?? createMemoryRateLimiter(config.maxRequestsPerMinute ?? 5, 60_000);
  const fetchImpl = config.fetchImpl ?? fetch;
  const allowedTopics = config.topics ?? [];

  async function GET(ctx: SubscribeRequestContext): Promise<Response> {
    const isHttps = ctx.request.url.startsWith('https://');
    const isPreview = isPreviewEnvironment({
      requestUrl: ctx.request.url,
      getEnv: ctx.getEnv,
      canonicalWorkersHost: config.canonicalWorkersHost,
    });
    return jsonResponse(
      { error: 'method_not_allowed', message: 'Method not allowed. Use POST.' },
      405,
      { isPreview, isHttps, extraHeaders: { Allow: 'POST' } },
    );
  }

  async function POST(ctx: SubscribeRequestContext): Promise<Response> {
    const isHttps = ctx.request.url.startsWith('https://');
    const isPreview = isPreviewEnvironment({
      requestUrl: ctx.request.url,
      getEnv: ctx.getEnv,
      canonicalWorkersHost: config.canonicalWorkersHost,
    });
    const respOpts = { isPreview, isHttps };

    if (!isAllowedOrigin(ctx.request, config.allowedOrigins, config.canonicalWorkersHost)) {
      return jsonResponse({ error: 'forbidden_origin', message: 'Cross-origin requests are not permitted.' }, 403, respOpts);
    }

    const rate = await checkRateLimit('subscribe', ctx, limiter);
    if (!rate.allowed) {
      return jsonResponse(
        { error: 'rate_limited', message: 'Too many attempts. Please wait a minute and try again.' },
        429,
        { ...respOpts, extraHeaders: { 'Retry-After': String(rate.retryAfterSec) } },
      );
    }

    const parsed = await readJsonBody(ctx.request);
    if (!parsed.ok) {
      return jsonResponse({ error: parsed.error, message: parsed.message }, parsed.status, respOpts);
    }
    const body = parsed.data;

    // Silent honeypot drop.
    if (sanitizeText(body.website ?? body.company ?? '', 200, true)) {
      return jsonResponse({ ok: true, message: 'Check your inbox to confirm your subscription.' }, 200, respOpts);
    }

    const email = normalizeEmail(sanitizeText(body.email, 254, true));
    if (!isValidEmail(email)) {
      return jsonResponse({ error: 'invalid_email', message: 'Enter a valid email address.' }, 400, respOpts);
    }

    const topics = allowedTopics.length ? parseTopics(body.topics, allowedTopics) : [];
    const turnstileToken = sanitizeText(body['cf-turnstile-response'], 2048, true);
    const turnstile = await verifyTurnstile(ctx, turnstileToken, config, fetchImpl);
    if (!turnstile.ok) {
      return jsonResponse({ error: 'verification_failed', message: turnstile.message }, turnstile.status, respOpts);
    }

    if (isPreview) {
      return jsonResponse(
        { ok: true, preview: true, message: 'Preview mode: signup validated without writing to Kit.' },
        200,
        respOpts,
      );
    }

    const kitConfig = readKitConfig(ctx.getEnv, config.kitTopicsField);
    const syncKit = Boolean(kitConfig && ctx.getEnv('KIT_SYNC_SIGNUPS')?.trim() === 'true');
    const hasKv = Boolean(ctx.kv);

    if (!hasKv && !syncKit) {
      if (isProductionHost(ctx.request.url, config.productionHosts)) {
        return jsonResponse(
          { error: 'not_configured', message: 'Direct newsletter sign-ups are not configured yet.' },
          503,
          respOpts,
        );
      }
      return jsonResponse(
        { ok: true, local: true, message: 'Local mode: signup validated (no KV or Kit configured).' },
        200,
        respOpts,
      );
    }

    if (ctx.kv) {
      await ctx.kv.put(
        `subscriber:${email}`,
        JSON.stringify({
          email,
          subscribedAt: new Date().toISOString(),
          source: 'NewsletterSignup',
          ...(topics.length ? { topics: formatTopics(topics, allowedTopics) } : {}),
        }),
      );
    }

    let kitResult: 'updated' | 'invited' | 'skipped' | 'error' | null = null;
    if (syncKit && kitConfig) {
      try {
        kitResult = await saveKitTopics(kitConfig, email, topics, {
          addToForm: true,
          allowedTopics,
          fetchImpl,
        });
      } catch (error) {
        kitResult = 'error';
        console.error('[subscribe] Kit sync failed:', scrub(error, ctx.getEnv));
        if (!hasKv) {
          return jsonResponse(
            { error: 'provider_error', message: 'That did not go through. Please try again.' },
            502,
            respOpts,
          );
        }
      }
    }

    return jsonResponse(
      {
        ok: true,
        ...(kitResult ? { kit: kitResult } : {}),
        message: kitResult === 'invited'
          ? 'Almost there. Check your inbox to confirm your subscription.'
          : 'You are on the list. Check your inbox.',
      },
      200,
      respOpts,
    );
  }

  return { GET, POST };
}

export interface PrefsHandlerConfig extends SubscribeHandlerConfig {
  prefsPath?: string;
  tokenDomain?: string;
}

export function createNewsletterPrefsHandlers(config: PrefsHandlerConfig) {
  const limiter = config.rateLimiter ?? createMemoryRateLimiter(config.maxRequestsPerMinute ?? 5, 60_000);
  const fetchImpl = config.fetchImpl ?? fetch;
  const allowedTopics = config.topics ?? [];

  async function GET(ctx: SubscribeRequestContext): Promise<Response> {
    const isHttps = ctx.request.url.startsWith('https://');
    const isPreview = isPreviewEnvironment({
      requestUrl: ctx.request.url,
      getEnv: ctx.getEnv,
      canonicalWorkersHost: config.canonicalWorkersHost,
    });
    return jsonResponse(
      { error: 'method_not_allowed', message: 'Method not allowed. Use POST.' },
      405,
      { isPreview, isHttps, extraHeaders: { Allow: 'POST' } },
    );
  }

  async function POST(ctx: SubscribeRequestContext): Promise<Response> {
    const isHttps = ctx.request.url.startsWith('https://');
    const isPreview = isPreviewEnvironment({
      requestUrl: ctx.request.url,
      getEnv: ctx.getEnv,
      canonicalWorkersHost: config.canonicalWorkersHost,
    });
    const respOpts = { isPreview, isHttps };

    if (!isAllowedOrigin(ctx.request, config.allowedOrigins, config.canonicalWorkersHost)) {
      return jsonResponse({ error: 'forbidden_origin', message: 'Cross-origin requests are not permitted.' }, 403, respOpts);
    }

    const rate = await checkRateLimit('prefs', ctx, limiter);
    if (!rate.allowed) {
      return jsonResponse(
        { error: 'rate_limited', message: 'Too many attempts. Please wait a minute and try again.' },
        429,
        { ...respOpts, extraHeaders: { 'Retry-After': String(rate.retryAfterSec) } },
      );
    }

    const parsed = await readJsonBody(ctx.request);
    if (!parsed.ok) {
      return jsonResponse({ error: parsed.error, message: parsed.message }, parsed.status, respOpts);
    }
    const body = parsed.data;
    const op = sanitizeText(body.op, 32, true);

    const secret = ctx.getEnv('NEWSLETTER_LINK_SECRET')?.trim();
    if (!secret) {
      return jsonResponse({ error: 'not_configured', message: 'Preference management is not available right now.' }, 503, respOpts);
    }

    if (op === 'request-link') {
      const email = normalizeEmail(sanitizeText(body.email, 254, true));
      if (!isValidEmail(email)) {
        return jsonResponse({ error: 'invalid_email', message: 'Enter a valid email address.' }, 400, respOpts);
      }
      const resendKey = ctx.getEnv('RESEND_API_KEY')?.trim();
      const fromEmail = ctx.getEnv('RESEND_FROM_EMAIL')?.trim();
      if (!resendKey || !fromEmail) {
        return jsonResponse({ error: 'not_configured', message: 'Preference emails are not configured yet.' }, 503, respOpts);
      }
      const neutralMsg = 'If that address is on the list, a link is on its way. Check your inbox.';
      if (isPreview) {
        return jsonResponse({ ok: true, preview: true, message: neutralMsg }, 200, respOpts);
      }
      const coolKey = `prefslink:${email}`;
      const cooling = ctx.kv ? await ctx.kv.get(coolKey) : null;
      if (!cooling) {
        let subscribed = Boolean(ctx.kv && (await ctx.kv.get(`subscriber:${email}`)));
        const kitConfig = readKitConfig(ctx.getEnv, config.kitTopicsField);
        if (!subscribed && kitConfig) {
          try {
            const sub = await findKitSubscriber(kitConfig, email, fetchImpl);
            subscribed = Boolean(sub && sub.state !== 'cancelled');
          } catch (error) {
            console.error('[newsletter-prefs] Kit lookup failed:', scrub(error, ctx.getEnv));
          }
        }
        if (subscribed) {
          if (ctx.kv) await ctx.kv.put(coolKey, '1', { expirationTtl: 600 });
          const token = await signPrefsToken(secret, email, { domain: config.tokenDomain });
          const link = prefsLink(new URL(ctx.request.url).origin, token, config.prefsPath || '/newsletter/');
          const mail = prefsEmail(link, config.newsletterName);
          const res = await fetchImpl('https://api.resend.com/emails', {
            method: 'POST',
            headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ from: fromEmail, to: email, ...mail }),
          });
          if (!res.ok) console.error(`[newsletter-prefs] Resend answered HTTP ${res.status}`);
        }
      }
      return jsonResponse({ ok: true, message: neutralMsg }, 200, respOpts);
    }

    const token = sanitizeText(body.token, 600, true);
    const email = await verifyPrefsToken(secret, token, { domain: config.tokenDomain });
    if (!email) {
      return jsonResponse({ error: 'unauthorized', message: 'This link has expired or is not valid.' }, 401, respOpts);
    }

    const kitConfig = readKitConfig(ctx.getEnv, config.kitTopicsField);
    const rawRecord = ctx.kv ? await ctx.kv.get(`subscriber:${email}`) : null;
    const record = rawRecord ? (JSON.parse(rawRecord) as Record<string, unknown>) : null;

    if (op === 'get') {
      let topics = allowedTopics.length ? parseTopics(record?.topics, allowedTopics) : [];
      if (kitConfig && kitConfig.field && allowedTopics.length) {
        try {
          const sub = await findKitSubscriber(kitConfig, email, fetchImpl);
          if (sub) topics = topicsOf(sub, kitConfig.field, allowedTopics);
        } catch (error) {
          console.error('[newsletter-prefs] Kit read failed:', scrub(error, ctx.getEnv));
        }
      }
      return jsonResponse({ ok: true, email, topics, unsubscribed: Boolean(record?.unsubscribedAt) }, 200, respOpts);
    }

    if (op === 'save') {
      const topics = allowedTopics.length ? parseTopics(body.topics, allowedTopics) : [];
      if (isPreview) {
        return jsonResponse({ ok: true, preview: true, email, topics, unsubscribed: false }, 200, respOpts);
      }
      if (ctx.kv) {
        await ctx.kv.put(
          `subscriber:${email}`,
          JSON.stringify({
            ...(record ?? { email }),
            ...(topics.length ? { topics: formatTopics(topics, allowedTopics) } : {}),
            topicsUpdatedAt: new Date().toISOString(),
            unsubscribedAt: undefined,
          }),
        );
      }
      if (kitConfig) {
        await saveKitTopics(kitConfig, email, topics, { addToForm: true, allowedTopics, fetchImpl });
      }
      return jsonResponse({ ok: true, email, topics, unsubscribed: false }, 200, respOpts);
    }

    if (op === 'unsubscribe') {
      if (isPreview) {
        return jsonResponse({ ok: true, preview: true, email, topics: [], unsubscribed: true }, 200, respOpts);
      }
      if (ctx.kv && record) {
        await ctx.kv.put(`subscriber:${email}`, JSON.stringify({ ...record, unsubscribedAt: new Date().toISOString() }));
      }
      if (kitConfig) {
        await unsubscribeKit(kitConfig, email, fetchImpl);
      }
      return jsonResponse({ ok: true, email, topics: [], unsubscribed: true }, 200, respOpts);
    }

    return jsonResponse({ error: 'invalid_op', message: 'Unknown operation.' }, 400, respOpts);
  }

  return { GET, POST };
}
