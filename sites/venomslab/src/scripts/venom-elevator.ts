import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineLoop,
  LineSegments,
  MathUtils,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Scene,
  ShaderMaterial,
  TorusKnotGeometry,
  Vector2,
  WebGLRenderer,
  WireframeGeometry,
} from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { createPageScope } from '@andrew/ui/scripts/page-scope.ts';

gsap.registerPlugin(ScrollTrigger);

const LIQUID_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// Viscous obsidian (#0B0B10), carbon (#0E0E0E), oxblood (#4A0E12), plum (#5C1A2E),
// deep-red (#8E111E), hair-red (#C1121F), and bone-silver gloss.
const LIQUID_FRAG = `
precision highp float;
varying vec2 vUv;
uniform vec2 uRes;
uniform vec2 uPointer;
uniform float uTime;
uniform float uScroll;
uniform float uVelocity;
uniform float uInteract;
uniform float uFloor;
uniform float uGlitch;

float field(vec2 p, float t) {
  vec2 q = vec2(
    sin(p.x * 1.45 + t * 0.42) * 0.52 + cos(p.y * 1.18 - t * 0.31) * 0.45,
    cos(p.x * 1.24 - t * 0.34) * 0.50 + sin(p.y * 1.52 + t * 0.27) * 0.48
  );
  vec2 r = p + 0.56 * q;
  float w1 = sin(r.x * 2.05 + r.y * 1.32 + t * 0.46);
  float w2 = cos(r.y * 2.30 - r.x * 1.15 - t * 0.38);
  float w3 = sin((r.x - r.y) * 1.82 + w1 * 0.92 + t * 0.24);
  return w1 * 0.45 + w2 * 0.35 + w3 * 0.20;
}

void main() {
  float minDim = max(min(uRes.x, uRes.y), 1.0);
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / minDim;
  vec2 ptr = (uPointer - 0.5) * (uRes / minDim);
  ptr.y = -ptr.y;

  // Surge vertically during elevator descent + subtle pointer ripple
  uv.y -= uScroll * 1.35;
  vec2 d = uv - ptr;
  uv += d * (0.16 * uInteract * exp(-dot(d, d) * 2.4));
  if (uGlitch > 0.001) {
    float scan = sin(gl_FragCoord.y * 0.35 + uTime * 30.0);
    uv.x += scan * 0.018 * uGlitch;
  }

  float t = uTime + uVelocity * 0.14;
  float h = field(uv, t);
  float hx = field(uv + vec2(0.014, 0.0), t);
  float hy = field(uv + vec2(0.0, 0.014), t);
  vec3 N = normalize(vec3((h - hx) * 6.4, (h - hy) * 6.4, 0.44));

  vec3 ob = vec3(0.0431, 0.0431, 0.0627);
  vec3 ox = vec3(0.2902, 0.0549, 0.0706);
  vec3 pl = vec3(0.3608, 0.1020, 0.1804);
  vec3 dr = vec3(0.5569, 0.0667, 0.1176);
  vec3 hr = vec3(0.7569, 0.0706, 0.1216);

  float f1 = smoothstep(0.5, 1.5, uFloor) * (1.0 - smoothstep(1.5, 2.5, uFloor));
  float f2 = smoothstep(1.5, 2.5, uFloor) * (1.0 - smoothstep(2.5, 3.5, uFloor));
  float f3 = smoothstep(2.5, 3.5, uFloor) * (1.0 - smoothstep(3.5, 4.0, uFloor));
  float f4 = smoothstep(3.2, 4.0, uFloor);

  float band = smoothstep(-0.65, 0.65, h);
  float rib = smoothstep(0.24, 0.88, abs(sin(h * 3.1 + uv.y * 0.85 - t * 0.22)));
  float cr = smoothstep(0.62, 0.96, h + 0.22 * rib);

  vec3 col = mix(ob, ox, smoothstep(0.08, 0.56, band) * 0.86);
  col = mix(col, pl, smoothstep(0.28, 0.82, rib) * (0.50 - 0.18 * f3));
  col = mix(col, dr, cr * (0.58 + 0.24 * f1 + 0.20 * f2));

  // Floor -02 Control corridor central vertical glow
  float corridor = exp(-abs(vUv.x - 0.5) * 7.5) * (0.55 + 0.45 * smoothstep(0.0, 0.8, 1.0 - abs(vUv.y - 0.48)));
  col += hr * corridor * 0.14 * f2;

  // Floor -04 Subterranean calm deep-red horizon glow
  float horizon = exp(-pow((vUv.y - 0.22) * 3.4, 2.0));
  col += dr * horizon * 0.18 * f4;

  vec3 L = normalize(vec3(0.36 + (uPointer.x - 0.5) * 0.28 * uInteract, 0.54 - (uPointer.y - 0.5) * 0.28 * uInteract, 0.82));
  float ndh = max(dot(N, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0);
  col += dr * pow(ndh, 11.0) * (0.16 + 0.08 * min(abs(uVelocity), 1.5));
  col += vec3(0.84, 0.80, 0.78) * pow(ndh, 40.0) * 0.26;
  col += ox * pow(1.0 - max(N.z, 0.0), 2.8) * 0.30;

  if (uGlitch > 0.001) {
    float bandLine = smoothstep(0.88, 1.0, abs(sin(gl_FragCoord.y * 0.22)));
    col += hr * bandLine * uGlitch * 0.24;
  }

  float vig = smoothstep(1.38, 0.22, length((vUv - 0.5) * vec2(1.15, 1.35)));
  col = mix(ob, col, 0.24 + 0.68 * vig);
  gl_FragColor = vec4(col, 1.0);
}
`;

