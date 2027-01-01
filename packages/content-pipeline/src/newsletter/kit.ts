/**
 * Shared Kit v4 subscriber & preference token helpers for any site in this monorepo.
 *
 * Generalized from BE Unconventional HQ's src/lib/newsletter-prefs.ts:
 *   - Configurable allowedTopics, custom field key, domain separator, and newsletter name.
 *   - Always creates new Kit subscribers with `state: 'inactive'` then adds them to
 *     a Kit form so double opt-in confirmation is never bypassed.
 *   - Zero Node-only imports; runs on Cloudflare Workers and Node 22.
 */

export const LINK_TTL_HOURS = 48;
const DEFAULT_DOMAIN = 'SITE_NEWSLETTER_PREFS_V1';
const KIT_API = 'https://api.kit.com/v4';
const encoder = new TextEncoder();

const b64url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const fromB64url = (s: string): Uint8Array => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

export const normalizeEmail = (email: string): string => String(email ?? '').trim().toLowerCase();

export function parseTopics(raw: unknown, allowedTopics: readonly string[]): string[] {
  const allowed = new Set(allowedTopics.map((t) => t.toLowerCase()));
  if (!allowed.size) return [];
  const list = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
      ? raw.split(',')
      : [];
  const picked = list
    .map((item) => String(item ?? '').trim().toLowerCase())
    .filter((item) => allowed.has(item));
  const unique = [...new Set(picked)];
  return unique.length ? unique : [...allowed];
}

export function formatTopics(topics: readonly string[], allowedTopics: readonly string[]): string {
  return parseTopics(topics, allowedTopics).join(',');
}

async function hmac(secret: string, message: string, domain: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(`${domain}\n${message}`)));
}

export interface TokenOptions {
  domain?: string;
  now?: number;
  ttlHours?: number;
}

/** Issues a signed preference-page token for one email address. */
export async function signPrefsToken(
  secret: string,
  email: string,
  options: TokenOptions = {},
): Promise<string> {
  if (!secret) throw new Error('No signing secret configured');
  const domain = options.domain || DEFAULT_DOMAIN;
  const now = options.now ?? Date.now();
  const ttlHours = options.ttlHours ?? LINK_TTL_HOURS;
  const expires = Math.floor(now / 1000) + ttlHours * 3600;
  const payload = `${normalizeEmail(email)}\n${expires}`;
  return `${b64url(encoder.encode(payload))}.${b64url(await hmac(secret, payload, domain))}`;
}

/** Verifies a preference-page token using constant-time byte comparison. */
export async function verifyPrefsToken(
  secret: string,
  token: string,
  options: TokenOptions = {},
): Promise<string | null> {
  if (!secret || typeof token !== 'string' || token.length > 600) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  let payload: string;
  try {
    payload = new TextDecoder().decode(fromB64url(body));
  } catch {
    return null;
  }
  const [email, expires] = payload.split('\n');
  const now = options.now ?? Date.now();
  if (!email || !/^\d{10}$/.test(expires ?? '') || Number(expires) < now / 1000) return null;
  const domain = options.domain || DEFAULT_DOMAIN;
  const expected = await hmac(secret, payload, domain);
  let given: Uint8Array;
  try {
    given = fromB64url(sig);
  } catch {
    return null;
  }
  if (given.length !== expected.length) return null;
  let diff = 0;
  for (let i = 0; i < given.length; i++) diff |= given[i] ^ expected[i];
  return diff === 0 ? email : null;
}

export function prefsLink(siteUrl: string, token: string, path = '/newsletter/'): string {
  return `${new URL(path, siteUrl).toString()}?t=${encodeURIComponent(token)}`;
}

export function prefsEmail(link: string, newsletterName = 'Newsletter') {
  const safeLink = link.replace(/"/g, '&quot;');
  const safeName = newsletterName.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const text = [
    `Here is your link to update your ${newsletterName} preferences or unsubscribe:`,
    '',
    link,
    '',
    `It works for ${LINK_TTL_HOURS} hours. If you did not ask for it, ignore this email and nothing changes.`,
  ].join('\n');
  const html = `<p>Here is your link to update your ${safeName} preferences or unsubscribe:</p><p><a href="${safeLink}">Manage preferences</a></p><p>It works for ${LINK_TTL_HOURS} hours. If you did not ask for it, ignore this email and nothing changes.</p>`;
  return { subject: `Your ${newsletterName} preferences`, text, html };
}

export interface KitConfig {
  apiKey: string;
  field?: string;
  formId?: string;
}

async function kitFetch(
  apiKey: string,
  method: string,
  path: string,
  body: unknown,
  fetchImpl: typeof fetch,
) {
  const response = await fetchImpl(`${KIT_API}${path}`, {
    method,
    signal: AbortSignal.timeout(15000),
    headers: {
      'X-Kit-Api-Key': apiKey,
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`Kit ${method} ${path.split('?')[0]}: HTTP ${response.status}`);
  }
  return text ? JSON.parse(text) : {};
}

export async function findKitSubscriber(
  cfg: KitConfig,
  email: string,
  fetchImpl: typeof fetch = fetch,
) {
  const q = new URLSearchParams({ email_address: normalizeEmail(email), status: 'all' });
  const result = await kitFetch(cfg.apiKey, 'GET', `/subscribers?${q}`, null, fetchImpl);
  return (result.subscribers ?? [])[0] ?? null;
}

export function topicsOf(
  subscriber: { fields?: Record<string, unknown> } | null | undefined,
  field: string,
  allowedTopics: readonly string[],
): string[] {
  return parseTopics(subscriber?.fields?.[field], allowedTopics);
}

/**
 * Syncs a subscriber to Kit v4 without bypassing double opt-in confirmation.
 * Existing subscribers only get their topics field updated. New subscribers
 * are created `inactive` and then added to `cfg.formId` so Kit sends its
 * confirmation email.
 */
export async function saveKitTopics(
  cfg: KitConfig,
  email: string,
  topics: readonly string[],
  options: { addToForm?: boolean; allowedTopics?: readonly string[]; fetchImpl?: typeof fetch } = {},
): Promise<'updated' | 'invited' | 'skipped'> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const address = normalizeEmail(email);
  const fields = cfg.field && options.allowedTopics?.length
    ? { [cfg.field]: formatTopics(topics, options.allowedTopics) }
    : undefined;
  const existing = await findKitSubscriber(cfg, address, fetchImpl);
  if (existing?.id) {
    if (fields) {
      await kitFetch(
        cfg.apiKey,
        'PUT',
        `/subscribers/${encodeURIComponent(String(existing.id))}`,
        { fields },
        fetchImpl,
      );
    }
    return 'updated';
  }
  if (!options.addToForm || !cfg.formId) return 'skipped';
  await kitFetch(
    cfg.apiKey,
    'POST',
    '/subscribers',
    {
      email_address: address,
      state: 'inactive',
      ...(fields ? { fields } : {}),
    },
    fetchImpl,
  );
  await kitFetch(
    cfg.apiKey,
    'POST',
    `/forms/${encodeURIComponent(cfg.formId)}/subscribers`,
    { email_address: address },
    fetchImpl,
  );
  return 'invited';
}

export async function unsubscribeKit(
  cfg: KitConfig,
  email: string,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  const subscriber = await findKitSubscriber(cfg, email, fetchImpl);
  if (!subscriber?.id) return false;
  await kitFetch(
    cfg.apiKey,
    'POST',
    `/subscribers/${encodeURIComponent(String(subscriber.id))}/unsubscribe`,
    {},
    fetchImpl,
  );
  return true;
}
