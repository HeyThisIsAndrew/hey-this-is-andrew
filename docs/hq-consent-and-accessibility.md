# Bringing cookie consent and accessibility into BE Unconventional HQ

Written 24 December 2026 against HQ `main` at `8e49584`. Line numbers are from that commit.

HQ itself was not changed. Steps 2 to 6 and the page in step 8 were tried on a throwaway copy. Step 12 says what that proved and what it did not.

**The design stays as it is.** What a visitor will notice: a small bar at the bottom until they answer, two new footer links, trailers that wait for a yes, and a play button on the video pages instead of a player that is already loaded.

**Merging to HQ `main` puts it live.** `.github/workflows/deploy.yml` deploys on every push to `main`. Work on a branch and look at the preview first.

## 1. Start a branch

In the HQ repository, not the old copy in this one:

```bash
git switch main && git pull && git switch -c feat/consent-and-accessibility
```

## 2. Copy these files

| From this repository | To HQ |
| --- | --- |
| `packages/ui/src/consent/` (all 4 files) | `src/consent/` |
| `packages/ui/scripts/consent.test.mjs` | `scripts/consent.test.mjs` |
| `packages/ui/src/AccessibilityStatement.astro` | `src/components/AccessibilityStatement.astro` |

They need no new package. One edit: in `src/consent/CookieSettingsLink.astro` change `text-decoration: underline` to `none` and delete the `text-underline-offset` line, so it matches HQ's other footer links.

## 3. Add HQ's tracker list

New file `src/data/trackers.ts`:

```ts
import type { Tracker } from '../consent/trackers';

const off = import.meta.env.PUBLIC_DISABLE_ANALYTICS === 'true';
const container = off ? '' : import.meta.env.PUBLIC_GTM_ID;

/** Everything on this site that tracks a visitor. Nothing here loads before Accept. */
export const TRACKERS: Tracker[] = container ? [
  {
    id: 'gtm',
    name: 'Google Tag Manager',
    purpose: 'Loads Google Analytics, Meta Pixel, TikTok Pixel and Microsoft Clarity.',
    load: { kind: 'gtm', container, firstParty: { domain: 'beunconventionalhq.com', path: '/nlsh/gtm.js' } },
    hosts: ['www.googletagmanager.com', 'www.google-analytics.com', 'region1.google-analytics.com', 'connect.facebook.net', 'www.facebook.com', 'analytics.tiktok.com', 'www.clarity.ms', 'c.clarity.ms'],
    cookies: ['_ga', '_ga_*', '_gid', '_gcl_*', '_fbp', '_fbc', '_ttp', '_tt_*', 'ttcsid*', '_clck', '_clsk'],
    storage: ['_ga*', '_gcl_*', '_tt_*', 'tt_*', '_cl*'],
  },
] : [];
```

The cookie and storage names are the usual ones for these four services. After the first Accept on a preview, compare them with what the browser really holds and add any that are missing.

If AdSense is ever switched on, its script goes on this list too, never straight into the page.

## 4. Take the old loader out and put the bar in

**`src/layouts/Layout.astro`**

- Delete lines 402 to 501: the comment, the "start event" script and its `gtmId &&` wrapper. This is what loads trackers on a tap, a scroll or after 12 seconds.
- Delete the `<noscript>` Tag Manager frame, lines 887 to 899.
- Delete the two lines that are now unused, 148 and 149 (`disableAnalytics`, `gtmId`).
- Import `CookieConsent` from `../consent/CookieConsent.astro` and `TRACKERS` from `../data/trackers`.
- Put `<CookieConsent trackers={TRACKERS} />` first inside `#app-wrapper`, just before `<Navbar />`. Inside the wrapper matters: the bar then goes quiet with the rest of the page when a pop-up is open.

**`src/components/analytics/GtmStandalone.astro`** (media kit and press kit). Replace the whole file:

```astro
---
/* The two print documents render no Layout, so they carry the cookie bar
   themselves. It loads the trackers, after Accept only. */
import CookieConsent from '../../consent/CookieConsent.astro';
import { TRACKERS } from '../../data/trackers';
---
<CookieConsent trackers={TRACKERS} />
{/* Above the page's own fixed "Return to Site" button, which would cover No thanks. */}
<style is:global>:root { --consent-z: 10000; }</style>
```

