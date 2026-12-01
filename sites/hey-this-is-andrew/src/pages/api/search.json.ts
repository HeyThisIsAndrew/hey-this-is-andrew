import { getCollection } from 'astro:content';
import { articleHref, getPublishedArticles } from '../../lib/articles';
import { cleanFeedText } from '../../lib/feed-text';
import { gearItemId } from '../../lib/gear-anchor';

// The search palette's index (@andrew/ui CommandPalette). Every URL carries
// the site's base: on GitHub Pages the site lives under /hey-this-is-andrew/,
// and root-relative links from here landed on the domain root.
const rawBase = import.meta.env.BASE_URL;
const base = rawBase === '/' ? '' : rawBase.replace(/\/$/, '');

// The palette matches on title and tags (CommandPalette's Fuse keys), never
// on kicker, so every entry's kicker is folded into its tags here. Empty and
// repeated values are dropped.
const tagList = (...values: Array<string | undefined | null | false>) =>
  [...new Set(values.filter((v): v is string => Boolean(v)).map((v) => v.trim()).filter(Boolean))];

// The words of a title or role, as separate tags, so one word of a longer
// name ("engine" in "Content Engine") is a tag of its own.
const words = (text?: string) => (text || '').split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1);

// The public brand pages. Sip the Magic is left out on purpose: its page is
// unlisted and noindex, and its tile on /brands/ stays Coming Soon.
const brands = [
  {
    id: 'brand-be-unconventional-hq',
    title: 'BE Unconventional HQ',
    kicker: 'Brand',
    url: `${base}/brands/be-unconventional-hq/`,
    type: 'page',
    excludeFromDefault: false,
    tags: tagList(
      'BE Unconventional HQ', 'Be Unconventional', 'Unconventional', 'HQ', 'BEHQ', 'BE HQ', 'Brand',
      'small press', 'press', 'publication', 'entertainment', 'film', 'movies', 'television', 'TV', 'games', 'events', 'reviews',
    ),
  },
  {
    id: 'brand-capture-create-caffeinate',
    title: 'Capture Create Caffeinate',
    kicker: 'Brand',
    url: `${base}/ccc/`,
    type: 'page',
    excludeFromDefault: false,
    tags: tagList(
      'Capture Create Caffeinate', 'CCC', 'Brand',
      'photography', 'photo', 'video', 'cocktails', 'coffee', 'drinks', 'beverage', 'bar', 'bars', 'restaurants', 'events',
    ),
  },
];

export async function GET() {
  const projects = await getCollection('projects');
  const goals = await getCollection('goals');
  const gear = await getCollection('gear');
  const articles = getPublishedArticles();

  const searchData = [
    { id: 'brands-overview', title: 'Brands', kicker: 'The lanes', url: `${base}/brands/`, type: 'page', excludeFromDefault: false, tags: tagList('The lanes', 'Brands') },
    ...brands,
    // Published Coffee Talk articles mirrored on /writing/
    ...articles.map((a) => {
      const kicker = cleanFeedText(a.tags[0] || 'Writing');
      return {
        id: `article-${a.slug}`,
        title: cleanFeedText(a.title),
        kicker,
        url: articleHref(a),
        type: 'article',
        excludeFromDefault: false,
        tags: tagList(kicker, ...a.tags.map((t) => cleanFeedText(t))),
      };
    }),
    // There is no page per project: a project is a row of Selected Work
    // (it opens in place), or its own external link.
    ...projects.map((p) => {
      const kicker = p.data.role || 'Project';
      return {
        id: p.id,
        title: p.data.title,
        kicker,
        url: p.data.link || `${base}/#work`,
        type: 'project',
        excludeFromDefault: false,
        tags: tagList(kicker, ...words(p.data.role), ...words(p.data.title)),
      };
    }),
    // Each goal group is a row of the /build accordion, under its own id.
    ...goals.map((g) => ({
      id: `goal-${g.id}`,
      title: g.data.title,
      kicker: 'Goal',
      url: `${base}/build/#${g.id}`,
      type: 'goal',
      excludeFromDefault: false,
      tags: tagList('Goal', ...words(g.data.title)),
    })),
    // Each item links to its own card on /gear/ (GearGrid opens the section
    // and brings the card to the front for #gear-item-<slug>).
    ...gear.flatMap((category) =>
      category.data.items.filter((item) => item.stores.length > 0).map((item, i) => {
        const kicker = item.brand || category.data.category;
        return {
          id: `gear-${category.id}-${i}`,
          title: item.name,
          kicker,
          url: `${base}/gear/#${gearItemId(item.name)}`,
          type: 'gear',
          excludeFromDefault: true,
          // Brand and category only. Spec prose ("mobile video capture",
          // "studio gear") fuzzy-matched short queries: "capture" went from 2
          // results to 11 and "gear" reordered, so it stays out of the tags.
          tags: tagList(kicker, item.brand, category.data.category),
        };
      }),
    ),
  ];

  return new Response(JSON.stringify(searchData), {
    headers: { 'Content-Type': 'application/json' },
  });
}
