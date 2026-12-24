/**
 * Sip the Magic (STM) data and strictly isolated media loader.
 *
 * Isolation guarantee:
 * - Reads ONLY `src/assets/sip-the-magic/*`, `src/assets/stm-instagram/*.webp`,
 *   and `src/data/stm-instagram-feed.json`.
 * - NEVER imports or falls back to Capture Create Caffeinate (CCC) assets or
 *   `src/data/instagram-feed.json`.
 * - Social channel URLs remain empty until confirmed by the brand owner.
 */
import type { ImageMetadata } from 'astro';
import stmFeedRaw from './stm-instagram-feed.json';

export interface StmInstagramSlide {
  id: string;
  mediaType: 'IMAGE' | 'VIDEO';
  localImage: string;
  width: number;
  height: number;
}

export interface StmInstagramPost {
  id: string;
  brand: 'sip-the-magic';
  mediaType: 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM';
  caption: string;
  fullCaption?: string;
  timestamp: string;
  permalink: string;
  localImage: string;
  width?: number;
  height?: number;
  slides?: StmInstagramSlide[];
  localVideo?: string;
  removedFromInstagram?: boolean;
  parkArea?: 'Disneyland' | 'Disney California Adventure' | 'Downtown Disney' | 'Disneyland Resort';
}

export interface StmDisplayPhoto {
  id: string;
  image: ImageMetadata;
  caption: string;
  category: string;
  location: string;
  permalink?: string;
  video: boolean;
  videoSrc?: string;
}

export interface StmSocialLink {
  label: string;
  href: string;
}

export const STM_META = {
  name: 'Sip the Magic',
  tagline: "A Little Bit of Magic, A Lot of Booze. And Coffee!",
  subtitle: "A Grown-Up's Guide to Disneyland.",
  ageNotice: '21+ Drink Responsibly.',
  description:
    'A photography-first Disneyland drinks and coffee journal covering Disneyland, Disney California Adventure, and Downtown Disney.',
} as const;

export const STM_GUIDE_AREAS = [
  {
    name: 'Disneyland',
    summary: 'Espresso stops, seasonal non-alcoholic sips, and favorite corners across the original park.',
  },
  {
    name: 'Disney California Adventure',
    summary: 'Craft cocktails, patios, and golden-hour pours from Buena Vista Street to Cars Land.',
  },
  {
    name: 'Downtown Disney',
    summary: 'Before-rope-drop coffee runs and post-fireworks lounges steps from the gates.',
  },
] as const;

/**
 * Confirmed Sip the Magic social accounts (confirmed by Andrew).
 */
export const STM_SOCIAL_LINKS: readonly StmSocialLink[] = [
  { label: 'Instagram', href: 'https://www.instagram.com/sipthemagic' },
  { label: 'TikTok', href: 'https://www.tiktok.com/@sipthemagic' },
  { label: 'YouTube', href: 'https://youtube.com/@sipthemagic' },
];

const CURATED_STM_ASSETS = import.meta.glob<ImageMetadata>(
  '../assets/sip-the-magic/*.{jpg,jpeg,png,webp}',
  { eager: true, import: 'default' },
);

const SYNCED_STM_ASSETS = import.meta.glob<ImageMetadata>(
  '../assets/stm-instagram/*.{jpg,jpeg,png,webp}',
  { eager: true, import: 'default' },
);

const CURATED_PHOTO_META: Array<{
  id: string;
  filename: string;
  caption: string;
  location: string;
}> = [
  {
    id: 'stm-brand-hero',
    filename: 'stm-brand-hero.jpg',
    caption: 'Sip the Magic: Disneyland drinks, coffee, and park photography.',
    location: 'Disneyland Resort',
  },
  {
    id: 'king-arthur-carrousel',
    filename: 'king-arthur-carrousel.jpg',
    caption: 'King Arthur Carrousel, Fantasyland, Mar 3, 2026, Sony A7C R, 16-35 GM II.',
    location: 'Fantasyland · Mar 3, 2026',
  },
  {
    id: 'flos-v8-cafe-carousel',
    filename: 'flos-v8-cafe-carousel.jpg',
    caption: "Flo's V8 Cafe, Cars Land, May 7, 2025, Sony A7C R, 16-35 GM II, Moment Cinebloom 20 percent.",
    location: 'Cars Land · May 7, 2025',
  },
  {
    id: 'flos-v8-cafe-single',
    filename: 'flos-v8-cafe-single.jpg',
    caption: "Flo's V8 Cafe, Cars Land, May 7, 2025.",
    location: 'Cars Land · May 7, 2025',
  },
  {
    id: 'disneyland-reintroduction',
    filename: 'disneyland-reintroduction.jpg',
    caption: 'Disneyland Resort photography journal entry, Apr 7, 2025.',
    location: 'Disneyland · Apr 7, 2025',
  },
];

