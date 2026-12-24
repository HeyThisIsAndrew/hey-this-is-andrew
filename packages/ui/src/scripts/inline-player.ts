/**
 * Shared inline YouTube player and Shorts overlay controller (@andrew/ui).
 * Adapted from BeUnconventionalHQ's src/lib/inline-player.ts with brand-neutral
 * event naming, clamped horizontal rail scrolling, and safe iframe teardown.
 *
 * Key invariants:
 * - Only one player plays at a time across a page (coordinated via event name).
 * - Never assigns autoplay=1 in the embed URL; uses playWhenReady() handshake.
 * - Unloads iframes with frame.src = 'about:blank' before frame.remove().
 * - Restores poster + external YouTube link if YouTube refuses embedding.
 */
import { playWhenReady } from './youtube-start.ts';

export const PLAYER_START = 'andrew:player-start';

const X_TURN_MS = 300;
const STEP_IN_FLIGHT_MS = 600;
const IN_PLACE = '(min-width: 900px) and (min-height: 600px)';
const RISE_MS = 280;

const scrollGoals = new WeakMap<HTMLElement, { to: number; until: number }>();

export function getYouTubeEmbedUrl(videoId: string, playsinline = false): string {
  let url = `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1&enablejsapi=1`;
  if (playsinline) url += '&playsinline=1';
  return url;
}

function stepScroll(track: HTMLElement, delta: number): void {
  const max = Math.max(0, track.scrollWidth - track.clientWidth);
  const now = performance.now();
  const last = scrollGoals.get(track);
  const from = last && now < last.until ? last.to : track.scrollLeft;
  const to = Math.min(max, Math.max(0, from + delta));
  scrollGoals.set(track, { to, until: now + STEP_IN_FLIGHT_MS });
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  track.scrollTo({ left: to, behavior: still ? 'auto' : 'smooth' });
}

function turnThenClose(x: Element | null | undefined, close: () => void): void {
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  x?.classList.add('is-turning');
  window.setTimeout(close, reduce ? 0 : X_TURN_MS);
}

function resetX(x: Element | null | undefined): void {
  x?.classList.remove('is-turning');
}

/** Tell every other player on the page that `owner` is about to play. */
export function announcePlayerStart(owner: Element, eventName = PLAYER_START): void {
  document.dispatchEvent(new CustomEvent(eventName, { detail: { owner } }));
}

/** Run `stop` whenever a player other than `owner` starts. */
export function onOtherPlayerStart(
  owner: Element | null,
  stop: () => void,
  eventName = PLAYER_START,
): () => void {
  const listener = (event: Event) => {
    if ((event as CustomEvent<{ owner?: Element }>).detail?.owner !== owner) stop();
  };
  document.addEventListener(eventName, listener);
  return () => document.removeEventListener(eventName, listener);
}

/** True when a YouTube frame says its video cannot be embedded or is gone. */
export function isEmbedRefusal(event: MessageEvent, frame: HTMLIFrameElement): boolean {
  if (event.source !== frame.contentWindow || !/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(event.origin)) {
    return false;
  }
  try {
    const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
    return data?.event === 'onError';
  } catch {
    return false;
  }
}

interface ActivePlayer {
  host: HTMLElement;
  eventName: string;
  stop: () => void;
}

let active: ActivePlayer | null = null;
const boundEvents = new Set<string>();

/** Take the inline player down, if there is one (or only if it belongs to `host`). */
export function stopInline(host?: HTMLElement): void {
  if (!active || (host && active.host !== host)) return;
  const current = active;
  active = null;
  current.stop();
}

export function playInline(
  host: HTMLElement,
  videoId: string,
  title: string,
  eventName = PLAYER_START,
): void {
  const mount = host.querySelector<HTMLElement>('[data-inline-mount]');
  if (!mount || !videoId) return;
  initInlinePlayer(eventName);
  stopInline();
  announcePlayerStart(host, eventName);

  const frame = document.createElement('iframe');
  frame.className = 'inline-player-frame';
  frame.title = title;
  frame.allow =
    'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen';
  frame.allowFullscreen = true;
  frame.src = `${getYouTubeEmbedUrl(encodeURIComponent(videoId), true)}&origin=${encodeURIComponent(window.location.origin)}`;
  mount.replaceChildren(frame);
  mount.hidden = false;
  host.classList.add('is-starting');

  const cancelStart = playWhenReady(frame, {
    onReady: () => {
      host.classList.remove('is-starting');
      host.classList.add('is-live');
    },
  });
  const onMessage = (event: MessageEvent) => {
    if (!isEmbedRefusal(event, frame)) return;
    host.classList.add('is-refused');
    stopInline(host);
  };
  window.addEventListener('message', onMessage);
  host.classList.remove('is-refused');

  active = {
    host,
    eventName,
    stop: () => {
      cancelStart();
      window.removeEventListener('message', onMessage);
      frame.src = 'about:blank';
      frame.remove();
      mount.hidden = true;
      host.classList.remove('is-starting', 'is-live');
      host.dispatchEvent(new CustomEvent('inline:stopped', { bubbles: true }));
    },
  };
}

