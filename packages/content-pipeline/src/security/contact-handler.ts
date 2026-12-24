/**
 * Hardened contact form API handler factory.
 *
 * Enforces:
 * - Explicit preview-environment kill-switch (`ENVIRONMENT=preview`, `CF_PREVIEW=1`,
 *   `PUBLIC_NOINDEX=1`, or non-canonical `*.workers.dev` preview alias host).
 * - Standard security response headers (no-store, nosniff, noindex, HSTS on HTTPS).
 * - Origin validation against request origin and configured allowlist.
 * - Workers rate-limiter binding (`FORM_RATE_LIMITER`) with in-memory fallback.
 * - Payload size limit, strict email/field validation, CRLF/control-char stripping,
 *   and silent honeypot handling.
 * - Strict recipient allowlist routing (prevents arbitrary open mail relay).
 * - Redacted upstream error responses (never leaks Resend body or raw exception message).
 *
 * Zero Node-only imports and zero creator-specific constants.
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
} from './api-guards.ts';

export const MAX_CONTACT_BODY_BYTES = 16_384;

export interface CloudflareRateLimitBinding {
  limit(input: { key: string }): Promise<{ success: boolean }>;
}

export interface ContactHandlerConfig {
  canonicalWorkersHost: string;
  allowedOrigins: readonly string[];
  defaultRecipient: string;
  allowedRecipients: readonly string[];
  siteLabel: string;
  recipientLabels?: Record<string, string>;
  defaultFrom?: string;
  maxRequestsPerMinute?: number;
  rateLimiter?: RateLimiter;
  fetchImpl?: typeof fetch;
}

export interface ContactRequestContext {
  request: Request;
  getEnv: (key: string) => string | undefined;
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

export function createContactHandlers(config: ContactHandlerConfig) {
  const memoryLimiter =
    config.rateLimiter ?? createMemoryRateLimiter(config.maxRequestsPerMinute ?? 5, 60_000);
  const allowedRecipientSet = new Set(
    [config.defaultRecipient, ...config.allowedRecipients].map((r) => r.trim().toLowerCase()),
  );
  const fetchImpl = config.fetchImpl ?? fetch;

  async function GET(ctx: ContactRequestContext): Promise<Response> {
    const isHttps = ctx.request.url.startsWith('https://');
    const isPreview = isPreviewEnvironment({
      requestUrl: ctx.request.url,
      getEnv: ctx.getEnv,
      canonicalWorkersHost: config.canonicalWorkersHost,
    });

    if (isPreview) {
      return jsonResponse(
        {
          status: 'ok',
          configured: true,
          previewDryRun: true,
          message: 'Contact API is running in preview dry-run mode.',
        },
        200,
        { isPreview, isHttps },
      );
    }

    const apiKey = ctx.getEnv('RESEND_API_KEY')?.trim();
    return jsonResponse(
      apiKey
        ? {
            status: 'ok',
            configured: true,
            message: 'Contact API endpoint is configured and active.',
          }
        : {
            error: 'not_configured',
            configured: false,
            message: 'Contact API endpoint is awaiting RESEND_API_KEY secret.',
          },
      200,
      { isPreview, isHttps },
    );
  }

  async function POST(ctx: ContactRequestContext): Promise<Response> {
    const isHttps = ctx.request.url.startsWith('https://');
    const isPreview = isPreviewEnvironment({
      requestUrl: ctx.request.url,
      getEnv: ctx.getEnv,
      canonicalWorkersHost: config.canonicalWorkersHost,
    });
    const respOpts = { isPreview, isHttps };

    if (!isAllowedOrigin(ctx.request, config.allowedOrigins, config.canonicalWorkersHost)) {
      return jsonResponse(
        { error: 'forbidden_origin', message: 'Cross-origin requests are not permitted.' },
        403,
        respOpts,
      );
    }

    // Check rate limit before parsing payload (skip in unit tests only via dedicated limiter).
    const clientIp = extractClientIp(ctx.request);
    if (ctx.rateLimitBinding) {
      const outcome = await ctx.rateLimitBinding.limit({ key: `contact:${clientIp}` });
      if (!outcome.success) {
        return jsonResponse(
          {
            error: 'rate_limited',
            message: 'Too many requests. Please wait a minute and try again.',
          },
          429,
          { ...respOpts, extraHeaders: { 'Retry-After': '60' } },
        );
      }
    } else {
      const outcome = memoryLimiter.check(`contact:${clientIp}`);
      if (!outcome.allowed) {
        return jsonResponse(
          {
            error: 'rate_limited',
            message: 'Too many requests. Please wait a minute and try again.',
          },
          429,
          { ...respOpts, extraHeaders: { 'Retry-After': String(outcome.retryAfterSec) } },
        );
      }
    }

    const contentLengthHeader = ctx.request.headers.get('content-length');
    if (contentLengthHeader) {
      const declared = parseInt(contentLengthHeader, 10);
      if (!Number.isNaN(declared) && declared > MAX_CONTACT_BODY_BYTES) {
        return jsonResponse(
          { error: 'payload_too_large', message: 'Request body exceeds the maximum allowed size.' },
          413,
          respOpts,
        );
      }
    }

    let rawBody = '';
    try {
      rawBody = await ctx.request.text();
    } catch {
      return jsonResponse(
        { error: 'invalid_json', message: 'Request body must be valid JSON.' },
        400,
        respOpts,
      );
    }

    if (new TextEncoder().encode(rawBody).byteLength > MAX_CONTACT_BODY_BYTES) {
      return jsonResponse(
        { error: 'payload_too_large', message: 'Request body exceeds the maximum allowed size.' },
        413,
        respOpts,
      );
    }

    let body: Record<string, unknown>;
    try {
      const parsed = JSON.parse(rawBody);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Expected JSON object');
      }
      body = parsed as Record<string, unknown>;
    } catch {
      return jsonResponse(
        { error: 'invalid_json', message: 'Request body must be valid JSON.' },
        400,
        respOpts,
      );
    }

    // Silent honeypot drop: bots filling hidden fields never trigger Resend.
    const honeypot = sanitizeText(body.website ?? body.company_url ?? '', 200, true);
    if (honeypot) {
      return jsonResponse(
        {
          success: true,
          message: 'Your inquiry has been received. We will be in touch shortly.',
        },
        200,
        respOpts,
      );
    }

    const name = sanitizeText(body.name, 120, true);
    const email = sanitizeText(body.email, 254, true);
    const subject = sanitizeText(body.subject, 160, true);
    const message = sanitizeText(body.message, 4000, false);
    const notes = sanitizeText(body.notes, 4000, false);
    const venue = sanitizeText(body.venue, 160, true);
    const service = sanitizeText(body.service, 120, true);
    const requestedRecipient = sanitizeText(body.recipient, 254, true).toLowerCase();

    if (email && !isValidEmail(email)) {
      return jsonResponse(
        { error: 'invalid_email', message: 'Please provide a valid email address.' },
        400,
        respOpts,
      );
    }

    if (!email && !message && !notes) {
      return jsonResponse(
        {
          error: 'missing_fields',
          message: 'Please provide contact information and a message.',
        },
        400,
        respOpts,
      );
    }

    const targetRecipient = allowedRecipientSet.has(requestedRecipient)
      ? requestedRecipient
      : config.defaultRecipient.toLowerCase();
    const label = config.recipientLabels?.[targetRecipient] ?? config.siteLabel;
    const emailSubject = subject || `${label} Inquiry`;

    // Preview kill-switch: validate normally, then return safe dry-run JSON without calling Resend.
    if (isPreview) {
      return jsonResponse(
        {
          success: true,
          previewDryRun: true,
          message: 'Preview mode: inquiry validated but not emailed.',
        },
        200,
        respOpts,
      );
    }

    const apiKey = ctx.getEnv('RESEND_API_KEY')?.trim();
    if (!apiKey) {
      return jsonResponse(
        {
          error: 'service_unavailable',
          message: `Email service is not configured yet. Please email ${config.defaultRecipient} directly.`,
        },
        503,
        respOpts,
      );
    }

    const fromEmail =
      ctx.getEnv('RESEND_FROM_EMAIL')?.trim() ||
      config.defaultFrom ||
      `${config.siteLabel} <onboarding@resend.dev>`;

    const lines = [
      name ? `Name: ${name}` : '',
      email ? `Email: ${email}` : '',
      venue ? `Venue: ${venue}` : '',
      service ? `Service / Package: ${service}` : '',
      notes ? `Notes:\n${notes}` : '',
      message ? `Message:\n${message}` : '',
      `\n---\nSent via ${label} website`,
    ].filter(Boolean);

    const resendPayload: Record<string, unknown> = {
      from: fromEmail,
      to: [targetRecipient],
      subject: emailSubject,
      text: lines.join('\n\n'),
    };
    if (email) {
      resendPayload.reply_to = email;
    }

    try {
      const resendRes = await fetchImpl('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(resendPayload),
      });

      if (!resendRes.ok) {
        // Log only non-secret status code; NEVER echo upstream error body to callers.
        console.error(`[contact] Email provider error status=${resendRes.status}`);
        return jsonResponse(
          {
            error: 'send_failed',
            message: `Unable to send your inquiry right now. Please try again or email ${targetRecipient} directly.`,
          },
          502,
          respOpts,
        );
      }

      const resendData = (await resendRes.json().catch(() => ({}))) as { id?: string };
      return jsonResponse(
        {
          success: true,
          ...(resendData?.id ? { id: resendData.id } : {}),
          message: 'Your inquiry has been received. We will be in touch shortly.',
        },
        200,
        respOpts,
      );
    } catch {
      console.error('[contact] Email provider network error');
      return jsonResponse(
        {
          error: 'network_error',
          message: 'Unable to reach email service right now. Please try again shortly.',
        },
        502,
        respOpts,
      );
    }
  }

  return { GET, POST };
}