/** The hero plus one photo for each of the four moving columns. */
const MIN_WALL_PHOTOS = 5;

/**
 * Stand-ins, asked for by Andrew until the park photos exist: crops of the
 * brand's own light-trail art, tall and wide, so the wall can be seen moving.
 * Real photos replace them on their own: add files to CURATED_PHOTO_META, or
 * connect the Sip the Magic Instagram sync.
 */
const PLACEHOLDER_ORDER = ['v1', 'h1', 'v2', 'h2', 'h3', 'v3', 'h4', 'v4', 'v5', 'h5', 'v6', 'h6'];
const PLACEHOLDER_PHOTOS: StmDisplayPhoto[] = PLACEHOLDER_ORDER.flatMap((name) => {
  const image = CURATED_STM_ASSETS[`../assets/sip-the-magic/placeholder-${name}.jpg`];
  if (!image) return [];
  return [
    {
      id: `placeholder-${name}`,
      image,
      caption: 'Placeholder. Park photography is on the way.',
      category: 'disneyland',
      location: 'Placeholder',
      video: false,
    },
  ];
});

function resolveSyncedImage(localImage: string): ImageMetadata | undefined {
  const normalized = localImage.replace(/^\/+/, '');
  return SYNCED_STM_ASSETS[`../assets/${normalized}`];
}

function resolveCuratedImage(filename: string): ImageMetadata | undefined {
  return CURATED_STM_ASSETS[`../assets/sip-the-magic/${filename}`];
}

function formatIsoMonthYear(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return 'Disneyland Resort';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(ms);
}

/**
 * Returns synced STM Instagram posts when valid self-hosted assets exist,
 * otherwise falls back strictly to curated owned assets in
 * `src/assets/sip-the-magic/`. Never reads CCC assets.
 */
export function getStmPhotos(): StmDisplayPhoto[] {
  const records = Array.isArray(stmFeedRaw) ? (stmFeedRaw as StmInstagramPost[]) : [];
  const synced: StmDisplayPhoto[] = records.flatMap((post) => {
    if (!post || post.brand !== 'sip-the-magic' || post.removedFromInstagram) return [];
    const image = resolveSyncedImage(post.localImage);
    if (!image) return [];
    const location = post.parkArea
      ? `${post.parkArea} · ${formatIsoMonthYear(post.timestamp)}`
      : formatIsoMonthYear(post.timestamp);
    return [
      {
        id: post.id,
        image,
        caption: post.caption || STM_META.name,
        category: 'disneyland',
        location,
        permalink: post.permalink,
        video: post.mediaType === 'VIDEO' && Boolean(post.localVideo || post.permalink),
        videoSrc: post.localVideo,
      },
    ];
  });

  if (synced.length > 0) return synced;

  const curated: StmDisplayPhoto[] = CURATED_PHOTO_META.flatMap((entry) => {
    const image = resolveCuratedImage(entry.filename);
    if (!image) return [];
    return [
      {
        id: entry.id,
        image,
        caption: entry.caption,
        category: 'disneyland',
        location: entry.location,
        video: false,
      },
    ];
  });

  return curated.length >= MIN_WALL_PHOTOS ? curated : PLACEHOLDER_PHOTOS;
}

/** True while the wall runs on placeholders, so the page can say so. */
export function isStmWallPlaceholder(): boolean {
  return getStmPhotos() === PLACEHOLDER_PHOTOS;
}

export function getStmHeroPhoto(): ImageMetadata | undefined {
  return (
    resolveCuratedImage('stm-brand-hero.jpg') ??
    resolveCuratedImage('king-arthur-carrousel.jpg') ??
    getStmPhotos()[0]?.image
  );
}
