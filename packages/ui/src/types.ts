import type { ImageMetadata } from 'astro';

/** An image hosted elsewhere (e.g. Sanity's CDN, @andrew/local-cms/images):
 *  its URL and natural size. Astro's <Image> renders it like a local one. */
export interface RemoteImage {
  src: string;
  width: number;
  height: number;
  remote: true;
}

/** One panel of the BrandAccordion. Site data files export arrays of these. */
export interface AccordionPanel {
  /** Slug. The panel's element id is `brand-<id>`, so `#brand-<id>` opens it. */
  id: string;
  /** Collapsed-strip label and the trigger's accessible name. */
  name: string;
  /** Metadata chip, top-left of the open panel. */
  kicker: string;
  headline: string;
  deck: string;
  /** CTA label. Omitted or empty (or `comingSoon`) renders no CTA. */
  cta?: string;
  url?: string;
  logoSrc?: ImageMetadata | RemoteImage;
  /** Shown in the logo box when there is no logo. */
  wordmark: string;
  /** Preview art. Null/undefined renders the teaser card (never a black box). */
  mediaSrc?: ImageMetadata | RemoteImage | null;
  /** 'contain': the art is a logo. It is always shown whole, clear of the
   *  words, in the panel and in the brand view. Default 'cover'. */
  mediaFit?: 'cover' | 'contain';
  /** Inline SVG markup for the teaser card (authored in the site's data file,
      never user input). Omit for a plain monochrome card. */
  teaserSvg?: string;
  /** Accent name. The panel renders `data-accent="<accent>"`; the site's
      theme maps it to --accordion-* tokens. Omit for the base accent. */
  accent?: string;
  /** HQ behaviour: the CTA fills whenever its open panel is hovered, not
      only when the CTA itself is. */
  ctaFillOnPanelHover?: boolean;
  /** More buttons beside the CTA, the same button at the small size: the
      CTA shrinks to match and the row stacks on phones. `download` saves
      the file instead of opening it; `external` opens a new tab. */
  links?: { label: string; href: string; external?: boolean; download?: boolean }[];
  /** Quiet secondary action under the CTA (e.g. a mailto or page link). */
  inquiry?: { email: string; subject: string; label: string; body?: string; href?: string };
  /** Coming-soon treatment: no CTA link, the teaser tag instead. */
  comingSoon?: boolean;
  teaserTag?: string;
}

/** Interface strings the accordion speaks. Defaults are English. */
export interface AccordionLabels {
  play: string;
  pause: string;
  close: string;
  /** No visible key hint on Close (Andrew, 2026-10-02): Esc still closes. */
  closeAria: string;
}

export interface NavSubItem {
  label: string;
  href: string;
  kicker: string;
}

export interface NavItem {
  label: string;
  href: string;
  /** Section id for scrollspy on the home page; null for none. */
  section: string | null;
  /** Home-page section ids that ARE this destination (e.g. Gear's own
      section). The scrollspy lights the link only while one of these is
      current. A preview of a page (Meet The Creator for About) is not one. */
  spy?: string[];
  /** Render subsection links inside the mobile menu drawer when subsections
      are standalone destination pages (e.g. Brands -> CCC / BE HQ). */
  showMobileSubsections?: boolean;
  subsections: NavSubItem[];
}

export interface FooterLink {
  label: string;
  href: string;
}

export interface SocialLink {
  label: string;
  href: string;
  /** Inner SVG markup for a 24x24 viewBox (see icons.ts). */
  icon: string;
}

export interface LogoAsset {
  src: string;
  width: number;
  height: number;
  alt: string;
  /** A version for dark mode, swapped in by a <picture> source. Use it
   *  instead of a prefers-color-scheme rule inside the SVG: iPhone Safari
   *  doesn't reliably apply that to an SVG shown as an image, and drew
   *  Reelay's dark-mode wordmark near-black on the black bar. */
  darkSrc?: string;
}

/** An article item rendered inside MagazineSpread rails and feature preview. */
export interface ArticleCardItem {
  slug: string;
  title: string;
  link: string;
  date: string;
  excerpt: string;
  preview?: string[];
  image?: string;
  imageSrc?: string;
  imageSrcset?: string;
  tags?: string[];
  category?: string;
  isExternal?: boolean;
}

/** A table-of-contents heading anchor entry consumed by TableOfContents & ArticleReader. */
export interface ArticleTocEntry {
  id: string;
  text: string;
  level: number;
}

// ── LinksHub ────────────────────────────────────────────────────────────

/** A picture by URL. Local files: pass what `getImage()` returns. */
export interface PictureAsset {
  src: string;
  srcset?: string;
  sizes?: string;
  width?: number;
  height?: number;
}

export interface LinksHubLink {
  label: string;
  href: string;
  /** Opens in a new tab. */
  external?: boolean;
}

export interface LinksHubSocial extends SocialLink {
  /** The account name under the platform's, e.g. "@name". */
  handle?: string;
}

/** The one campaign to put above the accounts. */
export interface LinksHubFeature {
  eyebrow?: string;
  title: string;
  deck?: string;
  cta: string;
  href: string;
  external?: boolean;
  art?: PictureAsset;
}

export interface LinksHubBrand {
  name: string;
  href: string;
  external?: boolean;
  logo?: PictureAsset;
  art?: PictureAsset;
  /** A CSS colour for the tile's top edge. */
  accent?: string;
}

export interface LinksHubTile {
  title: string;
  href: string;
  external?: boolean;
  /** "Video", "Article": the badge on the picture. */
  format?: string;
  meta?: string;
  art?: PictureAsset | null;
  /** Play in the site's own video player instead of following `href`. */
  playerUrl?: string;
}
