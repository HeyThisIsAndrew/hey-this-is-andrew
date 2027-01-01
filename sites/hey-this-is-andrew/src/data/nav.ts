import { SUBSTACK_URL } from '../../automation/publication.mjs';
import type { FooterLink, NavItem, SocialLink } from '@andrew/ui/types';
import { SOCIAL_ICONS, SOCIAL_LINE_ICONS } from '@andrew/ui/icons';
import { HOME_SECTIONS, BUILD_SECTIONS, ABOUT_SECTIONS, GEAR_SECTIONS } from './sections';

const rawBase = import.meta.env.BASE_URL;
const base = rawBase === '/' ? '' : rawBase.replace(/\/$/, '');
export const homeUrl = base ? `${base}/` : '/';
const page = (slug: string) => `${base}/${slug}/`;
export const WORK_WITH_ME_HREF = page('work-with-me');
export const RESUME_HREF = page('resume');
export const UGC_HREF = page('ugc');
export const SHORTS_HREF = page('shorts');
export const PRESS_KIT_HREF = page('press');
export const MEDIA_KIT_HREF = page('media-kit');
export const YOUTUBE_CHANNEL_URL = 'https://www.youtube.com/@HeyThisIsAndrew';
export const SIP_PAGE_HREF = page('brands/sip-the-magic');
export const SIP_HOME_HREF = `${homeUrl}#brand-sip-the-magic`;

const toSubsections = (sections: { id: string; label: string; kicker?: string }[], baseUrl: string) =>
  sections.map((s) => ({
    label: s.label,
    href: `${baseUrl}#${s.id}`,
    kicker: s.kicker || '',
  }));

export const NAV_LINKS: NavItem[] = [
  {
    label: 'Home',
    href: homeUrl,
    section: 'home',
    subsections: toSubsections(HOME_SECTIONS, homeUrl),
  },
  {
    label: 'Brands',
    href: page('brands'),
    section: 'directory',
    spy: ['directory'],
    showMobileSubsections: true,
    subsections: [
      {
        label: 'BE Unconventional HQ',
        kicker: 'BE',
        href: page('brands/be-unconventional-hq'),
      },
      {
        label: 'Capture Create Caffeinate',
        kicker: 'CCC',
        href: page('ccc'),
      },
      {
        label: 'Sip the Magic',
        kicker: 'STM',
        href: SIP_PAGE_HREF,
      },
    ].sort((a, b) => a.label.localeCompare(b.label, 'en')),
  },
  { label: 'UGC', href: UGC_HREF, section: 'ugc', subsections: [] },
  {
    label: 'Build Journal',
    href: page('writing'),
    section: 'writing',
    subsections: toSubsections(BUILD_SECTIONS, page('writing')),
  },
  {
    label: 'Gear',
    href: page('gear'),
    section: 'gear',
    subsections: toSubsections(GEAR_SECTIONS, page('gear')),
  },
  {
    label: 'About',
    href: page('about'),
    section: 'about',
    subsections: toSubsections(ABOUT_SECTIONS, page('about')),
  },
  { label: 'Resume', href: RESUME_HREF, section: 'resume', subsections: [] },
  { label: 'Work With Me', href: WORK_WITH_ME_HREF, section: 'client-work', subsections: [] },
];

/** The header's one action, on the right of the logo. */
export const NAV_ACTION = { label: 'Subscribe', href: 'https://www.youtube.com/@HeyThisIsAndrew?sub_confirmation=1', external: true };

/** The quieter columns in the header's menu. */
export const NAV_GROUPS: { label: string; links: (FooterLink & { external?: boolean })[] }[] = [
  {
    label: 'The brands',
    links: [
      { label: 'BE Unconventional HQ', href: page('brands/be-unconventional-hq') },
      { label: 'Capture Create Caffeinate', href: page('ccc') },
      { label: 'Sip the Magic', href: SIP_PAGE_HREF },
    ],
  },
  {
    label: 'More',
    links: [
      { label: 'Latest updates', href: page('latest') },
      { label: 'All my links', href: page('links') },
      { label: 'Press & Media Kit', href: PRESS_KIT_HREF },
      { label: 'Media Kit', href: MEDIA_KIT_HREF },
    ],
  },
];

export const FOOTER_EXPLORE: FooterLink[] = [
  ...NAV_LINKS.map(({ label, href }) => ({ label, href })),
];

/** The full footer's columns (PersonalFooter). */
export const FOOTER_GROUPS: { label: string; links: (FooterLink & { external?: boolean })[] }[] = [
  { label: 'Explore', links: FOOTER_EXPLORE },
  {
    label: 'The brands',
    links: [
      { label: 'BE Unconventional HQ', href: page('brands/be-unconventional-hq') },
      { label: 'Capture Create Caffeinate', href: page('ccc') },
      { label: 'Sip the Magic', href: SIP_PAGE_HREF },
    ],
  },
  {
    label: 'More',
    links: [
      { label: 'Latest updates', href: page('latest') },
      { label: 'All Shorts', href: SHORTS_HREF },
      { label: 'All my links', href: page('links') },
      { label: 'Press & Media Kit', href: PRESS_KIT_HREF },
      { label: 'Media Kit', href: MEDIA_KIT_HREF },
      { label: 'RSS', href: `${base}/rss.xml` },
    ],
  },
];

export const ACCESSIBILITY_HREF = page('accessibility');
export const FOOTER_UTILITY: FooterLink[] = [{ label: 'Accessibility', href: ACCESSIBILITY_HREF }, { label: 'Sitemap', href: page('sitemap') }];

export const PRIVACY_HREF = page('privacy');

export const SOCIALS: SocialLink[] = [
  { label: 'YouTube', href: 'https://www.youtube.com/@HeyThisIsAndrew', icon: SOCIAL_LINE_ICONS.YouTube },
  { label: 'Instagram', href: 'https://www.instagram.com/hey_thisisandrew/', icon: SOCIAL_LINE_ICONS.Instagram },
  { label: 'TikTok', href: 'https://tiktok.com/@hey_thisisandrew', icon: SOCIAL_LINE_ICONS.TikTok },
  { label: 'Threads', href: 'https://www.threads.net/@hey_thisisandrew', icon: SOCIAL_LINE_ICONS.Threads },
  { label: 'Substack', href: `${SUBSTACK_URL}/`, icon: SOCIAL_LINE_ICONS.Substack },
  { label: 'Bluesky', href: 'https://bsky.app/profile/thisisandrew.bsky.social', icon: SOCIAL_ICONS.Bluesky },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/andrewlwyrbaxter/', icon: SOCIAL_LINE_ICONS.LinkedIn },
];

export const SEARCH_TRIGGER = {
  label: 'Search',
  ariaLabel: 'Search site',
  title: 'Search videos, gear and pages',
  keyShortcuts: 'Meta+K Control+K /',
  mobileText: 'Search videos, gear and pages',
  mobileAria: 'Open search',
};
