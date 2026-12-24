/**
 * What a site tracks with. Each site keeps ONE short list of these
 * (src/data/trackers.ts) and hands it to <CookieConsent>. Nothing on the list
 * is requested until the visitor taps Accept. An empty list means no banner.
 */
export interface Tracker {
  /** Stable name for this entry. A NEW id asks everyone who said yes again. */
  id: string;
  name: string;
  /** One plain sentence: what it is for. */
  purpose: string;
  load:
    /** Google Tag Manager, and whatever the container itself brings in. */
    | { kind: 'gtm'; container: string; firstParty?: { domain: string; path: string } }
    /** One ordinary script tag. */
    | { kind: 'script'; src: string }
    /** Nothing to load here: a component waits for the answer with whenAllowed(). */
    | { kind: 'embed' };
  /** Every outside host it talks to. The tests fail if one is contacted before Accept. */
  hosts: string[];
  /** Cookies it sets on this site. A trailing * matches the start of a name. */
  cookies: string[];
  /** localStorage / sessionStorage keys it sets, same rule. */
  storage?: string[];
}
