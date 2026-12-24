/** A path on this site, with the base it is served under. Full URLs pass through. */
const base = import.meta.env.BASE_URL.replace(/\/$/, '');
export const sitePath = (href: string) => (href.startsWith('/') ? `${base}${href}` : href);
