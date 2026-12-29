/**
 * Commercial Media Kit & Press Hub data module for HEY_THISISANDREW
 * (/media-kit/ and /press/).
 *
 * Built specifically for brand managers, agencies, and UGC teams.
 * Strictly separated from editorial press kit content in src/data/press-kit.ts.
 * Copy and structure aligned to the Authoritative Design Spec.
 */
import {
  APPROVED_BRAND_ASSETS,
  AUDIENCE_VERIFIED_DATE,
  CANONICAL_SITE_URL,
  COMMERCIAL_PRODUCTION_GEAR,
  CREATOR_IDENTITY,
  LINKED_SOCIAL_PROFILES,
  PLATFORM_PROFILES,
  getVerifiedMetric,
  type AnalyticsMetric,
  type PlatformProfile,
  type ProductionGearCategory,
} from './creator-profile.ts';
import { PRESS_AVAILABILITY, PRESS_EDITORIAL_STANDARDS } from './press-kit.ts';

export interface MediaViewMetric {
  id: string;
  platform: AnalyticsMetric['platform'];
  value: string;
  label: string;
  measurementPeriod: string;
  detail: string;
  verificationDate: string;
  dataSource: string;
}

export interface DiscoveryInsight {
  id: string;
  platform: AnalyticsMetric['platform'];
  value: string;
  label: string;
  measurementPeriod: string;
}

export interface FeaturedWorkItem {
  id: string;
  kind: 'commercial' | 'organic';
  badge: string;
  title: string;
  description: string;
  linkLabel: string;
  href: string;
  stillKey: 'mv6' | 'portal';
  stillAlt: string;
}

export interface CommercialSiteLink {
  label: string;
  href: string;
  canonicalHref: string;
}

export const MEDIA_KIT_META = {
  documentLabel: 'Media Kit',
  sublabel: 'Brand Partnerships & UGC Production · Dec 2026',
  title: 'Media Kit | HEY_THISISANDREW',
  description:
    'One-page commercial media kit for HEY_THISISANDREW (Andrew Baxter): verified platform views, follower breakdown, search discovery insights, commercial UGC showcase, and partnership formats.',
  kicker: CREATOR_IDENTITY.tagline,
  verifiedDate: AUDIENCE_VERIFIED_DATE,
  pageHref: '/media-kit/',
  pressKitHref: '/press/kit/',
  pressHubHref: '/press/',
  pdfDownload: APPROVED_BRAND_ASSETS.mediaKitPdf,
} as const;

export const MEDIA_KIT_INTRO = {
  creatorName: CREATOR_IDENTITY.creatorName,
  creatorTitle: CREATOR_IDENTITY.creatorTitle,
  location: CREATOR_IDENTITY.location,
  eyebrow: 'Andrew Baxter · Anaheim, California',
  headline: 'Product video & photography',
  commercialBio:
    'I make product videos and stills for brands. I spent nine years testing software at PlayStation. I still start with a question. What does the mic pick up in a noisy room? Can you use the controls without looking down?',
  studioCaption: 'Sony ECM-M1  /  Carajillo',
} as const;

/**
 * Three primary verified view totals (never summed across differing windows
 * and never labeled "unique reach").
 */
export const MEDIA_KIT_VIEW_METRICS: readonly MediaViewMetric[] = [
  {
    id: 'tiktok-views-28d',
    platform: 'TikTok',
    value: getVerifiedMetric('tiktok-views-28d').value,
    label: 'TikTok Views',
    measurementPeriod: getVerifiedMetric('tiktok-views-28d').measurementPeriod,
    detail: 'Last 28 days',
    verificationDate: AUDIENCE_VERIFIED_DATE,
    dataSource: getVerifiedMetric('tiktok-views-28d').dataSource,
  },
  {
    id: 'youtube-views-28d',
    platform: 'YouTube',
    value: getVerifiedMetric('youtube-views-28d').value,
    label: 'YouTube Views',
    measurementPeriod: getVerifiedMetric('youtube-views-28d').measurementPeriod,
    detail: 'Last 28 days',
    verificationDate: AUDIENCE_VERIFIED_DATE,
    dataSource: getVerifiedMetric('youtube-views-28d').dataSource,
  },
  {
    id: 'facebook-views-30d',
    platform: 'Facebook',
    value: getVerifiedMetric('facebook-views-30d').value,
    label: 'Facebook Views',
    measurementPeriod: getVerifiedMetric('facebook-views-30d').measurementPeriod,
    detail: 'Last 30 days',
    verificationDate: AUDIENCE_VERIFIED_DATE,
    dataSource: getVerifiedMetric('facebook-views-30d').dataSource,
  },
] as const;

