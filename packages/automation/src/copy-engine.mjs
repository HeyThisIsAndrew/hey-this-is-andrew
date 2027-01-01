/**
 * Copy engine: turns one /dispatch.json item into the wording for
 * each platform, from the owner's own templates (templates.json). It never
 * writes copy of its own: it picks a template, swaps in variables that come
 * from the item's real metadata, and trims to the platform's limit.
 *
 * Plain module, no Worker APIs, so scripts/social-blast.test.mjs runs it
 * under node.
 *
 * ─── THE RULES IT ENFORCES ───────────────────────────────────────────────
 *   - A template that needs a variable the item does not have (no summary,
 *     no section) is not eligible. If no template is, the platform is
 *     BLOCKED and the run reports it. It never guesses a value.
 *   - Rotation: never the template used last time on the same platform for
 *     the same content type, and, where there are enough templates, never
 *     the same template on two platforms for one story.
 *   - LIVE posts use approved templates only. Unapproved ones are good for
 *     dry-run previews and draft emails, nothing else.
 */

/**
 * Platforms that CAN post for real, once named in LIVE_PLATFORMS and given
 * their credentials. Bluesky, Threads, Facebook and Instagram use their own
 * official APIs; X and Substack Notes go through Buffer's API (X charges per
 * post since 2026 and Substack has no public posting API; Buffer is an
 * official partner of both). YouTube Community has no posting API at all.
 */
export const LIVE_PLATFORMS = ['bluesky', 'threads', 'facebook', 'instagram', 'x', 'substack', 'linkedin'];
/** Platforms whose text is emailed as a ready-to-post DRAFT while they are not live. */
export const DRAFT_PLATFORMS = ['x', 'substack', 'linkedin', 'youtube'];
export const ALL_PLATFORMS = ['bluesky', 'threads', 'facebook', 'instagram', 'x', 'substack', 'linkedin', 'youtube'];
/**
 * Built and kept, but not run. Nothing above names it, so the Worker
 * neither posts nor drafts it, and LIVE_PLATFORMS ignores it. To bring one
 * back, add it to LIVE_PLATFORMS and ALL_PLATFORMS (and DRAFT_PLATFORMS if it
 * should be drafted while off); its publisher, secrets, limit and hashtag
 * rule are already in place.
 */
export const PARKED_PLATFORMS = ['tiktok'];

/**
 * Link tracking: every link to the site itself carries
 * utm_source=<platform>, utm_medium=social, utm_campaign=autopost, so Google
 * Analytics shows which platform's posts bring readers. Only the site's own
 * links: a video's link is its YouTube watch page, which Analytics never
 * sees, so tagging it would only make the URL longer. Tags already on a link
 * are kept, never overwritten.
 */
export function trackedLink(link, platform, siteUrl) {
  let url;
  try { url = new URL(link); } catch { return link; }
  let site;
  try { site = new URL(siteUrl); } catch { return link; }
  const host = (h) => h.replace(/^www\./, '').toLowerCase();
  if (host(url.hostname) !== host(site.hostname)) return link;
  const tags = { utm_source: platform, utm_medium: 'social', utm_campaign: 'autopost' };
  for (const [key, value] of Object.entries(tags)) {
    if (!url.searchParams.has(key)) url.searchParams.set(key, value);
  }
  return url.toString();
}

/**
 * The ONE optional hashtag: the movie, show or game the story is about, on Instagram and TikTok only (TikTok is parked, so in practice
 * Instagram). Threads does not use hashtags: it gets the same name as its
 * post's TOPIC (threadsTopic, below). YouTube Community and the rest get
 * neither, and no template writes one. The site decides the name
 * (`workTitle` in /dispatch.json); this only spells it as a hashtag. No name, no
 * hashtag; it is never guessed here.
 */
export const HASHTAG_PLATFORMS = new Set(['instagram', 'tiktok']);

