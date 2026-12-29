/**
 * Centralized identity, approved career history, verified production gear,
 * approved brand assets, and typed analytics model for HEY_THISISANDREW.
 *
 * Single source of truth consumed by:
 *   - src/data/press-kit.ts   (/press/kit/)
 *   - src/data/media-kit.ts   (/media-kit/ and /press/)
 *   - src/components/PressSection.astro (/about/)
 *   - src/data/press.json     (kept in sync via scripts/kit-data-consistency.test.mjs)
 *
 * Provenance rules:
 *   - Every audience metric carries explicit measurementPeriod, observationDate,
 *     verificationDate, dataSource, and origin ('automatic' | 'manual').
 *   - Automated API snapshots (src/data/social-latest.json) are tracked separately
 *     from manual platform dashboard verifications so an automated sync timestamp
 *     never implies manual analytics were re-verified.
 *   - Monochrome HEY_THISISANDREW only: zero HQ branding, zero HQ stats, zero
 *     em dashes, zero "honest", zero invented metrics, domains, or rates.
 */
import socialLatest from './social-latest.json' with { type: 'json' };

export const CANONICAL_SITE_URL = 'https://hey-this-is-andrew.heythisisandrewb.workers.dev/';
export const AUDIENCE_VERIFIED_DATE = 'Dec 28, 2026';
export const AUDIENCE_VERIFIED_ISO = '2026-12-28';

export type PlatformKey = 'TikTok' | 'YouTube' | 'Instagram' | 'Facebook';
export type MetricOrigin = 'automatic' | 'manual';
export type AnalyticsMetricKind =
  | 'followers'
  | 'subscribers'
  | 'views'
  | 'search_traffic_share'
  | 'shorts_search_traffic_share'
  | 'reach_growth';

export interface AnalyticsMetric {
  id: string;
  platform: PlatformKey;
  metric: AnalyticsMetricKind;
  value: string;
  numericValue: number;
  label: string;
  measurementPeriod: string;
  observationDate: string;
  verificationDate: string;
  dataSource: string;
  origin: MetricOrigin;
}

export interface PlatformProfile {
  platform: PlatformKey;
  handle: string | null;
  displayName: string;
  href: string | null;
  audienceCount: string;
  audienceNumeric: number;
  audienceLabel: 'Followers' | 'Subscribers';
  highlight: string;
  observationDate: string;
  verificationDate: string;
  dataSource: string;
  origin: MetricOrigin;
}

export interface ProductionGearCategory {
  id: 'cameras' | 'lenses' | 'audio' | 'post-production' | 'lighting-post';
  label: string;
  summaryLines: readonly string[];
  items: readonly string[];
}

export interface DownloadAsset {
  path: string;
  filename: string;
  label: string;
  spec: string;
}

export const CREATOR_IDENTITY = {
  brandName: 'Hey This Is Andrew',
  wordmarkAlt: 'HEY_THISISANDREW',
  creatorName: 'Andrew Baxter',
  creatorTitle: 'Creator & Photographer',
  editorialRoleLine: 'Creator, Photographer & Software Developer',
  location: 'Anaheim, California',
  shortLocation: 'Anaheim, CA',
  coverageRegion: 'LA, Orange County, Palm Springs, San Diego',
  coverageAreas: [
    'Anaheim, CA',
    'Los Angeles',
    'Orange County',
    'Palm Springs',
    'San Diego',
  ] as const,
  tagline: 'Build in Public',
  email: 'heythisisandrewb@gmail.com',
  websiteUrl: CANONICAL_SITE_URL,
  websiteDisplay: 'HEY_THISISANDREW Site',
  careerHistory: {
    industryYears: 13,
    playstationYears: 9,
    playstationProgression: 'QA Tester to Junior Software Engineer',
    playstationPeriod: 'March 2015 to February 2024',
    shippedCredits: ['Call of Duty: Ghosts', 'The Order: 1886', 'Disney Infinity'] as const,
    summary:
      '13 years in the games industry, including nine years at PlayStation progressing from QA Tester to Junior Software Engineer (2015 to 2024). Currently independent.',
  },
} as const;