Then in `src/pages/media-kit.astro` and `src/pages/press/kit.astro`, delete `<GtmStandalone />` from the head and change `<GtmStandalone noscript />` in the body to `<GtmStandalone />`.

Nothing else on the press kit changes. The bar never prints. These two pages get no "Cookie settings" link, because that would change their look; the answer can be changed from any other page.

## 5. Footer

**`src/components/Footer.astro`**, line 118, after the Privacy Policy link:

```astro
<span class="footer-legal-sep" aria-hidden="true">&middot;</span>
<a href="/accessibility" class="footer-privacy-link">Accessibility</a>
<span class="footer-legal-sep" aria-hidden="true">&middot;</span>
<CookieSettingsLink class="footer-privacy-link" />
```

Import `CookieSettingsLink` from `../consent/CookieSettingsLink.astro`.

**`src/styles/modules/footer.css`**, line 382 (`.footer-copy` on phones): change `flex-wrap: nowrap` to `wrap`. Without it the row runs off both sides of a phone screen.

## 6. Trailers and players wait

**Trailers that start by themselves.** The same edit in three files:

| File | "Armed" line | "Start" line |
| --- | --- | --- |
| `src/components/EventFeatured.astro` | 1346 | 1482 |
| `src/components/EventAnnouncement.astro` | 1350 | 1486 |
| `src/pages/featured/[slug].astro` | 2611 | 2748 |

```ts
if (isAllowed()) stage.dataset.stageArmed = '1';
```

```ts
if (isAllowed()) arm(HUB_LEAD_IN_MS);
```

Import `isAllowed` from `consent/consent`. Do not put an early `return` there instead: that also kills the "Play trailer" button. Without a yes the page shows its still picture. After Accept, trailers start by themselves from the next page on.

**Homepage shelf**, `src/components/FeaturedHighlights.astro`, lines 1335 and 1340: change both `startPlayers();` calls to `whenAllowed(startPlayers);` and import `whenAllowed`.

**Video pages**, `src/pages/videos/[slug].astro`, line 116: the YouTube player loads as soon as the page opens. Replace the `<iframe>` with HQ's own press-to-play tile, and add `<YouTubeEmbed />` before `</Layout>`:

```astro
<youtube-embed video-id={entry.youtubeId} video-title={entry.title}></youtube-embed>
```

Leave these alone, they already wait for a press: the video pop-up, the home accordion, `/feed`, the FYC stage and the Instagram embeds. The newsletter's Turnstile check already loads only when someone uses the form.

## 7. Privacy page

**`src/pages/privacy.astro`**, and set `POLICY_UPDATED` in `src/data/hq-facts.js` to the day it goes live.

- Marketing & Analytics, Behavioural Tracking and Cookies: say none of these load until the visitor taps Accept.
- Advertising: the line that asks for consent "where the law requires it, such as in the European Economic Area and the United Kingdom" becomes: we ask everyone, everywhere, first.
- Embedded Video: YouTube is contacted when you press play, or when a trailer starts by itself after you accept.
- Your Rights and Withdrawing Consent: point to "Cookie settings" at the foot of every page. Say the answer is kept for 6 months, and that Global Privacy Control counts as a no.
- California: add that Global Privacy Control is honored.

## 8. Accessibility page

New file `src/pages/accessibility.astro`, using HQ's `Layout` and `AccessibilityStatement`. Give it the known problems, `PRESS_EMAIL` as the contact and the date. Its font and color names (`--font-display`, `--ink`) come from this repository, so point them at HQ's. Add the page to `src/lib/search-index.ts` beside Privacy (line 198).

Never write "ADA compliant" or "certified".

## 9. Accessibility fixes HQ needs

Found on HQ as it is today:

- **"Play trailer" does nothing when Reduce motion is on** (event and featured pages). `initHubStage` returns before the button is connected. Move the Reduce motion and Save-Data checks into the same condition as `isAllowed()` in step 6, so they stop only the trailer that starts by itself.
- **Spoken names that do not contain the words on screen.** The checker reports this on nearly every page: the logo (`Navbar.astro` line 58), `.card-companion-link` cards on the homepage and `/feed`, buttons on `/about`, the Oscars link on `/featured`, and the archive play buttons on `/fyc/oscars-2026`.