/**
 * The Threads topic for a story: Threads files a post under
 * one topic, set with the API's `topic_tag` (added July 2025), rather than
 * reading hashtags. Same name as the hashtag elsewhere, from `workTitle`.
 * Threads' rules: 1 to 50 characters, no full stops and no ampersands. No
 * name, no topic.
 */
export const THREADS_TOPIC_MAX = 50;
export function threadsTopic(name) {
  const topic = String(name ?? '')
    .normalize('NFKC')
    .replace(/&/g, ' and ')
    .replace(/\./g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!topic || !/\p{L}/u.test(topic) || Array.from(topic).length > THREADS_TOPIC_MAX) return null;
  return topic;
}

export function titleHashtag(name) {
  const parts = String(name ?? '')
    .normalize('NFKC')
    .replace(/['’]/g, '')
    .replace(/&/g, ' and ')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  if (!parts.length) return null;
  const tag = parts.map((w) => w[0].toUpperCase() + w.slice(1)).join('');
  if (!/\p{L}/u.test(tag) || tag.length > 60) return null;
  return `#${tag}`;
}

/** Adds the hashtag on its own line when the platform takes one and it fits. */
export function withHashtag(text, item, platform) {
  if (!HASHTAG_PLATFORMS.has(platform)) return text;
  const tag = titleHashtag(item?.workTitle);
  if (!tag || text.includes(tag)) return text;
  const tagged = `${text}\n\n${tag}`;
  return platformLength(platform, tagged) <= PLATFORM_LIMITS[platform] ? tagged : text;
}

/**
 * Platforms that render the link as a preview card, so the URL need not be in
 * the text (Substack Notes get theirs as Buffer's link attachment). Everywhere
 * else the URL is added at the end: X and LinkedIn make it a link (X builds
 * its own card); an Instagram caption shows it as plain, unclickable text
 * (Instagram allows no links in captions; nor does TikTok, if unparked).
 */
export const CARD_PLATFORMS = new Set(['bluesky', 'threads', 'facebook']);

/**
 * A platform that posts ANOTHER platform's text instead of picking its own:
 * LinkedIn says exactly what the Facebook Page post says,
 * with its own tracked link. Facebook shows its link as a card, so the
 * LinkedIn copy gets the link at the end of the text, where LinkedIn makes it
 * clickable. The source must come earlier in ALL_PLATFORMS.
 */
export const SAME_TEXT_AS = { linkedin: 'facebook' };

/**
 * The shared text for `platform`, or { blocked }. `source` is the source
 * platform's record for this story ({ text, templateId }); `sourceLink` and
 * `link` are the two platforms' tracked links. Live, the source's template
 * must be approved, the same rule as any other live post.
 */
export function sharedVariant(doc, item, platform, source, { sourceLink, live = false } = {}) {
  const from = SAME_TEXT_AS[platform];
  const type = contentTypeOf(item, doc);
  if (!source?.text) return { blocked: `the ${from} post has no text to share`, type };
  const template = (doc.templates[type] ?? []).find((t) => t.id === source.templateId);
  if (live && (template?.approved !== true || template.retired || template.paused)) return { blocked: `the ${from} text is not from an approved template`, type };
  const link = String(item.link ?? '');
  let text = sourceLink ? source.text.split(sourceLink).join(link) : source.text;
  if (link && !text.includes(link)) text = `${text}\n\n${link}`;
  if (platformLength(platform, text) > PLATFORM_LIMITS[platform]) return { blocked: `the ${from} text is too long for ${platform}`, type };
  return { template: template ?? { id: source.templateId }, text, type };
}

/**
 * Length limits. Bluesky counts graphemes; X weighs every link as 23
 * characters (t.co); Threads counts characters; an Instagram caption allows
 * 2,200. Facebook, Substack Notes and YouTube allow far more than any
 * announcement should use, so those limits are house limits.
 */
export const PLATFORM_LIMITS = { bluesky: 300, threads: 500, facebook: 2000, instagram: 2200, x: 280, substack: 1500, linkedin: 3000, tiktok: 2200, youtube: 1500 };
const X_LINK_WEIGHT = 23;
/** A summary trimmed shorter than this says nothing; the template is skipped instead. */
const MIN_SUMMARY = 40;

const VARIABLES = new Set(['title', 'summary', 'section', 'type', 'url']);
const VARIABLE_RE = /\{\{\s*([a-z]+)\s*\}\}/g;
const URL_RE = /https?:\/\/[^\s]+/g;

const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('en', { granularity: 'grapheme' }) : null;
export function graphemeLength(text) {
  if (!segmenter) return Array.from(text).length;
  let n = 0;
  for (const _ of segmenter.segment(text)) n++;
  return n;
}

export function platformLength(platform, text) {
  if (platform === 'bluesky') return graphemeLength(text);
  if (platform === 'x') {
    const links = text.match(URL_RE) ?? [];
    return Array.from(text.replace(URL_RE, '')).length + links.length * X_LINK_WEIGHT;
  }
  return Array.from(text).length;
}

export function templateVariables(text) {
  return [...new Set([...String(text).matchAll(VARIABLE_RE)].map((m) => m[1]))];
}

/**
 * Validates a parsed templates.json and returns it. Throws with every problem
 * listed, so a bad edit is reported whole rather than one error per run.
 */
export function validateTemplates(doc) {
  const problems = [];
  if (!doc || typeof doc !== 'object' || !doc.templates || typeof doc.templates !== 'object') {
    throw new Error('templates.json: missing "templates" object');
  }
  const ids = new Set();
  for (const [type, list] of Object.entries(doc.templates)) {
    if (!Array.isArray(list) || !list.length) problems.push(`${type}: needs at least one template`);
    for (const t of list ?? []) {
      if (!t?.id || typeof t.text !== 'string' || !t.text.trim()) problems.push(`${type}: a template is missing its id or text`);
      if (t?.id && ids.has(t.id)) problems.push(`${t.id}: duplicate id`);
      if (t?.id) ids.add(t.id);
      for (const v of templateVariables(t?.text ?? '')) {
        if (!VARIABLES.has(v)) problems.push(`${t.id}: unknown variable {{${v}}}`);
      }
      for (const p of t?.platforms ?? []) {
        if (!ALL_PLATFORMS.includes(p)) problems.push(`${t.id}: unknown platform "${p}"`);
      }
    }
  }
  const known = new Set(Object.keys(doc.templates));
  for (const target of [...Object.values(doc.typeMap ?? {}), ...Object.values(doc.sectionMap ?? {}), doc.fallbackType]) {
    if (target && !known.has(target)) problems.push(`maps to "${target}", which has no templates`);
  }
  if (!doc.fallbackType) problems.push('missing "fallbackType"');
  if (problems.length) throw new Error(`templates.json: ${problems.join('; ')}`);
  return doc;
}

/**
 * Which template set an item uses. A video is always a video (its link opens
 * YouTube, so "read" wording would be wrong). An article goes by its section
 * first (event coverage), then its content type, then the fallback set.
 */
export function contentTypeOf(item, doc) {
  const [type = '', section = ''] = item.categories ?? [];
  if (item.kind === 'video') return doc.typeMap?.[type] ?? doc.typeMap?.Video ?? doc.fallbackType;
  return doc.sectionMap?.[section] ?? doc.typeMap?.[type] ?? doc.fallbackType;
}

/** The variables an item really has. Absent ones stay absent. */
export function itemVariables(item) {
  const [type, section] = item.categories ?? [];
  const vars = {
    title: String(item.title ?? '').trim(),
    summary: String(item.summary ?? '').trim(),
    section: String(section ?? '').trim(),
    type: String(type ?? '').trim(),
    url: String(item.link ?? '').trim(),
  };
  return Object.fromEntries(Object.entries(vars).filter(([, v]) => v));
}

function interpolate(text, vars) {
  let out = text.replace(VARIABLE_RE, (_, name) => vars[name]);
  /* A template's own full stop after a value that already ends a sentence
     ("{{title}}. Worth..." with a title ending "Drama?") would print "Drama?.".
     The value's punctuation wins. */
  for (const value of Object.values(vars)) {
    if (/[.?!…]$/.test(value)) out = out.split(`${value}.`).join(value);
  }
  return out.replace(/[ \t]+\n/g, '\n').trim();
}

/** Shortens text at a word boundary to `max` characters, ending in an ellipsis. */
function shorten(text, max) {
  if (Array.from(text).length <= max) return text;
  if (max < 2) return '';
  const cut = Array.from(text).slice(0, max - 1).join('');
  const atWord = cut.replace(/\s+\S*$/, '');
  return `${(atWord.length >= max / 2 ? atWord : cut).replace(/[\s,;:.]+$/, '')}…`;
}

/**
 * Renders one template for one platform, or returns null if it cannot be
 * rendered honestly: a variable it needs is missing, or it stays over the
 * limit even with the summary trimmed away to nothing.
 */
export function renderTemplate(template, vars, platform) {
  const needed = templateVariables(template.text);
  if (needed.some((v) => !vars[v])) return null;
  const limit = PLATFORM_LIMITS[platform];
  const withLink = (text) =>
    CARD_PLATFORMS.has(platform) || needed.includes('url') ? text : `${text}\n\n${vars.url}`;
  let text = withLink(interpolate(template.text, vars));
  if (platformLength(platform, text) <= limit) return text;
  if (!needed.includes('summary')) return null;
  // Trim only the summary: it is the one variable written to be shortened.
  // Each pass cuts the summary by however much the text is still over.
  let budget = Array.from(vars.summary).length;
  for (;;) {
    budget -= Math.max(1, platformLength(platform, text) - limit);
    if (budget < MIN_SUMMARY) return null;
    text = withLink(interpolate(template.text, { ...vars, summary: shorten(vars.summary, budget) }));
    if (platformLength(platform, text) <= limit) return text;
  }
}

/**
 * Picks and renders the template for one platform.
 *   lastUsed   the template id used last time on this platform for this type
 *   usedNow    ids already taken by other platforms for this same story
 *   live       true when this text will really be posted (approved only)
 * Returns { template, text } or { blocked: reason }.
 */
export function pickVariant(doc, item, platform, { lastUsed = null, usedNow = new Set(), live = false } = {}) {
  const type = contentTypeOf(item, doc);
  const vars = itemVariables(item);
  if (!vars.title || !vars.url) return { blocked: 'the story has no title or link', type };
  // Paused: resting until it is rewritten, approval kept.
  const all = (doc.templates[type] ?? []).filter((t) => !t.retired && !t.paused);
  const own = all.filter((t) => t.platforms?.includes(platform));
  let pool = own.length ? own : all.filter((t) => !t.platforms);
  if (live) pool = pool.filter((t) => t.approved === true);
  if (!pool.length) {
    return { blocked: live ? `no approved "${type}" template for ${platform}` : `no "${type}" template for ${platform}`, type };
  }
  // Start just after the last one used, so the set is walked in order.
  const start = (pool.findIndex((t) => t.id === lastUsed) + 1) % pool.length;
  const ordered = [...pool.slice(start), ...pool.slice(0, start)];
  const passes = [
    (t) => t.id !== lastUsed && !usedNow.has(t.id),
    (t) => t.id !== lastUsed,
    // Only the last one used fits (one template, or the others need a summary
    // the story lacks): repeating it beats posting nothing.
    () => true,
  ];
  for (const allowed of passes) {
    for (const template of ordered) {
      if (!allowed(template)) continue;
      const text = renderTemplate(template, vars, platform);
      if (text) return { template, text: withHashtag(text, item, platform), type };
    }
  }
  const missing = ['summary', 'section'].filter((v) => !vars[v]);
  return {
    blocked: `no "${type}" template fits ${platform}${missing.length ? ` (story has no ${missing.join(' or ')})` : ''}`,
    type,
  };
}