const rawTikTokTotals = socialLatest.totals.tiktok as { followers?: number | null } | null;

/**
 * Automatic API snapshot provenance from src/data/social-latest.json.
 * Kept strictly separated from manual platform dashboard verifications below:
 *   - Generated 2026-12-28T17:04:15Z (09:04 AM PST), ~8 hours prior to the
 *     Dec 28, 2026 manual platform analytics verification.
 *   - TikTok is not synced automatically (null in social-latest.json).
 *   - Never use this generated_at timestamp to claim manual dashboard analytics
 *     were re-verified.
 */
export const AUTOMATIC_SNAPSHOT_PROVENANCE = {
  generatedAt: socialLatest.generated_at,
  observationDate: socialLatest.generated_at.slice(0, 10),
  dataSource: 'src/data/social-latest.json (automated platform API snapshot)',
  origin: 'automatic' as const,
  totals: {
    youtubeSubscribers: socialLatest.totals.youtube?.subscribers ?? null,
    youtubeViews28d: socialLatest.totals.youtube?.views_28d ?? null,
    youtubeTotalViews: socialLatest.totals.youtube?.total_views ?? null,
    instagramFollowers: socialLatest.totals.instagram?.followers ?? null,
    facebookFollowers: socialLatest.totals.facebook?.followers ?? null,
    tiktokFollowers: rawTikTokTotals?.followers ?? null,
  },
} as const;

/**
 * Verified audience analytics baseline (Dec 28, 2026, direct platform dashboards).
 * Every public kit, hub, and /about/ follower count reads from this single list.
 * Never sum metrics across different reporting windows (28d vs 30d) or call views
 * "unique reach".
 */
