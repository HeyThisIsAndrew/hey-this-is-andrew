/**
 * One-pager view router (Fix Pass v2 §3).
 *
 * The six sections are views of one 3D space. Any same-origin link whose path
 * maps to a section or record (old subpage URLs, `/#view` hashes) is handled
 * here: the camera flies to the section's floor and records are projected into
 * the hologram panel. The URL only ever changes its hash (`/#experiments/exp-001`).
 *
 * Bridge to the 3D world (venom-elevator.ts), all on window:
 *   dispatch `venom:fly-floor`  {floor}    fly the camera to a floor
 *   dispatch `venom:view-opened` {route}    a record panel opened
 *   dispatch `venom:view-closed`            panel closed (release focus, fly back)
 *   listen   `venom:open-view`  {href}      open a view from 3D (cards, DNA modules, terminal)
 *   dispatch `venom:view-mounted` on document, so view scripts can wire up
 */
import {
  VIEW_ENVIRONMENT,
  VIEW_FLOOR,
  VIEW_LABEL,
  hashForRoute,
  routeForHash,
  routeForPath,
  type ViewRoute,
} from '../data/views';

type Win = Window & {
  __venomViews?: { open: (href: string) => boolean; close: () => void; current: () => ViewRoute | null };
};

const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
const homePath = `${base}/`;

const stripBase = (p: string) => (base && p.startsWith(base) ? p.slice(base.length) || '/' : p);

/** Resolve an href (absolute, relative, hash) to a view route, if it is one. */
export function routeForHref(href: string): ViewRoute | null {
  let u: URL;
  try {
    u = new URL(href, window.location.href);
  } catch {
    return null;
  }
  if (u.origin !== window.location.origin) return null;
  const path = stripBase(u.pathname);
  if (path === '/' || path === '') return routeForHash(u.hash);
  return routeForPath(`${path}${u.hash}`);
}

