/**
 * Cookie consent, the working half (CookieConsent.astro is the bar).
 *
 * The rule: no tracker is requested, and nothing about the visitor is queued,
 * until they tap Accept. Scrolling, tapping elsewhere and waiting never count
 * as a yes. There is no "consent mode": before a yes, the scripts are not on
 * the page at all.
 *
 * - The answer is kept for 6 months, then the bar asks again.
 * - Global Privacy Control means no, and the bar never shows by itself.
 * - Changing yes to no blocks every further request, deletes the cookies this
 *   site can delete, and reloads, because a script that is running cannot be
 *   unloaded.
 * - The page the visitor is on is counted once: at Accept if they are already
 *   reading it, or when it loads if they said yes on an earlier visit.
 *
 * This folder has no imports from outside itself, so another repository (BE
 * Unconventional HQ) can take it as it is.
 */
import type { Tracker } from './trackers';

export type Answer = 'yes' | 'no';
export const STORAGE_KEY = 'cookie-choice';
const MONTHS = 6;

export const WORDS = {
  ask: 'We use cookies to see what people read and to measure our ads. Nothing is tracked unless you say yes.',
  on: 'Tracking is on right now.',
  off: 'Tracking is off right now.',
  none: 'This site has no trackers and sets no tracking cookies, so there is nothing to turn off.',
  gpc: 'Your browser sends Global Privacy Control, so we treat that as a no. Nothing is tracked.',
};

/* ── The parts with no browser in them (scripts/consent.test.mjs) ───────── */

export function expiry(now: number): number {
  const date = new Date(now);
  const day = date.getUTCDate();
  date.setUTCMonth(date.getUTCMonth() + MONTHS);
  // 31 August + 6 months is the end of February, not 3 March.
  if (date.getUTCDate() !== day) date.setUTCDate(0);
  return date.getTime();
}

export function makeRecord(answer: Answer, ids: string[], now: number): string {
  return JSON.stringify({ answer, trackers: ids, until: expiry(now) });
}

/** The saved answer, or null when the bar has to ask (again). */
export function readRecord(raw: string | null, ids: string[], now: number): Answer | null {
  try {
    const saved = JSON.parse(raw ?? 'null');
    if (!saved || !(saved.until > now)) return null;
    if (saved.answer === 'no') return 'no';
    // A yes covers only the trackers that were on the list when it was given.
    const agreed: string[] = Array.isArray(saved.trackers) ? saved.trackers : [];
    return saved.answer === 'yes' && ids.every((id) => agreed.includes(id)) ? 'yes' : null;
  } catch {
    return null;
  }
}

export function nameMatches(name: string, patterns: string[]): boolean {
  return patterns.some((p) => (p.endsWith('*') ? name.startsWith(p.slice(0, -1)) : name === p));
}

/** Every domain a cookie readable on `hostname` could have been set on. */
export function cookieDomains(hostname: string): string[] {
  const parts = hostname.split('.');
  return ['', ...parts.slice(0, -1).map((_, i) => parts.slice(i).join('.'))];
}

/* ── In the browser ─────────────────────────────────────────────────────── */

let trackers: Tracker[] = [];
let started = false;
let granted = false;
let loaded = false;
/** How many pages this document has shown, and the last one that was counted. */
let page = 0;
let counted = 0;
let opener: HTMLElement | null = null;
let waiting: (() => void)[] = [];

const ids = () => trackers.map((t) => t.id);
const gpc = () => (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
const getBar = () => document.querySelector<HTMLElement>('[data-consent]');

function idle(run: () => void): void {
  if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 1000 });
  else setTimeout(run, 200);
}

function currentAnswer(): Answer | null {
  if (!trackers.length || gpc()) return 'no';
  try {
    return readRecord(localStorage.getItem(STORAGE_KEY), ids(), Date.now());
  } catch {
    return null;
  }
}

