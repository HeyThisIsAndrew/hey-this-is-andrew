/**
 * A tile's accent, taken from its own picture at build time: a file under
 * public/, a file under src/, or a remote thumbnail. Never throws: a picture
 * that cannot be read gives the neutral silver.
 */
import path from 'node:path';
import { sampleAccent, NEUTRAL_ACCENT } from './gear-accent';

const base = import.meta.env.BASE_URL.replace(/\/$/, '');
const pending = new Map<string, Promise<string>>();

async function read(src: string): Promise<string> {
  if (!/^https?:\/\//.test(src)) {
    const local = base && src.startsWith(`${base}/`) ? src.slice(base.length) : src;
    const root = local.startsWith('src/') ? process.cwd() : path.join(process.cwd(), 'public');
    return sampleAccent(path.join(root, local));
  }
  try {
    // The colour of a thumbnail is the same at 320px.
    const small = src.replace(/(i\.ytimg\.com\/vi(?:_webp)?\/[^/]+\/)(?:maxres|sd|hq)default/, '$1mqdefault');
    const res = await fetch(small, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return NEUTRAL_ACCENT;
    return await sampleAccent(small, new Uint8Array(await res.arrayBuffer()));
  } catch {
    return NEUTRAL_ACCENT;
  }
}

export function tileAccent(src?: string | null): Promise<string> {
  if (!src) return Promise.resolve(NEUTRAL_ACCENT);
  const hit = pending.get(src) ?? read(src);
  pending.set(src, hit);
  return hit;
}
