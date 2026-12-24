import type { BrowserContext, Page, Request } from '@playwright/test';

/** Companies that count or follow people. Never contacted before Accept. */
export const TRACKING = /(^|\.)(googletagmanager|google-analytics|analytics\.google|googleadservices|googlesyndication|doubleclick|adtrafficquality|fundingchoicesmessages\.google|facebook|connect\.facebook|tiktok|tiktokw|byteoversea|clarity\.ms|bat\.bing|cloudflareinsights|hotjar|segment|mixpanel|amplitude|plausible|posthog|fullstory|mouseflow|linkedin|licdn|pinterest|pinimg|snapchat|sc-static|twitter|ads-twitter|quantserve|scorecardresearch|criteo|taboola|outbrain|youtube|youtube-nocookie|instagram|cdninstagram)(\.(com|net|io|ms|org|google))?$/i;

/**
 * Outside addresses these sites are allowed to contact as they load, for
 * anything that is not a picture. Something new has to be added here on
 * purpose, and to the site's Privacy page.
 */
export const KNOWN_HOSTS = [
  'fonts.googleapis.com', // Google Fonts, the stylesheet
  'fonts.gstatic.com', // Google Fonts, the font files
  'beunconventionalhq.com', // the personal site's HQ page asks for the newest article and video
];

/** What a site may keep in the visitor's own browser. None of it leaves the device or names a person. */
export const KNOWN_STORAGE = [
  'cookie-choice', // the answer to the cookie bar
  'theme', 'netta-theme', // light or dark
  'venomslab_intro_seen', // plays the opening once per visit
];

export const isLocal = (url: string) => !/^https?:/.test(url) || new URL(url).hostname.endsWith('localhost');

/** Answer nothing from outside, and write down who was asked. */
export async function watchOutside(target: BrowserContext | Page): Promise<Request[]> {
  const asked: Request[] = [];
  await target.route((url) => !isLocal(url.href), (route) => {
    asked.push(route.request());
    return route.abort();
  });
  return asked;
}