/** Bind once per document/event namespace: stop on other players and route swaps. */
export function initInlinePlayer(eventName = PLAYER_START): void {
  if (!boundEvents.has(eventName)) {
    boundEvents.add(eventName);
    document.addEventListener(eventName, (event) => {
      const owner = (event as CustomEvent<{ owner?: Element }>).detail?.owner;
      if (active && owner !== active.host) stopInline();
    });
  }
  const win = window as unknown as Record<string, boolean>;
  if (!win.__andrewInlineSwapBound) {
    win.__andrewInlineSwapBound = true;
    document.addEventListener('astro:before-swap', () => {
      stopInline();
      document.documentElement.classList.remove('short-open');
    });
  }
}

const isPlainClick = (e: MouseEvent) =>
  e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

/** Wire inline play triggers on VideoCard instances (mode="inline"). */
export function initInlineCards(): void {
  document.querySelectorAll<HTMLElement>('[data-inline-card]').forEach((card) => {
    if (card.dataset.inlineCardBound === '1') return;
    card.dataset.inlineCardBound = '1';
    const eventName = card.dataset.playerEvent || PLAYER_START;
    initInlinePlayer(eventName);
    const btn = card.querySelector<HTMLButtonElement>('[data-inline-play]');
    btn?.addEventListener('click', () => {
      playInline(card, btn.dataset.inlinePlay || '', btn.dataset.inlineTitle || '', eventName);
    });
  });
}

/**
 * Wire ShortsOverlay rails:
 * - Desktop (>= 900px wide & >= 600px tall): inline inside the tile.
 * - Mobile / short landscape: top-layer <dialog> rising from the tile with
 *   scroll lock cleaned up on dialog `close`.
 */