function initVenomViews() {
  const panel = document.getElementById('venom-view');
  if (!panel || panel.dataset.viewsWired === '1') return;
  panel.dataset.viewsWired = '1';

  const body = panel.querySelector<HTMLElement>('[data-view-body]');
  const envEl = panel.querySelector<HTMLElement>('[data-view-env]');
  const crumbEl = panel.querySelector<HTMLElement>('[data-view-crumb]');
  const returnBtn = panel.querySelector<HTMLButtonElement>('[data-view-return]');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const ac = new AbortController();
  const on = <K extends keyof WindowEventMap>(t: Window | Document | HTMLElement, type: K | string, fn: (e: never) => void, opts: AddEventListenerOptions = {}) =>
    t.addEventListener(type, fn as EventListener, { ...opts, signal: ac.signal });
  document.addEventListener('astro:before-swap', () => ac.abort(), { once: true });

  let current: ViewRoute | null = null;
  let panelRoute: string | null = null;
  let returnFocus: HTMLElement | null = null;
  let closeTimer = 0;

  // ── View library: fetched once (a fragment, never navigated to). ────────
  const libraryEl = document.querySelector<HTMLElement>('[data-view-library]');
  let libraryPromise: Promise<void> | null = null;
  const loadLibrary = () => {
    if (libraryPromise) return libraryPromise;
    libraryPromise = (async () => {
      const res = await fetch(`${base}/view-library/`, { credentials: 'same-origin' });
      if (!res.ok) throw new Error(`view library ${res.status}`);
      const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
      const libUrl = new URL(`${base}/view-library/`, window.location.href);
      // Adopt the records' styles before their markup appears.
      const waits: Promise<unknown>[] = [];
      for (const node of Array.from(doc.head.querySelectorAll('link[rel="stylesheet"], style'))) {
        if (node instanceof HTMLLinkElement) {
          const href = new URL(node.getAttribute('href') ?? '', libUrl).href;
          if (Array.from(document.styleSheets).some((sh) => sh.href === href)) continue;
          const link = document.createElement('link');
          link.rel = 'stylesheet';
          link.href = href;
          waits.push(new Promise((r) => { link.onload = r; link.onerror = r; }));
          document.head.appendChild(link);
        } else {
          const style = document.createElement('style');
          style.textContent = node.textContent;
          document.head.appendChild(style);
        }
      }
      await Promise.all(waits);
      const source = doc.querySelector('[data-view-library-source]');
      // Scripts are pulled out of the templates and run once (not on every clone).
      const inline = new Set<string>();
      const external = new Set<string>();
      const collect = (sc: Element) => {
        const src = sc.getAttribute('src');
        if (src) external.add(new URL(src, libUrl).href);
        else if (sc.textContent?.trim()) inline.add(sc.textContent);
        sc.remove();
      };
      if (source && libraryEl) {
        for (const tpl of Array.from(source.querySelectorAll('template'))) {
          for (const sc of Array.from(tpl.content.querySelectorAll('script'))) collect(sc);
          libraryEl.appendChild(document.importNode(tpl, true));
        }
      }
      for (const sc of Array.from(doc.querySelectorAll('script[type="module"]'))) collect(sc);
      // The records' own scripts (inspector tabs, archive search) wire up on `venom:view-mounted`.
      for (const src of external) {
        if (document.querySelector(`script[src="${CSS.escape(src)}"]`)) continue;
        const el = document.createElement('script');
        el.type = 'module';
        el.src = src;
        await new Promise((r) => { el.onload = r; el.onerror = r; document.head.appendChild(el); });
      }
      for (const text of inline) {
        const el = document.createElement('script');
        el.type = 'module';
        el.textContent = text;
        document.head.appendChild(el);
      }
    })().catch((err) => {
      libraryPromise = null;
      throw err;
    });
    return libraryPromise;
  };
  /** Routes that project a document into the panel (records, Archive, Subject). */
  const isPanelRoute = (r: ViewRoute) => Boolean(r.id) || r.view === 'archive' || r.view === 'subject';

  const templateFor = (r: ViewRoute) => {
    const key = r.id ? `${r.view}/${r.id}` : r.view;
    return document.querySelector<HTMLTemplateElement>(`template[data-view-tpl="${CSS.escape(key)}"]`);
  };

  const setNavState = (r: ViewRoute | null) => {
    for (const a of Array.from(document.querySelectorAll<HTMLAnchorElement>('.v-os-header a[href], #venom-os-drawer a[href]'))) {
      const ar = routeForHref(a.getAttribute('href') ?? '');
      if (!ar || ar.id) continue;
      if (r && ar.view === r.view) a.setAttribute('aria-current', 'page');
      else if (a.getAttribute('aria-current') === 'page' && !a.classList.contains('v-os-term-btn')) a.removeAttribute('aria-current');
    }
    document.documentElement.dataset.view = r ? r.view : '';
  };

  const writeHash = (r: ViewRoute | null, mode: 'push' | 'replace') => {
    const target = r ? `${window.location.pathname}${window.location.search}${hashForRoute(r)}` : `${window.location.pathname}${window.location.search}`;
    if (target === `${window.location.pathname}${window.location.search}${window.location.hash}`) return;
    try {
      const state = { ...(history.state ?? {}), venomView: r ? hashForRoute(r) : null };
      if (mode === 'push') history.pushState(state, '', target);
      else history.replaceState(state, '', target);
    } catch { /* sandboxed */ }
  };

  const hidePanel = (instant = false) => {
    if (panel.hidden) return;
    panel.classList.remove('is-open');
    document.documentElement.classList.remove('v-view-open');
    panelRoute = null;
    window.clearTimeout(closeTimer);
    const done = () => {
      panel.hidden = true;
      if (body) body.replaceChildren();
    };
    if (instant || reduced.matches) done();
    else closeTimer = window.setTimeout(done, 420);
    window.dispatchEvent(new CustomEvent('venom:view-closed'));
    returnFocus?.focus?.({ preventScroll: true });
    returnFocus = null;
  };

  const showPanel = (r: ViewRoute) => {
    const tpl = templateFor(r);
    if (!tpl || !body) return false;
    const key = hashForRoute(r);
    if (panelRoute === key && !panel.hidden) return true;
    window.clearTimeout(closeTimer);
    if (panel.hidden) returnFocus = document.activeElement as HTMLElement | null;
    body.replaceChildren(tpl.content.cloneNode(true));
    body.scrollTop = 0;
    if (envEl) envEl.textContent = `${VIEW_ENVIRONMENT[r.view]} // L-${VIEW_FLOOR[r.view].slice(-2)}`;
    const title = body.querySelector('h1')?.textContent?.trim();
    if (crumbEl) crumbEl.textContent = title ? `${VIEW_LABEL[r.view]} / ${title}` : VIEW_LABEL[r.view];
    panel.hidden = false;
    panelRoute = key;
    document.documentElement.classList.add('v-view-open');
    requestAnimationFrame(() => requestAnimationFrame(() => panel.classList.add('is-open')));
    document.dispatchEvent(new CustomEvent('venom:view-mounted', { detail: { route: r } }));
    // Freshly adopted inline module scripts run a tick later; their inits are idempotent.
    window.setTimeout(() => document.dispatchEvent(new CustomEvent('venom:view-mounted', { detail: { route: r } })), 80);
    window.dispatchEvent(new CustomEvent('venom:view-opened', { detail: { route: r } }));
    window.setTimeout(() => body.focus({ preventScroll: true }), reduced.matches ? 0 : 200);
    return true;
  };

  /** Apply a route: fly to its floor, project a record or document if it has one. */
  const apply = (r: ViewRoute | null, opts: { fly?: boolean } = {}) => {
    const fly = opts.fly ?? true;
    const wasSection = Boolean(current && !current.id && panel.hidden);
    current = r;
    setNavState(r);
    if (!r) {
      hidePanel();
      // Leaving a section environment (BACK): the camera flies back to the axis.
      if (wasSection && fly) window.dispatchEvent(new CustomEvent('venom:return-axis'));
      return;
    }
    const hasPanel = isPanelRoute(r);
    if (fly) window.dispatchEvent(new CustomEvent('venom:fly-floor', { detail: { floor: VIEW_FLOOR[r.view], keepFocus: hasPanel } }));
    if (!hasPanel) {
      hidePanel();
      return;
    }
    const token = (applyToken += 1);
    loadLibrary()
      .then(() => {
        if (token !== applyToken) return;
        if (showPanel(r)) return;
        // Unknown record: fall back to its section environment.
        const section = { view: r.view };
        writeHash(section, 'replace');
        current = section;
        setNavState(section);
        hidePanel();
      })
      .catch(() => {
        // Offline or blocked: the section environment still works.
        if (token === applyToken) hidePanel();
      });
  };
  let applyToken = 0;

  const open = (href: string, mode: 'push' | 'replace' = 'push') => {
    const r = routeForHref(href);
    if (!r) return false;
    writeHash(r, mode);
    apply(r);
    return true;
  };

  const close = () => {
    if (!current) return;
    applyToken += 1;
    // Closing a record returns to its section environment; Archive/Subject return to the axis.
    const section: ViewRoute | null = current.id ? { view: current.view } : null;
    const leavingSection = !current.id && panel.hidden;
    writeHash(section, 'replace');
    current = section;
    setNavState(current);
    hidePanel();
    if (leavingSection) window.dispatchEvent(new CustomEvent('venom:return-axis'));
  };

  // Warm the library as soon as a visitor reaches for a view.
  const warm = () => { loadLibrary().catch(() => {}); };
  on(window, 'pointerover', (e: PointerEvent) => {
    const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (a && routeForHref(a.getAttribute('href') ?? '')) warm();
  }, { passive: true });
  on(window, 'venom:card-focused', warm);

  (window as Win).__venomViews = { open: (href) => open(href), close, current: () => current };

  // Intercept every link that maps to a view (capture phase, before the router).
  on(window, 'click', (e: MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (!a || a.target === '_blank' || a.hasAttribute('download') || a.hasAttribute('data-view-skip')) return;
    const r = routeForHref(a.getAttribute('href') ?? '');
    if (!r) {
      // The home link returns to the axis in place.
      const u = new URL(a.href, window.location.href);
      if (u.origin === window.location.origin && stripBase(u.pathname) === '/' && !u.hash && !u.search) {
        e.preventDefault();
        if (current) close();
        window.dispatchEvent(new CustomEvent('venom:fly-floor', { detail: { floor: 'floor-00' } }));
      }
      return;
    }
    e.preventDefault();
    const dlg = a.closest('dialog');
    if (dlg?.open) dlg.close();
    open(a.href);
  }, { capture: true });

  on(window, 'venom:open-view', (e: CustomEvent<{ href: string }>) => {
    if (e.detail?.href) open(e.detail.href);
  });

  if (returnBtn) on(returnBtn, 'click', () => close());
  on(window, 'keydown', (e: KeyboardEvent) => {
    // Esc closes a projected record, or leaves a section environment for the axis.
    if (e.key !== 'Escape') return;
    if (!panel.hidden) {
      e.preventDefault();
      e.stopImmediatePropagation();
      close();
    } else if (current && !document.querySelector('dialog[open]')) {
      close();
    }
  }, { capture: true });

  const syncFromLocation = (fly = true) => {
    const r = routeForHash(window.location.hash);
    if (!r && window.location.hash) return; // ordinary in-page anchors (#floor-03, #main-content)
    apply(r, { fly });
  };
  on(window, 'popstate', () => syncFromLocation(true));

  // Deep link: open the single page in that view once the boot intro is out of the way.
  const initial = routeForHash(window.location.hash);
  if (initial) {
    const started = performance.now();
    const waitIntro = () => {
      const door = document.getElementById('venom-door-intro');
      const playing = door && !door.hidden && door.dataset.doorPlaying === '1';
      if (playing && performance.now() - started < 3200) {
        window.setTimeout(waitIntro, 120);
        return;
      }
      // Let the world bind its listeners and settle its first frame.
      window.setTimeout(() => apply(initial), 80);
    };
    window.setTimeout(waitIntro, 60);
  }
}

initVenomViews();
document.addEventListener('astro:page-load', initVenomViews);

export { homePath };
