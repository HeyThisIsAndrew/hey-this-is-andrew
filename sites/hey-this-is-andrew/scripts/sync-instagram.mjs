#!/usr/bin/env node
/**
 * scripts/sync-instagram.mjs: isolated multi-account Instagram media sync.
 *
 *   node scripts/sync-instagram.mjs --profile ccc --execute
 *   node scripts/sync-instagram.mjs --profile stm --execute
 *
 * Strict isolation:
 *   - Capture Create Caffeinate (`--profile ccc`) uses CCC_INSTAGRAM_ACCESS_TOKEN
 *     and CCC_INSTAGRAM_USER_ID, writing strictly to src/data/instagram-feed.json,
 *     src/assets/instagram/, public/reels/, and src/data/instagram-media-todo.md.
 *   - Sip the Magic (`--profile stm`) uses STM_INSTAGRAM_ACCESS_TOKEN and
 *     STM_INSTAGRAM_USER_ID (required; never guesses a handle, never falls back to
 *     CCC), writing strictly to src/data/stm-instagram-feed.json,
 *     src/assets/stm-instagram/, public/stm-reels/, and
 *     src/data/stm-instagram-media-todo.md.
 *
 * Safeguards:
 *   - Dry-run by default; pass --execute to write files or prune orphans.
 *   - Missing or expired tokens skip/retain gracefully without deleting local media.
 *   - Strips expiring signed CDN URLs (`videoUrl`, and `url` once self-hosted) and
 *     suppresses no-op commits caused by daily `oe=` / `oh=` signature churn.
 *   - Optional `--refresh-media` refetches covers for published Reels/posts.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const defaultRoot = path.resolve(path.dirname(__filename), '..');

export const LIMIT = 35;

/**
 * Isolated per-brand Instagram profiles.
 * Note: STM does NOT guess an Instagram handle or user ID; STM_INSTAGRAM_USER_ID
 * must be explicitly supplied after owner confirmation.
 */
export const BRAND_PROFILES = Object.freeze({
  ccc: Object.freeze({
    id: 'ccc',
    brand: 'capture-create-caffeinate',
    label: 'Capture Create Caffeinate',
    tokenEnv: 'CCC_INSTAGRAM_ACCESS_TOKEN',
    userIdEnv: 'CCC_INSTAGRAM_USER_ID',
    requireUserId: false,
    preserveChildIdForCarousel: true,
    feedFile: 'src/data/instagram-feed.json',
    assetsDir: 'src/assets/instagram',
    assetsRelPrefix: 'instagram',
    reelsDir: 'public/reels',
    reelsRelPrefix: 'reels',
    todoFile: 'src/data/instagram-media-todo.md',
    defaultCaption: 'Capture Create Caffeinate',
  }),
  stm: Object.freeze({
    id: 'stm',
    brand: 'sip-the-magic',
    label: 'Sip the Magic',
    tokenEnv: 'STM_INSTAGRAM_ACCESS_TOKEN',
    userIdEnv: 'STM_INSTAGRAM_USER_ID',
    requireUserId: true,
    preserveChildIdForCarousel: false,
    feedFile: 'src/data/stm-instagram-feed.json',
    assetsDir: 'src/assets/stm-instagram',
    assetsRelPrefix: 'stm-instagram',
    reelsDir: 'public/stm-reels',
    reelsRelPrefix: 'stm-reels',
    todoFile: 'src/data/stm-instagram-media-todo.md',
    defaultCaption: 'Sip the Magic',
  }),
});

/**
 * Assert strict credential, user-ID, and filesystem isolation across profiles.
 */
