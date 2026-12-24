/**
 * Versioned YouTube thumbnails (ported from BeUnconventionalHQ `thumbnail-version.ts`).
 *
 * Every i.ytimg.com rendition of a video answers with an ETag equal to the
 * thumbnail's upload time in seconds (e.g. `"1797019776"`). Storing that
 * decimal value as `thumbnailVersion` and emitting `?v=<lowercase-hex>`
 * (YouTube's own hex query format) lets caches stay long-lived while ensuring
 * updated thumbnails bust browser and CDN caches immediately.
 *
 * Pure, browser/Workers-safe module with zero creator-specific constants.
 */

const YT_THUMB_HOST = 'i.ytimg.com';
const VERSION = /^\d{1,12}$/;

/** The decimal version digits from an i.ytimg.com ETag (`"1797019776"` or `W/"..."`), or ''. */
export function parseThumbnailEtag(etag: unknown): string {
  const m = /^(?:W\/)?"?(\d{1,12})"?$/.exec(String(etag ?? '').trim());
  return m ? m[1] : '';
}

/** Whether a value is a usable decimal thumbnail version string. */
export function isThumbnailVersion(value: unknown): value is string {
  return typeof value === 'string' && VERSION.test(value);
}

/** Convert a stored decimal thumbnail version to YouTube's lowercase hex `?v=` form. */
export function thumbnailVersionHex(value: unknown): string {
  return isThumbnailVersion(value) ? Number(value).toString(16) : '';
}

/** Strict pattern for lowercase hex thumbnail version query values. */
export const THUMB_HEX = /^[0-9a-f]{1,10}$/;

/**
 * Append `?v=<hex>` to an `i.ytimg.com` thumbnail URL when `version` is valid.
 * Non-YouTube URLs or invalid versions are returned unchanged.
 */
export function versionedThumbnail(url: string, version: unknown): string {
  if (!url || !isThumbnailVersion(version)) return url;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }
  if (parsed.hostname !== YT_THUMB_HOST) return url;
  parsed.searchParams.set('v', thumbnailVersionHex(version));
  return parsed.toString();
}

/** Extract the hex version parameter carried by a thumbnail URL, or ''. */
export function thumbnailVersionOf(url: unknown): string {
  const m = /[?&]v=([0-9a-f]{1,10})(?:&|$)/.exec(String(url ?? ''));
  return m ? m[1] : '';
}

export interface HeadFetchResponse {
  ok: boolean;
  headers: { get(name: string): string | null };
}

export type HeadFetchLike = (
  url: string,
  init?: { method?: string; signal?: AbortSignal },
) => Promise<HeadFetchResponse>;

/**
 * Read one video's thumbnail version via HEAD on `maxresdefault` (falling back
 * to `hqdefault`). Returns '' when unreachable so callers preserve prior state.
 */
export async function fetchThumbnailVersion(
  id: string,
  fetchImpl: HeadFetchLike = fetch,
  timeoutMs = 4000,
): Promise<string> {
  for (const rendition of ['maxresdefault', 'hqdefault']) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetchImpl(`https://${YT_THUMB_HOST}/vi/${id}/${rendition}.jpg`, {
        method: 'HEAD',
        signal: ctrl.signal,
      });
      if (!res.ok) continue;
      const version = parseThumbnailEtag(res.headers.get('etag'));
      if (version) return version;
    } catch {
      // Try next rendition.
    } finally {
      clearTimeout(timer);
    }
  }
  return '';
}

/** Read thumbnail versions for many video IDs with bounded concurrency. */
export async function fetchThumbnailVersions(
  ids: string[],
  fetchImpl: HeadFetchLike = fetch,
  concurrency = 8,
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  let next = 0;
  const worker = async () => {
    while (next < ids.length) {
      const id = ids[next++];
      const version = await fetchThumbnailVersion(id, fetchImpl);
      if (version) out.set(id, version);
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(Math.max(1, concurrency), ids.length) }, worker),
  );
  return out;
}
