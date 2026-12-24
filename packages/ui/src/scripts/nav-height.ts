/**
 * The header's height once the page has scrolled, in px: what a jump has to
 * clear. Masthead drops its second row on scroll, so measuring the header
 * from the top of the page reads 44px too tall. Both headers publish
 * --nav-bar-h; measuring is the fallback for a site with neither.
 */
export function navBarHeight(fallback = 72): number {
  const published = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-bar-h'));
  if (published > 0) return published;
  return document.querySelector('.site-nav')?.getBoundingClientRect().height ?? fallback;
}
