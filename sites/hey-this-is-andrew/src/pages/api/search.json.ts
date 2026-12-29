import { getCollection } from 'astro:content';
import { RESUME_HREF, SHORTS_HREF, UGC_HREF, WORK_WITH_ME_HREF } from '../../data/nav';
import { articleHref, getPublishedArticles, resolveArticleCoverUrl, resolveLocalRendition } from '../../lib/articles';
import { getVideos, plainTitle } from '../../lib/videos';

// The search palette's index (@andrew/ui CommandPalette). Every URL carries
// the site's base: on GitHub Pages the site lives under /hey-this-is-andrew/,
// and root-relative links from here landed on the domain root.
// `keywords` are the plain words that bring an entry up first, in this order.
const rawBase = import.meta.env.BASE_URL;
const base = rawBase === '/' ? '' : rawBase.replace(/\/$/, '');

const PAGES = [
  { id: 'work-with-me', title: 'Work With Me', kicker: 'Hire Andrew', url: WORK_WITH_ME_HREF, keywords: ['hire', 'price', 'prices', 'pricing', 'rates', 'website', 'websites', 'work', 'services', 'contact', 'employer', 'bar', 'restaurant'] },
  { id: 'ugc', title: 'UGC', kicker: 'Videos for brands', url: UGC_HREF, keywords: ['ugc', 'brand videos', 'brand deal', 'product video', 'unboxing', 'review'] },
  { id: 'resume', title: 'Resume', kicker: 'Experience', url: RESUME_HREF, keywords: ['resume', 'résumé', 'cv', 'experience', 'qa', 'playstation', 'sony interactive', 'hire', 'jobs', 'skills'] },
  { id: 'about', title: 'About', kicker: 'My story', url: `${base}/about/`, keywords: ['about', 'andrew', 'bio', 'story'] },
  { id: 'gear', title: 'Gear', kicker: 'What I use', url: `${base}/gear/`, keywords: ['gear', 'camera', 'kit'] },
  { id: 'build-in-public', title: 'Build Journal', kicker: 'Notes from the build', url: `${base}/writing/`, keywords: ['build in public', 'build journal', 'build', 'writing', 'notes', 'articles', 'goals', 'video repurposing tool', 'reelay'] },
  { id: 'writing-archive', title: 'All articles', kicker: 'Build Journal archive', url: `${base}/writing/archive/`, keywords: ['all articles', 'archive', 'writing archive', 'posts', 'notes'] },
  { id: 'brands-overview', title: 'Brands', kicker: 'What I run', url: `${base}/brands/`, keywords: ['brands'] },
  { id: 'be-unconventional-hq', title: 'BE Unconventional HQ', kicker: 'Entertainment small press', url: `${base}/brands/be-unconventional-hq/`, keywords: ['be unconventional hq', 'hq', 'film', 'tv', 'games', 'entertainment', 'small press'] },
  { id: 'ccc', title: 'Capture Create Caffeinate', kicker: 'Drink photography', url: `${base}/ccc/`, keywords: ['ccc', 'capture', 'photography', 'photos', 'cocktail', 'coffee'] },
  { id: 'sip-the-magic', title: 'Sip the Magic', kicker: 'Disneyland', url: `${base}/brands/sip-the-magic/`, keywords: ['sip the magic', 'disneyland', 'drinks', 'coffee', 'cocktails', 'park'] },
  { id: 'press-hub', title: 'Press & Media Hub', kicker: 'Kits, PDFs, and brand assets', url: `${base}/press/`, keywords: ['press hub', 'press', 'media kit', 'logo', 'headshot', 'brand assets', 'pdf'] },
  { id: 'press-kit', title: 'Press kit', kicker: 'One-page editorial press sheet', url: `${base}/press/kit/`, keywords: ['press kit', 'press', 'editorial', 'bio', 'coverage', 'pdf'] },
  { id: 'media-kit', title: 'Media kit', kicker: 'One-page brand pitch sheet', url: `${base}/media-kit/`, keywords: ['media kit', 'pdf', 'brand pitch', 'sponsorship', 'stats', 'ugc'] },
  { id: 'latest', title: 'Latest', kicker: 'All updates', url: `${base}/latest/`, keywords: ['latest', 'new', 'videos'] },
  { id: 'shorts', title: 'All Shorts', kicker: 'Every one, newest first', url: SHORTS_HREF, keywords: ['shorts', 'all shorts', 'short videos'] },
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
    ...getPublishedArticles().map((a) => {
      const cover = resolveArticleCoverUrl(a);
      return {
        id: `article-${a.slug}`,
        title: plainTitle(a.title),
        kicker: plainTitle(a.tags[0] || 'Writing'),
        url: articleHref(a),
        image: cover ? resolveLocalRendition(cover)?.src : undefined,
        type: 'article',
        excludeFromDefault: false,
      };
    }),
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