export function initShortsPlayers(): void {
  document.querySelectorAll<HTMLElement>('[data-shorts-player]').forEach((section) => {
    if (section.dataset.shortsBound === '1') return;
    section.dataset.shortsBound = '1';

    const eventName = section.dataset.playerEvent || PLAYER_START;
    initInlinePlayer(eventName);

    const track = section.querySelector<HTMLElement>('[data-shorts-track]');
    const tiles = Array.from(section.querySelectorAll<HTMLElement>('[data-short]'));
    const watch = section.querySelector<HTMLAnchorElement>('[data-shorts-watch]');
    if (!track) return;

    const release = (tile: HTMLElement) => {
      tile.classList.remove('is-current');
      tile.querySelector('[data-short-link]')?.removeAttribute('aria-current');
    };

    const dialog = section.querySelector<HTMLDialogElement>('[data-short-dialog]');
    const stage = section.querySelector<HTMLElement>('[data-short-stage]');
    const posters = section.querySelectorAll<HTMLImageElement>('[data-short-poster]');
    const dialogDate = section.querySelector<HTMLElement>('[data-short-dialog-date]');
    const dialogTitle = section.querySelector<HTMLElement>('[data-short-dialog-title]');
    const closeX = section.querySelector<HTMLButtonElement>('[data-short-close]');
    const dialogWatch = section.querySelector<HTMLAnchorElement>('[data-short-dialog-watch]');
    let opened: HTMLElement | null = null;
    let byKeyboard = false;

    const watchUrl = (tile: HTMLElement, id: string) =>
      tile.dataset.shortHref || `https://www.youtube.com/shorts/${encodeURIComponent(id)}`;

    const rise = (tile: HTMLElement, back: boolean): Animation | null => {
      if (!stage || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
      const from = tile.getBoundingClientRect();
      const to = stage.getBoundingClientRect();
      if (!from.width || !to.width) return null;
      const atTile = {
        transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})`,
      };
      const steps = [atTile, { transform: 'none' }];
      return stage.animate(back ? steps.reverse() : steps, {
        duration: RISE_MS,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: back ? 'forwards' : 'none',
      });
    };

    const finish = () => {
      document.documentElement.classList.remove('short-open');
      if (dialog?.open) {
        dialog.close();
        if (byKeyboard) {
          opened?.querySelector<HTMLElement>('[data-short-link]')?.focus({ preventScroll: true });
        } else {
          (document.activeElement as HTMLElement | null)?.blur();
        }
      }
      dialog?.classList.remove('is-closing');
      stage?.getAnimations().forEach((a) => a.cancel());
      resetX(closeX);
      if (opened) release(opened);
      opened = null;
    };

    const close = () => {
      if (!dialog?.open || !stage || !opened || dialog.classList.contains('is-closing')) return;
      const tile = opened;
      document.documentElement.classList.remove('short-open');
      dialog.classList.add('is-closing');
      stopInline(stage);
      const back = rise(tile, true);
      if (!back) {
        finish();
        return;
      }
      back.finished.then(finish, finish);
    };

    const openOverlay = (tile: HTMLElement, id: string) => {
      if (!dialog || !stage) return;
      opened = tile;
      const art = tile.querySelector('img');
      posters.forEach((poster) => {
        poster.hidden = !art;
        if (art) poster.src = art.currentSrc || art.src;
      });
      if (dialogDate) dialogDate.textContent = tile.querySelector('.short-tile-date')?.textContent || '';
      if (dialogTitle) dialogTitle.textContent = tile.dataset.shortTitle || '';
      if (dialogWatch) dialogWatch.href = watchUrl(tile, id);
      stage.classList.remove('is-refused');
      resetX(closeX);
      dialog.setAttribute('aria-label', tile.dataset.shortTitle || 'Short');
      dialog.showModal();
      document.documentElement.classList.add('short-open');
      dialog.focus({ preventScroll: true });
      rise(tile, false);
      playInline(stage, id, tile.dataset.shortTitle || '', eventName);
    };

    const load = (tile: HTMLElement) => {
      const id = tile.dataset.short || '';
      stopInline();
      tiles.forEach(release);
      tile.classList.add('is-current');
      tile.querySelector('[data-short-link]')?.setAttribute('aria-current', 'true');
      if (watch) watch.href = watchUrl(tile, id);
      if (dialog && !window.matchMedia(IN_PLACE).matches) openOverlay(tile, id);
      else playInline(tile, id, tile.dataset.shortTitle || '', eventName);
    };

    closeX?.addEventListener('click', () => {
      byKeyboard = closeX.matches(':focus-visible');
      turnThenClose(closeX, close);
    });
    dialog?.addEventListener('cancel', (event) => {
      event.preventDefault();
      byKeyboard = true;
      close();
    });
    dialog?.addEventListener('click', (event) => {
      if ((event.target as Element).closest('a, button, [data-short-stage]')) return;
      byKeyboard = false;
      close();
    });
    dialog?.addEventListener('close', () => {
      document.documentElement.classList.remove('short-open');
      if (opened) {
        stopInline(stage ?? undefined);
        finish();
      }
    });
    stage?.addEventListener('inline:stopped', () => {
      if (!dialog?.classList.contains('is-closing') && !stage.classList.contains('is-refused')) {
        finish();
      }
    });

    tiles.forEach((tile) => {
      tile.querySelector<HTMLAnchorElement>('[data-short-link]')?.addEventListener('click', (event) => {
        if (!isPlainClick(event)) return;
        event.preventDefault();
        load(tile);
      });
      tile.addEventListener('inline:stopped', () => release(tile));
    });

    const prev = section.querySelector<HTMLButtonElement>('[data-shorts-dir="prev"]');
    const next = section.querySelector<HTMLButtonElement>('[data-shorts-dir="next"]');
    const sync = () => {
      const max = Math.max(0, track.scrollWidth - track.clientWidth);
      if (prev?.parentElement) prev.parentElement.hidden = max <= 2;
      if (prev) prev.disabled = track.scrollLeft <= 2;
      if (next) next.disabled = track.scrollLeft >= max - 2;
    };
    const step = (dir: number) => stepScroll(track, dir * Math.max(220, track.clientWidth * 0.8));
    prev?.addEventListener('click', () => step(-1));
    next?.addEventListener('click', () => step(1));
    track.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync, { passive: true });
    sync();
  });
}
