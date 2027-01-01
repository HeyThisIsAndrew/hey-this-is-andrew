/**
 * Shared weekly newsletter-to-Kit-draft engine for any site in this monorepo.
 *
 * Generalized from BE Unconventional HQ's dispatch-kit-worker/kit-draft.mjs:
 *   - Source is /dispatch.json with pre-rendered story boxes (newsletter-boxes.mjs).
 *   - Never builds email HTML here; only joins pre-rendered boxes and drops
 *     escaped issue markers and optional owner-written editor notes.
 *   - Kit's own broadcast list is the source of truth for duplicate prevention.
 *   - Always creates a DRAFT (`public: false, send_at: null`); never auto-sends.
 *   - Dry run unless CREATE_DRAFTS === "true" and not dryRun.
 */
import { issueWeek } from './issue-week.mjs';
import { EDITOR_NOTE_TOKEN, ISSUE_MARKER_TOKEN, escapeHtml } from './newsletter-boxes.mjs';

const DEFAULTS = { MAX_STORIES: 6, MAX_ALSO: 4, FIRST_WINDOW_DAYS: 7, PREVIEW_MAX: 140, NOTE_MAX: 600 };
const KIT_API = 'https://api.kit.com/v4';
const MARKER_PREFIX = '[dispatch newest=';
export const KIT_DESCRIPTION_MAX = 250;
export const TOPIC_SLOTS = 4;
const SLOT_DEPTH = 4;

const bytes = (s) => new TextEncoder().encode(s).length;

export { ISSUE_MARKER_TOKEN, EDITOR_NOTE_TOKEN };

export function joinBoxes(featuredHtml, latestHeadingHtml, latestHtml) {
  return featuredHtml + (latestHtml.length ? latestHeadingHtml + latestHtml.join('') : '');
}

export const draftMarker = (guid) => `${MARKER_PREFIX}${guid}]`;

/**
 * Caps a Kit broadcast description at 250 UTF-8 bytes (Kit rejects >255 with
 * an opaque 422), preserving whole lines and always keeping the marker last.
 */
export function kitDescription(description, max = KIT_DESCRIPTION_MAX) {
  const text = String(description ?? '');
  if (bytes(text) <= max) return text;
  const lines = text.split('\n');
  const marker = lines[lines.length - 1]?.startsWith(MARKER_PREFIX) ? lines.pop() : '';
  const more = '(more in the draft-ready email)';
  const kept = [];
  for (const line of lines) {
    if (bytes([...kept, line, more, marker].filter(Boolean).join('\n')) > max) break;
    kept.push(line);
  }
  return [...kept, more, marker].filter(Boolean).join('\n');
}

