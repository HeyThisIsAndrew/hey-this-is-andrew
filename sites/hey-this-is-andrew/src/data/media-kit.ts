/**
 * Single source of truth for HEY_THISISANDREW's Media Kit, Press Kit, and
 * Press & Media Kit Hub (/media-kit/, /press/kit/, and /press/).
 *
 * Verified Dec 28, 2026. Do not invent numbers, brands, or claims.
 * Keep monochrome HEY_THISISANDREW only: no HQ branding, no HQ numbers,
 * no em dashes, no prices, and no unverified claims.
 */

export const MEDIA_KIT_VERIFIED_DATE = 'Dec 28, 2026';

export const MEDIA_KIT_IDENTITY = {
  brandName: 'Hey This Is Andrew',
  wordmarkAlt: 'HEY_THISISANDREW',
  creatorName: 'Andrew Baxter',
  creatorTitle: 'Creator & Photographer',
  location: 'Anaheim, California',
  tagline: 'Build in Public',
  bioBody:
    'Ex-PlayStation QA and engineering. Sony a7CR and a7IV shooter covering gaming hardware, cameras, and audio.',
  email: 'heythisisandrewb@gmail.com',
  websiteUrl: 'https://hey-this-is-andrew.heythisisandrewb.workers.dev/',
} as const;

export interface LeadMetric {
  value: string;
  label: string;
  subnote: string;
}

/** Lead with views and search traffic (verified Dec 28, 2026). */
export const MEDIA_KIT_LEAD_METRICS: readonly LeadMetric[] = [
  {
    value: '70K',
    label: 'TikTok Views',
    subnote: 'Last 28 days · 28.6% search traffic',
  },
  {
    value: '35.1K',
    label: 'YouTube Views',
    subnote: 'Last 28 days · 43% Shorts search traffic',
  },
  {
    value: '189%',
    label: 'Instagram Reach Up',
    subnote: 'Last 30 days · @hey_thisisandrew',
  },
] as const;

export interface PlatformStat {
  platform: 'TikTok' | 'YouTube' | 'Instagram';
  handle: string;
  href: string;
  followers: string;
  followerLabel: string;
  highlight: string;
}

/** Exact platform-reported follower/subscriber counts (never hidden or inflated). */
export const MEDIA_KIT_PLATFORMS: readonly PlatformStat[] = [
  {
    platform: 'TikTok',
    handle: '@hey_thisisandrew',
    href: 'https://tiktok.com/@hey_thisisandrew',
    followers: '2,101',
    followerLabel: 'Followers',
    highlight: '70K views last 28 days · 28.6% search traffic',
  },
  {
    platform: 'YouTube',
    handle: '@HeyThisIsAndrew',
    href: 'https://www.youtube.com/@HeyThisIsAndrew',
    followers: '454',
    followerLabel: 'Subscribers',
    highlight: '35.1K views last 28 days · 43% Shorts search traffic',
  },
  {
    platform: 'Instagram',
    handle: '@hey_thisisandrew',
    href: 'https://www.instagram.com/hey_thisisandrew/',
    followers: '1,048',
    followerLabel: 'Followers',
    highlight: 'Reach up 189% last 30 days',
  },
] as const;

export const MEDIA_KIT_FACEBOOK = {
  platform: 'Facebook',
  followers: '39',
  followerLabel: 'followers',
  views30d: '81.2K',
  viewsLabel: 'views last 30 days',
  verifiedDate: 'Dec 28, 2026',
} as const;

export const MEDIA_KIT_PILLARS: readonly { title: string; note: string }[] = [
  { title: 'Tech', note: 'Cameras, audio & gaming' },
  { title: 'AI & Development', note: 'Tools, workflows & software' },
  { title: 'UGC & Build in Public', note: 'Brand video & the journey' },
] as const;

export interface FeaturedVideo {
  title: string;
  meta: string;
  href: string;
  displayUrl: string;
  stillKey: 'portal' | 'mv6';
  stillAlt: string;
}

export const MEDIA_KIT_PROOF: {
  confirmed: string;
  featuredVideos: readonly FeaturedVideo[];
} = {
  confirmed: 'Shure MV6 and MV88 UGC series via Cohley, full short-form series delivered for brand channels',
  featuredVideos: [
    {
      title: 'Why Does the New Japan PlayStation Portal Have Internal Storage?',
      meta: 'TikTok, 16.1K views, search-driven gaming hardware coverage.',
      href: 'https://www.tiktok.com/t/ZPFtn4EAB/',
      displayUrl: 'tiktok.com/t/ZPFtn4EAB',
      stillKey: 'portal',
      stillAlt: 'Andrew holding the PlayStation Portal.',
    },
    {
      title: 'Shure MV6 Gen 2',
      meta: 'TikTok, paid brand UGC via Cohley.',
      href: 'https://www.tiktok.com/t/ZPFtnVoLs/',
      displayUrl: 'tiktok.com/t/ZPFtnVoLs',
      stillKey: 'mv6',
      stillAlt: 'MV6 in desk setup.',
    },
  ],
} as const;

export const MEDIA_KIT_WAYS_TO_WORK: readonly string[] = [
  'Paid UGC for brand channels',
  'Sponsored Short, Reel, or TikTok',
  'YouTube review or setup guide',
  'Event & trade show coverage',
  'Sample or loan plus affiliate',
] as const;

export const MEDIA_KIT_RATES_NOTE = 'Rates discussed after reply.';

export const MEDIA_KIT_PRESS_STANDARDS: readonly string[] = [
  'Independent, hands-on coverage',
  'Clear sponsorship & loan disclosures',
  'Embargoes honored in writing',
  'Direct contact for PR & editors',
  'Event & trade show coverage',
  'Based in Anaheim, available for Los Angeles, Orange County, Palm Springs, and San Diego coverage.',
] as const;

export const MEDIA_KIT_DOWNLOADS = {
  mediaKitPdf: {
    path: '/downloads/hey-this-is-andrew-media-kit.pdf',
    filename: 'HEY-THISISANDREW-Media-Kit.pdf',
  },
  pressKitPdf: {
    path: '/downloads/hey-this-is-andrew-press-kit.pdf',
    filename: 'HEY-THISISANDREW-Press-Kit.pdf',
  },
  logoPackZip: {
    path: '/downloads/hey-this-is-andrew-logo-pack.zip',
    filename: 'HEY-THISISANDREW-Logo-Pack.zip',
  },
} as const;