function save(answer: Answer): void {
  try {
    localStorage.setItem(STORAGE_KEY, makeRecord(answer, ids(), Date.now()));
  } catch {
    /* Storage is blocked: the answer holds for this page, and is asked again. */
  }
}

/** Has the visitor said yes? For components that would play an embed by themselves. */
export const isAllowed = (): boolean => granted;

/** Run `start` now if the visitor has said yes, or as soon as they do. */
export function whenAllowed(start: () => void): void {
  if (granted) start();
  else waiting.push(start);
}

function appendScript(src: string): void {
  const tag = document.createElement('script');
  tag.async = true;
  tag.src = src;
  document.head.appendChild(tag);
}

function loadTracker({ load }: Tracker): void {
  if (load.kind === 'script') {
    if (![...document.scripts].some((s) => s.src === new URL(load.src, location.href).href)) appendScript(load.src);
  } else if (load.kind === 'gtm') {
    const win = window as unknown as { dataLayer?: unknown[]; google_tag_manager?: Record<string, unknown> };
    // One copy only, whoever put it there.
    if (document.querySelector(`script[src*="gtm.js?id=${load.container}"]`) || win.google_tag_manager?.[load.container]) return;
    win.dataLayer = win.dataLayer || [];
    // Before the container, as in Google's own snippet: without it GA4 never starts.
    win.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    const own = load.firstParty;
    const onOwnDomain = own && (location.hostname === own.domain || location.hostname.endsWith(`.${own.domain}`));
    appendScript(`${onOwnDomain ? own.path : 'https://www.googletagmanager.com/gtm.js'}?id=${load.container}`);
  }
}

/** One page_view for the page on screen, never two. */
function countPage(): void {
  if (!loaded || !page || counted === page) return;
  counted = page;
  if (!trackers.some((t) => t.load.kind === 'gtm')) return;
  const win = window as unknown as { dataLayer?: unknown[] };
  win.dataLayer = win.dataLayer || [];
  win.dataLayer.push({
    event: 'page_view',
    page_location: location.href,
    page_path: location.pathname,
    page_title: document.title,
  });
}

function grant(): void {
  if (granted) return;
  granted = true;
  const run = () =>
    idle(() => {
      if (!granted || loaded) return;
      trackers.forEach(loadTracker);
      loaded = true;
      countPage();
    });
  if (document.readyState === 'complete') run();
  else window.addEventListener('load', run, { once: true });
  waiting.splice(0).forEach((start) => start());
}

/** Delete the listed trackers' cookies and storage, as far as this site is able to. */
function forget(): void {
  const cookies = trackers.flatMap((t) => t.cookies);
  const domains = cookieDomains(location.hostname);
  document.cookie.split(';').forEach((pair) => {
    const name = pair.split('=')[0].trim();
    if (!name || !nameMatches(name, cookies)) return;
    for (const domain of domains) {
      document.cookie = `${name}=; Max-Age=0; path=/${domain ? `; domain=${domain}` : ''}`;
    }
  });
  const keys = trackers.flatMap((t) => t.storage ?? []);
  if (!keys.length) return;
  for (const kind of ['localStorage', 'sessionStorage'] as const) {
    try {
      Object.keys(window[kind]).filter((k) => nameMatches(k, keys)).forEach((k) => window[kind].removeItem(k));
    } catch {
      /* Storage is blocked, so there is nothing in it. */
    }
  }
}

function revoke(): void {
  granted = false;
  /* A running tracker likes to send one last hit as the page closes. From here
     to the reload this page may contact nobody, its own server included (Tag
     Manager can be served from the site's own domain). */
  const wall = document.createElement('meta');
  wall.httpEquiv = 'Content-Security-Policy';
  wall.content = "connect-src 'none'; img-src 'none'; script-src 'none'; frame-src 'none'";
  document.head.append(wall);
  forget();
  location.reload();
}

/* ── The bar ────────────────────────────────────────────────────────────── */

let sizes: ResizeObserver | null = null;