export const VERIFIED_ANALYTICS_METRICS: readonly AnalyticsMetric[] = [
  {
    id: 'tiktok-followers',
    platform: 'TikTok',
    metric: 'followers',
    value: '2,101',
    numericValue: 2101,
    label: 'TikTok Followers',
    measurementPeriod: 'Point-in-time',
    observationDate: AUDIENCE_VERIFIED_ISO,
    verificationDate: AUDIENCE_VERIFIED_DATE,
    dataSource: 'TikTok Studio Analytics',
    origin: 'manual',
  },
  {
    id: 'tiktok-views-28d',
    platform: 'TikTok',
    metric: 'views',
    value: '70K',
    numericValue: 70000,
    label: 'TikTok Views',
    measurementPeriod: 'Last 28 days',
    observationDate: AUDIENCE_VERIFIED_ISO,
    verificationDate: AUDIENCE_VERIFIED_DATE,
    dataSource: 'TikTok Studio Analytics',
    origin: 'manual',
  },
  {
    id: 'tiktok-search-28d',
    platform: 'TikTok',
    metric: 'search_traffic_share',
    value: '28.6%',
    numericValue: 28.6,
    label: 'TikTok Search Traffic (28d)',
    measurementPeriod: 'Last 28 days',
    observationDate: AUDIENCE_VERIFIED_ISO,
    verificationDate: AUDIENCE_VERIFIED_DATE,
    dataSource: 'TikTok Studio Analytics',
    origin: 'manual',
  },
  {
    id: 'youtube-subscribers',
    platform: 'YouTube',
    metric: 'subscribers',
    value: '454',
    numericValue: 454,
    label: 'YouTube Subscribers',
    measurementPeriod: 'Point-in-time',
    observationDate: AUDIENCE_VERIFIED_ISO,
    verificationDate: AUDIENCE_VERIFIED_DATE,
    dataSource: 'YouTube Studio Analytics',
    origin: 'manual',
  },
  {
    id: 'youtube-views-28d',
    platform: 'YouTube',
    metric: 'views',
    value: '35.1K',
    numericValue: 35100,
    label: 'YouTube Views',
    measurementPeriod: 'Last 28 days',
    observationDate: AUDIENCE_VERIFIED_ISO,
    verificationDate: AUDIENCE_VERIFIED_DATE,
    dataSource: 'YouTube Studio Analytics',
    origin: 'manual',
  },
  {
    id: 'youtube-shorts-search-28d',
    platform: 'YouTube',
    metric: 'shorts_search_traffic_share',
    value: '43%',
    numericValue: 43,
    label: 'YouTube Shorts Search Traffic (28d)',
    measurementPeriod: 'Last 28 days',
    observationDate: AUDIENCE_VERIFIED_ISO,
    verificationDate: AUDIENCE_VERIFIED_DATE,
    dataSource: 'YouTube Studio Analytics',
    origin: 'manual',
  },
  {
    id: 'instagram-followers',
    platform: 'Instagram',
    metric: 'followers',
    value: '1,048',
    numericValue: 1048,
    label: 'Instagram Followers',
    measurementPeriod: 'Point-in-time',
    observationDate: AUDIENCE_VERIFIED_ISO,
    verificationDate: AUDIENCE_VERIFIED_DATE,
    dataSource: 'Instagram Professional Dashboard',
    origin: 'manual',
  },
  {
    id: 'instagram-reach-growth-30d',
    platform: 'Instagram',
    metric: 'reach_growth',
    value: '+189%',
    numericValue: 189,
    label: 'Instagram Reach Growth (30d)',
    measurementPeriod: 'Last 30 days',
    observationDate: AUDIENCE_VERIFIED_ISO,
    verificationDate: AUDIENCE_VERIFIED_DATE,
    dataSource: 'Instagram Professional Dashboard',
    origin: 'manual',
  },
  {
    id: 'facebook-followers',
    platform: 'Facebook',
    metric: 'followers',
    value: '39',
    numericValue: 39,
    label: 'Facebook Followers',
    measurementPeriod: 'Point-in-time',
    observationDate: AUDIENCE_VERIFIED_ISO,
    verificationDate: AUDIENCE_VERIFIED_DATE,
    dataSource: 'Facebook Professional Dashboard',
    origin: 'manual',
  },
  {
    id: 'facebook-views-30d',
    platform: 'Facebook',
    metric: 'views',
    value: '81.2K',
    numericValue: 81200,
    label: 'Facebook Views',
    measurementPeriod: 'Last 30 days',
    observationDate: AUDIENCE_VERIFIED_ISO,
    verificationDate: AUDIENCE_VERIFIED_DATE,
    dataSource: 'Facebook Professional Dashboard',
    origin: 'manual',
  },
] as const;

const METRIC_BY_ID = new Map(VERIFIED_ANALYTICS_METRICS.map((m) => [m.id, m]));

export function getVerifiedMetric(id: string): AnalyticsMetric {
  const metric = METRIC_BY_ID.get(id);
  if (!metric) {
    throw new Error(`Unknown verified analytics metric id: "${id}"`);
  }
  return metric;
}

/**
 * Exact platform-reported follower and subscriber profiles (verified Dec 28, 2026),
 * ordered descending by audience size. Never hide or inflate exact counts.
 */
