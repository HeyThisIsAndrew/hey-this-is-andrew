import { livePlatforms } from '@andrew/automation/blast';
import { pickVariant, trackedLink } from '@andrew/automation/copy-engine';
import { PUBLISHERS } from '@andrew/automation/platforms';
import { selectPersonalFeed } from './sources.mjs';
import { fingerprint, selectedCard } from './instagram-cards.mjs';

const reject = error => ({ ok: false, error });

// Only called inside the serialized social Durable Object. A review is
// read-only. Approval repeats all checks against the current site binding.
export async function instagramReview(store, env, templates, input) {
  const { guid, action, video, ratio = 'auto', revision } = input;
  const baseline = await store.get('seeded');
  const key = 'item:' + guid;
  const record = await store.get(key);
  if (!baseline?.at || record?.seeded || record?.skipped || record?.platforms?.instagram?.status !== 'previewed') {
    return reject('Expected a fresh, unposted Instagram preview.');
  }
  const home = new URL('/', env.SITE_URL).href;
  const response = await env.SITE.fetch(new Request(new URL('dispatch.json', home)));
  if (!response.ok) return reject('Release feed unavailable.');
  const item = selectPersonalFeed(await response.json(), home).items.find(i => i.guid === guid);
  if (!item || Date.parse(item.pubDate) <= baseline.at || Date.now() - Date.parse(item.pubDate) > 72 * 3600000 ||
      record.link !== item.link || record.title !== item.title) return reject('Release expired, changed or ineligible.');
  const card = await selectedCard(home, item, { video, ratio });
  if (!card) return reject('No matching hosted Instagram design.');
  const picture = await env.SITE.fetch(new Request(card.url, { redirect: 'manual' }));
  if (picture.status !== 200 || picture.headers.get('content-type')?.split(';')[0] !== 'image/jpeg' ||
      await fingerprint(await picture.arrayBuffer()) !== card.sha) return reject('Hosted JPEG missing or changed.');

  const post = { ...item, link: trackedLink(item.link, 'instagram', home), requireInstagramCard: true, instagramImageUrl: card.url };
  const pick = pickVariant(templates, post, 'instagram', { live: true });
  if (pick.blocked) return reject(pick.blocked);
  const review = { guid, video, ratio, picture: card.url, caption: pick.text, templateId: pick.template.id };
  const expected = await fingerprint(JSON.stringify(review));
  if (action === 'review-instagram') return { ok: true, ...review, revision: expected };
  if (action !== 'approve-instagram' || revision !== expected) return reject('Review the current caption and card again.');
  if (env.AUTOMATION_ENABLED !== 'true' || !livePlatforms(env).has('instagram') || !env.IG_ACCESS_TOKEN || !env.IG_USER_ID) {
    return reject('Instagram is off or not connected.');
  }

  const result = { text: pick.text, picture: card.url, templateId: pick.template.id, at: Date.now(), status: 'in-flight' };
  record.platforms.instagram = result;
  await store.put(key, record);
  try {
    const published = await PUBLISHERS.instagram({ item: post, text: pick.text, env, fetchImpl: fetch });
    Object.assign(result, { status: 'posted', id: published.id, url: published.url });
  } catch {
    // A failed approval must never automatically retry or reuse the request.
    result.status = 'unknown';
  }
  await store.put(key, record);
  return { ok: result.status === 'posted', status: result.status, url: result.url };
}