/** Complete exact follower/subscriber table across all four verified platforms. */
export const MEDIA_KIT_FOLLOWER_TABLE: readonly PlatformProfile[] = PLATFORM_PROFILES;

/** Dedicated search & reach discovery insights (zero fabricated demographics). */
export const MEDIA_KIT_DISCOVERY_INSIGHTS: readonly DiscoveryInsight[] = [
  {
    id: 'tiktok-search-28d',
    platform: 'TikTok',
    value: getVerifiedMetric('tiktok-search-28d').value,
    label: 'TikTok Search Traffic (28d)',
    measurementPeriod: getVerifiedMetric('tiktok-search-28d').measurementPeriod,
  },
  {
    id: 'youtube-shorts-search-28d',
    platform: 'YouTube',
    value: getVerifiedMetric('youtube-shorts-search-28d').value,
    label: 'YouTube Shorts Search Traffic (28d)',
    measurementPeriod: getVerifiedMetric('youtube-shorts-search-28d').measurementPeriod,
  },
  {
    id: 'instagram-reach-growth-30d',
    platform: 'Instagram',
    value: getVerifiedMetric('instagram-reach-growth-30d').value,
    label: 'Instagram Reach Growth (30d)',
    measurementPeriod: getVerifiedMetric('instagram-reach-growth-30d').measurementPeriod,
  },
] as const;

export const MEDIA_KIT_SOURCE_NOTE =
  `Platform-reported figures verified ${AUDIENCE_VERIFIED_DATE} across each platform's stated measurement window.`;

/**
 * Commercial work clearly separated from organic creator performance examples.
 * Clickable descriptive link labels replace raw TikTok short-URL text.
 */
export const MEDIA_KIT_FEATURED_WORK = {
  commercial: {
    id: 'shure-cohley-ugc',
    kind: 'commercial',
    badge: 'Paid UGC · Shure',
    title: 'Shure MV6 & MV88 UGC Series',
    description:
      'I filmed desk and mobile demos for Shure through Cohley.',
    linkLabel: 'Watch the MV6 demo',
    href: 'https://www.tiktok.com/t/ZPFtnVoLs/',
    stillKey: 'mv6',
    stillAlt: 'Shure MV6 microphone on a desktop stand',
  } satisfies FeaturedWorkItem,
  organicExample: {
    id: 'ps-portal-organic-tiktok',
    kind: 'organic',
    badge: 'Organic · TikTok',
    title: 'PlayStation Portal',
    description: 'My video on storage in the Japanese model drew 16.1K TikTok views.',
    linkLabel: 'Watch the breakdown',
    href: 'https://www.tiktok.com/t/ZPFtn4EAB/',
    stillKey: 'portal',
    stillAlt: 'Andrew Baxter holding the PlayStation Portal handheld',
  } satisfies FeaturedWorkItem,
} as const;

export const MEDIA_KIT_PARTNERSHIP_FORMATS: readonly string[] = [
  'Paid UGC for brand social channels and ad campaigns',
  'Sponsored YouTube Shorts, Instagram Reels, and TikTok',
  'Dedicated YouTube product walkthroughs and setup guides',
  'Studio product photography with controlled tabletop lighting',
  'Event, launch, and trade show video and photo capture',
] as const;

export const MEDIA_KIT_EDITORIAL_DISTINCTION =
  'Paid production is clearly disclosed and kept separate from independent editorial coverage.';

export const MEDIA_KIT_RATES_NOTE = 'Rates and usage rights are available on request.';

export const MEDIA_KIT_PRODUCTION_CAPABILITIES: readonly ProductionGearCategory[] =
  COMMERCIAL_PRODUCTION_GEAR;