export const PLATFORM_PROFILES: readonly PlatformProfile[] = [
  {
    platform: 'TikTok',
    handle: '@hey_thisisandrew',
    displayName: '@hey_thisisandrew',
    href: 'https://tiktok.com/@hey_thisisandrew',
    audienceCount: getVerifiedMetric('tiktok-followers').value,
    audienceNumeric: getVerifiedMetric('tiktok-followers').numericValue,
    audienceLabel: 'Followers',
    highlight: '70K views last 28 days · 28.6% search traffic',
    observationDate: AUDIENCE_VERIFIED_ISO,
    verificationDate: AUDIENCE_VERIFIED_DATE,
    dataSource: 'TikTok Studio Analytics',
    origin: 'manual',
  },
  {
    platform: 'Instagram',
    handle: '@hey_thisisandrew',
    displayName: '@hey_thisisandrew',
    href: 'https://www.instagram.com/hey_thisisandrew/',
    audienceCount: getVerifiedMetric('instagram-followers').value,
    audienceNumeric: getVerifiedMetric('instagram-followers').numericValue,
    audienceLabel: 'Followers',
    highlight: 'Reach growth +189% last 30 days',
    observationDate: AUDIENCE_VERIFIED_ISO,
    verificationDate: AUDIENCE_VERIFIED_DATE,
    dataSource: 'Instagram Professional Dashboard',
    origin: 'manual',
  },
  {
    platform: 'YouTube',
    handle: '@HeyThisIsAndrew',
    displayName: '@HeyThisIsAndrew',
    href: 'https://www.youtube.com/@HeyThisIsAndrew',
    audienceCount: getVerifiedMetric('youtube-subscribers').value,
    audienceNumeric: getVerifiedMetric('youtube-subscribers').numericValue,
    audienceLabel: 'Subscribers',
    highlight: '35.1K views last 28 days · 43% Shorts search traffic',
    observationDate: AUDIENCE_VERIFIED_ISO,
    verificationDate: AUDIENCE_VERIFIED_DATE,
    dataSource: 'YouTube Studio Analytics',
    origin: 'manual',
  },
  {
    platform: 'Facebook',
    handle: null,
    displayName: 'Hey This Is Andrew',
    href: null,
    audienceCount: getVerifiedMetric('facebook-followers').value,
    audienceNumeric: getVerifiedMetric('facebook-followers').numericValue,
    audienceLabel: 'Followers',
    highlight: '81.2K views last 30 days',
    observationDate: AUDIENCE_VERIFIED_ISO,
    verificationDate: AUDIENCE_VERIFIED_DATE,
    dataSource: 'Facebook Professional Dashboard',
    origin: 'manual',
  },
] as const;

/** Primary linked social handles in canonical footer order (TikTok, YouTube, Instagram). */
export const LINKED_SOCIAL_PROFILES: readonly (PlatformProfile & {
  handle: string;
  href: string;
})[] = (['TikTok', 'YouTube', 'Instagram'] as const).map((platform) => {
  const found = PLATFORM_PROFILES.find((p) => p.platform === platform);
  if (!found || !found.handle || !found.href) {
    throw new Error(`Missing linked social profile for ${platform}`);
  }
  return found as PlatformProfile & { handle: string; href: string };
});

/**
 * Verified production equipment for Press Kit (validated against src/data/gear.json
 * and src/data/resume.json). Full gear list lives at /gear/.
 */
export const PRODUCTION_GEAR: readonly ProductionGearCategory[] = [
  {
    id: 'cameras',
    label: 'Cameras',
    summaryLines: ['Sony a7IV, Sony a7CR', 'iPhone 17 Pro Max'],
    items: ['Sony a7IV', 'Sony a7CR', 'iPhone 17 Pro Max'],
  },
  {
    id: 'lenses',
    label: 'Lenses',
    summaryLines: ['Sony 16-35 & 70-200 GM II', '24-70 GM, 90 Macro, G Primes'],
    items: [
      'Sony FE 16-35mm f/2.8 GM II',
      'Sony FE 70-200mm f/2.8 GM II',
      'Sony FE 24-70mm f/2.8 GM',
      'Sony FE 90mm f/2.8 Macro G OSS',
      'Sony FE 50mm f/2.5 G',
      'Sony FE 24mm f/2.8 G',
    ],
  },
  {
    id: 'audio',
    label: 'Audio',
    summaryLines: ['Sony ECM-M1 & ECM-B1M', 'Shure MV6, MV88, RØDE, Hollyland'],
    items: [
      'Sony ECM-M1',
      'Sony ECM-B1M',
      'Shure MV6 Gen 2',
      'Shure MV88',
      'RØDE VideoMic Pro+',
      'Hollyland Lark A1',
    ],
  },
  {
    id: 'post-production',
    label: 'Post-Production',
    summaryLines: ['DaVinci Resolve Studio', 'Lightroom, Photoshop, Elgato 4K X'],
    items: ['DaVinci Resolve Studio', 'Adobe Lightroom', 'Adobe Photoshop', 'Elgato 4K X'],
  },
] as const;