export function assertProfileIsolation(profile, allProfiles = BRAND_PROFILES, envSource = process.env) {
  if (!profile) throw new Error('Instagram profile is required.');
  const others = Object.values(allProfiles).filter((p) => p.id !== profile.id);

  for (const other of others) {
    if (profile.tokenEnv === other.tokenEnv) {
      throw new Error(`Profile isolation violation: ${profile.id} and ${other.id} share tokenEnv ${profile.tokenEnv}`);
    }
    if (profile.userIdEnv === other.userIdEnv) {
      throw new Error(`Profile isolation violation: ${profile.id} and ${other.id} share userIdEnv ${profile.userIdEnv}`);
    }
    if (path.normalize(profile.feedFile) === path.normalize(other.feedFile)) {
      throw new Error(`Profile isolation violation: ${profile.id} and ${other.id} share feedFile ${profile.feedFile}`);
    }
    if (path.normalize(profile.assetsDir) === path.normalize(other.assetsDir)) {
      throw new Error(`Profile isolation violation: ${profile.id} and ${other.id} share assetsDir ${profile.assetsDir}`);
    }
    if (path.normalize(profile.reelsDir) === path.normalize(other.reelsDir)) {
      throw new Error(`Profile isolation violation: ${profile.id} and ${other.id} share reelsDir ${profile.reelsDir}`);
    }
    if (path.normalize(profile.todoFile) === path.normalize(other.todoFile)) {
      throw new Error(`Profile isolation violation: ${profile.id} and ${other.id} share todoFile ${profile.todoFile}`);
    }

    const thisUserId = (envSource[profile.userIdEnv] || '').trim();
    const otherUserId = (envSource[other.userIdEnv] || '').trim();
    if (thisUserId && otherUserId && thisUserId === otherUserId) {
      throw new Error(
        `Cross-brand user ID collision: ${profile.userIdEnv} and ${other.userIdEnv} resolve to the same account ID.`,
      );
    }
  }
}

export function resolveProfile(profileId = 'ccc', envSource = process.env) {
  const key = String(profileId || '').trim().toLowerCase();
  const profile = BRAND_PROFILES[key];
  if (!profile) {
    throw new Error(`Unknown Instagram profile "${profileId}". Valid profiles: ${Object.keys(BRAND_PROFILES).join(', ')}`);
  }
  assertProfileIsolation(profile, BRAND_PROFILES, envSource);
  return profile;
}

export function parseCliArgs(argv = process.argv.slice(2)) {
  const opts = {
    profile: 'ccc',
    execute: argv.includes('--execute'),
    refreshMedia: argv.includes('--refresh-media'),
  };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--profile' && argv[i + 1]) {
      opts.profile = argv[++i];
    } else if (argv[i].startsWith('--profile=')) {
      opts.profile = argv[i].slice('--profile='.length);
    }
  }
  return opts;
}