export const MEDIA_KIT_INQUIRY = {
  heading: "Let's Work Together",
  creatorName: CREATOR_IDENTITY.creatorName,
  email: CREATOR_IDENTITY.email,
  mailtoHref: `mailto:${CREATOR_IDENTITY.email}?subject=${encodeURIComponent('Brand & Partnership Inquiry')}`,
  location: CREATOR_IDENTITY.location,
  websiteUrl: CREATOR_IDENTITY.websiteUrl,
  websiteDisplay: CREATOR_IDENTITY.websiteDisplay,
  siteLinks: [
    { label: 'UGC Portfolio', href: '/ugc/', canonicalHref: `${CANONICAL_SITE_URL}ugc/` },
    { label: 'Work With Me', href: '/work-with-me/', canonicalHref: `${CANONICAL_SITE_URL}work-with-me/` },
    { label: 'Gear List', href: '/gear/', canonicalHref: `${CANONICAL_SITE_URL}gear/` },
    { label: 'Press Kit', href: '/press/kit/', canonicalHref: `${CANONICAL_SITE_URL}press/kit/` },
  ] as readonly CommercialSiteLink[],
  socials: LINKED_SOCIAL_PROFILES,
} as const;

export const MEDIA_KIT_DOWNLOADS = {
  mediaKitPdf: APPROVED_BRAND_ASSETS.mediaKitPdf,
  pressKitPdf: APPROVED_BRAND_ASSETS.pressKitPdf,
  mediaKitPreview: APPROVED_BRAND_ASSETS.mediaKitPreview,
  pressKitPreview: APPROVED_BRAND_ASSETS.pressKitPreview,
  logoPackZip: APPROVED_BRAND_ASSETS.logoPackZip,
  headshot: APPROVED_BRAND_ASSETS.headshot,
  wordmarkTransparent: APPROVED_BRAND_ASSETS.wordmarkTransparent,
  wordmarkLockup: APPROVED_BRAND_ASSETS.wordmarkLockup,
  shareCard: APPROVED_BRAND_ASSETS.shareCard,
} as const;

/** Press & Media Hub (/press/) structured card, asset, and contact metadata. */
export const PRESS_HUB_DATA = {
  kicker: `${CREATOR_IDENTITY.tagline} · ${CREATOR_IDENTITY.location}`,
  title: 'Press & Media',
  intro:
    'Andrew Baxter, independent creator and photographer.',
  kits: {
    press: {
      title: 'Press Kit',
      badge: 'Press & events',
      summary:
        'Bio, selected coverage and availability for events in Southern California.',
      viewHref: '/press/kit/',
      viewLabel: 'View Press Kit',
      pdf: APPROVED_BRAND_ASSETS.pressKitPdf,
      preview: APPROVED_BRAND_ASSETS.pressKitPreview,
    },
    media: {
      title: 'Media Kit',
      badge: 'Brands & agencies',
      summary:
        'Audience figures, campaign examples and ways to work together.',
      viewHref: '/media-kit/',
      viewLabel: 'View Media Kit',
      pdf: APPROVED_BRAND_ASSETS.mediaKitPdf,
      preview: APPROVED_BRAND_ASSETS.mediaKitPreview,
    },
  },
  brandAssets: {
    heading: 'Brand Assets',
    zip: APPROVED_BRAND_ASSETS.logoPackZip,
    items: [
      APPROVED_BRAND_ASSETS.headshot,
      APPROVED_BRAND_ASSETS.wordmarkTransparent,
      APPROVED_BRAND_ASSETS.shareCard,
    ] as const,
  },
  contacts: {
    press: {
      title: 'Press & Editorial',
      description: 'Review units, press briefings, interviews, and Southern California event coverage.',
      email: CREATOR_IDENTITY.email,
      mailtoHref: `mailto:${CREATOR_IDENTITY.email}?subject=${encodeURIComponent('Press & Media Inquiry')}`,
      ctaLabel: 'Email about press',
    },
    brand: {
      title: 'Brand & UGC Partnerships',
      description: 'Product demos, sponsored videos and studio photography.',
      email: CREATOR_IDENTITY.email,
      mailtoHref: `mailto:${CREATOR_IDENTITY.email}?subject=${encodeURIComponent('Brand & Partnership Inquiry')}`,
      ctaLabel: 'Discuss a partnership',
    },
  },
} as const;