const CORE_VERT = `
uniform float uTime;
uniform float uScroll;
uniform float uVelocity;
varying vec3 vNormal;
varying vec3 vViewPos;

void main() {
  vec3 pos = position;
  float breath = sin(pos.y * 2.4 + uTime * 0.85 + uScroll * 4.2) * (0.025 + min(abs(uVelocity), 1.5) * 0.015);
  pos += normal * breath;
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  vNormal = normalize(normalMatrix * normal);
  vViewPos = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

const CORE_FRAG = `
uniform float uFloor;
varying vec3 vNormal;
varying vec3 vViewPos;

void main() {
  vec3 V = normalize(vViewPos);
  vec3 N = normalize(vNormal);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 2.5);
  vec3 base = vec3(0.0431, 0.0431, 0.0627);
  vec3 oxblood = vec3(0.2902, 0.0549, 0.0706);
  vec3 hairRed = vec3(0.7569, 0.0706, 0.1216);
  float corridorBoost = smoothstep(1.3, 2.2, uFloor) * (1.0 - smoothstep(2.4, 3.2, uFloor));
  vec3 rimCol = mix(oxblood, hairRed, clamp(0.45 + corridorBoost * 0.45, 0.0, 1.0));
  vec3 col = mix(base, rimCol, fres * (0.85 + corridorBoost * 0.35));
  gl_FragColor = vec4(col, 0.90);
}
`;

interface FloorKeyframe {
  camX: number;
  camY: number;
  camZ: number;
  coreX: number;
  coreY: number;
  coreZ: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  rotYBias: number;
  reticleOpacity: number;
  latticeOpacity: number;
}

const KEYFRAMES: FloorKeyframe[] = [
  // L-00: Entry — centered majestic wireframe torus inside circular reticle
  { camX: 0, camY: 0, camZ: 5.4, coreX: 0, coreY: -0.05, coreZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, rotYBias: 0, reticleOpacity: 0.28, latticeOpacity: 0 },
  // L-01: Experiments — closer dolly, shifted right behind floating experiment plates
  { camX: 0.22, camY: -0.08, camZ: 4.5, coreX: 0.82, coreY: 0.08, coreZ: 0.1, scaleX: 1.04, scaleY: 1.18, scaleZ: 1.04, rotYBias: 0.8, reticleOpacity: 0.08, latticeOpacity: 0.05 },
  // L-02: Specimens — rotated vertical architectural axis echoing Control doorway
  { camX: -0.18, camY: 0.04, camZ: 4.9, coreX: -0.52, coreY: 0.0, coreZ: 0.0, scaleX: 0.94, scaleY: 1.26, scaleZ: 0.94, rotYBias: 1.85, reticleOpacity: 0.05, latticeOpacity: 0.15 },
  // L-03: Observations — pulled back, expanded wireframe + blooming coordinate lattice
  { camX: 0, camY: 0.14, camZ: 6.15, coreX: 0, coreY: -0.14, coreZ: -0.35, scaleX: 1.32, scaleY: 1.32, scaleZ: 1.32, rotYBias: 2.75, reticleOpacity: 0.1, latticeOpacity: 0.62 },
  // L-04: Venom Theory & Terminal — calm centered low over subterranean horizon
  { camX: 0, camY: -0.14, camZ: 5.65, coreX: 0, coreY: -0.52, coreZ: -0.3, scaleX: 0.92, scaleY: 0.92, scaleZ: 0.92, rotYBias: 3.4, reticleOpacity: 0.15, latticeOpacity: 0.14 },
];

const FLOOR_META = [
  { code: 'L-00', depthNum: 0 },
  { code: 'L-01', depthNum: -120 },
  { code: 'L-02', depthNum: -240 },
  { code: 'L-03', depthNum: -360 },
  { code: 'L-04', depthNum: -480 },
];

function lerpKeyframes(pos: number): FloorKeyframe {
  const clamped = MathUtils.clamp(pos, 0, KEYFRAMES.length - 1);
  const i0 = Math.floor(clamped);
  const i1 = Math.min(KEYFRAMES.length - 1, i0 + 1);
  const t = MathUtils.smoothstep(clamped - i0, 0, 1);
  const a = KEYFRAMES[i0];
  const b = KEYFRAMES[i1];
  return {
    camX: MathUtils.lerp(a.camX, b.camX, t),
    camY: MathUtils.lerp(a.camY, b.camY, t),
    camZ: MathUtils.lerp(a.camZ, b.camZ, t),
    coreX: MathUtils.lerp(a.coreX, b.coreX, t),
    coreY: MathUtils.lerp(a.coreY, b.coreY, t),
    coreZ: MathUtils.lerp(a.coreZ, b.coreZ, t),
    scaleX: MathUtils.lerp(a.scaleX, b.scaleX, t),
    scaleY: MathUtils.lerp(a.scaleY, b.scaleY, t),
    scaleZ: MathUtils.lerp(a.scaleZ, b.scaleZ, t),
    rotYBias: MathUtils.lerp(a.rotYBias, b.rotYBias, t),
    reticleOpacity: MathUtils.lerp(a.reticleOpacity, b.reticleOpacity, t),
    latticeOpacity: MathUtils.lerp(a.latticeOpacity, b.latticeOpacity, t),
  };
}

let activeElevatorRoot: HTMLElement | null = null;
let activeAbort: AbortController | null = null;

function initVenomElevator(): void {
  const shaft = document.getElementById('venom-elevator-shaft');
  if (!shaft) return;
  if (activeElevatorRoot === shaft && shaft.dataset.elevatorWired === '1') return;

  activeAbort?.abort();
  shaft.dataset.elevatorWired = '1';
  activeElevatorRoot = shaft;
  const localAbort = new AbortController();
  activeAbort = localAbort;
  const scope = createPageScope(shaft);
  scope.cleanup(() => {
    if (!localAbort.signal.aborted) localAbort.abort();
    delete shaft.dataset.elevatorWired;
    document.documentElement.classList.remove('lenis-smooth');
    if (activeElevatorRoot === shaft) {
      activeElevatorRoot = null;
      activeAbort = null;
    }
  });

  const stage = document.getElementById('venom-elevator-stage');
  const canvas = stage?.querySelector<HTMLCanvasElement>('[data-stage-canvas]') ?? null;
  const glitchOverlay = stage?.querySelector<HTMLElement>('[data-stage-glitch]') ?? null;

  const hud = document.getElementById('venom-elevator-hud');
  const hudCode = hud?.querySelector<HTMLElement>('[data-hud-code]') ?? null;
  const hudDepth = hud?.querySelector<HTMLElement>('[data-hud-depth]') ?? null;
  const hudTicks = hud?.querySelector<HTMLElement>('[data-hud-ticks]') ?? null;
  const hudIndicator = hud?.querySelector<HTMLElement>('[data-hud-indicator]') ?? null;
  const hudShaftTrack = hud?.querySelector<HTMLElement>('.v-hud-shaft') ?? null;
  const hudMobileReadout = hud?.querySelector<HTMLElement>('[data-hud-mobile-readout]') ?? null;
  const hudMobileBar = hud?.querySelector<HTMLElement>('[data-hud-mobile-bar]') ?? null;
  const pillToggle = hud?.querySelector<HTMLButtonElement>('[data-hud-pill-toggle]') ?? null;
  const mobilePanel = document.getElementById('v-hud-mobile-panel');
  const stopButtons = Array.from(document.querySelectorAll<HTMLElement>('[data-floor-jump]'));
  const coordsEl = document.querySelector<HTMLElement>('[data-field-coords]');
  const floorEls = Array.from(shaft.querySelectorAll<HTMLElement>('[data-floor-index]'));

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let isMotionPaused = document.documentElement.dataset.venomMotionPaused === '1';
  let activeFloor = 0;
  let lastGlitchAt = -1000;
  let scrollProgress = 0;
  let glitchStrength = 0;

  const setActiveFloorUi = (nextFloor: number, pulse = false) => {
    const clamped = Math.max(0, Math.min(FLOOR_META.length - 1, nextFloor));
    const changed = clamped !== activeFloor;
    activeFloor = clamped;

    const buttons = hud?.querySelectorAll<HTMLElement>('[data-floor-index]') ?? [];
    for (const btn of buttons) {
      const idx = Number(btn.dataset.floorIndex);
      const active = idx === clamped;
      btn.classList.toggle('is-active', active);
      if (active) btn.setAttribute('aria-current', 'location');
      else btn.removeAttribute('aria-current');
    }

    if (hudCode) hudCode.textContent = FLOOR_META[clamped].code;

    if (changed && pulse && !motionQuery.matches && !isMotionPaused) {
      const now = performance.now();
      if (now - lastGlitchAt >= 400) {
        lastGlitchAt = now;
        glitchStrength = 1;
        glitchOverlay?.classList.add('is-pulsing');
        hudCode?.classList.add('is-pulsing');
        scope.timeout(() => {
          glitchOverlay?.classList.remove('is-pulsing');
          hudCode?.classList.remove('is-pulsing');
        }, 130);
      }
    }
  };

  const getHeaderHeight = () =>
    Math.round(document.getElementById('site-header')?.getBoundingClientRect().height || 0);

  const computeDomFloorIndex = () => {
    const threshold = getHeaderHeight() + window.innerHeight * 0.35;
    let current = 0;
    for (const el of floorEls) {
      const idx = Number(el.dataset.floorIndex || 0);
      if (el.getBoundingClientRect().top <= threshold) {
        current = idx;
      }
    }
    return current;
  };

  const updateHudFromProgress = (progress: number, allowPulse = true) => {
    const p = MathUtils.clamp(progress, 0, 1);
    scrollProgress = p;
    const depthMeters = Math.round(p * -480);
    const depthStr = depthMeters === 0 ? '000m' : `${depthMeters}m`;
    const floorIdx = floorEls.length ? computeDomFloorIndex() : Math.min(4, Math.floor(p * 4.45 + 0.15));

    setActiveFloorUi(floorIdx, allowPulse);

    if (hudDepth) hudDepth.textContent = depthStr;
    if (hudMobileReadout) hudMobileReadout.textContent = `${FLOOR_META[floorIdx].code} // ${depthStr}`;
    if (hudMobileBar) hudMobileBar.style.transform = `scaleX(${Math.max(0.08, p).toFixed(3)})`;
    if (hudTicks) {
      hudTicks.style.transform = `translate3d(0, ${(p * -36).toFixed(1)}px, 0)`;
    }
    if (hudIndicator && hudShaftTrack) {
      const travel = Math.max(0, hudShaftTrack.clientHeight - 16);
      hudIndicator.style.transform = `translate3d(0, ${(p * travel).toFixed(1)}px, 0)`;
    }
  };

  // Mobile floor selector pill toggle
  const setMobilePanelOpen = (open: boolean) => {
    if (!mobilePanel || !pillToggle) return;
    mobilePanel.hidden = !open;
    pillToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  };

  if (pillToggle && mobilePanel) {
    scope.on(pillToggle, 'click', () => {
      setMobilePanelOpen(mobilePanel.hidden);
    });
    scope.on(window, 'keydown', (e) => {
      if (e.key === 'Escape' && !mobilePanel.hidden) {
        setMobilePanelOpen(false);
        pillToggle.focus();
      }
    });
    scope.on(document, 'click', (e) => {
      if (!mobilePanel.hidden && hud && !hud.contains(e.target as Node)) {
        setMobilePanelOpen(false);
      }
    });
  }

  // Track Lenis instance outside conditional so floor jumps can use it
  let lenis: Lenis | null = null;

  for (const btn of stopButtons) {
    scope.on(btn, 'click', () => {
      const targetId = btn.dataset.floorJump;
      if (!targetId) return;
      const target = document.getElementById(targetId);
      if (!target) return;
      setMobilePanelOpen(false);
      const offset = targetId === 'floor-00' ? -getHeaderHeight() - 120 : -getHeaderHeight() - 4;
      if (lenis && !motionQuery.matches && !isMotionPaused) {
        lenis.scrollTo(target, { duration: 1.05, offset });
      } else {
        target.scrollIntoView({
          behavior: motionQuery.matches ? 'auto' : 'smooth',
          block: 'start',
        });
      }
    });
  }

  // Fallback / reduced-motion floor readout tracking
  const syncFallbackScroll = () => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const p = MathUtils.clamp(window.scrollY / maxScroll, 0, 1);
    updateHudFromProgress(p, !motionQuery.matches);
  };

  if (motionQuery.matches) {
    // Reduced-motion mode: skip Three.js, skip Lenis, skip GSAP parallax, preserve crisp floor HUD + jumps
    updateHudFromProgress(0, false);
    scope.on(window, 'scroll', syncFallbackScroll, { passive: true });
    if ('IntersectionObserver' in window && floorEls.length) {
      const io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              const idx = Number((entry.target as HTMLElement).dataset.floorIndex || 0);
              setActiveFloorUi(idx, false);
            }
          }
        },
        { threshold: 0.45 },
      );
      for (const el of floorEls) io.observe(el);
      scope.cleanup(() => io.disconnect());
    }
    return;
  }

  // ── 1. Desktop Smooth Scroll (Lenis on fine pointer only) ────────────────
  const isFinePointer = window.matchMedia('(pointer: fine)').matches;
  if (isFinePointer) {
    try {
      lenis = new Lenis({
        duration: 1.15,
        smoothWheel: true,
        wheelMultiplier: 0.95,
      });
      document.documentElement.classList.add('lenis-smooth');
      lenis.on('scroll', ScrollTrigger.update);
    } catch {
      lenis = null;
    }
  }

  // ── 2. Three.js Persistent Full-Viewport WebGL Stage ───────────────────────
  const isMobile = window.innerWidth < 768;
  let renderer: WebGLRenderer | null = null;
  let scene: Scene | null = null;
  let camera: PerspectiveCamera | null = null;
  let liquidMat: ShaderMaterial | null = null;
  let liquidMesh: Mesh | null = null;
  let coreMat: ShaderMaterial | null = null;
  let coreGroup: Group | null = null;
  let reticleMat: LineBasicMaterial | null = null;
  let latticeMat: PointsMaterial | null = null;
  let wireMat: LineBasicMaterial | null = null;
  const disposables: { dispose: () => void }[] = [];

  if (canvas) {
    try {
      renderer = new WebGLRenderer({
        canvas,
        alpha: false,
        antialias: !isMobile,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.75 : 2));

      scene = new Scene();
      camera = new PerspectiveCamera(46, Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight), 0.1, 40);
      camera.position.set(0, 0, 5.4);

      const resVec = new Vector2(window.innerWidth, window.innerHeight);
      const ptrVec = new Vector2(0.5, 0.5);

      // Layer 1: Full-Viewport Liquid Shader Plane
      const liquidGeo = new PlaneGeometry(1, 1);
      disposables.push(liquidGeo);
      liquidMat = new ShaderMaterial({
        vertexShader: LIQUID_VERT,
        fragmentShader: LIQUID_FRAG,
        depthWrite: false,
        depthTest: false,
        uniforms: {
          uRes: { value: resVec },
          uPointer: { value: ptrVec },
          uTime: { value: 0 },
          uScroll: { value: 0 },
          uVelocity: { value: 0 },
          uInteract: { value: 0.25 },
          uFloor: { value: 0 },
          uGlitch: { value: 0 },
        },
      });
      disposables.push(liquidMat);
      liquidMesh = new Mesh(liquidGeo, liquidMat);
      liquidMesh.position.set(0, 0, -6);
      liquidMesh.renderOrder = -1;
      scene.add(liquidMesh);

      // Layer 2: 3D Procedural Wireframe & Specular Core (FORM STUDY / 001)
      coreGroup = new Group();
      const coreGeo = new TorusKnotGeometry(1.08, 0.32, isMobile ? 64 : 112, isMobile ? 14 : 20, 2, 3);
      disposables.push(coreGeo);

      coreMat = new ShaderMaterial({
        vertexShader: CORE_VERT,
        fragmentShader: CORE_FRAG,
        transparent: true,
        polygonOffset: true,
        polygonOffsetFactor: 2,
        polygonOffsetUnits: 2,
        uniforms: {
          uTime: { value: 0 },
          uScroll: { value: 0 },
          uVelocity: { value: 0 },
          uFloor: { value: 0 },
        },
      });
      disposables.push(coreMat);
      const coreMesh = new Mesh(coreGeo, coreMat);
      coreGroup.add(coreMesh);

      const wireGeo = new WireframeGeometry(coreGeo);
      disposables.push(wireGeo);
      wireMat = new LineBasicMaterial({
        color: 0x829684,
        transparent: true,
        opacity: 0.36,
      });
      disposables.push(wireMat);
      const wireMesh = new LineSegments(wireGeo, wireMat);
      wireMesh.scale.setScalar(1.018);
      coreGroup.add(wireMesh);

      // Circular Reticle Ring & Axis Crosshair (IMG_1278)
      const ringPositions: number[] = [];
      const ringSegs = 96;
      const radius = 1.82;
      for (let i = 0; i < ringSegs; i += 1) {
        const a = (i / ringSegs) * Math.PI * 2;
        ringPositions.push(Math.cos(a) * radius, Math.sin(a) * radius, 0);
      }
      const ringGeo = new BufferGeometry();
      ringGeo.setAttribute('position', new Float32BufferAttribute(ringPositions, 3));
      disposables.push(ringGeo);
      reticleMat = new LineBasicMaterial({
        color: 0x9a9aa0,
        transparent: true,
        opacity: 0.28,
      });
      disposables.push(reticleMat);
      coreGroup.add(new LineLoop(ringGeo, reticleMat));

      const crossGeo = new BufferGeometry();
      crossGeo.setAttribute(
        'position',
        new Float32BufferAttribute(
          [
            -2.1, 0, 0, -1.55, 0, 0,
            1.55, 0, 0, 2.1, 0, 0,
            0, -2.1, 0, 0, -1.55, 0,
            0, 1.55, 0, 0, 2.1, 0,
          ],
          3,
        ),
      );
      disposables.push(crossGeo);
      const crossMat = new LineBasicMaterial({
        color: 0xc1121f,
        transparent: true,
        opacity: 0.38,
      });
      disposables.push(crossMat);
      coreGroup.add(new LineSegments(crossGeo, crossMat));

      scene.add(coreGroup);

      // Layer 2b: Subterranean Coordinate Lattice for Floor -03
      const pointCount = isMobile ? 96 : 180;
      const pts = new Float32Array(pointCount * 3);
      for (let i = 0; i < pointCount; i += 1) {
        const theta = (i / pointCount) * Math.PI * 10;
        const rad = 2.0 + ((i % 5) * 0.45);
        const y = ((i / pointCount) - 0.5) * 6.2;
        pts[i * 3] = Math.cos(theta) * rad;
        pts[i * 3 + 1] = y;
        pts[i * 3 + 2] = Math.sin(theta) * rad - 0.5;
      }
      const latticeGeo = new BufferGeometry();
      latticeGeo.setAttribute('position', new Float32BufferAttribute(pts, 3));
      disposables.push(latticeGeo);
      latticeMat = new PointsMaterial({
        color: 0x9a9aa0,
        size: 0.036,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      disposables.push(latticeMat);
      const lattice = new Points(latticeGeo, latticeMat);
      coreGroup.add(lattice);

      const resizeStage = () => {
        if (!renderer || !camera || !liquidMesh || !liquidMat) return;
        const w = Math.max(1, window.innerWidth);
        const h = Math.max(1, window.innerHeight);
        const pr = Math.min(window.devicePixelRatio || 1, w < 768 ? 1.75 : 2);
        renderer.setPixelRatio(pr);
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();

        liquidMat.uniforms.uRes.value.set(w * pr, h * pr);
        const dist = Math.abs(camera.position.z - liquidMesh.position.z);
        const frustumH = 2 * Math.tan(MathUtils.degToRad(camera.fov * 0.5)) * dist;
        const frustumW = frustumH * camera.aspect;
        liquidMesh.scale.set(frustumW * 1.45, frustumH * 1.45, 1);
      };

      resizeStage();
      renderer.render(scene, camera);
      canvas.classList.add('is-ready');

      scope.on(window, 'resize', resizeStage, { passive: true });
      canvas.addEventListener(
        'webglcontextlost',
        (e) => {
          e.preventDefault();
          canvas.classList.remove('is-ready');
        },
        { signal: scope.signal },
      );
    } catch {
      // Static CSS .v-stage-fallback remains visible with zero runtime errors
      renderer = null;
    }
  }

  // ── 3. Pointer / Touch Parallax + Live Coordinate Telemetry ──────────────
  let targetPtrX = 0.5;
  let targetPtrY = 0.5;
  let smoothPtrX = 0.5;
  let smoothPtrY = 0.5;
  let targetInteract = 0.25;
  let smoothInteract = 0.25;
  let smoothVelocity = 0;
  let lastScrollY = window.scrollY;
  let elapsed = 0;

  const onPointerMove = (e: PointerEvent) => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    targetPtrX = MathUtils.clamp(e.clientX / w, 0, 1);
    targetPtrY = MathUtils.clamp(e.clientY / h, 0, 1);
    targetInteract = 1;
    if (coordsEl) {
      coordsEl.textContent = `X:${targetPtrX.toFixed(2)} Y:${targetPtrY.toFixed(2)}`;
    }
  };
  scope.on(window, 'pointermove', onPointerMove, { passive: true });
  scope.on(window, 'pointerdown', onPointerMove, { passive: true });
  scope.on(window, 'pointerleave', () => { targetInteract = 0.25; }, { passive: true });

  // ── 4. GSAP ScrollTrigger Parallax & Specimens Horizontal Drift ──────────
  const ctx = gsap.context(() => {
    ScrollTrigger.create({
      trigger: document.documentElement,
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      onUpdate: (self) => {
        updateHudFromProgress(self.progress, true);
      },
    });

    // Kinetic Hero Headline Separation (#floor-00 -> #floor-01)
    const floor00 = document.getElementById('floor-00');
    const heroLines = gsap.utils.toArray<HTMLElement>('[data-hero-line]');
    if (floor00 && heroLines.length) {
      heroLines.forEach((line, i) => {
        gsap.to(line, {
          yPercent: -24 - i * 16,
          opacity: 0.25,
          ease: 'none',
          scrollTrigger: {
            trigger: floor00,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      });
    }

    // Multi-layer Vertical Parallax across chambers (clamped amplitude on mobile)
    const mm = gsap.matchMedia();
    mm.add('(min-width: 768px)', () => {
      gsap.utils.toArray<HTMLElement>('[data-parallax-slow]').forEach((el) => {
        gsap.fromTo(el, { yPercent: -6 }, {
          yPercent: 6,
          ease: 'none',
          scrollTrigger: { trigger: el.closest('[data-floor-index]') || el, start: 'top bottom', end: 'bottom top', scrub: true },
        });
      });
      gsap.utils.toArray<HTMLElement>('[data-parallax-mid]').forEach((el) => {
        gsap.fromTo(el, { yPercent: 10 }, {
          yPercent: -10,
          ease: 'none',
          scrollTrigger: { trigger: el.closest('[data-floor-index]') || el, start: 'top bottom', end: 'bottom top', scrub: true },
        });
      });
      gsap.utils.toArray<HTMLElement>('[data-parallax-fast]').forEach((el) => {
        gsap.fromTo(el, { yPercent: 18 }, {
          yPercent: -18,
          ease: 'none',
          scrollTrigger: { trigger: el.closest('[data-floor-index]') || el, start: 'top bottom', end: 'bottom top', scrub: true },
        });
      });
    });

    mm.add('(max-width: 767.98px)', () => {
      gsap.utils.toArray<HTMLElement>('[data-parallax-slow]').forEach((el) => {
        gsap.fromTo(el, { yPercent: -3 }, {
          yPercent: 3,
          ease: 'none',
          scrollTrigger: { trigger: el.closest('[data-floor-index]') || el, start: 'top bottom', end: 'bottom top', scrub: true },
        });
      });
      gsap.utils.toArray<HTMLElement>('[data-parallax-mid]').forEach((el) => {
        gsap.fromTo(el, { yPercent: 5 }, {
          yPercent: -5,
          ease: 'none',
          scrollTrigger: { trigger: el.closest('[data-floor-index]') || el, start: 'top bottom', end: 'bottom top', scrub: true },
        });
      });
      gsap.utils.toArray<HTMLElement>('[data-parallax-fast]').forEach((el) => {
        gsap.fromTo(el, { yPercent: 9 }, {
          yPercent: -9,
          ease: 'none',
          scrollTrigger: { trigger: el.closest('[data-floor-index]') || el, start: 'top bottom', end: 'bottom top', scrub: true },
        });
      });
    });

    // Floor -02 Specimens Horizontal / Diagonal Scrubbed Drift (Desktop >= 900px only)
    mm.add('(min-width: 900px)', () => {
      const floor02 = document.getElementById('floor-02');
      const viewport = floor02?.querySelector<HTMLElement>('[data-specimens-viewport]');
      const track = floor02?.querySelector<HTMLElement>('[data-specimens-track]');
      if (floor02 && viewport && track) {
        const getDistance = () => Math.max(0, track.scrollWidth - viewport.clientWidth);
        if (getDistance() > 24) {
          gsap.to(track, {
            x: () => -getDistance(),
            ease: 'none',
            scrollTrigger: {
              trigger: floor02,
              start: 'top 65%',
              end: 'bottom 35%',
              scrub: true,
              invalidateOnRefresh: true,
            },
          });
        }
        const driftItems = gsap.utils.toArray<HTMLElement>('[data-spec-drift]', track);
        driftItems.forEach((item, idx) => {
          const dir = idx % 2 === 0 ? -18 : 18;
          gsap.fromTo(item, { y: -dir }, {
            y: dir,
            ease: 'none',
            scrollTrigger: {
              trigger: floor02,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true,
            },
          });
        });
      }
    });
  }, shaft);

  // Sync HUD once on mount in case page loads mid-scroll
  syncFallbackScroll();

  // ── 5. Master Unified Frame Loop (GSAP Ticker) ───────────────────────────
  const onTick = (time: number, deltaMs: number) => {
    const paused = document.hidden || isMotionPaused || motionQuery.matches;
    if (lenis) {
      if (paused) lenis.stop();
      else {
        lenis.start();
        lenis.raf(time * 1000);
      }
    }

    if (paused) return;

    const dt = Math.min(0.05, Math.max(0.001, deltaMs * 0.001));
    elapsed += dt;

    const dy = window.scrollY - lastScrollY;
    lastScrollY = window.scrollY;
    const targetVel = MathUtils.clamp(dy / Math.max(dt * 1200, 1), -2.2, 2.2);
    const damp = 1 - Math.exp(-6.5 * dt);

    smoothVelocity += (targetVel - smoothVelocity) * damp;
    smoothPtrX += (targetPtrX - smoothPtrX) * damp;
    smoothPtrY += (targetPtrY - smoothPtrY) * damp;
    smoothInteract += (targetInteract - smoothInteract) * damp;
    if (glitchStrength > 0) {
      glitchStrength = Math.max(0, glitchStrength - dt * 7.2);
    }

    if (renderer && scene && camera && liquidMat && coreGroup && coreMat && reticleMat && latticeMat) {
      const floorPos = scrollProgress * 4.0;
      const kf = lerpKeyframes(floorPos);
      const portraitPullback = camera.aspect < 0.85 ? (0.85 - camera.aspect) * 4.4 : 0;

      camera.position.set(
        kf.camX + (smoothPtrX - 0.5) * 0.24 * smoothInteract,
        kf.camY - (smoothPtrY - 0.5) * 0.18 * smoothInteract,
        kf.camZ + portraitPullback,
      );
      camera.lookAt(0, kf.coreY * 0.35, 0);

      coreGroup.position.set(kf.coreX, kf.coreY, kf.coreZ);
      coreGroup.scale.set(kf.scaleX, kf.scaleY, kf.scaleZ);
      coreGroup.rotation.y = elapsed * 0.16 + kf.rotYBias + (smoothPtrX - 0.5) * 0.45 * smoothInteract;
      coreGroup.rotation.x = Math.sin(elapsed * 0.19) * 0.14 + (smoothPtrY - 0.5) * 0.32 * smoothInteract;

      reticleMat.opacity = kf.reticleOpacity;
      latticeMat.opacity = kf.latticeOpacity;
      if (wireMat) wireMat.opacity = 0.28 + Math.min(0.2, Math.abs(smoothVelocity) * 0.08);

      liquidMat.uniforms.uTime.value = elapsed;
      liquidMat.uniforms.uScroll.value = scrollProgress;
      liquidMat.uniforms.uVelocity.value = smoothVelocity;
      liquidMat.uniforms.uPointer.value.set(smoothPtrX, smoothPtrY);
      liquidMat.uniforms.uInteract.value = smoothInteract;
      liquidMat.uniforms.uFloor.value = floorPos;
      liquidMat.uniforms.uGlitch.value = glitchStrength;

      coreMat.uniforms.uTime.value = elapsed;
      coreMat.uniforms.uScroll.value = scrollProgress;
      coreMat.uniforms.uVelocity.value = smoothVelocity;
      coreMat.uniforms.uFloor.value = floorPos;

      renderer.render(scene, camera);
    }
  };

  gsap.ticker.add(onTick);
  gsap.ticker.lagSmoothing(0);

  const syncPauseState = () => {
    isMotionPaused = document.documentElement.dataset.venomMotionPaused === '1';
  };
  window.addEventListener('venom:motion-pause-change', syncPauseState, { signal: scope.signal });
  scope.on(document, 'visibilitychange', syncPauseState);
  scope.on(motionQuery, 'change', () => {
    if (motionQuery.matches && canvas) {
      canvas.classList.remove('is-ready');
      glitchOverlay?.classList.remove('is-pulsing');
    }
  });

  scope.cleanup(() => {
    gsap.ticker.remove(onTick);
    ctx.revert();
    lenis?.destroy();
    lenis = null;
    for (const d of disposables) {
      try {
        d.dispose();
      } catch {}
    }
    try {
      renderer?.dispose();
    } catch {}
    renderer = null;
  });
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  document.addEventListener('astro:page-load', initVenomElevator);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initVenomElevator, { once: true });
  } else {
    initVenomElevator();
  }
}