function show(settings: boolean): void {
  const bar = getBar();
  if (!bar) return;
  const answerable = trackers.length > 0 && !gpc();
  const text = answerable
    ? `${WORDS.ask}${settings ? ` ${granted ? WORDS.on : WORDS.off}` : ''}`
    : trackers.length ? WORDS.gpc : WORDS.none;
  bar.querySelectorAll<HTMLElement>('[data-consent-answer]').forEach((b) => { b.hidden = !answerable; });
  bar.querySelector<HTMLElement>('[data-consent-close]')!.hidden = answerable;
  bar.hidden = false;
  /* Written after the bar is on screen, so a screen reader announces it.
     Opened from the footer, focus moves to the words instead, which reads
     them out once, not twice. */
  const words = bar.querySelector<HTMLElement>('[data-consent-text]')!;
  words.setAttribute('aria-live', settings ? 'off' : 'polite');
  if (words.textContent !== text) words.textContent = text;

  /* Room at the very end of the page, and for keyboard focus, so the bar
     never sits on top of something the reader cannot scroll clear of. Nothing
     above it moves. */
  const root = document.documentElement;
  const measure = () => root.style.setProperty('--consent-h', `${Math.ceil(bar.getBoundingClientRect().height)}px`);
  measure();
  root.dataset.consentOpen = '';
  sizes?.disconnect();
  sizes = new ResizeObserver(measure);
  sizes.observe(bar);
  if (settings) words.focus({ preventScroll: true });
}

function hide(): void {
  const bar = getBar();
  if (!bar || bar.hidden) return;
  const hadFocus = bar.contains(document.activeElement);
  sizes?.disconnect();
  bar.hidden = true;
  delete document.documentElement.dataset.consentOpen;
  document.documentElement.style.removeProperty('--consent-h');
  if (hadFocus) {
    const target = opener?.isConnected ? opener : document.querySelector<HTMLElement>('main');
    if (target && target !== opener && !target.hasAttribute('tabindex')) target.tabIndex = -1;
    target?.focus({ preventScroll: true });
  }
  opener = null;
}

function answer(next: Answer): void {
  save(next);
  hide();
  if (next === 'yes') grant();
  else if (granted) revoke();
  else forget();
}

export function startConsent(): void {
  const bar = getBar();
  if (!bar || started) return;
  started = true;
  trackers = JSON.parse(bar.dataset.trackers || '[]');

  document.addEventListener('click', (event) => {
    const hit = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-consent-open], [data-consent-answer], [data-consent-close]') : null;
    if (!hit) return;
    if (hit.dataset.consentAnswer) answer(hit.dataset.consentAnswer as Answer);
    else if (hit.hasAttribute('data-consent-close')) hide();
    else {
      opener = hit;
      show(true);
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !getBar()?.contains(document.activeElement)) return;
    event.stopPropagation();
    // Closing the question is a no. Closing the settings leaves things as they are.
    if (trackers.length && currentAnswer() === null && !granted) answer('no');
    else hide();
  });

  /* A page is "shown" on load, and again after each client-side navigation on
     sites that use Astro's router (its event also covers the first page). */
  const shown = () => {
    page += 1;
    idle(countPage);
  };
  if (document.querySelector('meta[name="astro-view-transitions-enabled"]')) document.addEventListener('astro:page-load', shown);
  else shown();
  document.addEventListener('astro:after-swap', () => {
    opener = null;
    if (!granted && currentAnswer() === null) show(false);
  });

  // A no in another tab, or in a page the Back button brings back, counts here too.
  const recheck = () => {
    if (granted && currentAnswer() === 'no') revoke();
  };
  window.addEventListener('storage', (event) => { if (event.key === STORAGE_KEY) recheck(); });
  window.addEventListener('pageshow', (event) => { if (event.persisted) recheck(); });

  const saved = currentAnswer();
  if (saved === 'yes') return grant();
  forget();
  if (saved === null) show(false);
}
