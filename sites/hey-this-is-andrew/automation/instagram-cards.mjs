// Shared between the Cloudflare build and the signed approval handler.
// Bind every JPEG to the release, design choice and exact bytes being served.
export async function fingerprint(bytes) {
  const data = typeof bytes === 'string' ? new TextEncoder().encode(bytes) : bytes;
  const hash = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(hash)].map(n => n.toString(16).padStart(2, '0')).join('');
}

export async function cardUrl(home, item, card) {
  const key = await fingerprint(JSON.stringify([
    item.guid, item.kind, item.sourceUrl, item.link, item.pubDate, item.title, item.summary, item.imageUrl,
    card.kind, card.video, card.ratio, card.recommended, card.sha,
  ]));
  return new URL(`dispatch/instagram/${card.kind}-${card.ratio.replace(':','x')}-${key}.jpg`, home).href;
}

export async function selectedCard(home, item, { video, ratio = 'auto' } = {}) {
  if (!['auto','3:4','4:3'].includes(ratio) || (video !== undefined &&
      (item.kind !== 'article' || typeof video !== 'string' || !/^[\w-]{11}$/.test(video)))) return null;
  const matches = (item.instagramCards ?? []).filter(c => c.video === video &&
    c.kind === (video ? 'video' : item.kind) && (ratio === 'auto' ? c.recommended === true : c.ratio === ratio));
  if (matches.length !== 1) return null;
  const [card] = matches;
  if (!['3:4','4:3'].includes(card.ratio) || !/^[0-9a-f]{64}$/.test(card.sha) ||
      !home.startsWith('https://') || card.url !== await cardUrl(home, item, card)) return null;
  if (!video && ratio === 'auto' && item.instagramImageUrl !== card.url) return null;
  return card;
}
