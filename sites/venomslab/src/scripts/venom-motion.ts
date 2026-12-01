import { createPageScope } from '@andrew/ui/scripts/page-scope.ts';

const VERT_SRC = `attribute vec2 a_pos;void main(){gl_Position=vec4(a_pos,0.,1.);}`;

// Viscous Carbon Black (#090E0C), Black Emerald (#071C15), Imperial Emerald (#075C42), Venom Emerald (#008F65), Bioluminescence (#45D6A0) gloss
const FRAG_SRC = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 u_res,u_pointer;
uniform float u_time,u_interact;
float field(vec2 p,float t){
vec2 q=vec2(sin(p.x*1.45+t*.42)*.55+cos(p.y*1.15-t*.31)*.45,cos(p.x*1.25-t*.36)*.5+sin(p.y*1.55+t*.28)*.5);
vec2 r=p+.58*q;
float w1=sin(r.x*2.1+r.y*1.35+t*.48),w2=cos(r.y*2.35-r.x*1.15-t*.39),w3=sin((r.x-r.y)*1.85+w1*.95+t*.25);
return w1*.45+w2*.35+w3*.2;
}
void main(){
float m=max(min(u_res.x,u_res.y),1.);
vec2 uv=(gl_FragCoord.xy-.5*u_res)/m,ptr=(u_pointer-.5)*(u_res/m);
ptr.y=-ptr.y;
vec2 d=uv-ptr;
uv+=d*(.18*u_interact*exp(-dot(d,d)*2.8));
float t=u_time,h=field(uv,t),hx=field(uv+vec2(.012,0.),t),hy=field(uv+vec2(0.,.012),t);
vec3 N=normalize(vec3((h-hx)*6.5,(h-hy)*6.5,.44));
vec3 cb=vec3(.0353,.0549,.0471),be=vec3(.0275,.1098,.0824),ie=vec3(.0275,.3608,.2588),em=vec3(0.,.5608,.3961),bi=vec3(.2706,.8392,.6275);
float band=smoothstep(-.65,.65,h),rib=smoothstep(.25,.88,abs(sin(h*3.1+uv.y*.85-t*.22))),cr=smoothstep(.64,.97,h+.2*rib);
vec3 col=mix(cb,be,smoothstep(.08,.56,band)*.92);
col=mix(col,ie,smoothstep(.28,.82,rib)*.58);
col=mix(col,em,cr*.55);
vec3 L=normalize(vec3(.38+(u_pointer.x-.5)*.26*u_interact,.56-(u_pointer.y-.5)*.26*u_interact,.82));
float ndh=max(dot(N,normalize(L+vec3(0.,0.,1.))),0.);
col+=em*pow(ndh,12.)*.18+bi*pow(ndh,38.)*.24+ie*pow(1.-max(N.z,0.),2.8)*.32;
col=mix(cb,col,.28+.64*smoothstep(1.32,.22,length(uv*vec2(.78,.95))));
gl_FragColor=vec4(col,1.);
}`;

interface MotionScope {
  on: ReturnType<typeof createPageScope>['on'];
  cleanup: (dispose: () => void) => void;
  timeout: (handler: () => void, delay?: number) => number;
  signal: AbortSignal;
  dispose: () => void;
}

function createMotionScope(owner: HTMLElement): MotionScope {
  const pageScope = createPageScope(owner);
  const local = new AbortController();
  const dispose = () => {
    if (!local.signal.aborted) local.abort();
  };
  pageScope.cleanup(dispose);

  const cleanup = (fn: () => void) => {
    if (local.signal.aborted) fn();
    else local.signal.addEventListener('abort', fn, { once: true });
  };

  const timeout = (handler: () => void, delay = 0): number =>
    local.signal.aborted
      ? 0
      : pageScope.timeout(() => {
          if (!local.signal.aborted) handler();
        }, delay);

  const on: MotionScope['on'] = (target, type, listener, options = {}) => {
    if (local.signal.aborted) return;
    target.addEventListener(type, listener as EventListener, {
      ...(typeof options === 'boolean' ? { capture: options } : options),
      signal: local.signal,
    });
  };

  return { on, cleanup, timeout, signal: local.signal, dispose };
}

interface MotionState {
  isPaused: () => boolean;
  onSync: (fn: () => void) => void;
}

let userPaused = false;
let activeScope: MotionScope | null = null;
let activeBody: HTMLElement | null = null;
let autoWired = false;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function injectMotionStyles(): void {
  if (document.getElementById('v-motion-css')) return;
  const style = document.createElement('style');
  style.id = 'v-motion-css';
  style.textContent =
    ':where([data-venom-card])::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:var(--sheen-o,0);background:radial-gradient(260px circle at var(--mx,50%) var(--my,50%),rgba(69,214,160,.16),rgba(7,92,66,.22) 44%,transparent 74%);transition:opacity 280ms ease}' +
    ':where([data-venom-glitch]){transition:transform 140ms cubic-bezier(.22,1,.36,1)}' +
    ':where([data-venom-glitch]).is-glitching{transform:translate3d(1.5px,0,0);text-shadow:1px 0 rgba(101,43,53,.85),-1px 0 rgba(69,214,160,.45)}' +
    ':where([data-venom-reveal]){transition:opacity 520ms cubic-bezier(.22,1,.36,1),transform 520ms cubic-bezier(.22,1,.36,1)}' +
    ':where([data-venom-reveal].is-primed){opacity:0;transform:translate3d(0,14px,0)}' +
    '@media(prefers-reduced-motion:reduce){:where([data-venom-card])::after,:where([data-venom-glitch]),:where([data-venom-reveal]){transition:none}:where([data-venom-glitch]).is-glitching,:where([data-venom-reveal].is-primed){opacity:1;transform:none;text-shadow:none}}';
  document.head.appendChild(style);
}

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function initLiquidBackdrop(
  backdrop: HTMLElement,
  scope: MotionScope,
  motionQuery: MediaQueryList,
  state: MotionState,
): void {
  const canvas = backdrop.querySelector<HTMLCanvasElement>('.v-liquid-canvas');
  if (!canvas || motionQuery.matches) return;

  let gl: WebGLRenderingContext | null = null;
  let program: WebGLProgram | null = null;
  let vShader: WebGLShader | null = null;
  let fShader: WebGLShader | null = null;
  let buffer: WebGLBuffer | null = null;

  try {
    const opts: WebGLContextAttributes = {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: 'low-power',
    };
    gl = (canvas.getContext('webgl', opts) ||
      canvas.getContext('experimental-webgl', opts)) as WebGLRenderingContext | null;
    if (!gl) return;

    vShader = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    fShader = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vShader || !fShader) throw new Error('shader');

    program = gl.createProgram();
    if (!program) throw new Error('program');
    gl.attachShader(program, vShader);
    gl.attachShader(program, fShader);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('link');

    buffer = gl.createBuffer();
    if (!buffer) throw new Error('buffer');
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW,
    );

    const aPos = gl.getAttribLocation(program, 'a_pos');
    if (aPos < 0) throw new Error('attrib');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(program);
  } catch {
    try {
      if (gl) {
        if (buffer) gl.deleteBuffer(buffer);
        if (program) gl.deleteProgram(program);
        if (vShader) gl.deleteShader(vShader);
        if (fShader) gl.deleteShader(fShader);
      }
    } catch {
      // silent fallback
    }
    return;
  }

  const uRes = gl.getUniformLocation(program, 'u_res');
  const uTime = gl.getUniformLocation(program, 'u_time');
  const uPointer = gl.getUniformLocation(program, 'u_pointer');
  const uInteract = gl.getUniformLocation(program, 'u_interact');

  let px = 0.5;
  let py = 0.5;
  let tx = 0.5;
  let ty = 0.5;
  let interact = 0;
  let targetInteract = 0;

  let elapsedSec = 0;
  let lastNow = performance.now();
  let rafId = 0;
  let inView = true;
  let contextLost = false;

  const resize = () => {
    if (!gl || contextLost) return;
    const rect = backdrop.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const scale = window.innerWidth < 768 ? 0.55 : 0.7;
    const w = Math.max(1, Math.min(2048, Math.round(rect.width * dpr * scale)));
    const h = Math.max(1, Math.min(2048, Math.round(rect.height * dpr * scale)));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
  };

  const draw = () => {
    if (!gl || contextLost || scope.signal.aborted) return;
    try {
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, elapsedSec);
      gl.uniform2f(uPointer, px, py);
      gl.uniform1f(uInteract, interact);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    } catch {
      contextLost = true;
      canvas.classList.remove('is-ready');
      sync();
    }
  };

  const tick = (now: number) => {
    rafId = 0;
    if (scope.signal.aborted || state.isPaused() || !inView || contextLost) return;
    const dt = Math.min(0.05, Math.max(0, (now - lastNow) * 0.001));
    lastNow = now;
    elapsedSec += dt * 0.55;
    if (elapsedSec > 10000) elapsedSec %= 10000;

    const damp = 1 - Math.exp(-4.5 * dt);
    px += (tx - px) * damp;
    py += (ty - py) * damp;
    interact += (targetInteract - interact) * damp;

    draw();
    rafId = requestAnimationFrame(tick);
  };

  const sync = () => {
    if (scope.signal.aborted) return;
    if (motionQuery.matches) {
      canvas.classList.remove('is-ready');
    }
    const shouldRun = !state.isPaused() && inView && !contextLost;
    if (shouldRun && !rafId) {
      lastNow = performance.now();
      rafId = requestAnimationFrame(tick);
    } else if (!shouldRun && rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  resize();
  draw();
  if (!contextLost) {
    canvas.classList.add('is-ready');
  }

  let resizeObserver: ResizeObserver | null = null;
  if ('ResizeObserver' in window) {
    resizeObserver = new ResizeObserver(() => {
      resize();
      if (state.isPaused() || !inView) draw();
    });
    resizeObserver.observe(backdrop);
  } else {
    scope.on(window, 'resize', () => {
      resize();
      if (state.isPaused() || !inView) draw();
    }, { passive: true });
  }

  let io: IntersectionObserver | null = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target === backdrop) {
            inView = entry.isIntersecting;
            sync();
          }
        }
      },
      { threshold: 0.01 },
    );
    io.observe(backdrop);
  }

  if (backdrop.dataset.interactive !== 'false') {
    const hero = backdrop.closest('section, header, [data-hero]') ?? backdrop.parentElement ?? document.documentElement;
    const updatePointer = (e: PointerEvent) => {
      const rect = backdrop.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      tx = clamp01((e.clientX - rect.left) / rect.width);
      ty = clamp01((e.clientY - rect.top) / rect.height);
      targetInteract = 1;
    };
    scope.on(hero, 'pointermove', updatePointer, { passive: true });
    scope.on(hero, 'pointerdown', updatePointer, { passive: true });
    scope.on(hero, 'pointerleave', () => { targetInteract = 0.2; }, { passive: true });
    scope.on(hero, 'pointercancel', () => { targetInteract = 0.2; }, { passive: true });
  }

  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault();
      contextLost = true;
      canvas.classList.remove('is-ready');
      sync();
    },
    { signal: scope.signal },
  );

  state.onSync(sync);
  sync();

  scope.cleanup(() => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    resizeObserver?.disconnect();
    io?.disconnect();
    try {
      if (gl) {
        if (buffer) gl.deleteBuffer(buffer);
        if (program) gl.deleteProgram(program);
        if (vShader) gl.deleteShader(vShader);
        if (fShader) gl.deleteShader(fShader);
      }
    } catch {
      // ignore cleanup errors
    }
  });
}

function initSpecimenCards(scope: MotionScope): void {
  const cards = document.querySelectorAll<HTMLElement>('[data-venom-card]');
  for (const card of cards) {
    const update = (e: PointerEvent) => {
      const rect = card.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const mx = clamp01((e.clientX - rect.left) / rect.width) * 100;
      const my = clamp01((e.clientY - rect.top) / rect.height) * 100;
      card.style.setProperty('--mx', `${mx.toFixed(1)}%`);
      card.style.setProperty('--my', `${my.toFixed(1)}%`);
      card.style.setProperty('--sheen-o', '1');
    };
    const reset = () => {
      card.style.setProperty('--sheen-o', '0');
    };

    scope.on(card, 'pointermove', update, { passive: true });
    scope.on(card, 'pointerdown', update, { passive: true });
    scope.on(card, 'pointerleave', reset, { passive: true });
    scope.on(card, 'pointerup', reset, { passive: true });
    scope.on(card, 'pointercancel', reset, { passive: true });
  }
}

function initGlitchBadges(scope: MotionScope, state: MotionState): void {
  const badges = Array.from(document.querySelectorAll<HTMLElement>('[data-venom-glitch]')).filter(
    (el) => !el.closest('nav, h1, h2, h3, h4, h5, h6, p'),
  );
  if (!badges.length) return;

  let nextTimer = 0;
  let endTimer = 0;
  let index = 0;

  const clearTimers = () => {
    if (nextTimer) {
      window.clearTimeout(nextTimer);
      nextTimer = 0;
    }
    if (endTimer) {
      window.clearTimeout(endTimer);
      endTimer = 0;
    }
    for (const badge of badges) {
      badge.classList.remove('is-glitching');
    }
  };

  const schedule = () => {
    if (scope.signal.aborted || state.isPaused() || nextTimer) return;
    const delay = 8000 + Math.random() * 3000;
    nextTimer = scope.timeout(() => {
      nextTimer = 0;
      if (scope.signal.aborted || state.isPaused()) return;
      const target = badges[index % badges.length];
      index += 1;
      target.classList.add('is-glitching');
      endTimer = scope.timeout(() => {
        endTimer = 0;
        target.classList.remove('is-glitching');
        schedule();
      }, 140);
    }, delay);
  };

  const sync = () => {
    if (state.isPaused()) {
      clearTimers();
    } else {
      schedule();
    }
  };

  state.onSync(sync);
  sync();
  scope.cleanup(clearTimers);
}

function initScrollReveals(
  scope: MotionScope,
  motionQuery: MediaQueryList,
): void {
  const els = Array.from(document.querySelectorAll<HTMLElement>('[data-venom-reveal]'));
  if (!els.length || motionQuery.matches || !('IntersectionObserver' in window)) return;

  const primed = new Set<HTMLElement>();
  const revealEl = (el: HTMLElement) => {
    primed.delete(el);
    el.classList.remove('is-primed');
    el.classList.add('is-revealed');
  };

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          const el = entry.target as HTMLElement;
          io.unobserve(el);
          revealEl(el);
        }
      }
    },
    { threshold: 0.06, rootMargin: '0px 0px -20px 0px' },
  );

  const cutoff = window.innerHeight * 0.94;
  for (const el of els) {
    if (el.getBoundingClientRect().top < cutoff) {
      el.classList.add('is-revealed');
    } else {
      primed.add(el);
      el.classList.add('is-primed');
      io.observe(el);
    }
  }

  const flushAll = () => {
    io.disconnect();
    for (const el of primed) revealEl(el);
  };

  scope.on(motionQuery, 'change', () => {
    if (motionQuery.matches) flushAll();
  });
  scope.cleanup(flushAll);
}

function mountVenomMotion(force = false): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const root = document.body || document.documentElement;
  if (!force && activeBody === root && activeScope && !activeScope.signal.aborted) return;

  activeScope?.dispose();
  const scope = createMotionScope(root);
  activeScope = scope;
  activeBody = root;

  scope.cleanup(() => {
    if (activeBody === root) {
      activeBody = null;
      activeScope = null;
    }
  });

  injectMotionStyles();

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const syncCallbacks = new Set<() => void>();
  const isPaused = () => motionQuery.matches || document.hidden || userPaused;
  const notifySync = () => {
    for (const fn of syncCallbacks) fn();
  };

  const state: MotionState = {
    isPaused,
    onSync: (fn) => syncCallbacks.add(fn),
  };

  const syncPausedAttr = () => {
    document.documentElement.dataset.venomMotionPaused = userPaused ? '1' : '0';
  };
  syncPausedAttr();

  const toggleBtn = document.getElementById('venom-motion-toggle');
  if (toggleBtn) {
    const syncToggleLabel = () => {
      const label = userPaused ? 'Resume motion' : 'Pause motion';
      const labelEl = toggleBtn.querySelector('span') ?? toggleBtn;
      labelEl.textContent = label;
      if (toggleBtn.hasAttribute('aria-label')) {
        toggleBtn.setAttribute('aria-label', label);
      }
    };
    syncToggleLabel();
    scope.on(toggleBtn, 'click', () => {
      userPaused = !userPaused;
      syncPausedAttr();
      syncToggleLabel();
      notifySync();
      window.dispatchEvent(
        new CustomEvent('venom:motion-pause-change', { detail: { paused: userPaused } }),
      );
    });
  }

  scope.on(document, 'visibilitychange', notifySync);
  scope.on(motionQuery, 'change', notifySync);

  const backdrops = document.querySelectorAll<HTMLElement>('[data-liquid-backdrop]');
  for (const backdrop of backdrops) {
    initLiquidBackdrop(backdrop, scope, motionQuery, state);
  }

  initSpecimenCards(scope);
  initGlitchBadges(scope, state);
  initScrollReveals(scope, motionQuery);

  scope.cleanup(() => {
    syncCallbacks.clear();
  });
}

export function initVenomMotion(): void {
  mountVenomMotion(true);
}

if (typeof window !== 'undefined' && typeof document !== 'undefined' && !autoWired) {
  autoWired = true;
  document.addEventListener('astro:page-load', () => mountVenomMotion(false));
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => mountVenomMotion(false), { once: true });
  } else {
    mountVenomMotion(false);
  }
}
