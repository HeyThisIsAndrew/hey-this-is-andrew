/**
 * Editorial Press Kit data module for HEY_THISISANDREW (/press/kit/).
 *
 * Built specifically for publicists, PR teams, event organizers, and editors.
 * Strictly separated from commercial partnership pitch content in media-kit.ts.
 * Copy and structure aligned to the Authoritative Design Spec.
 */
import {
  APPROVED_BRAND_ASSETS,
  AUDIENCE_VERIFIED_DATE,
  CANONICAL_SITE_URL,
  CREATOR_IDENTITY,
  LINKED_SOCIAL_PROFILES,
  PLATFORM_PROFILES,
  PRODUCTION_GEAR,
  getVerifiedMetric,
  type ProductionGearCategory,
} from './creator-profile.ts';

export type PressCoverageCategoryId =
  | 'gaming'
  | 'camera-audio'
  | 'software-ai'
  | 'creator-workflows';

export interface PressCoverageCategory {
  id: PressCoverageCategoryId;
  title: string;
  description: string;
}

export interface PressAudienceSummaryCell {
  value: string;
  label: string;
}

export interface PressAvailabilityRow {
  label: string;
  value: string;
}

export interface SelectedCoverageItem {
  id: string;
  title: string;
  category: string;
  format: 'YouTube Video' | 'YouTube Short' | 'Build Journal';
  date: string;
  isoDate: string;
  href: string;
  external: boolean;
  editorialStatus: 'independent';
}

export const PRESS_KIT_META = {
  documentLabel: 'Press Kit',
  title: 'Press Kit | HEY_THISISANDREW',
  description:
    'One-page editorial press kit for HEY_THISISANDREW (Andrew Baxter): creator bio, 4 coverage beats, selected independent work, editorial standards, Southern California availability, and press contact.',
  kicker: CREATOR_IDENTITY.tagline,
  subDeck: 'Independent coverage of gaming hardware, creator gear & software',
  verifiedDate: AUDIENCE_VERIFIED_DATE,
  pageHref: '/press/kit/',
  mediaKitHref: '/media-kit/',
  mediaKitCanonicalUrl: `${CANONICAL_SITE_URL}media-kit/`,
  pressHubHref: '/press/',
  pressHubCanonicalUrl: `${CANONICAL_SITE_URL}press/`,
  pdfDownload: APPROVED_BRAND_ASSETS.pressKitPdf,
} as const;

export const PRESS_KIT_PROFILE = {
  creatorName: CREATOR_IDENTITY.creatorName,
  creatorRoleLine: CREATOR_IDENTITY.editorialRoleLine,
  location: CREATOR_IDENTITY.location,
  headshotAlt: 'Andrew Baxter, creator, photographer, and software developer',
  editorialBio:
    'Andrew Baxter is an independent creator, photographer, and software developer based in Anaheim, California. After 13 years in the games industry, including nine years at PlayStation progressing from QA Tester to Junior Software Engineer, he applies hands-on technical testing to gaming hardware, cameras, audio, and creator workflows. Through HEY_THISISANDREW, he reviews gear, documents software tools built in public, and covers launches and events across Southern California.',
} as const;

export const PRESS_COVERAGE_CATEGORIES: readonly PressCoverageCategory[] = [
  {
    id: 'gaming',
    title: 'Gaming',
    description: 'Hardware, handhelds & technical reviews',
  },
  {
    id: 'camera-audio',
    title: 'Camera & Audio',
    description: 'Sony Alpha optics, mics & studio rigs',
  },
  {
    id: 'software-ai',
    title: 'Software & AI',
    description: 'Custom apps, automation & AI workflows',
  },
  {
    id: 'creator-workflows',
    title: 'Creator Workflows',
    description: 'Production systems & build in public',
  },
] as const;

/**
 * Compact subordinate audience summary strip for Press Kit editors and publicists.
 * Full commercial analytics and discovery breakdown live on /media-kit/.
 */
