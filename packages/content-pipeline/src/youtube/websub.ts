/**
 * Pure, runtime-agnostic YouTube WebSub verification & dispatch helpers.
 * Supports constant-time HMAC-SHA256 (`X-Hub-Signature-256`) and HMAC-SHA1
 * (`X-Hub-Signature`) verification via Web Crypto `crypto.subtle.verify`.
 *
 * Zero creator-specific constants or Node-only imports (Cloudflare Workers safe).
 */

export interface WebSubHandshakeResult {
  status: number;
  body: string;
}

export interface WebSubVerifyOptions {
  secret: string;
  bodyBuffer: ArrayBuffer | Uint8Array;
  signature256?: string | null;
  signature1?: string | null;
}

export interface WebSubVerifyResult {
  valid: boolean;
  reason?: 'missing_secret' | 'missing_signature' | 'malformed_signature' | 'mismatch';
  algorithm?: 'SHA-256' | 'SHA-1';
}

function hexToBytes(hex: string): Uint8Array | null {
  if (!hex || hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) return null;
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

/**
 * Validate a YouTube WebSub GET challenge handshake against an explicit
 * allowlist of expected topic URLs.
 */
export function validateWebSubHandshake(
  url: URL,
  allowedTopics: readonly string[],
): WebSubHandshakeResult {
  const mode = url.searchParams.get('hub.mode');
  const challenge = url.searchParams.get('hub.challenge');
  const topic = url.searchParams.get('hub.topic');

  if ((mode !== 'subscribe' && mode !== 'unsubscribe') || !challenge) {
    return { status: 400, body: 'Invalid WebSub handshake' };
  }

  if (!topic || !allowedTopics.includes(topic)) {
    return { status: 400, body: 'Invalid WebSub topic' };
  }

  return { status: 200, body: challenge };
}

/**
 * Build the canonical pair of YouTube feed topic URLs for a channel ID.
 */
export function youtubeTopicUrls(channelId: string): string[] {
  return [
    `https://www.youtube.com/xml/feeds/videos.xml?channel_id=${channelId}`,
    `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`,
  ];
}

/**
 * Verify a WebSub POST notification using constant-time HMAC verification.
 * Prefers `X-Hub-Signature-256` (SHA-256) when present; otherwise checks
 * `X-Hub-Signature` (SHA-1) for compatibility with Google's PubSubHubbub hub.
 */
export async function verifyWebSubSignature(
  options: WebSubVerifyOptions,
): Promise<WebSubVerifyResult> {
  const secret = (options.secret || '').trim();
  if (!secret) {
    return { valid: false, reason: 'missing_secret' };
  }

  const sig256 = (options.signature256 || '').trim();
  const sig1 = (options.signature1 || '').trim();

  if (!sig256 && !sig1) {
    return { valid: false, reason: 'missing_signature' };
  }

  let algorithm: 'SHA-256' | 'SHA-1';
  let givenHex: string | null = null;

  if (sig256) {
    algorithm = 'SHA-256';
    const match = /^sha256=([0-9a-f]{64})$/i.exec(sig256);
    givenHex = match ? match[1] : null;
  } else {
    algorithm = 'SHA-1';
    const match = /^sha1=([0-9a-f]{40})$/i.exec(sig1);
    givenHex = match ? match[1] : null;
  }

  const givenBytes = givenHex ? hexToBytes(givenHex) : null;
  if (!givenBytes) {
    return { valid: false, reason: 'malformed_signature', algorithm };
  }

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: algorithm },
    false,
    ['verify'],
  );

  const data =
    options.bodyBuffer instanceof Uint8Array
      ? options.bodyBuffer
      : new Uint8Array(options.bodyBuffer);

  const ok = await crypto.subtle.verify('HMAC', key, givenBytes as BufferSource, data as BufferSource);
  return ok
    ? { valid: true, algorithm }
    : { valid: false, reason: 'mismatch', algorithm };
}

/** Check whether a YouTube Atom webhook payload announces a video update or deletion. */
export function hasYouTubeVideoEvent(xmlText: string): boolean {
  if (!xmlText || typeof xmlText !== 'string') return false;
  return xmlText.includes('<yt:videoId>') || xmlText.includes('<at:deleted-entry');
}