/**
 * Verified production equipment for Media Kit (adds studio lighting for tabletop
 * brand photography and commercial video).
 */
export const COMMERCIAL_PRODUCTION_GEAR: readonly ProductionGearCategory[] = [
  {
    id: 'cameras',
    label: 'Cameras',
    summaryLines: ['Sony a7IV, Sony a7CR, iPhone 17 Pro Max'],
    items: ['Sony a7IV', 'Sony a7CR', 'iPhone 17 Pro Max'],
  },
  {
    id: 'lenses',
    label: 'Lenses',
    summaryLines: ['Sony 16-35 & 70-200 GM II, 24-70 GM, 90 Macro'],
    items: [
      'Sony FE 16-35mm f/2.8 GM II',
      'Sony FE 70-200mm f/2.8 GM II',
      'Sony FE 24-70mm f/2.8 GM',
      'Sony FE 90mm f/2.8 Macro G OSS',
    ],
  },
  {
    id: 'audio',
    label: 'Audio',
    summaryLines: ['Sony ECM-M1 & ECM-B1M, Shure MV6 & MV88, RØDE'],
    items: ['Sony ECM-M1', 'Sony ECM-B1M', 'Shure MV6 Gen 2', 'Shure MV88', 'RØDE VideoMic Pro+'],
  },
  {
    id: 'lighting-post',
    label: 'Lighting & Post',
    summaryLines: ['Aputure Amaran 200d, DaVinci Resolve Studio, Lightroom'],
    items: ['Aputure Amaran 200d', 'DaVinci Resolve Studio', 'Adobe Lightroom'],
  },
] as const;

export const APPROVED_BRAND_ASSETS = {
  pressKitPdf: {
    path: '/downloads/hey-this-is-andrew-press-kit.pdf',
    filename: 'HEY-THISISANDREW-Press-Kit.pdf',
    label: 'Press Kit PDF',
    spec: 'One-page US Letter PDF',
  },
  mediaKitPdf: {
    path: '/downloads/hey-this-is-andrew-media-kit.pdf',
    filename: 'HEY-THISISANDREW-Media-Kit.pdf',
    label: 'Media Kit PDF',
    spec: 'One-page US Letter PDF',
  },
  pressKitPreview: {
    path: '/downloads/press-kit-preview.png',
    filename: 'press-kit-preview.png',
    label: 'Press Kit PDF Preview',
    spec: 'Rendered from built Press Kit PDF',
  },
  mediaKitPreview: {
    path: '/downloads/media-kit-preview.png',
    filename: 'media-kit-preview.png',
    label: 'Media Kit PDF Preview',
    spec: 'Rendered from built Media Kit PDF',
  },
  logoPackZip: {
    path: '/downloads/hey-this-is-andrew-logo-pack.zip',
    filename: 'HEY-THISISANDREW-Logo-Pack.zip',
    label: 'Download All Assets (.ZIP)',
    spec: 'Wordmarks, share card, and 800 x 800 headshot',
  },
  headshot: {
    path: '/downloads/andrew-baxter-headshot-800x800.jpg',
    filename: 'andrew-baxter-headshot-800x800.jpg',
    label: 'Approved Headshot',
    spec: '800 x 800 JPG',
  },
  wordmarkTransparent: {
    path: '/downloads/hey-thisisandrew-wordmark.png',
    filename: 'hey-thisisandrew-wordmark.png',
    label: 'Transparent Wordmark',
    spec: 'White stacked PNG',
  },
  wordmarkLockup: {
    path: '/og-image.png',
    filename: 'hey-thisisandrew-wordmark-1200x630.png',
    label: 'Wordmark Lockup',
    spec: '1200 x 630 PNG on black',
  },
  shareCard: {
    path: '/downloads/hey-thisisandrew-share-card-1200x630.jpg',
    filename: 'hey-thisisandrew-share-card-1200x630.jpg',
    label: 'Social Share Card',
    spec: '1200 x 630 JPG',
  },
} as const satisfies Record<string, DownloadAsset>;
