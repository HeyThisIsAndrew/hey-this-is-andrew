/**
 * Runtime-agnostic security headers, preview-environment kill-switch,
 * input validation, and rate-limiting helpers for creator API routes.
 *
 * Zero Node-only imports and zero creator-specific constants.
 */

export interface SecurityHeaderOptions {
  contentType?: string;
  isPreview?: boolean;
  isHttps?: boolean;
  extra?: Record<string, string>;
}

/** Standard hardened API response headers (non-cacheable, noindex, nosniff). */
export function buildApiSecurityHeaders(options: SecurityHeaderOptions = {}): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': options.contentType || 'application/json',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'X-Robots-Tag': 'noindex, nofollow',
    ...(options.extra || {}),
  };
  if (options.isHttps) {
    headers['Strict-Transport-Security'] = 'max-age=31536000';
  }
  if (options.isPreview) {
    headers['X-Preview-Mode'] = 'active';
  }
  return headers;
}

export interface PreviewCheckInput {
  requestUrl: string;
  getEnv: (key: string) => string | undefined;
  canonicalWorkersHost: string;
}

/**
 * Detect whether the current request is executing in a preview environment.
 * Returns true when any explicit preview env flag is set or when running on
 * a non-canonical `*.workers.dev` preview alias hostname.
 */
export function isPreviewEnvironment(input: PreviewCheckInput): boolean {
  const environment = (input.getEnv('ENVIRONMENT') || '').trim().toLowerCase();
  const cfPreview = (input.getEnv('CF_PREVIEW') || '').trim();
  const publicNoindex = (input.getEnv('PUBLIC_NOINDEX') || '').trim();

  if (environment === 'preview' || cfPreview === '1' || publicNoindex === '1') {
    return true;
  }

  try {
    const host = new URL(input.requestUrl).hostname.toLowerCase();
    const canonical = input.canonicalWorkersHost.toLowerCase();
    if (host.endsWith('.workers.dev') && host !== canonical) {
      return true;
    }
  } catch {
    return false;
  }

  return false;
}

/** Check an Origin header against the request origin and allowed hosts. */
export function isAllowedOrigin(
  request: Request,
  allowedHosts: readonly string[],
  canonicalWorkersHost?: string,
): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true; // Non-browser clients / same-origin requests omitting Origin.

  let originUrl: URL;
  let reqUrl: URL;
  try {
    originUrl = new URL(origin);
    reqUrl = new URL(request.url);
  } catch {
    return false;
  }

  const host = originUrl.hostname.toLowerCase();
  if (host === reqUrl.hostname.toLowerCase()) return true;
  if (host === 'localhost' || host === '127.0.0.1') return true;
  if (allowedHosts.some((allowed) => host === allowed.toLowerCase())) return true;

  if (canonicalWorkersHost) {
    const suffix = `-${canonicalWorkersHost.toLowerCase()}`;
    if (host.endsWith(suffix)) return true;
  }

  return false;
}

/** Strip ASCII control chars; optionally strip CR/LF for single-line headers. */
export function sanitizeText(value: unknown, maxLength: number, singleLine = false): string {
  if (typeof value !== 'string') return '';
  let cleaned = value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  if (singleLine) {
    cleaned = cleaned.replace(/[\r\n]+/g, ' ');
  }
  return cleaned.trim().slice(0, maxLength);
}

const EMAIL_RE = /^[^\s@<>()[\]\\.,;:\"]+@(?:[^\s@<>()[\]\\.,;:\"]+\.)+[^\s@<>()[\]\\.,;:\"]{2,}$/;

export function isValidEmail(email: string): boolean {
  if (!email || email.length > 254) return false;
  if (/[\r\n]/.test(email)) return false;
  return EMAIL_RE.test(email);
}

export interface RateLimitEntry {
  count: number;
  resetAt: number;
}

export interface RateLimiter {
  check(key: string, now?: number): { allowed: boolean; retryAfterSec: number };
}

/** Simple in-memory fixed-window rate limiter fallback when no platform binding is present. */
export function createMemoryRateLimiter(maxRequests = 5, windowMs = 60_000): RateLimiter {
  const buckets = new Map<string, RateLimitEntry>();

  return {
    check(key: string, now = Date.now()) {
      // Opportunistically prune expired keys to keep memory bounded.
      if (buckets.size > 500) {
        for (const [k, v] of buckets) {
          if (now >= v.resetAt) buckets.delete(k);
        }
      }

      const safeKey = key || 'unknown';
      const existing = buckets.get(safeKey);
      if (!existing || now >= existing.resetAt) {
        buckets.set(safeKey, { count: 1, resetAt: now + windowMs });
        return { allowed: true, retryAfterSec: 0 };
      }

      if (existing.count >= maxRequests) {
        const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
        return { allowed: false, retryAfterSec };
      }

      existing.count += 1;
      return { allowed: true, retryAfterSec: 0 };
    },
  };
}

export function extractClientIp(request: Request): string {
  const cfIp = request.headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;
  const xff = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (xff) return xff;
  return 'unknown';
}