async function fetchWithTimeout(fetchImpl, url, ms = 15000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetchImpl(url, { signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}

/**
 * Strip volatile CDN signing query parameters so diff comparisons ignore
 * daily rotating `oe=` / `oh=` tokens.
 */
export function normalizeMediaUrlForDiff(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  try {
    const parsed = new URL(rawUrl);
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return rawUrl.split('?')[0];
  }
}

/**
 * Produce a stable JSON string for change detection (ignoring rotating CDN URL
 * signatures and transient download-only fields).
 */
export function stableFeedSignature(rows) {
  const normalized = (Array.isArray(rows) ? rows : []).map((row) => {
    if (!row || typeof row !== 'object') return row;
    const { url, videoUrl: _videoUrl, ...rest } = row;
    return {
      ...rest,
      ...(rest.localImage ? {} : url ? { urlKey: normalizeMediaUrlForDiff(url) } : {}),
    };
  });
  return JSON.stringify(normalized);
}

/**
 * Prepare a row for durable JSON persistence:
 * - Always removes expiring `videoUrl`.
 * - Removes expiring signed `url` once `localImage` is self-hosted on disk.
 */
export function sanitizeRowForPersistence(row) {
  const { videoUrl: _videoUrl, ...rest } = row;
  if (rest.localImage) {
    delete rest.url;
  }
  return rest;
}

/** Flatten Graph API media into profile-scoped feed rows. */
export function fromApi(items, profile) {
  const defaultCaption = profile?.defaultCaption || 'Instagram';
  const preserveChildId = profile?.preserveChildIdForCarousel ?? false;
  const rows = [];

  for (const item of Array.isArray(items) ? items : []) {
    const caption = item.caption || '';
    const first = caption.split('\n')[0].trim() || defaultCaption;
    let id = String(item.id);
    let url = item.media_type === 'VIDEO' ? item.thumbnail_url : item.media_url;
    let mediaType = item.media_type;
    let slides;

    if (item.children?.data?.length) {
      const children = item.children.data.filter((c) => c && c.media_url);
      if (children.length === 0) continue;
      const primary = children.find((c) => c.media_type !== 'VIDEO') || children[0];
      if (!primary?.media_url) continue;

      if (preserveChildId) {
        id = String(primary.id);
        url = primary.media_url;
        mediaType = 'CAROUSEL_ITEM';
      } else {
        id = String(item.id);
        url = primary.media_url;
        mediaType = 'CAROUSEL_ALBUM';
        slides = children.slice(0, 10).map((c) => ({
          id: String(c.id),
          mediaType: c.media_type === 'VIDEO' ? 'VIDEO' : 'IMAGE',
          url: c.media_url,
        }));
      }
    }

    if (!url) continue;
    rows.push({
      id,
      ...(profile?.brand ? { brand: profile.brand } : {}),
      ...(item.children?.data?.length ? { parentId: String(item.id) } : {}),
      url,
      videoUrl: item.media_type === 'VIDEO' && !item.children?.data?.length ? item.media_url : undefined,
      caption: first,
      fullCaption: caption,
      permalink: item.permalink,
      mediaType,
      timestamp: item.timestamp,
      orientation: 'vertical',
      ...(slides ? { slides } : {}),
    });
  }

  return rows;
}

async function readApi(profile, envSource, fetchImpl, log, warn) {
  const token = (envSource[profile.tokenEnv] || '').trim();
  const rawUserId = (envSource[profile.userIdEnv] || '').trim();

  if (!token) {
    log(`[sync:instagram:${profile.id}] ${profile.tokenEnv} not set.`);
    return { status: 'missing_token', rows: null };
  }

  if (profile.requireUserId && !rawUserId) {
    log(`[sync:instagram:${profile.id}] ${profile.userIdEnv} not set; refusing to guess account ID or fall back to "me".`);
    return { status: 'missing_user_id', rows: null };
  }

  const userId = rawUserId || 'me';
  const fields = 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,children{id,media_url,media_type}';
  const url = `https://graph.instagram.com/${encodeURIComponent(userId)}/media?fields=${fields}&limit=${LIMIT}&access_token=${encodeURIComponent(token)}`;

  try {
    const res = await fetchWithTimeout(fetchImpl, url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const data = Array.isArray(json.data) ? json.data : [];
    const rows = fromApi(data, profile);
    const apiIds = new Set(data.map((d) => String(d.id)));
    for (const r of rows) apiIds.add(String(r.id));
    const oldest = data.reduce((m, d) => (d.timestamp && (!m || d.timestamp < m) ? d.timestamp : m), '');
    log(`[sync:instagram:${profile.id}] API returned ${rows.length} items.`);
    return { status: 'ok', rows, apiIds, oldest };
  } catch (err) {
    warn(`[sync:instagram:${profile.id}] API fetch failed (${err.message}); retaining cached feed.`);
    return { status: 'error', rows: null };
  }
}

async function downloadImageFile(url, targetFile, relPath, { fetchImpl, forceRefresh, warn, id }) {
  if (!forceRefresh && fs.existsSync(targetFile)) {
    const meta = await sharp(targetFile).metadata();
    return { localImage: relPath, width: meta.width, height: meta.height };
  }
  if (!url) return null;
  try {
    const res = await fetchWithTimeout(fetchImpl, url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    const out = await sharp(buf)
      .rotate()
      .resize({ width: 1440, withoutEnlargement: true })
      .webp({ quality: 90 })
      .toBuffer({ resolveWithObject: true });
    fs.mkdirSync(path.dirname(targetFile), { recursive: true });
    fs.writeFileSync(targetFile, out.data);
    return { localImage: relPath, width: out.info.width, height: out.info.height };
  } catch (err) {
    warn(`[sync:instagram] Could not download ${id} (${err.message}).`);
    return null;
  }
}

async function downloadReel(row, reelsDir, reelsRelPrefix, { fetchImpl, warn, execute }) {
  const rel = `${reelsRelPrefix}/${row.id}.mp4`;
  const file = path.join(reelsDir, `${row.id}.mp4`);
  if (fs.existsSync(file)) return rel;
  if (!execute || !row.videoUrl) return null;
  try {
    const res = await fetchWithTimeout(fetchImpl, row.videoUrl, 60000);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    fs.mkdirSync(reelsDir, { recursive: true });
    const raw = path.join(reelsDir, `${row.id}.src.mp4`);
    fs.writeFileSync(raw, Buffer.from(await res.arrayBuffer()));
    const ff = spawnSync('ffmpeg', [
      '-y', '-loglevel', 'error', '-i', raw,
      '-vf', "scale='min(720,iw)':-2", '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26',
      '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', file,
    ]);
    if (ff.status === 0 && fs.existsSync(file)) fs.rmSync(raw);
    else fs.renameSync(raw, file);
    return rel;
  } catch (err) {
    warn(`[sync:instagram] Could not download reel ${row.id} (${err.message}).`);
    return null;
  }
}

/**
 * Remove orphaned image files strictly inside `assetsDir` that are no longer
 * referenced by any row (or slide) in `rows`.
 */
export function pruneOrphanedMedia(assetsDir, rows) {
  if (!fs.existsSync(assetsDir)) return [];
  const referenced = new Set();
  for (const row of Array.isArray(rows) ? rows : []) {
    if (typeof row?.localImage === 'string') referenced.add(path.basename(row.localImage));
    for (const slide of Array.isArray(row?.slides) ? row.slides : []) {
      if (typeof slide?.localImage === 'string') referenced.add(path.basename(slide.localImage));
    }
  }
  const removed = [];
  for (const entry of fs.readdirSync(assetsDir, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    if (!/\.(webp|jpg|jpeg|png)$/i.test(entry.name)) continue;
    if (referenced.has(entry.name)) continue;
    try {
      fs.rmSync(path.join(assetsDir, entry.name));
      removed.push(entry.name);
    } catch {
      // Non-fatal clutter cleanup.
    }
  }
  return removed;
}

export function writeJsonAtomic(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
    fs.renameSync(tmp, filePath);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

export async function runInstagramSync(options = {}) {
  const envSource = options.envSource ?? process.env;
  const root = options.root ?? defaultRoot;
  const fetchImpl = options.fetchImpl ?? fetch;
  const log = options.log ?? console.log;
  const warn = options.warn ?? console.warn;
  const execute = options.execute ?? false;
  const refreshMedia = options.refreshMedia ?? false;

  const profile = resolveProfile(options.profile ?? 'ccc', envSource);
  const feedPath = path.join(root, profile.feedFile);
  const assetsDir = path.join(root, profile.assetsDir);
  const reelsDir = path.join(root, profile.reelsDir);
  const todoPath = path.join(root, profile.todoFile);

  let cached = [];
  if (fs.existsSync(feedPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(feedPath, 'utf8'));
      if (Array.isArray(parsed)) cached = parsed;
    } catch {
      cached = [];
    }
  }

  const apiResult = await readApi(profile, envSource, fetchImpl, log, warn);

  // For optional profiles like STM, missing credentials cleanly skip without touching disk.
  if ((apiResult.status === 'missing_token' || apiResult.status === 'missing_user_id') && profile.requireUserId) {
    return { ok: true, skipped: true, changed: false, profile: profile.id, count: cached.length, pruned: [] };
  }

  // Merge: API rows win for carried fields; cached rows preserve hand-set fields and are retained on failure.
  const byId = new Map(cached.map((r) => [String(r.id), r]));
  for (const row of apiResult.rows || []) {
    const prev = byId.get(String(row.id)) || {};
    byId.set(String(row.id), { ...prev, ...row });
  }
  const rows = [...byId.values()].sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));

  if (execute) fs.mkdirSync(assetsDir, { recursive: true });

  const missing = [];
  for (const row of rows) {
    const safeId = String(row.id).replace(/[^a-zA-Z0-9_-]/g, '');
    const targetFile = path.join(assetsDir, `${safeId}.webp`);
    const relPath = `${profile.assetsRelPrefix}/${safeId}.webp`;

    if (execute) {
      const got = await downloadImageFile(row.url, targetFile, relPath, {
        fetchImpl,
        forceRefresh: refreshMedia,
        warn,
        id: row.id,
      });
      if (got) Object.assign(row, got);
      else if (row.localImage && fs.existsSync(path.join(assetsDir, path.basename(row.localImage)))) {
        // Keep existing localImage when API token is missing/expired.
      } else {
        missing.push(row);
      }
    } else if (fs.existsSync(targetFile)) {
      row.localImage = row.localImage || relPath;
    }

    // Download carousel slide images when present (STM profile).
    if (execute && Array.isArray(row.slides)) {
      const updatedSlides = [];
      for (let idx = 0; idx < row.slides.length; idx += 1) {
        const slide = row.slides[idx];
        const slideFile = path.join(assetsDir, `${safeId}-${idx}.webp`);
        const slideRel = `${profile.assetsRelPrefix}/${safeId}-${idx}.webp`;
        const slideGot = slide.url
          ? await downloadImageFile(slide.url, slideFile, slideRel, {
              fetchImpl,
              forceRefresh: refreshMedia,
              warn,
              id: `${row.id}-${idx}`,
            })
          : null;
        const { url: _slideUrl, ...cleanSlide } = slide;
        updatedSlides.push({
          ...cleanSlide,
          ...(slideGot || {}),
        });
      }
      row.slides = updatedSlides;
    }
  }

  const reelProblems = [];
  const apiIds = apiResult.status === 'ok' ? apiResult.apiIds : null;
  const apiOldest = apiResult.status === 'ok' ? apiResult.oldest : '';

  for (const row of rows.filter((r) => r.mediaType === 'VIDEO')) {
    if (apiIds) {
      if (apiIds.has(String(row.id))) delete row.removedFromInstagram;
      else if (apiOldest && String(row.timestamp || '') >= apiOldest) row.removedFromInstagram = true;
    }
    const localVideo = row.removedFromInstagram
      ? null
      : await downloadReel(row, reelsDir, profile.reelsRelPrefix, { fetchImpl, warn, execute });
    if (localVideo) row.localVideo = localVideo;
    const state = row.removedFromInstagram
      ? 'NOT on the account any more (removed or private)'
      : localVideo
        ? `self-hosted (${localVideo})`
        : apiIds && !row.videoUrl
          ? 'on the account, but the API gives no file (copyrighted audio): embed only'
          : 'not downloaded (no token, dry-run, or download failed): embed only';
    log(`[sync:instagram:${profile.id}] reel ${row.permalink}: ${state}`);
    if (!localVideo) reelProblems.push({ row, state });
  }

  const persistedRows = rows.map(sanitizeRowForPersistence);
  const changed = stableFeedSignature(cached) !== stableFeedSignature(persistedRows);

  let pruned = [];
  if (execute) {
    if (changed) {
      writeJsonAtomic(feedPath, persistedRows);
      log(`[sync:instagram:${profile.id}] Updated ${profile.feedFile} (${persistedRows.length} items).`);
    } else {
      log(`[sync:instagram:${profile.id}] Feed unchanged (signature churn suppressed); skipping JSON write.`);
    }

    // Prune orphans only when we received an authoritative API response.
    if (apiResult.status === 'ok' && persistedRows.length > 0) {
      pruned = pruneOrphanedMedia(assetsDir, persistedRows);
      if (pruned.length > 0) {
        log(`[sync:instagram:${profile.id}] Pruned ${pruned.length} orphaned media file(s).`);
      }
    }

    if (missing.length) {
      const lines = [
        `# TODO (Andrew): ${profile.label} photos that could not be self-hosted`,
        '',
        `The site shows only photos stored in \`${profile.assetsDir}/\`. Run`,
        `\`node scripts/sync-instagram.mjs --profile ${profile.id} --execute\` with \`${profile.tokenEnv}\``,
        'set, or save the image yourself as',
        `\`${profile.assetsDir}/<id>.webp\`.`,
        '',
        '| id | post | shot |',
        '| --- | --- | --- |',
        ...missing.map((r) => `| ${r.id} | ${r.permalink || ''} | ${String(r.caption || '').replace(/\|/g, '/').slice(0, 90)} |`),
        '',
        ...(reelProblems.length
          ? [
              '## Reels without a self-hosted file',
              '',
              '| post | state |',
              '| --- | --- |',
              ...reelProblems.map(({ row, state }) => `| ${row.permalink} | ${state} |`),
              '',
            ]
          : []),
      ];
      fs.mkdirSync(path.dirname(todoPath), { recursive: true });
      fs.writeFileSync(todoPath, lines.join('\n'));
      warn(`[sync:instagram:${profile.id}] ${missing.length} photo(s) missing: listed in ${profile.todoFile}`);
    } else if (fs.existsSync(todoPath)) {
      fs.rmSync(todoPath);
    }
  } else {
    log(`[sync:instagram:${profile.id}] Dry-run complete (changed=${changed}, items=${persistedRows.length}). Pass --execute to write.`);
  }

  return {
    ok: true,
    skipped: false,
    changed,
    profile: profile.id,
    count: persistedRows.length,
    missing: missing.length,
    pruned,
    apiStatus: apiResult.status,
  };
}

async function main() {
  const cli = parseCliArgs();
  await runInstagramSync(cli);
}

const isDirectRun =
  Boolean(process.argv[1]) &&
  fs.realpathSync(process.argv[1]) === fs.realpathSync(__filename);
if (isDirectRun) {
  main().catch((err) => {
    // Non-fatal by contract: a failed sync must never fail a deploy.
    console.error('[sync:instagram] Unexpected error:', err);
  });
}