/* ============================================================================
 * Temporary compatibility exports derived from the new structured modules so
 * existing pages compile cleanly prior to kits-eng's page rebuild merge.
 * ============================================================================ */

export const MEDIA_KIT_VERIFIED_DATE = AUDIENCE_VERIFIED_DATE;

export const MEDIA_KIT_IDENTITY = {
  brandName: CREATOR_IDENTITY.brandName,
  wordmarkAlt: CREATOR_IDENTITY.wordmarkAlt,
  creatorName: CREATOR_IDENTITY.creatorName,
  creatorTitle: CREATOR_IDENTITY.creatorTitle,
  location: CREATOR_IDENTITY.location,
  tagline: CREATOR_IDENTITY.tagline,
  bioBody: MEDIA_KIT_INTRO.commercialBio,
  email: CREATOR_IDENTITY.email,
  websiteUrl: CREATOR_IDENTITY.websiteUrl,
} as const;

export interface LeadMetric {
  value: string;
  label: string;
  subnote: string;
}

export const MEDIA_KIT_LEAD_METRICS: readonly LeadMetric[] = MEDIA_KIT_VIEW_METRICS.map((m) => ({
  value: m.value,
  label: m.label,
  subnote: m.detail,
}));

export interface PlatformStat {
  platform: 'TikTok' | 'YouTube' | 'Instagram';
  handle: string;
  href: string;
  followers: string;
  followerLabel: string;
  highlight: string;
}

export const MEDIA_KIT_PLATFORMS: readonly PlatformStat[] = LINKED_SOCIAL_PROFILES.map((p) => ({
  platform: p.platform as 'TikTok' | 'YouTube' | 'Instagram',
  handle: p.handle,
  href: p.href,
  followers: p.audienceCount,
  followerLabel: p.audienceLabel,
  highlight: p.highlight,
}));

export const MEDIA_KIT_FACEBOOK = {
  platform: 'Facebook',
  followers: getVerifiedMetric('facebook-followers').value,
  followerLabel: 'followers',
  views30d: getVerifiedMetric('facebook-views-30d').value,
  viewsLabel: 'views last 30 days',
  verifiedDate: AUDIENCE_VERIFIED_DATE,
} as const;

export const MEDIA_KIT_PILLARS: readonly { title: string; note: string }[] = [
  { title: 'Gaming', note: 'Hardware, handhelds & technical reviews' },
  { title: 'Camera & Audio', note: 'Sony Alpha optics, mics & studio rigs' },
  { title: 'Software & AI', note: 'Custom apps, automation & AI workflows' },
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
  confirmed: MEDIA_KIT_FEATURED_WORK.commercial.description,
  featuredVideos: [
    {
      title: MEDIA_KIT_FEATURED_WORK.commercial.title,
      meta: MEDIA_KIT_FEATURED_WORK.commercial.badge,
      href: MEDIA_KIT_FEATURED_WORK.commercial.href,
      displayUrl: MEDIA_KIT_FEATURED_WORK.commercial.linkLabel,
      stillKey: MEDIA_KIT_FEATURED_WORK.commercial.stillKey,
      stillAlt: MEDIA_KIT_FEATURED_WORK.commercial.stillAlt,
    },
    {
      title: MEDIA_KIT_FEATURED_WORK.organicExample.title,
      meta: MEDIA_KIT_FEATURED_WORK.organicExample.badge,
      href: MEDIA_KIT_FEATURED_WORK.organicExample.href,
      displayUrl: MEDIA_KIT_FEATURED_WORK.organicExample.linkLabel,
      stillKey: MEDIA_KIT_FEATURED_WORK.organicExample.stillKey,
      stillAlt: MEDIA_KIT_FEATURED_WORK.organicExample.stillAlt,
    },
  ],
} as const;

export const MEDIA_KIT_WAYS_TO_WORK = MEDIA_KIT_PARTNERSHIP_FORMATS;

export const MEDIA_KIT_PRESS_STANDARDS: readonly string[] = [
  ...PRESS_EDITORIAL_STANDARDS,
  PRESS_AVAILABILITY.regionSummary,
] as const;