function positive(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/** Whole subtitle when it fits; else its first whole sentence that fits; else empty. */
export function previewText(subtitle, max = DEFAULTS.PREVIEW_MAX) {
  const text = String(subtitle ?? '').replace(/\s+/g, ' ').trim();
  if (!text) return '';
  if (text.length <= max) return text;
  const first = text.split(/(?<=[.!?])\s+/)[0];
  return first.length <= max ? first : '';
}

/** Annual ISO week marker (e.g. "2027 | WEEK 01") for the issue's publish date. */
export function issueMarker(now, env = {}, publishYmd = '') {
  const tz = env.NEWSLETTER_TIMEZONE || 'America/Los_Angeles';
  return issueWeek(/^\d{4}-\d{2}-\d{2}$/.test(publishYmd) ? publishYmd : now, tz).label;
}

/** Parses comma-separated topic slugs from env.NEWSLETTER_TOPICS. */
export function parseTopicsEnv(raw) {
  const seen = new Set();
  const out = [];
  for (const part of String(raw ?? '').split(',')) {
    const slug = part.trim().toLowerCase();
    if (!slug || !/^[a-z][a-z0-9_-]*$/.test(slug) || seen.has(slug)) continue;
    seen.add(slug);
    out.push(slug);
  }
  return out;
}

/** Stops before improvising markup when /dispatch.json lacks newsletter boxes. */
export function validateKitFeed(feed) {
  if (!feed || !Array.isArray(feed.items) || typeof feed.latestHeadingHtml !== 'string' || !feed.latestHeadingHtml) {
    throw new Error('dispatch.json: missing items or latestHeadingHtml');
  }
  for (const item of feed.items) {
    if (!item?.guid || !item.title || !Number.isFinite(Date.parse(item.pubDate)) || !item.featuredHtml || !item.latestHtml) {
      throw new Error(`dispatch.json: item ${JSON.stringify(item?.guid ?? item?.title ?? null)} is missing its story boxes`);
    }
  }
  return feed;
}

const FORMAT_WORDS = /\b(?:reviews?|reactions?|premiere|la|los angeles|trailers?|teasers?|first look|breakdown|explained|recap|finale|season \d+|episode \d+|ep\.? ?\d+|s\d+e\d+|spoiler[- ]free|spoilers?|ending|analysis|interview|red carpet|live|official|full)\b/g;

export function titleSubject(title) {
  const head = String(title ?? '').toLowerCase().replace(/[‘’]/g, "'").split(/\s+\|\s*|:\s+/)[0];
  return head.replace(FORMAT_WORDS, ' ').replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
}

export function sourceKey(item) {
  const link = String(item.link ?? item.guid ?? '');
  const yt = link.match(/(?:v=|youtu\.be\/|\/shorts\/|\/embed\/)([\w-]{11})/);
  return yt ? `yt:${yt[1]}` : link.replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase();
}

/** Deduplicates stories by source and subject; extras move to ALSO THIS WEEK. */
export function dedupeStories(fresh, maxStories, maxAlso) {
  const main = [];
  const also = [];
  const owner = new Map();
  let left = 0;
  for (const item of fresh) {
    const keys = [`source:${sourceKey(item)}`];
    const subject = titleSubject(item.title);
    if (subject) keys.push(`title:${subject}`);
    const clash = keys.find((k) => owner.has(k));
    if (clash) {
      if (also.length < maxAlso) {
        also.push({ item, sameAs: owner.get(clash), reason: clash.startsWith('title:') ? 'same title' : 'same story' });
      } else {
        left++;
      }
      continue;
    }
    if (main.length >= maxStories) {
      left++;
      continue;
    }
    main.push(item);
    for (const k of keys) owner.set(k, item);
  }
  return { main, also, left };
}

/**
 * Fair-share slot picker for configurable topic sets: each chosen topic gets
 * floor(slots / chosen.length) turns, then remaining slots go to the newest
 * unused story across the chosen topics.
 */
export function fillSlots(byTopic, allTopics, chosenTopics, slots = TOPIC_SLOTS) {
  const chosen = allTopics.filter((t) => chosenTopics.includes(t) && (byTopic[t]?.length ?? 0) > 0);
  if (chosen.length === 0) return [];
  const used = Object.fromEntries(chosen.map((t) => [t, 0]));
  const picked = [];
  const next = (topic) => byTopic[topic][used[topic]];
  const share = Math.floor(slots / chosen.length);
  for (let round = 0; round < share; round++) {
    for (const topic of chosen) {
      if (next(topic) === undefined || picked.length >= slots) continue;
      picked.push(next(topic));
      used[topic]++;
    }
  }
  while (picked.length < slots) {
    let best = null;
    for (const topic of chosen) {
      if (next(topic) === undefined) continue;
      const time = Date.parse(next(topic).pubDate ?? '');
      const bestTime = best === null ? NaN : Date.parse(next(best).pubDate ?? '');
      if (best === null || (Number.isFinite(time) && (Number.isNaN(bestTime) || time > bestTime))) {
        best = topic;
      }
    }
    if (best === null) break;
    picked.push(next(best));
    used[best]++;
  }
  return picked;
}

export function topicCandidates(stories, topics, upcomingEvent = null) {
  const byTopic = {};
  for (const topic of topics) {
    byTopic[topic] = stories.filter((s) => s.topic === topic).slice(0, SLOT_DEPTH);
  }
  if (topics.includes('events') && !byTopic.events.length && upcomingEvent?.latestHtml) {
    byTopic.events = [{ ...upcomingEvent, isUpcomingEvent: true }];
  }
  return byTopic;
}

/**
 * Generates Kit Liquid switching between every non-empty topic combination
 * from subscriber.<field>. Each story box sits in {% raw %} so headlines are
 * never parsed as Liquid.
 */
export function personalizedSlots(byTopic, topics, latestHeadingHtml, field = 'topics') {
  if (!/^[a-z][a-z0-9_]*$/.test(field)) {
    throw new Error(`KIT_TOPICS_FIELD "${field}" is not a Kit field key`);
  }
  if (!topics.length) return '';
  if (topics.length > 6) throw new Error('Personalized topics supports at most 6 topics');
  const out = [
    `{% assign ds_t = subscriber.${field} | default: "" | downcase %}`,
    '{% assign ds_c = "" %}',
    ...topics.map((t) => `{% if ds_t contains "${t}" %}{% assign ds_c = ds_c | append: "${t}," %}{% endif %}`),
    `{% if ds_c == "" %}{% assign ds_c = "${topics.map((t) => `${t},`).join('')}" %}{% endif %}`,
  ];
  const ids = new Map();
  const ref = (item) => {
    if (!ids.has(item)) {
      const id = `ds_b${ids.size}`;
      ids.set(item, id);
      out.push(`{% capture ${id} %}{% raw %}${item.latestHtml}{% endraw %}{% endcapture %}`);
    }
    return `{{ ${ids.get(item)} }}`;
  };
  const cases = [];
  for (let mask = 1; mask < 1 << topics.length; mask++) {
    const chosen = topics.filter((_, i) => mask & (1 << i));
    const picks = fillSlots(byTopic, topics, chosen);
    if (!picks.length) continue;
    cases.push(`{% when "${chosen.map((t) => `${t},`).join('')}" %}{% raw %}${latestHeadingHtml}{% endraw %}${picks.map(ref).join('')}`);
  }
  out.push(`{% case ds_c %}${cases.join('')}{% endcase %}`);
  return out.join('\n');
}

function missingCopy(featured, latest) {
  const out = [];
  if (featured.newsletter?.missing?.includes('subtitle')) {
    out.push({ title: featured.title, field: 'subtitle (FEATURED)' });
  }
  for (const item of latest) {
    if (item.newsletter?.missing?.includes('blurb')) {
      out.push({ title: item.title, field: 'one-line summary' });
    }
  }
  return out;
}

/** Matches an owner FEATURED pick by link, guid, slug, or YouTube ID. */
export function matchesPick(item, pick) {
  const p = String(pick ?? '').trim().replace(/\/$/, '');
  if (!p) return false;
  const link = String(item.link ?? item.guid ?? '').replace(/\/$/, '');
  if (link === p || String(item.guid ?? '') === p) return true;
  if (/^[\w-]+$/.test(p) && link.endsWith(`/${p}`)) return true;
  const id = sourceKey(item);
  return id.startsWith('yt:') && (id === `yt:${p}` || id === sourceKey({ link: p }));
}

export function planDraft(feed, state, env, now, { editorNote = '', featuredPick = '', publishYmd = '' } = {}) {
  const maxStories = positive(env.MAX_STORIES, DEFAULTS.MAX_STORIES);
  const maxAlso = Number.isFinite(Number(env.MAX_ALSO)) && env.MAX_ALSO !== '' ? Math.max(0, Number(env.MAX_ALSO)) : DEFAULTS.MAX_ALSO;
  const since = state?.lastPubDate
    ? Date.parse(state.lastPubDate)
    : now - positive(env.FIRST_WINDOW_DAYS, DEFAULTS.FIRST_WINDOW_DAYS) * 86400000;
  const fresh = feed.items
    .filter((item) => Date.parse(item.pubDate) > since)
    .sort((a, b) => Date.parse(b.pubDate) - Date.parse(a.pubDate));
  if (!fresh.length) return null;

  const newest = fresh[0];
  const picked = featuredPick ? fresh.find((item) => matchesPick(item, featuredPick)) : null;
  const pickNotFound = featuredPick && !picked ? featuredPick : null;
  if (picked) {
    fresh.splice(fresh.indexOf(picked), 1);
    fresh.unshift(picked);
  }

  const configuredTopics = parseTopicsEnv(env.NEWSLETTER_TOPICS);
  const topicsLayout = env.LAYOUT === 'topics' && configuredTopics.length > 0;
  const personalized = topicsLayout && env.PERSONALIZE === 'true' && Boolean(env.KIT_TOPICS_FIELD);

  let stories;
  let also;
  let left;
  let featured;
  let latest;
  let byTopic = null;

  if (topicsLayout) {
    const unique = dedupeStories(fresh, Infinity, Infinity);
    [featured] = unique.main;
    byTopic = topicCandidates(unique.main.slice(1), configuredTopics, feed.upcomingEvent);
    latest = personalized
      ? configuredTopics.flatMap((t) => byTopic[t])
      : fillSlots(byTopic, configuredTopics, configuredTopics);
    stories = [featured, ...latest];
    also = unique.also;
    left = 0;
  } else {
    ({ main: stories, also, left } = dedupeStories(fresh, maxStories, maxAlso));
    [featured, ...latest] = stories;
  }

  const name = env.NEWSLETTER_NAME || 'Newsletter';
  const missing = missingCopy(featured, latest);
  const subtitle = featured.newsletter?.subtitle ?? featured.summary ?? '';
  const preview = previewText(subtitle);
  if (!preview) missing.push({ title: featured.title, field: 'inbox preview text (no subtitle short enough)' });
  const marker = issueMarker(now, env, publishYmd);
  const note = String(editorNote ?? '').trim();

  const pieces = [];
  if (feed.issueMarkerHtml) pieces.push(feed.issueMarkerHtml.replace(ISSUE_MARKER_TOKEN, escapeHtml(marker)));
  if (note && feed.editorNoteHtml) {
    pieces.push(feed.editorNoteHtml.replace(EDITOR_NOTE_TOKEN, escapeHtml(note).replace(/\r?\n/g, '<br>')));
  }
  if (personalized) {
    pieces.push(featured.featuredHtml, personalizedSlots(byTopic, configuredTopics, feed.latestHeadingHtml, env.KIT_TOPICS_FIELD));
  } else {
    pieces.push(joinBoxes(featured.featuredHtml, feed.latestHeadingHtml, latest.map((s) => s.latestHtml)));
  }

  const alsoRows = topicsLayout ? [] : also.map((a) => a.item.alsoHtml).filter(Boolean);
  if (alsoRows.length && feed.alsoHeadingHtml) pieces.push(feed.alsoHeadingHtml + alsoRows.join(''));

  const description = [
    marker,
    ...(topicsLayout
      ? [
          `FEATURED: ${featured.title}`,
          ...configuredTopics.map((t) => `${t.toUpperCase()}: ${byTopic[t].map((x) => (x.isUpcomingEvent ? `${x.title} (upcoming event)` : x.title)).join(' / ') || 'nothing this week'}`),
          personalized ? `Slots: per reader, from the "${env.KIT_TOPICS_FIELD}" field` : 'Slots: one per topic, everyone gets the same',
        ]
      : stories.map((s, i) => `${i ? '-' : 'FEATURED:'} ${s.title}`)),
    ...(also.length
      ? [
          topicsLayout ? 'Left out as duplicates:' : 'Also this week:',
          ...also.map((a) => `- ${a.item.title} (${a.reason} as "${a.sameAs.title}")`),
        ]
      : []),
    ...(missing.length ? ['WRITE BEFORE SENDING:', ...missing.map((m) => `- ${m.title}: ${m.field}`)] : []),
    draftMarker(newest.guid),
  ].join('\n');

  return {
    layout: topicsLayout ? (personalized ? 'topics-personalized' : 'topics') : 'classic',
    byTopic,
    stories,
    also,
    left,
    missing,
    issueMarker: marker,
    editorNote: note,
    newest,
    featuredPicked: Boolean(picked),
    pickNotFound,
    subject: `${name}: ${featured.title}`,
    previewText: preview,
    description,
    content: pieces.join('\n'),
  };
}

// ─── Kit v4 API ──────────────────────────────────────────────────────────

export class KitError extends Error {
  constructor(message, { status = null, retryable = false } = {}) {
    super(message);
    this.name = 'KitError';
    this.status = status;
    this.retryable = retryable;
  }
}

export async function kitRequest(env, method, path, body, { fetchImpl = fetch, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), attempts = 3 } = {}) {
  for (let attempt = 1; ; attempt++) {
    let response;
    try {
      response = await fetchImpl(`${KIT_API}${path}`, {
        method,
        signal: AbortSignal.timeout(30000),
        headers: { 'X-Kit-Api-Key': env.KIT_API_KEY, Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (error) {
      if (attempt >= attempts || method !== 'GET') {
        throw new KitError(`Kit ${method} ${path}: ${error?.message ?? error}`, { retryable: true });
      }
      await sleep(2000 * attempt);
      continue;
    }
    const text = await response.text();
    if (response.ok) return text ? JSON.parse(text) : {};
    const retryable = response.status === 429 || response.status >= 500;
    let detail = text.slice(0, 300);
    try { detail = JSON.parse(text).errors?.join('; ') || detail; } catch { /* not JSON */ }
    if (env.KIT_API_KEY) detail = detail.split(env.KIT_API_KEY).join('[redacted]');
    if (!retryable || attempt >= attempts) {
      throw new KitError(`Kit ${method} ${path}: HTTP ${response.status} ${detail}`, { status: response.status, retryable });
    }
    const after = Number(response.headers.get('Retry-After'));
    await sleep(Math.min(Number.isFinite(after) && after > 0 ? after * 1000 : 2000 * 2 ** (attempt - 1), 30000));
  }
}

export async function listBroadcasts(env, opts) {
  const all = [];
  let after = null;
  for (let page = 0; page < 5; page++) {
    const query = new URLSearchParams({ per_page: '500', ...(after ? { after } : {}) });
    const result = await kitRequest(env, 'GET', `/broadcasts?${query}`, null, opts);
    all.push(...(result.broadcasts ?? []));
    if (!result.pagination?.has_next_page || !result.pagination.end_cursor) break;
    after = result.pagination.end_cursor;
  }
  return all;
}

export async function listKitTemplates(env, opts) {
  const result = await kitRequest(env, 'GET', '/email_templates', null, opts);
  return result.email_templates ?? [];
}

export async function listKitForms(env, opts) {
  const result = await kitRequest(env, 'GET', '/forms?status=active', null, opts);
  return result.forms ?? [];
}

export async function findDraftByMarker(env, marker, opts) {
  return (await listBroadcasts(env, opts)).find((b) => String(b.description ?? '').includes(marker)) ?? null;
}

export function validateNote(text) {
  const note = String(text ?? '').trim();
  if (note.length > DEFAULTS.NOTE_MAX) {
    throw new Error(`The editor note is ${note.length} characters; keep it to ${DEFAULTS.NOTE_MAX} (two or three lines).`);
  }
  if (/\u2014/.test(note)) {
    throw new Error('The editor note contains an em dash; use a period or a comma.');
  }
  return note;
}

export function draftUrl(env, id) {
  const pattern = env.KIT_DRAFT_URL || 'https://app.kit.com/campaigns/{id}/draft';
  return pattern.replace('{id}', encodeURIComponent(String(id)));
}

export async function runKitDraft(deps) {
  const { store, env, fetchFeed } = deps;
  const now = deps.now ?? Date.now;
  const opts = { fetchImpl: deps.fetchImpl, sleep: deps.sleep };
  const live = env.CREATE_DRAFTS === 'true' && deps.dryRun !== true;
  const feed = validateKitFeed(await fetchFeed());
  const state = await store.get('state');
  const editorNote = (await store.get('editorNote'))?.text ?? '';
  const featuredPick = (await store.get('featuredPick'))?.pick ?? '';
  const publishYmd = (await store.get('publishDate'))?.ymd ?? '';

  if (live) {
    if (!env.KIT_API_KEY) throw new Error('CREATE_DRAFTS is on but KIT_API_KEY is not set');
    const templateId = Number(env.KIT_EMAIL_TEMPLATE_ID);
    if (!Number.isInteger(templateId) || templateId <= 0) {
      throw new Error('CREATE_DRAFTS is on but KIT_EMAIL_TEMPLATE_ID is not set (find it with: pnpm newsletter kit-templates)');
    }
  }

  const plan = planDraft(feed, state, env, now(), { editorNote, featuredPick, publishYmd });
  if (!plan) return { action: 'nothing-new', since: state?.lastPubDate ?? null };
  if (!live) return { action: 'preview', plan };

  const broadcasts = await listBroadcasts(env, opts);
  const marker = draftMarker(plan.newest.guid);
  const remember = (id) => store.put('state', {
    lastPubDate: plan.newest.pubDate,
    lastGuid: plan.newest.guid,
    broadcastId: id,
    at: new Date(now()).toISOString(),
    issueWeek: plan.issueMarker,
  });

  const existing = broadcasts.find((b) => String(b.description ?? '').includes(marker));
  if (existing) {
    await remember(existing.id);
    return { action: 'exists', plan, broadcastId: existing.id, url: draftUrl(env, existing.id) };
  }

  const body = {
    subject: plan.subject,
    ...(plan.previewText ? { preview_text: plan.previewText } : {}),
    description: kitDescription(plan.description),
    content: plan.content,
    email_template_id: Number(env.KIT_EMAIL_TEMPLATE_ID),
    public: false,
    send_at: null,
  };

  let created;
  try {
    created = await kitRequest(env, 'POST', '/broadcasts', body, { ...opts, attempts: 1 });
  } catch (error) {
    if (!(error instanceof KitError) || !error.retryable) throw error;
    const landed = await findDraftByMarker(env, marker, opts);
    if (landed) created = { broadcast: landed };
    else created = await kitRequest(env, 'POST', '/broadcasts', body, { ...opts, attempts: 2 });
  }

  const id = created.broadcast?.id ?? created.id;
  if (!id) throw new Error('Kit created the draft but returned no id');
  await remember(id);
  if (plan.editorNote) await store.put('editorNote', null);
  if (featuredPick) await store.put('featuredPick', null);
  if (publishYmd) await store.put('publishDate', null);
  return { action: 'created', plan, broadcastId: id, url: draftUrl(env, id) };
}

export function buildNotice(result, env) {
  const name = env.NEWSLETTER_NAME || 'Newsletter';
  if (result.action === 'exists') return null;
  if (result.action === 'nothing-new') {
    return {
      subject: `${name}: no new stories this week, no draft`,
      text: 'No story was published since the last draft, so no draft was created.',
    };
  }
  const { plan } = result;
  const list = plan.stories.map((s, i) => `${i ? '  -' : '  FEATURED:'} ${s.title}`).join('\n');
  const left = plan.left ? `\n${plan.left} older ${plan.left === 1 ? 'story' : 'stories'} did not fit in the ${plan.stories.length}.` : '';
  const also = plan.also.length
    ? `\n\nAlso this week (moved out of the main list, still linked):\n${plan.also.map((a) => `  - ${a.item.title} (${a.reason} as "${a.sameAs.title}")`).join('\n')}`
    : '';
  const missing = plan.missing.length
    ? `\n\nWRITE BEFORE SENDING (left out of the email until written):\n${plan.missing.map((m) => `  - ${m.title}: ${m.field}`).join('\n')}`
    : '';
  const noteLine = plan.editorNote
    ? 'Editor note: included.'
    : 'Editor note: none this issue (the block is left out).';
  const pickLine = plan.pickNotFound
    ? `\nFEATURED pick "${plan.pickNotFound}" is not among this week's stories, so the newest leads.`
    : plan.featuredPicked ? '\nFEATURED: your pick.' : '';
  const meta = `${plan.issueMarker}${pickLine}\nSubject: ${plan.subject}\nPreview text: ${plan.previewText || '(none, see below)'}\n${noteLine}\n\nStories:\n${list}${left}${also}${missing}`;

  if (result.action === 'preview') {
    const note = 'Dry run: nothing was created in Kit. Drafts are switched on with CREATE_DRAFTS="true".';
    return {
      subject: `${name} draft preview (dry run): ${plan.stories[0].title}`,
      text: `${note}\n\n${meta}`,
      html: `<p style="font-family:system-ui,sans-serif">${escapeHtml(note)}</p><pre style="font-family:system-ui,sans-serif;white-space:pre-wrap">${escapeHtml(meta)}</pre><div style="background:#040405;padding:24px"><div style="max-width:550px;margin:0 auto">${plan.content}</div></div>`,
    };
  }
  return {
    subject: `${name} draft ready: ${plan.stories[0].title}`,
    text: `A draft is waiting in Kit. Review it and press Send there.\n${result.url}\n\n${meta}`,
    html: `<p style="font-family:system-ui,sans-serif">A draft is waiting in Kit. Review it and press Send there.</p><p><a href="${escapeHtml(result.url)}">Open the draft in Kit</a></p><pre style="font-family:system-ui,sans-serif;white-space:pre-wrap">${escapeHtml(meta)}</pre>`,
  };
}