The checker found no other kind of WCAG A or AA error on 17 pages, at phone and computer width. It cannot see everything, so go through these by hand:

- Pop-ups hold keyboard focus, close with Escape and give focus back, also with Reduce motion on.
- Anything that moves for more than 5 seconds has a pause button.
- Hidden menus have no hidden Tab stops. Check `FloatingPageNav` below 1200px.
- Focus is always visible, touch targets are at least 24 by 24, and pages work at 200 percent zoom and 320px wide.
- Form errors are read out.
- Listen to it once with a real screen reader.
- List the videos with no captions. Those are yours to fix.

## 10. Update the checks

These four of HQ's own checks fail after the steps above, for the reasons given. Rewrite them to the new rule. Do not skip or loosen them.

| File in `scripts/` | What to change |
| --- | --- |
| `gtm-single-loader.test.mjs` | Expect no loader, no `gtm.start` and no `ns.html` frame in `Layout.astro` or `GtmStandalone.astro`. Expect one loader, in `src/consent/consent.ts`, that starts only on Accept, sends the start event first and refuses a second copy. |
| `third-party-critical-path.test.mjs` | Expect `whenAllowed(startPlayers)` in both places. |
| `embed-escape.test.mjs` | Take `videos/[slug].astro` off the list at line 392. It has no frame of its own now. |
| `e2e-harness.test.mjs` | Passes once `node scripts/consent.test.mjs` is in the `test` line of `package.json`. |

Add one browser check modeled on `e2e-sites/consent.spec.ts` here. HQ uses Puppeteer, so it has to be rewritten, not copied. HQ's CI builds with `PUBLIC_DISABLE_ANALYTICS=true`, which empties the tracker list and hides the bar, so this check needs a build with that off and every tracker host faked. Add an axe check for each page type too; `axe-core` as a dev-only package is the one new package allowed.

Update the "Google Tag Manager is loaded ONCE" note in HQ's `CLAUDE.md` (line 583), or the next person will put the old loader back.

## 11. Two switches only you can check

In the Cloudflare dashboard for beunconventionalhq.com:

1. **Google tag gateway.** Keep the gateway, but make sure it does not add Tag Manager to pages by itself. If it does, tracking starts before Accept and no code in HQ can stop it.
2. **Web Analytics.** Turn off its automatic script. Your visitor numbers without any script are under Analytics, HTTP Traffic.

In Tag Manager, check that no tag is set to reload or replace the page's own `page_view`.

## 12. Before you merge

Run `npm test`, `npx astro check`, `npm run build`, `npm run test:dist` and `npm run test:e2e`. Then, on the preview, with the browser's Network tab open:

- [ ] Fresh visit, scroll, click and wait 30 seconds: nothing to Google, Meta, TikTok or Clarity
- [ ] The same after No thanks, and with Global Privacy Control on
- [ ] After Accept: each one loads once, and the page is counted once
- [ ] Go to a second page: counted once
- [ ] Cookie settings, No thanks: the page reloads, and the cookies are gone
- [ ] "Play trailer" works before any answer
- [ ] Repeat the first check on the live site after merging, because the gateway only runs there

**Already shown on the throwaway copy**, with every outside address faked:

- 12 page types: no tracker, YouTube or Instagram request before an answer, on phone and computer, and with Global Privacy Control or after No thanks.
- HQ today, same test: Tag Manager loads on all 12, and YouTube on the homepage, event and featured pages.
- After Accept: Tag Manager requested once, from HQ's own address, and one page view per page. Switching to no deleted the cookies and nothing more was sent.
- The build and type check pass, and the bar added no new accessibility errors. The kit pages still print on the same number of pages.
- Of 122 test steps in `npm test` and `npm run test:dist`, only the four in step 10 fail.

**Not shown:** the real trackers inside the container, the live gateway, HQ's browser tests, speed, a real phone, a real screen reader.

## For a lawyer

- The page says "We do not sell your personal information", but Meta and TikTok pixels can count as "selling" or "sharing" under California law. Asking first may not settle it.
- Whether California visitors need a link called "Do Not Sell or Share My Personal Information".
- Clarity records visits. Some states treat that like wiretapping, so the wording around Accept matters.
- Whether the bar should name Google, Meta, TikTok and Microsoft, or link to the privacy page.
- Whether 6 months is right, and whether you need to keep proof of each yes.
