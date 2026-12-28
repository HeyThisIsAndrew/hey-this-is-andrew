import type { AccordionPanel } from '@andrew/ui/types';
import { stmEnvironment } from './stm';
import rows from './brands.json';
import { image } from './images';

// The brands accordion (#directory): the worlds Andrew has built. The panels
// live in brands.json, edited by hand or in the local CMS (`pnpm dev`, then
// /local-cms). Images are paths under src/assets (or Sanity asset ids),
// resolved by ./images so Astro still optimizes them at build time.
//
// Sip the Magic links to `/brands/sip-the-magic/` as its internal page URL
// while keeping all three live social channels (Instagram, TikTok, YouTube)
// in `links`.

/** A brand panel: the shared accordion's panel shape (@andrew/ui/types).
 *  `accent: 'be-red'` is mapped to BE's red in src/styles/theme.css; the
 *  parent site's other panels use the monochrome base accent. */
export type ChildBrand = AccordionPanel;

/** True when a brand is active on social channels without a standalone page URL. */
export const isSocialOnlyBrand = (brand: ChildBrand): boolean =>
  !brand.url && !brand.comingSoon && Boolean(brand.links && brand.links.length > 0);

/** One row of brands.json (what the CMS edits). */
interface BrandRow {
  id: string;
  name: string;
  kicker: string;
  headline: string;
  deck: string;
  cta?: string;
  url?: string;
  logo?: string;
  wordmark: string;
  media?: string;
  /** 'contain': the media is a logo, always shown whole. */
  mediaFit?: 'cover' | 'contain';
  teaserArt?: string;
  accent?: string;
  ctaFillOnPanelHover?: boolean;
  inquiry?: { email: string; subject: string; label: string; body?: string; href?: string };
  /** More buttons beside the CTA. An href starting with "/" is a path on
   *  this site (the base is added here); anything else is a full URL. */
  links?: { label: string; href: string; external?: boolean; download?: boolean }[];
  comingSoon?: boolean;
  teaserTag?: string;
}

/* Line-drawn cup illustration for Sip the Magic. */
const TEASER_ART: Record<string, string> = {
  cup:
    '<svg viewBox="0 0 240 240" fill="none" stroke="currentColor" stroke-linecap="square" aria-hidden="true">' +
    '<path d="M112 38c-10 12 10 20 0 34M132 30c-10 14 10 24 0 40M152 40c-10 12 10 20 0 32" stroke-width="3" opacity="0.55"/>' +
    '<path d="M70 96h120l-10 70a26 26 0 0 1-26 22h-48a26 26 0 0 1-26-22z" stroke-width="5"/>' +
    '<path d="M190 112h10a18 18 0 0 1 0 36h-14" stroke-width="5"/>' +
    '<path d="M56 206h148" stroke-width="5"/>' +
    '</svg>',
};

/* Paths on this site carry the GitHub Pages base (/hey-this-is-andrew/). */
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
const sitePath = (href?: string) => (href && href.startsWith('/') ? `${BASE}${href}` : href);

export const childBrands: ChildBrand[] = (rows as BrandRow[]).map((b) => ({
  id: b.id,
  name: b.name,
  kicker: b.kicker,
  headline: b.headline,
  deck: b.deck,
  cta: b.cta ?? '',
  url: sitePath(b.url) ?? '',
  logoSrc: image(b.logo, `brands.json ${b.id}.logo`),
  wordmark: b.wordmark,
  mediaSrc: b.id === 'sip-the-magic' ? stmEnvironment : image(b.media, `brands.json ${b.id}.media`) ?? null,
  mediaFit: b.mediaFit,
  teaserSvg: b.teaserArt ? TEASER_ART[b.teaserArt] : undefined,
  accent: b.accent || undefined,
  ctaFillOnPanelHover: b.ctaFillOnPanelHover || undefined,
  inquiry: b.inquiry ? { ...b.inquiry, href: sitePath(b.inquiry.href) ?? b.inquiry.href } : undefined,
  links: b.links?.map((l) => ({ ...l, href: sitePath(l.href) ?? l.href })),
  comingSoon: b.comingSoon || undefined,
  teaserTag: b.teaserTag,
}));