export const PRESS_AUDIENCE_SUMMARY = {
  verifiedDate: AUDIENCE_VERIFIED_DATE,
  cells: [
    {
      value: getVerifiedMetric('tiktok-views-28d').value,
      label: 'TikTok Views (28d)',
    },
    {
      value: getVerifiedMetric('youtube-views-28d').value,
      label: 'YouTube Views (28d)',
    },
    {
      value: getVerifiedMetric('facebook-views-30d').value,
      label: 'Facebook Views (30d)',
    },
    {
      value: `${getVerifiedMetric('tiktok-followers').value} · ${getVerifiedMetric('instagram-followers').value} · ${getVerifiedMetric('youtube-subscribers').value}`,
      label: 'TT · IG · YT Followers',
    },
  ] as readonly PressAudienceSummaryCell[],
  sourcePrefix: `Platform-reported figures verified ${AUDIENCE_VERIFIED_DATE} (Facebook: ${getVerifiedMetric('facebook-followers').value} followers). Full analytics and partnership details in the `,
  mediaKitLinkLabel: 'Media Kit',
  mediaKitHref: '/media-kit/',
  mediaKitCanonicalUrl: `${CANONICAL_SITE_URL}media-kit/`,
  profiles: PLATFORM_PROFILES,
} as const;

export const PRESS_AVAILABILITY = {
  heading: 'Coverage & Availability',
  baseLocation: CREATOR_IDENTITY.location,
  regionSummary:
    'Based in Anaheim, California. Available for LA, Orange County, Palm Springs, and San Diego coverage.',
  regions: CREATOR_IDENTITY.coverageAreas,
  rows: [
    { label: 'Base', value: CREATOR_IDENTITY.location },
    { label: 'On-Location', value: CREATOR_IDENTITY.coverageRegion },
    { label: 'Formats', value: 'Video reviews, hands-on demos, writing & photo' },
    { label: 'Events', value: 'Trade shows, press previews & product launches' },
    { label: 'Review Units', value: 'Gaming hardware, cameras, audio & software' },
    { label: 'Contact', value: 'Direct scheduling with Andrew Baxter' },
  ] as readonly PressAvailabilityRow[],
} as const;

export const PRESS_EDITORIAL_STANDARDS: readonly string[] = [
  'Independent, hands-on editorial coverage',
  'Clear disclosure of review loans, samples, and paid work',
  'Embargo and NDA terms honored in writing',
  'Paid brand production kept separate from editorial reviews',
  'Corrections issued transparently on the record',
  'Direct single-point contact for publicists and editors',
] as const;

/**
 * Verified non-sponsored independent editorial coverage (exact titles, Pacific
 * dates matching src/lib/dates.ts, and direct clickable URLs).
 */
export const PRESS_SELECTED_COVERAGE: readonly SelectedCoverageItem[] = [
  {
    id: 'ps-portal-2026',
    title: 'Ex-PlayStation Engineer Take: Is PlayStation Portal Worth $250 in 2026?',
    category: 'Gaming',
    format: 'YouTube Video',
    date: 'Dec 27, 2026',
    isoDate: '2026-12-27T16:30:13+00:00',
    href: 'https://www.youtube.com/watch?v=l6tr-Sx031M',
    external: true,
    editorialStatus: 'independent',
  },
  {
    id: 'sony-ecm-m1-a7cr',
    title: 'Sony ECM-M1 on A7CR: 8 Modes, Zero Cables, Zero Batteries',
    category: 'Camera & Audio',
    format: 'YouTube Short',
    date: 'Dec 15, 2026',
    isoDate: '2026-12-16T02:00:36Z',
    href: 'https://www.youtube.com/shorts/-338FyxzqmQ',
    external: true,
    editorialStatus: 'independent',
  },
  {
    id: 'captions-tool-build',
    title: "I Didn't Want to Pay for a Captions Tool, So I Built One Myself",
    category: 'Software & AI',
    format: 'Build Journal',
    date: 'Dec 3, 2026',
    isoDate: '2026-12-03T17:47:21.599Z',
    href: `${CANONICAL_SITE_URL}writing/i-didnt-want-to-pay-for-a-captions/`,
    external: false,
    editorialStatus: 'independent',
  },
] as const;

export const PRESS_PRODUCTION_CAPABILITIES: readonly ProductionGearCategory[] = PRODUCTION_GEAR;

export const PRESS_INQUIRY = {
  deskLabel: 'Press Desk',
  heading: 'Press Inquiries',
  creatorName: CREATOR_IDENTITY.creatorName,
  email: CREATOR_IDENTITY.email,
  mailtoHref: `mailto:${CREATOR_IDENTITY.email}?subject=${encodeURIComponent('Press & Media Inquiry')}`,
  location: CREATOR_IDENTITY.location,
  websiteUrl: CREATOR_IDENTITY.websiteUrl,
  websiteDisplay: CREATOR_IDENTITY.websiteDisplay,
  pressHubLabel: 'Press Hub',
  pressHubUrl: `${CANONICAL_SITE_URL}press/`,
  socials: LINKED_SOCIAL_PROFILES,
} as const;
