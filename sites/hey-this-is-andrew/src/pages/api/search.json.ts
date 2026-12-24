import { getCollection } from 'astro:content';
import { RESUME_HREF, WORK_WITH_ME_HREF } from '../../data/nav';
import { articleHref, getPublishedArticles, resolveLocalRendition } from '../../lib/articles';
import { getVideos, plainTitle } from '../../lib/videos';

// The search palette's index (@andrew/ui CommandPalette). Every URL carries
// the site's base: on GitHub Pages the site lives under /hey-this-is-andrew/,
// and root-relative links from here landed on the domain root.
// `keywords` are the plain words that bring an entry up first, in this order.
const rawBase = import.meta.env.BASE_URL;
const base = rawBase === '/' ? '' : rawBase.replace(/\/$/, '');

const PAGES = [
  { id: 'work-with-me', title: 'Work With Me', kicker: 'Hire Andrew', url: WORK_WITH_ME_HREF, keywords: ['hire', 'ugc', 'price', 'prices', 'pricing', 'rates', 'website', 'websites', 'work', 'services', 'contact', 'brand deal'] },
  { id: 'resume', title: 'Résumé', kicker: 'Experience', url: RESUME_HREF, keywords: ['resume', 'cv', 'experience', 'qa', 'playstation', 'sony interactive', 'hire', 'jobs', 'skills'] },
  { id: 'about', title: 'About', kicker: 'My story', url: `${base}/about/`, keywords: ['about', 'andrew', 'bio', 'story'] },
  { id: 'gear', title: 'Gear', kicker: 'What I use', url: `${base}/gear/`, keywords: ['gear', 'camera', 'kit'] },
  { id: 'build-in-public', title: 'Build in Public', kicker: 'Notes from the build', url: `${base}/writing/`, keywords: ['build', 'writing', 'notes', 'articles', 'goals', 'reelay'] },
  { id: 'brands-overview', title: 'Brands', kicker: 'What I run', url: `${base}/brands/`, keywords: ['brands'] },
  { id: 'ccc', title: 'Capture Create Caffeinate', kicker: 'Drink photography', url: `${base}/ccc/`, keywords: ['ccc', 'capture', 'photography', 'photos', 'cocktail', 'coffee'] },
  { id: 'press-kit', title: 'Press kit', kicker: 'Numbers and logos', url: `${base}/about/#press`, keywords: ['press', 'media kit', 'logo', 'stats'] },
  { id: 'latest', title: 'Latest', kicker: 'All updates', url: `${base}/latest/`, keywords: ['latest', 'new', 'videos', 'shorts'] },
  { id: 'links', title: 'Links', kicker: 'Everywhere to find me', url: `${base}/links/`, keywords: ['links', 'social', 'instagram', 'tiktok', 'youtube'] },
];

export async function GET() {
  const gear = await getCollection('gear');

  const searchData = [
    ...PAGES.map((page) => ({ ...page, type: 'page', excludeFromDefault: false })),
    ...getVideos().map((v) => ({
      id: v.id,
      title: v.title,
      kicker: v.date,
      url: v.href,
      image: `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`,
      type: 'video',
      excludeFromDefault: false,
    })),
    ...getPublishedArticles().map((a) => ({
      id: `article-${a.slug}`,
      title: plainTitle(a.title),
      kicker: plainTitle(a.tags[0] || 'Writing'),
      url: articleHref(a),
      image: resolveLocalRendition(a.image)?.src,
      type: 'article',
      excludeFromDefault: false,
    })),
    // The full kit is its own page.
    ...gear.flatMap((category) =>
      category.data.items.filter((item) => item.stores.length > 0).map((item, i) => ({
        id: `gear-${category.id}-${i}`,
        title: item.name,
        kicker: item.brand || category.data.category,
        url: `${base}/gear/`,
        type: 'gear',
        excludeFromDefault: true,
      })),
    ),
  ];

  return new Response(JSON.stringify(searchData), {
    headers: { 'Content-Type': 'application/json' },
  });
}