export interface HandleWebhookOptions {
  request: Request;
  getEnv: (key: string) => string | undefined;
  allowedTopics: readonly string[];
  canonicalWorkersHost: string;
  defaultRepo: string;
  fetchImpl?: typeof fetch;
  userAgent?: string;
}

function webhookHeaders(isPreview: boolean, isHttps: boolean): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'X-Robots-Tag': 'noindex, nofollow',
  };
  if (isHttps) {
    headers['Strict-Transport-Security'] = 'max-age=31536000';
  }
  if (isPreview) {
    headers['X-Preview-Mode'] = 'active';
  }
  return headers;
}

function isWebhookPreview(url: URL, getEnv: (key: string) => string | undefined, canonicalWorkersHost: string): boolean {
  if (getEnv('ENVIRONMENT') === 'preview' || getEnv('CF_PREVIEW') === '1' || getEnv('PUBLIC_NOINDEX') === '1') {
    return true;
  }
  const host = url.hostname.toLowerCase();
  if (host.endsWith('.workers.dev') && host !== canonicalWorkersHost.toLowerCase()) {
    return true;
  }
  return false;
}

export async function handleYouTubeWebhookGet(options: Pick<HandleWebhookOptions, 'request' | 'getEnv' | 'allowedTopics' | 'canonicalWorkersHost'>): Promise<Response> {
  const url = new URL(options.request.url);
  const preview = isWebhookPreview(url, options.getEnv, options.canonicalWorkersHost);
  const headers = webhookHeaders(preview, url.protocol === 'https:');
  const result = validateWebSubHandshake(url, options.allowedTopics);
  return new Response(result.body, { status: result.status, headers });
}

export async function handleYouTubeWebhookPost(options: HandleWebhookOptions): Promise<Response> {
  const url = new URL(options.request.url);
  const preview = isWebhookPreview(url, options.getEnv, options.canonicalWorkersHost);
  const headers = webhookHeaders(preview, url.protocol === 'https:');

  if (preview) {
    return new Response('Preview mode: webhook blocked', { status: 403, headers });
  }

  const websubSecret =
    options.getEnv('WEBSUB_SECRET')?.trim() ||
    options.getEnv('YOUTUBE_WEBHOOK_SECRET')?.trim();
  const dispatchToken = options.getEnv('GITHUB_DISPATCH_TOKEN')?.trim();
  if (!websubSecret || !dispatchToken) {
    return new Response('Server configuration error', { status: 503, headers });
  }

  const bodyBuffer = await options.request.arrayBuffer();
  const verification = await verifyWebSubSignature({
    secret: websubSecret,
    bodyBuffer,
    signature256: options.request.headers.get('x-hub-signature-256'),
    signature1: options.request.headers.get('x-hub-signature'),
  });

  if (!verification.valid) {
    const msg =
      verification.reason === 'missing_signature' ? 'Missing signature' : 'Invalid signature';
    return new Response(msg, { status: 403, headers });
  }

  const xmlText = new TextDecoder().decode(bodyBuffer);
  if (!hasYouTubeVideoEvent(xmlText)) {
    return new Response('OK', { status: 200, headers });
  }

  const repo = options.getEnv('GITHUB_DISPATCH_REPO')?.trim() || options.defaultRepo;
  const dispatchUrl = `https://api.github.com/repos/${repo}/dispatches`;
  const fetchImpl = options.fetchImpl ?? fetch;

  try {
    const res = await fetchImpl(dispatchUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${dispatchToken}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': options.userAgent || 'CreatorPlatform-WebSub/1.0',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        event_type: 'content-published',
        client_payload: {
          source: 'youtube-websub',
          timestamp: new Date().toISOString(),
        },
      }),
    });

    if (!res.ok) {
      return new Response('Dispatch failed', { status: 500, headers });
    }
  } catch {
    return new Response('Internal server error', { status: 500, headers });
  }

  return new Response('OK', { status: 200, headers });
}
