import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  AmbientLight,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CylinderGeometry,
  DirectionalLight,
  EquirectangularReflectionMapping,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshPhysicalMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Points,
  PointsMaterial,
  Quaternion,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  TorusKnotGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { createPageScope } from '@andrew/ui/scripts/page-scope.ts';

gsap.registerPlugin(ScrollTrigger);

// ── Layer 0: Moving Glossy Black-Emerald Liquid Shader Backdrop ────────────
const LIQUID_BG_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.9999, 1.0);
}
`;

const LIQUID_BG_FRAG = `
precision highp float;
varying vec2 vUv;

uniform float uTime;
uniform float uMorph;
uniform float uVelocity;
uniform vec2 uPointer;
uniform float uInteract;
uniform vec2 uResolution;
uniform float uMobile;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    if (i == 3 && uMobile > 0.5) break;
    v += a * noise(p);
    p = rot * p * 2.02;
    a *= 0.5;
  }
  return v;
}

void main() {
  float aspect = max(uResolution.x, 1.0) / max(uResolution.y, 1.0);
  vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
  vec2 ptr = (vec2(uPointer.x, 1.0 - uPointer.y) - 0.5) * vec2(aspect, 1.0);

  // Reactive viscous pointer deflection & wave
  vec2 delta = p - ptr;
  float dist = length(delta);
  p += normalize(delta + 0.0001) * (0.16 * uInteract * exp(-dist * dist * 3.8));

  float t = uTime * 0.11 + clamp(uVelocity, -1.5, 1.5) * 0.08;
  vec2 q = vec2(fbm(p * 1.45 + vec2(t, -t * 0.7)), fbm(p * 1.55 + vec2(-t * 0.6, t * 0.9)));
  vec2 r = vec2(fbm(p * 2.1 + 1.8 * q + vec2(1.7, 9.2) + t * 0.45), fbm(p * 2.0 + 1.6 * q + vec2(8.3, 2.8) - t * 0.38));
  float f = fbm(p * 1.7 + 1.35 * r);

  float caustic = smoothstep(0.62, 0.92, f + 0.18 * (1.0 - abs(q.x - q.y)));
  float velFringe = min(0.024, abs(uVelocity) * 0.011);
  float causticHi = smoothstep(0.62, 0.92, fbm((p + vec2(velFringe, 0.0)) * 1.7 + 1.35 * r) + 0.18 * (1.0 - abs(q.x - q.y)));
  float causticLo = smoothstep(0.62, 0.92, fbm((p - vec2(velFringe, 0.0)) * 1.7 + 1.35 * r) + 0.18 * (1.0 - abs(q.x - q.y)));

  vec3 carbon = vec3(0.0353, 0.0549, 0.0471);       // #090E0C
  vec3 blackEmerald = vec3(0.0275, 0.1098, 0.0824); // #071C15
  vec3 impEmerald = vec3(0.0275, 0.3608, 0.2588);   // #075C42
  vec3 venomEmerald = vec3(0.0, 0.5608, 0.3961);    // #008F65
  vec3 biolum = vec3(0.2706, 0.8392, 0.6275);       // #45D6A0
  vec3 oxblood = vec3(0.3961, 0.1686, 0.2078);      // #652B35
  vec3 gold = vec3(0.7020, 0.6039, 0.4392);         // #B39A70

  float sOxblood = smoothstep(2.35, 3.0, uMorph) * (1.0 - smoothstep(3.25, 3.9, uMorph));
  float sGold = smoothstep(3.45, 4.1, uMorph);

  vec3 col = mix(carbon, blackEmerald, smoothstep(0.22, 0.72, f));
  col = mix(col, impEmerald * 0.58, smoothstep(0.50, 0.88, r.x) * 0.62);
  col += venomEmerald * caustic * 0.26;
  col += biolum * pow(caustic, 3.2) * 0.15;
  col += gold * max(0.0, causticHi - caustic) * 0.42;
  col += oxblood * max(0.0, causticLo - caustic) * 0.30;

  // Symbolic floor undertones
  col = mix(col, oxblood * 0.34, sOxblood * smoothstep(0.42, 0.85, q.y) * 0.55);
  col += gold * sGold * pow(caustic, 4.0) * 0.10;

  // Center scope framing vignette
  float vignette = smoothstep(1.38, 0.22, length(p * vec2(0.82, 0.96)));
  col = mix(carbon, col, 0.32 + 0.68 * vignette);

  gl_FragColor = vec4(col, 1.0);
}
`;

// ── Soft Circular Bokeh Spore Texture (Zero Square Pixels) ─────────────────
function createBokehSporeTexture(): CanvasTexture | null {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.32, 'rgba(255, 255, 255, 0.72)');
  grad.addColorStop(0.68, 'rgba(255, 255, 255, 0.16)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// ── Procedural Studio Softbox Environment Map (Async PMREM Reflection Rig) ──
function createStudioEnvTexture(): CanvasTexture | null {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#090E0C';
  ctx.fillRect(0, 0, 256, 128);

  // Subtle Black Emerald horizon band
  const horizon = ctx.createLinearGradient(0, 42, 0, 96);
  horizon.addColorStop(0, 'rgba(7, 28, 21, 0)');
  horizon.addColorStop(0.5, 'rgba(7, 28, 21, 0.92)');
  horizon.addColorStop(1, 'rgba(9, 14, 12, 0)');
  ctx.fillStyle = horizon;
  ctx.fillRect(0, 42, 256, 54);

  const paintSoftbox = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    rot: number,
    inner: string,
    mid: string,
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.scale(1, ry / Math.max(1, rx));
    const g = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
    g.addColorStop(0, inner);
    g.addColorStop(0.42, mid);
    g.addColorStop(1, 'rgba(9, 14, 12, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // 4 curved studio softbox strips
  paintSoftbox(128, 18, 86, 14, 0, 'rgba(229, 225, 214, 0.95)', 'rgba(229, 225, 214, 0.28)'); // Overhead Ivory
  paintSoftbox(52, 46, 54, 15, -0.28, 'rgba(69, 214, 160, 0.92)', 'rgba(69, 214, 160, 0.24)'); // Upper-left Bioluminescence
  paintSoftbox(204, 78, 60, 16, 0.24, 'rgba(0, 143, 101, 0.88)', 'rgba(7, 92, 66, 0.28)');     // Lower-right Venom Emerald
  paintSoftbox(224, 34, 34, 10, -0.18, 'rgba(179, 154, 112, 0.72)', 'rgba(179, 154, 112, 0.16)'); // Antique Gold rim

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.mapping = EquirectangularReflectionMapping;
  tex.needsUpdate = true;
  return tex;
}

// ── Closed Tapered Sculptural Tube Builder (for L-00 Monolithic V) ─────────
function buildTaperedVTube(curve: CatmullRomCurve3, tubularSegs: number, radialSegs: number): {
  geometry: BufferGeometry;
  tipStart: Vector3;
  tipEnd: Vector3;
  tipRadius: number;
} {
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const cols = tubularSegs + 1;
  const rows = radialSegs + 1;
  const positions = new Float32Array(cols * rows * 3);
  const normals = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  const indices: number[] = [];

  const getRadius = (t: number) => {
    const d = Math.abs(t - 0.5) * 2.0; // 0 at V apex, 1 at top tips
    const shoulder = Math.exp(-Math.pow((d - 0.82) / 0.22, 2)) * 0.044;
    const tipTaper = Math.max(0, d - 0.84) * 0.09;
    return 0.145 + 0.072 * Math.pow(d, 0.9) + shoulder - tipTaper;
  };

  const vertex = new Vector3();
  const normal = new Vector3();

  for (let i = 0; i <= tubularSegs; i += 1) {
    const t = i / tubularSegs;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const r = getRadius(t);

    for (let j = 0; j <= radialSegs; j += 1) {
      const v = (j / radialSegs) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);

      normal.x = cos * N.x + sin * B.x;
      normal.y = cos * N.y + sin * B.y;
      normal.z = cos * N.z + sin * B.z;
      normal.normalize();

      vertex.x = p.x + r * normal.x;
      vertex.y = p.y + r * normal.y;
      vertex.z = p.z + r * normal.z;

      const idx = i * rows + j;
      positions[idx * 3] = vertex.x;
      positions[idx * 3 + 1] = vertex.y;
      positions[idx * 3 + 2] = vertex.z;
      normals[idx * 3] = normal.x;
      normals[idx * 3 + 1] = normal.y;
      normals[idx * 3 + 2] = normal.z;
      uvs[idx * 2] = t;
      uvs[idx * 2 + 1] = j / radialSegs;
    }
  }

  for (let i = 0; i < tubularSegs; i += 1) {
    for (let j = 0; j < radialSegs; j += 1) {
      const a = i * rows + j;
      const b = (i + 1) * rows + j;
      const c = (i + 1) * rows + (j + 1);
      const d = i * rows + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));

  return {
    geometry,
    tipStart: curve.getPointAt(0),
    tipEnd: curve.getPointAt(1),
    tipRadius: getRadius(1),
  };
}

interface ManagedMaterialEntry {
  mat: MeshPhysicalMaterial;
  baseOpacity: number;
}

interface StateBundle {
  group: Group;
  materials: ManagedMaterialEntry[];
}

interface FloorKeyframe {
  camX: number;
  camY: number;
  camZ: number;
  orgX: number;
  orgY: number;
  orgZ: number;
  scale: number;
  rotYBias: number;
}

const KEYFRAMES: FloorKeyframe[] = [
  { camX: 0, camY: 0, camZ: 5.10, orgX: 0, orgY: 0.08, orgZ: 0, scale: 1.24, rotYBias: 0 },
  { camX: 0.18, camY: -0.04, camZ: 4.15, orgX: 0.44, orgY: 0.04, orgZ: 0.06, scale: 1.06, rotYBias: 0.48 },
  { camX: -0.16, camY: 0.05, camZ: 5.35, orgX: -0.36, orgY: 0.02, orgZ: 0.0, scale: 1.04, rotYBias: 1.15 },
  { camX: 0.14, camY: 0.0, camZ: 4.35, orgX: 0.38, orgY: 0.0, orgZ: -0.12, scale: 1.06, rotYBias: 1.9 },
  { camX: -0.06, camY: 0.02, camZ: 4.90, orgX: 0.14, orgY: -0.04, orgZ: 0.04, scale: 1.08, rotYBias: 0.6 },
  { camX: 0, camY: -0.06, camZ: 5.60, orgX: 0.18, orgY: -0.10, orgZ: -0.1, scale: 1.12, rotYBias: 3.1 },
];

const FLOOR_META = [
  { code: 'L-00', depthNum: 0 },
  { code: 'L-01', depthNum: -100 },
  { code: 'L-02', depthNum: -200 },
  { code: 'L-03', depthNum: -300 },
  { code: 'L-04', depthNum: -400 },
  { code: 'L-05', depthNum: -500 },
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
    orgX: MathUtils.lerp(a.orgX, b.orgX, t),
    orgY: MathUtils.lerp(a.orgY, b.orgY, t),
    orgZ: MathUtils.lerp(a.orgZ, b.orgZ, t),
    scale: MathUtils.lerp(a.scale, b.scale, t),
    rotYBias: MathUtils.lerp(a.rotYBias, b.rotYBias, t),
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
  const reticleEl = stage?.querySelector<HTMLElement>('[data-stage-reticle]') ?? null;
  const glitchOverlay = stage?.querySelector<HTMLElement>('[data-stage-glitch]') ?? null;

  const hud = document.getElementById('venom-elevator-hud');
  const hudCode = hud?.querySelector<HTMLElement>('[data-hud-code]') ?? null;
  const hudDepth = hud?.querySelector<HTMLElement>('[data-hud-depth]') ?? null;
  const hudTicks = hud?.querySelector<HTMLElement>('[data-hud-ticks]') ?? null;
  const hudIndicator = hud?.querySelector<HTMLElement>('[data-hud-indicator]') ?? null;
  const hudShaftTrack = hud?.querySelector<HTMLElement>('.v-hud-shaft') ?? null;
  const hudMobileReadout = hud?.querySelector<HTMLElement>('[data-hud-mobile-readout]') ?? null;
  const hudMobileSlashes = Array.from(hud?.querySelectorAll<HTMLElement>('[data-hud-mobile-slashes] > span') ?? []);
  const hudTickerSlashes = Array.from(document.querySelectorAll<HTMLElement>('[data-hud-ticker-slashes] > span'));
  const hudTickerFrame = document.querySelector<HTMLElement>('[data-hud-ticker-frame]');
  const pillToggle = hud?.querySelector<HTMLButtonElement>('[data-hud-pill-toggle]') ?? null;
  const mobilePanel = document.getElementById('v-hud-mobile-panel');
  const stopButtons = Array.from(document.querySelectorAll<HTMLElement>('[data-floor-jump]'));
  const coordX = document.querySelector<HTMLElement>('[data-coord-x]');
  const coordY = document.querySelector<HTMLElement>('[data-coord-y]');
  const coordZ = document.querySelector<HTMLElement>('[data-coord-z]');
  const waveEl = document.querySelector<SVGPathElement>('[data-wave-path]');
  const floorEls = Array.from(shaft.querySelectorAll<HTMLElement>('[data-floor-index]'));

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let isMotionPaused = document.documentElement.dataset.venomMotionPaused === '1';
  let activeFloor = 0;
  let lastGlitchAt = -1000;
  let scrollProgress = 0;
  let smoothMorph = 0;
  let glitchStrength = 0;

  const getHeaderHeight = () =>
    Math.round(document.getElementById('site-header')?.getBoundingClientRect().height || 0);

  // Anchor continuous morph state cleanly to each DOM floor section
  const computeDomMorphTarget = (): number => {
    if (window.scrollY <= 12) return 0;
    if (floorEls.length < 2) return scrollProgress * 5.0;
    const pivotY = getHeaderHeight() + window.innerHeight * 0.36;
    const anchors = floorEls.map((el) => {
      const rect = el.getBoundingClientRect();
      return rect.top + Math.min(el.offsetHeight * 0.22, window.innerHeight * 0.28);
    });
    if (pivotY <= anchors[0]) return 0;
    const last = anchors.length - 1;
    if (pivotY >= anchors[last]) return last;
    for (let i = 0; i < last; i += 1) {
      if (pivotY >= anchors[i] && pivotY <= anchors[i + 1]) {
        const span = Math.max(1, anchors[i + 1] - anchors[i]);
        return i + MathUtils.clamp((pivotY - anchors[i]) / span, 0, 1);
      }
    }
    return 0;
  };

  const computeDomFloorIndex = () => {
    const threshold = getHeaderHeight() + window.innerHeight * 0.38;
    let current = 0;
    for (const el of floorEls) {
      const idx = Number(el.dataset.floorIndex || 0);
      if (el.getBoundingClientRect().top <= threshold) {
        current = idx;
      }
    }
    return current;
  };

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
        }, 120);
      }
    }
  };

  const updateHudFromProgress = (progress: number, allowPulse = true) => {
    const p = MathUtils.clamp(progress, 0, 1);
    scrollProgress = p;
    const domMorph = computeDomMorphTarget();
    const floorIdx = floorEls.length ? computeDomFloorIndex() : Math.min(5, Math.round(domMorph));
    const depthMeters = Math.round((domMorph / 5.0) * -500);
    const depthStr = depthMeters === 0 ? '000m' : `${depthMeters}m`;

    setActiveFloorUi(floorIdx, allowPulse);

    if (hudDepth) hudDepth.textContent = depthStr;
    if (hudMobileReadout) hudMobileReadout.textContent = `${FLOOR_META[floorIdx].code} · ${depthStr}`;
    const ratio = MathUtils.clamp(domMorph / 5.0, 0, 1);
    if (hudMobileSlashes.length) {
      const litMobile = Math.max(1, Math.round(ratio * hudMobileSlashes.length));
      hudMobileSlashes.forEach((s, i) => s.classList.toggle('is-lit', i < litMobile));
    }
    if (hudTickerSlashes.length) {
      const litDesktop = Math.max(1, Math.round(ratio * hudTickerSlashes.length));
      hudTickerSlashes.forEach((s, i) => s.classList.toggle('is-lit', i < litDesktop));
    }
    if (hudTickerFrame) {
      const frameIdx = Math.min(64, Math.max(0, Math.round(ratio * 64)));
      hudTickerFrame.textContent = `${String(frameIdx).padStart(2, '0')}/64 · ${depthStr}`;
    }
    if (hudTicks) {
      hudTicks.style.transform = `translate3d(0, ${((domMorph / 5.0) * -42).toFixed(1)}px, 0)`;
    }
    if (hudIndicator && hudShaftTrack) {
      const travel = Math.max(0, hudShaftTrack.clientHeight - 16);
      hudIndicator.style.transform = `translate3d(0, ${((domMorph / 5.0) * travel).toFixed(1)}px, 0)`;
    }
    if (stage) {
      stage.dataset.morphTarget = domMorph.toFixed(2);
    }
  };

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

  let lenis: Lenis | null = null;

  for (const btn of stopButtons) {
    scope.on(btn, 'click', () => {
      const targetId = btn.dataset.floorJump;
      if (!targetId) return;
      const target = document.getElementById(targetId);
      if (!target) return;
      setMobilePanelOpen(false);
      const offset = targetId === 'floor-00' ? -getHeaderHeight() - 120 : -getHeaderHeight() - 6;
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

  const syncFallbackScroll = () => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const p = MathUtils.clamp(window.scrollY / maxScroll, 0, 1);
    updateHudFromProgress(p, !motionQuery.matches);
  };

  if (motionQuery.matches) {
    updateHudFromProgress(0, false);
    if (stage) stage.dataset.morphState = '0.00';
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
        { threshold: 0.4 },
      );
      for (const el of floorEls) io.observe(el);
      scope.cleanup(() => io.disconnect());
    }
    return;
  }

  // ── 1. Desktop Smooth Scroll (Lenis on fine pointers only) ───────────────
  const isFinePointer = window.matchMedia('(pointer: fine)').matches;
  if (isFinePointer) {
    try {
      lenis = new Lenis({
        duration: 1.12,
        smoothWheel: true,
        wheelMultiplier: 0.95,
      });
      document.documentElement.classList.add('lenis-smooth');
      lenis.on('scroll', ScrollTrigger.update);
    } catch {
      lenis = null;
    }
  }

  // ── 2. Three.js Persistent 6-State Studio-Lit Bio-Fluid Organism Stage ──
  const isMobile = window.innerWidth < 768;
  let renderer: WebGLRenderer | null = null;
  let scene: Scene | null = null;
  let camera: PerspectiveCamera | null = null;
  let liquidBgMat: ShaderMaterial | null = null;
  let organismRoot: Group | null = null;
  let rimLight: PointLight | null = null;
  let dynamicAccentLight: PointLight | null = null;
  const state0Geos: { geo: BufferGeometry; base: Float32Array }[] = [];
  let state4Geo: BufferGeometry | null = null;
  let state4BasePos: Float32Array | null = null;
  let cellOrganellesGroup: Group | null = null;
  const states: StateBundle[] = [];
  const sporePlanes: { points: Points; speed: number; baseY: Float32Array; mat: PointsMaterial }[] = [];
  const disposables: { dispose: () => void }[] = [];

  const setupThreeStage = () => {
    if (!canvas || renderer || scope.signal.aborted) return;
    try {
      renderer = new WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
      renderer.toneMapping = ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.24;
      renderer.setClearColor(0x090e0c, 1);

      scene = new Scene();
      camera = new PerspectiveCamera(44, Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight), 0.1, 40);
      camera.position.set(0, 0, 5.25);

      const ptrVec = new Vector2(0.5, 0.5);

      // Layer 0a: Full-screen moving GLSL black-emerald liquid background
      const bgGeo = new PlaneGeometry(2, 2);
      liquidBgMat = new ShaderMaterial({
        vertexShader: LIQUID_BG_VERT,
        fragmentShader: LIQUID_BG_FRAG,
        depthTest: false,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uMorph: { value: 0 },
          uVelocity: { value: 0 },
          uPointer: { value: ptrVec },
          uInteract: { value: 0.25 },
          uResolution: { value: new Vector2(window.innerWidth, window.innerHeight) },
          uMobile: { value: isMobile ? 1.0 : 0.0 },
        },
      });
      const bgMesh = new Mesh(bgGeo, liquidBgMat);
      bgMesh.frustumCulled = false;
      bgMesh.renderOrder = -10;
      scene.add(bgMesh);
      disposables.push(bgGeo, liquidBgMat);

      // Multi-softbox studio lighting rig (instant startup — no synchronous PMREM cubemap stall)
      const hemi = new HemisphereLight(0x45d6a0, 0x071c15, 1.35);
      const amb = new AmbientLight(0x071c15, 0.75);
      const keyLight = new DirectionalLight(0xe5e1d6, 2.2);
      keyLight.position.set(3.4, 4.4, 4.2);
      const emeraldBack = new DirectionalLight(0x008f65, 2.4);
      emeraldBack.position.set(-3.6, -2.5, 3.0);
      rimLight = new PointLight(0x45d6a0, 6.2, 18);
      rimLight.position.set(-3.2, 2.2, 2.8);
      dynamicAccentLight = new PointLight(0x45d6a0, 4.4, 16);
      dynamicAccentLight.position.set(0.8, -2.2, 3.8);
      scene.add(hemi, amb, keyLight, emeraldBack, rimLight, dynamicAccentLight);

      // Layer 0b: 3 Depth Planes of Soft Circular Bokeh Micro-Spores
      const sporeTex = createBokehSporeTexture();
      if (sporeTex) disposables.push(sporeTex);

      const planeConfigs = [
        { z: -3.8, count: isMobile ? 36 : 70, color: 0x008f65, size: 0.11, opacity: 0.55, speed: 0.24 },
        { z: -1.4, count: isMobile ? 42 : 80, color: 0x45d6a0, size: 0.085, opacity: 0.72, speed: 0.52 },
        { z: 1.25, count: isMobile ? 26 : 50, color: 0xb39a70, size: 0.072, opacity: 0.52, speed: 0.85 },
        { z: 2.4, count: isMobile ? 16 : 30, color: 0x45d6a0, size: 0.14, opacity: 0.38, speed: 1.6 },
      ];

      for (const cfg of planeConfigs) {
        const arr = new Float32Array(cfg.count * 3);
        const baseY = new Float32Array(cfg.count);
        for (let i = 0; i < cfg.count; i += 1) {
          arr[i * 3] = (((i * 73) % 100) / 100 - 0.5) * 9.0;
          const y = (((i * 41) % 100) / 100 - 0.5) * 7.6;
          arr[i * 3 + 1] = y;
          baseY[i] = y;
          arr[i * 3 + 2] = cfg.z + (((i * 19) % 100) / 100 - 0.5) * 0.7;
        }
        const pGeo = new BufferGeometry();
        pGeo.setAttribute('position', new Float32BufferAttribute(arr, 3));
        const pMat = new PointsMaterial({
          color: cfg.color,
          size: cfg.size,
          map: sporeTex ?? undefined,
          transparent: true,
          opacity: cfg.opacity,
          alphaTest: 0.01,
          depthWrite: false,
          blending: AdditiveBlending,
        });
        disposables.push(pGeo, pMat);
        const points = new Points(pGeo, pMat);
        scene.add(points);
        sporePlanes.push({ points, speed: cfg.speed, baseY, mat: pMat });
      }

      // Layer 2: 6 Dedicated Studio-Lit High-Subdivision Morph States
      organismRoot = new Group();
      scene.add(organismRoot);

      const makeMat = (
        params: NonNullable<ConstructorParameters<typeof MeshPhysicalMaterial>[0]>,
        rimVec: [number, number, number] = [0.27, 0.84, 0.63],
        rimPower = 1.65,
      ): ManagedMaterialEntry => {
        const mat = new MeshPhysicalMaterial(params);
        const key = `${rimVec.join(',')}-${rimPower}`;
        mat.customProgramCacheKey = () => `venom-fresnel-${key}`;
        mat.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
             float vFres = pow(1.0 - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), 2.35);
             totalEmissiveRadiance += vec3(${rimVec[0].toFixed(3)}, ${rimVec[1].toFixed(3)}, ${rimVec[2].toFixed(3)}) * vFres * ${rimPower.toFixed(2)};`,
          );
        };
        disposables.push(mat);
        return { mat, baseOpacity: params.opacity ?? 1 };
      };

      // ── STATE 0 (L-00): Monolithic Liquid-Glass 3D "V" ───────────────────
      {
        const group = new Group();
        const vCurve = new CatmullRomCurve3([
          new Vector3(-0.88, 0.96, 0.08),
          new Vector3(-0.64, 0.24, -0.05),
          new Vector3(-0.34, -0.54, 0.04),
          new Vector3(0.0, -0.90, 0.10),
          new Vector3(0.34, -0.54, 0.04),
          new Vector3(0.64, 0.24, -0.05),
          new Vector3(0.88, 0.96, 0.08),
        ]);
        const vTube = buildTaperedVTube(vCurve, isMobile ? 96 : 140, isMobile ? 22 : 30);
        const capAGeo = new SphereGeometry(vTube.tipRadius, isMobile ? 20 : 28, isMobile ? 16 : 22);
        capAGeo.translate(vTube.tipStart.x, vTube.tipStart.y, vTube.tipStart.z);
        const capBGeo = new SphereGeometry(vTube.tipRadius, isMobile ? 20 : 28, isMobile ? 16 : 22);
        capBGeo.translate(vTube.tipEnd.x, vTube.tipEnd.y, vTube.tipEnd.z);

        for (const geo of [vTube.geometry, capAGeo, capBGeo]) {
          const pos = geo.attributes.position as Float32BufferAttribute;
          const base = new Float32Array(pos.array.length);
          base.set(pos.array as Float32Array);
          state0Geos.push({ geo, base });
          disposables.push(geo);
        }

        const vMat = makeMat({
          color: 0x071c15,
          emissive: 0x042b1d,
          emissiveIntensity: 0.42,
          roughness: 0.05,
          metalness: 0.34,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          envMapIntensity: 2.35,
          iridescence: 0.35,
          iridescenceIOR: 1.35,
          transparent: true,
          opacity: 0.97,
        }, [0.271, 0.839, 0.627], 1.65);

        group.add(new Mesh(vTube.geometry, vMat.mat), new Mesh(capAGeo, vMat.mat), new Mesh(capBGeo, vMat.mat));
        organismRoot.add(group);
        states.push({ group, materials: [vMat] });
      }

      // ── STATE 1 (L-01): Bio-Fluid Trefoil + Sculpted 3D DNA Helix ───────
      {
        const group = new Group();
        const trefoilPts: Vector3[] = [];
        const loopSamples = 72;
        for (let i = 0; i < loopSamples; i += 1) {
          const u = (i / loopSamples) * Math.PI * 2;
          const r = 0.96 + 0.34 * Math.cos(3 * (u - Math.PI * 0.5));
          trefoilPts.push(new Vector3(r * Math.cos(u), r * Math.sin(u) * 0.96 + 0.04, 0.16 * Math.sin(3 * u)));
        }
        const trefoilCurve = new CatmullRomCurve3(trefoilPts, true);
        const outerGeo = new TubeGeometry(trefoilCurve, isMobile ? 96 : 150, 0.24, isMobile ? 18 : 24, true);
        disposables.push(outerGeo);

        const outerMat = makeMat({
          color: 0x075c42,
          emissive: 0x042d1f,
          emissiveIntensity: 0.52,
          roughness: 0.07,
          metalness: 0.22,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          envMapIntensity: 2.25,
          iridescence: 0.28,
          iridescenceIOR: 1.35,
          transparent: true,
          opacity: 0.56,
          depthWrite: false,
        });
        group.add(new Mesh(outerGeo, outerMat.mat));

        // Sculpted 3D DNA strands (smooth TubeGeometry ribbons — zero 1px lines)
        const strandAPts: Vector3[] = [];
        const strandBPts: Vector3[] = [];
        const dnaSteps = isMobile ? 72 : 96;
        const upAxis = new Vector3(0, 1, 0);
        const rungMat = makeMat({
          color: 0x008f65,
          emissive: 0x008f65,
          emissiveIntensity: 0.85,
          roughness: 0.2,
          metalness: 0.2,
          transparent: true,
          opacity: 0.82,
        });
        const rungGeo = new CylinderGeometry(0.011, 0.011, 1, 8, 1);
        disposables.push(rungGeo);

        for (let i = 0; i < dnaSteps; i += 1) {
          const u = (i / dnaSteps) * Math.PI * 2;
          const c = trefoilCurve.getPointAt(i / dnaSteps);
          const tan = trefoilCurve.getTangentAt(i / dnaSteps).normalize();
          const b1 = new Vector3(-tan.y, tan.x, 0).normalize();
          const b2 = new Vector3().crossVectors(tan, b1).normalize();
          const twist = u * 14.0;
          const hr = 0.115;

          const pA = c.clone().addScaledVector(b1, Math.cos(twist) * hr).addScaledVector(b2, Math.sin(twist) * hr);
          const pB = c.clone().addScaledVector(b1, -Math.cos(twist) * hr).addScaledVector(b2, -Math.sin(twist) * hr);
          strandAPts.push(pA);
          strandBPts.push(pB);

          if (i % 3 === 0) {
            const rung = new Mesh(rungGeo, rungMat.mat);
            rung.position.copy(pA).lerp(pB, 0.5);
            const dir = new Vector3().subVectors(pB, pA);
            rung.scale.set(1, dir.length(), 1);
            rung.quaternion.copy(new Quaternion().setFromUnitVectors(upAxis, dir.normalize()));
            group.add(rung);
          }
        }

        const strandGeoA = new TubeGeometry(new CatmullRomCurve3(strandAPts, true), isMobile ? 100 : 160, 0.02, 10, true);
        const strandGeoB = new TubeGeometry(new CatmullRomCurve3(strandBPts, true), isMobile ? 100 : 160, 0.02, 10, true);
        disposables.push(strandGeoA, strandGeoB);

        const strandMat = makeMat({
          color: 0x45d6a0,
          emissive: 0x45d6a0,
          emissiveIntensity: 1.05,
          roughness: 0.18,
          metalness: 0.1,
          transparent: true,
          opacity: 0.94,
        });
        group.add(new Mesh(strandGeoA, strandMat.mat), new Mesh(strandGeoB, strandMat.mat));

        group.visible = false;
        organismRoot.add(group);
        states.push({ group, materials: [outerMat, strandMat, rungMat] });
      }

      // ── STATE 2 (L-02): Artificial Cell + Smooth Spherical Organelles ───
      {
        const group = new Group();
        const membraneGeo = new SphereGeometry(1.36, isMobile ? 36 : 48, isMobile ? 28 : 36);
        const mPos = membraneGeo.attributes.position as Float32BufferAttribute;
        for (let i = 0; i < mPos.count; i += 1) {
          const x = mPos.getX(i);
          const y = mPos.getY(i);
          const z = mPos.getZ(i);
          const bump = 1 + 0.045 * Math.sin(x * 3.2 + 0.6) * Math.cos(y * 3.6 - z * 2.1);
          mPos.setXYZ(i, x * bump, y * bump, z * bump);
        }
        membraneGeo.computeVertexNormals();
        disposables.push(membraneGeo);

        const membraneMat = makeMat({
          color: 0x075c42,
          emissive: 0x04281d,
          emissiveIntensity: 0.45,
          roughness: 0.06,
          metalness: 0.16,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          envMapIntensity: 2.35,
          iridescence: 0.25,
          iridescenceIOR: 1.32,
          transparent: true,
          opacity: 0.36,
          depthWrite: false,
        });
        group.add(new Mesh(membraneGeo, membraneMat.mat));

        cellOrganellesGroup = new Group();
        const nucGeo = new SphereGeometry(0.32, 32, 24);
        const nucleolusGeo = new SphereGeometry(0.14, 24, 18);
        const vesGeo = new SphereGeometry(0.105, 20, 16);
        const ringGeo = new TorusGeometry(0.68, 0.018, 16, 72);
        disposables.push(nucGeo, nucleolusGeo, vesGeo, ringGeo);

        const nucMat = makeMat({
          color: 0x008f65,
          emissive: 0x075c42,
          emissiveIntensity: 0.85,
          roughness: 0.14,
          metalness: 0.15,
          clearcoat: 0.9,
          transparent: true,
          opacity: 0.78,
        });
        const coreMat = makeMat({
          color: 0x45d6a0,
          emissive: 0x45d6a0,
          emissiveIntensity: 0.95,
          roughness: 0.15,
          metalness: 0.1,
          transparent: true,
          opacity: 0.92,
        });

        const nucleus = new Mesh(nucGeo, nucMat.mat);
        nucleus.position.set(-0.18, 0.1, 0.06);
        const nucleolus = new Mesh(nucleolusGeo, coreMat.mat);
        nucleolus.position.set(-0.18, 0.1, 0.08);
        cellOrganellesGroup.add(nucleus, nucleolus);

        const vesOffsets: Array<[number, number, number, number]> = [
          [0.52, -0.24, 0.16, 1.15],
          [0.44, 0.38, -0.22, 0.85],
          [-0.56, -0.34, -0.14, 0.95],
          [-0.44, 0.56, 0.24, 0.72],
          [0.14, -0.62, -0.28, 0.82],
        ];
        for (const [vx, vy, vz, vs] of vesOffsets) {
          const vMesh = new Mesh(vesGeo, nucMat.mat);
          vMesh.position.set(vx, vy, vz);
          vMesh.scale.setScalar(vs);
          cellOrganellesGroup.add(vMesh);
        }

        const ringA = new Mesh(ringGeo, coreMat.mat);
        ringA.rotation.set(0.65, 0.42, 0.18);
        const ringB = new Mesh(ringGeo, nucMat.mat);
        ringB.scale.setScalar(0.84);
        ringB.rotation.set(-0.78, 0.52, -0.35);
        cellOrganellesGroup.add(ringA, ringB);

        group.add(cellOrganellesGroup);
        group.visible = false;
        organismRoot.add(group);
        states.push({ group, materials: [membraneMat, nucMat, coreMat] });
      }

      // ── STATE 3 (L-03): Mathematical Trefoil Knot + Oxblood Rim ──────────
      {
        const group = new Group();
        const knotGeo = new TorusKnotGeometry(0.86, 0.22, isMobile ? 104 : 152, isMobile ? 20 : 28, 2, 3);
        disposables.push(knotGeo);

        const knotMat = makeMat({
          color: 0x071c15,
          emissive: 0x3b131b,
          emissiveIntensity: 0.42,
          roughness: 0.06,
          metalness: 0.3,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          envMapIntensity: 2.25,
          iridescence: 0.28,
          iridescenceIOR: 1.35,
          transparent: true,
          opacity: 0.96,
        }, [0.58, 0.22, 0.28], 1.85);
        group.add(new Mesh(knotGeo, knotMat.mat));
        group.visible = false;
        organismRoot.add(group);
        states.push({ group, materials: [knotMat] });
      }

      // ── STATE 4 (L-04): Organic Bio-Fluid Sphere + Antique Gold Rim ──────
      {
        const group = new Group();
        const geo = new SphereGeometry(1.06, isMobile ? 48 : 64, isMobile ? 36 : 48);
        state4Geo = geo;
        const pos = geo.attributes.position as Float32BufferAttribute;
        state4BasePos = new Float32Array(pos.array.length);
        state4BasePos.set(pos.array as Float32Array);
        disposables.push(geo);

        const sphereMat = makeMat({
          color: 0x075c42,
          emissive: 0x162b1c,
          emissiveIntensity: 0.38,
          roughness: 0.05,
          metalness: 0.28,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          envMapIntensity: 2.2,
          iridescence: 0.3,
          iridescenceIOR: 1.35,
          transparent: true,
          opacity: 0.96,
        }, [0.702, 0.604, 0.439], 1.85);
        group.add(new Mesh(geo, sphereMat.mat));
        group.visible = false;
        organismRoot.add(group);
        states.push({ group, materials: [sphereMat] });
      }

      // ── STATE 5 (L-05): The Singularity Liquid Portal ───────────────────
      {
        const group = new Group();
        const singGeo = new TorusKnotGeometry(0.94, 0.27, isMobile ? 104 : 152, isMobile ? 20 : 28, 3, 2);
        disposables.push(singGeo);

        const singMat = makeMat({
          color: 0x071c15,
          emissive: 0x053a28,
          emissiveIntensity: 0.58,
          roughness: 0.05,
          metalness: 0.34,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          envMapIntensity: 2.4,
          iridescence: 0.32,
          iridescenceIOR: 1.35,
          transparent: true,
          opacity: 0.96,
        });
        group.add(new Mesh(singGeo, singMat.mat));
        group.visible = false;
        organismRoot.add(group);
        states.push({ group, materials: [singMat] });
      }

      const resizeStage = () => {
        if (!renderer || !camera) return;
        const w = Math.max(1, window.innerWidth);
        const h = Math.max(1, window.innerHeight);
        const mobileViewport = w < 768;
        const pr = Math.min(window.devicePixelRatio || 1, mobileViewport ? 1.5 : 2);
        renderer.setPixelRatio(pr);
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        liquidBgMat?.uniforms.uResolution.value.set(w, h);
        if (liquidBgMat) liquidBgMat.uniforms.uMobile.value = mobileViewport ? 1.0 : 0.0;
      };

      resizeStage();
      renderer.render(scene, camera);
      canvas.classList.add('is-ready');

      // Asynchronous procedural PMREM studio reflections deferred past initial paint
      requestAnimationFrame(() => {
        if (scope.signal.aborted || !renderer || !scene) return;
        scope.timeout(() => {
          if (scope.signal.aborted || !renderer || !scene) return;
          const envTex = createStudioEnvTexture();
          if (!envTex) return;
          try {
            const pmrem = new PMREMGenerator(renderer);
            pmrem.compileEquirectangularShader();
            const envRT = pmrem.fromEquirectangular(envTex);
            scene.environment = envRT.texture;
            disposables.push(envRT);
            pmrem.dispose();
          } catch {}
          envTex.dispose();
        }, 120);
      });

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
      renderer = null;
    }
  };

  if (canvas) {
    const doorEl = document.getElementById('venom-door-intro');
    if (doorEl && !doorEl.hidden) {
      let started = false;
      const startOnce = () => {
        if (started || scope.signal.aborted) return;
        started = true;
        obs.disconnect();
        setupThreeStage();
      };
      const obs = new MutationObserver(() => {
        if (doorEl.hidden) {
          startOnce();
        }
      });
      obs.observe(doorEl, { attributes: true, attributeFilter: ['hidden'] });
      scope.cleanup(() => obs.disconnect());
      scope.timeout(startOnce, 2800);
    } else {
      scope.timeout(setupThreeStage, 16);
    }
  }

  // ── 3. Pointer / Touch Interference + Live X_/Y_/Z_ Coordinates ──────────
  let targetPtrX = 0.731;
  let targetPtrY = 0.482;
  let smoothPtrX = 0.731;
  let smoothPtrY = 0.482;
  let targetInteract = 0.28;
  let smoothInteract = 0.28;
  let smoothVelocity = 0;
  let smoothSkew = 0;
  let lastScrollY = window.scrollY;
  let elapsed = 0;

  const updateTelemetryCoords = (px: number, py: number, pScroll: number) => {
    const zVal = MathUtils.clamp(0.908 - pScroll * 0.42 + (px - 0.5) * 0.12, 0.1, 0.999);
    if (coordX) coordX.textContent = px.toFixed(3);
    if (coordY) coordY.textContent = py.toFixed(3);
    if (coordZ) coordZ.textContent = zVal.toFixed(3);
  };

  const onPointerMove = (e: PointerEvent) => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    targetPtrX = MathUtils.clamp(e.clientX / w, 0, 1);
    targetPtrY = MathUtils.clamp(e.clientY / h, 0, 1);
    targetInteract = 1;
    updateTelemetryCoords(targetPtrX, targetPtrY, scrollProgress);
  };
  scope.on(window, 'pointermove', onPointerMove, { passive: true });
  scope.on(window, 'pointerdown', onPointerMove, { passive: true });
  scope.on(window, 'pointerleave', () => { targetInteract = 0.28; }, { passive: true });

  // ── 4. 5-Layer GSAP ScrollTrigger Choreography ───────────────────────────
  const ctx = gsap.context(() => {
    ScrollTrigger.create({
      trigger: document.documentElement,
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      onUpdate: (self) => {
        updateHudFromProgress(self.progress, true);
        updateTelemetryCoords(targetPtrX, targetPtrY, self.progress);
      },
    });

    // Layer 1: Microscope Optical Reticle counter-rotation (-45deg -> +90deg)
    if (reticleEl) {
      gsap.fromTo(
        reticleEl,
        { rotation: -45, scale: 0.96 },
        {
          rotation: 90,
          scale: 1.08,
          ease: 'none',
          scrollTrigger: {
            trigger: document.documentElement,
            start: 'top top',
            end: 'bottom bottom',
            scrub: true,
          },
        },
      );
    }

    // Hero Headline Separation (#floor-00 -> #floor-01)
    const floor00 = document.getElementById('floor-00');
    const heroLines = gsap.utils.toArray<HTMLElement>('[data-hero-line]');
    if (floor00 && heroLines.length) {
      heroLines.forEach((line, i) => {
        gsap.to(line, {
          yPercent: -18 - i * 12,
          opacity: 0.3,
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

    // Layers 3 & 4: Bold Active Theory-Tier Parallax & Tactile Archival Paper 3D Drift
    const mm = gsap.matchMedia();
    mm.add('(min-width: 768px)', () => {
      gsap.utils.toArray<HTMLElement>('[data-parallax-slow]').forEach((el) => {
        gsap.fromTo(el, { yPercent: -10 }, {
          yPercent: 10,
          ease: 'none',
          scrollTrigger: { trigger: el.closest('[data-floor-index]') || el, start: 'top bottom', end: 'bottom top', scrub: true },
        });
      });
      gsap.utils.toArray<HTMLElement>('[data-parallax-mid]').forEach((el) => {
        gsap.fromTo(el, { yPercent: 18 }, {
          yPercent: -18,
          ease: 'none',
          scrollTrigger: { trigger: el.closest('[data-floor-index]') || el, start: 'top bottom', end: 'bottom top', scrub: true },
        });
      });
      gsap.utils.toArray<HTMLElement>('[data-parallax-fast]').forEach((el) => {
        gsap.fromTo(el, { yPercent: 28 }, {
          yPercent: -28,
          ease: 'none',
          scrollTrigger: { trigger: el.closest('[data-floor-index]') || el, start: 'top bottom', end: 'bottom top', scrub: true },
        });
      });
      gsap.utils.toArray<HTMLElement>('[data-parallax-paper]').forEach((el) => {
        gsap.fromTo(el, { yPercent: 22, rotationX: 6, rotationY: -4, transformPerspective: 1100 }, {
          yPercent: -22,
          rotationX: -4,
          rotationY: 4,
          transformPerspective: 1100,
          ease: 'none',
          scrollTrigger: { trigger: el.closest('[data-floor-index]') || el, start: 'top bottom', end: 'bottom top', scrub: true },
        });
      });
    });

    mm.add('(max-width: 767.98px)', () => {
      gsap.utils.toArray<HTMLElement>('[data-parallax-slow]').forEach((el) => {
        gsap.fromTo(el, { yPercent: -6 }, {
          yPercent: 6,
          ease: 'none',
          scrollTrigger: { trigger: el.closest('[data-floor-index]') || el, start: 'top bottom', end: 'bottom top', scrub: true },
        });
      });
      gsap.utils.toArray<HTMLElement>('[data-parallax-mid]').forEach((el) => {
        gsap.fromTo(el, { yPercent: 12 }, {
          yPercent: -12,
          ease: 'none',
          scrollTrigger: { trigger: el.closest('[data-floor-index]') || el, start: 'top bottom', end: 'bottom top', scrub: true },
        });
      });
      gsap.utils.toArray<HTMLElement>('[data-parallax-fast], [data-parallax-paper]').forEach((el) => {
        gsap.fromTo(el, { yPercent: 18 }, {
          yPercent: -18,
          ease: 'none',
          scrollTrigger: { trigger: el.closest('[data-floor-index]') || el, start: 'top bottom', end: 'bottom top', scrub: true },
        });
      });
    });

    // Masked editorial serif headline reveals
    gsap.utils.toArray<HTMLElement>('.v-chamber-title').forEach((title) => {
      gsap.fromTo(
        title,
        { clipPath: 'inset(0 0 100% 0)', y: 18 },
        {
          clipPath: 'inset(0 0 0% 0)',
          y: 0,
          duration: 0.7,
          ease: 'power3.out',
          clearProps: 'clipPath',
          scrollTrigger: {
            trigger: title,
            start: 'top 92%',
            once: true,
          },
        },
      );
    });

    // Floor -04 Specimens Horizontal Drift (Desktop >= 900px)
    mm.add('(min-width: 900px)', () => {
      const floor04 = document.getElementById('floor-04');
      const viewport = floor04?.querySelector<HTMLElement>('[data-specimens-viewport]');
      const track = floor04?.querySelector<HTMLElement>('[data-specimens-track]');
      if (floor04 && viewport && track) {
        const getDistance = () => Math.max(0, track.scrollWidth - viewport.clientWidth);
        if (getDistance() > 24) {
          gsap.to(track, {
            x: () => -getDistance(),
            ease: 'none',
            scrollTrigger: {
              trigger: floor04,
              start: 'top 65%',
              end: 'bottom 35%',
              scrub: true,
              invalidateOnRefresh: true,
            },
          });
        }
        gsap.utils.toArray<HTMLElement>('[data-spec-drift]', track).forEach((item, idx) => {
          const dir = idx % 2 === 0 ? -14 : 14;
          gsap.fromTo(item, { y: -dir }, {
            y: dir,
            ease: 'none',
            scrollTrigger: {
              trigger: floor04,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true,
            },
          });
        });
      }
    });
  }, shaft);

  smoothMorph = computeDomMorphTarget();
  syncFallbackScroll();
  scope.timeout(() => ScrollTrigger.refresh(), 120);

  // ── 5. Master Frame Loop ─────────────────────────────────────────────────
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
    const morphDamp = 1 - Math.exp(-6.0 * dt);

    const targetMorph = computeDomMorphTarget();
    smoothMorph += (targetMorph - smoothMorph) * morphDamp;
    if (stage) stage.dataset.morphState = smoothMorph.toFixed(2);

    smoothVelocity += (targetVel - smoothVelocity) * damp;
    smoothSkew += (MathUtils.clamp(smoothVelocity * 0.9, -1.8, 1.8) - smoothSkew) * damp;
    shaft.style.setProperty('--v-scroll-skew', `${smoothSkew.toFixed(3)}deg`);
    smoothPtrX += (targetPtrX - smoothPtrX) * damp;
    smoothPtrY += (targetPtrY - smoothPtrY) * damp;
    smoothInteract += (targetInteract - smoothInteract) * damp;
    if (glitchStrength > 0) {
      glitchStrength = Math.max(0, glitchStrength - dt * 7.5);
    }

    // Subtle oscilloscope waveform animation on Floor 00
    if (waveEl) {
      const amp = 6 + Math.min(6, Math.abs(smoothVelocity) * 4 + smoothInteract * 3);
      const ph = elapsed * 2.2;
      const pts: string[] = [];
      for (let x = 0; x <= 120; x += 12) {
        const y = 16 + Math.sin(x * 0.14 + ph) * amp * Math.cos(x * 0.05 - ph * 0.4);
        pts.push(`${x === 0 ? 'M' : 'L'}${x} ${y.toFixed(1)}`);
      }
      waveEl.setAttribute('d', pts.join(' '));
    }

    if (renderer && scene && camera && organismRoot) {
      const kf = lerpKeyframes(smoothMorph);
      const isPortrait = camera.aspect < 0.85;
      const portraitPullback = isPortrait ? (0.85 - camera.aspect) * 3.8 : 0;
      const l00Lift = (isPortrait ? 0.50 : 0.28) * (1 - MathUtils.smoothstep(smoothMorph, 0, 0.85));

      const targetFov = 44 + Math.min(4.5, Math.abs(smoothVelocity) * 2.2);
      if (Math.abs(camera.fov - targetFov) > 0.02) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }

      camera.position.set(
        kf.camX + (smoothPtrX - 0.5) * 0.72 * smoothInteract,
        kf.camY - (smoothPtrY - 0.5) * 0.45 * smoothInteract,
        kf.camZ + portraitPullback,
      );
      camera.lookAt(0, (kf.orgY + l00Lift) * 0.35, 0);
      camera.rotation.z += -(smoothPtrX - 0.5) * 0.035 * smoothInteract;

      // Dynamic liquid background update
      if (liquidBgMat) {
        liquidBgMat.uniforms.uTime.value = elapsed;
        liquidBgMat.uniforms.uMorph.value = smoothMorph;
        liquidBgMat.uniforms.uVelocity.value = smoothVelocity;
        liquidBgMat.uniforms.uPointer.value.set(smoothPtrX, smoothPtrY);
        liquidBgMat.uniforms.uInteract.value = smoothInteract;
      }

      // Dynamic symbolic lighting per floor
      if (dynamicAccentLight && rimLight) {
        const sOxblood = MathUtils.smoothstep(smoothMorph, 2.35, 3.0) * (1 - MathUtils.smoothstep(smoothMorph, 3.2, 3.85));
        const sGold = MathUtils.smoothstep(smoothMorph, 3.4, 4.1);
        dynamicAccentLight.color.setHex(0x45d6a0);
        if (sOxblood > 0.05) dynamicAccentLight.color.lerp({ r: 0.72, g: 0.24, b: 0.31 } as never, sOxblood);
        if (sGold > 0.05) dynamicAccentLight.color.lerp({ r: 0.85, g: 0.71, b: 0.45 } as never, sGold);
        rimLight.position.set(-2.8 + (smoothPtrX - 0.5) * 2.2 * smoothInteract, 2.0 - (smoothPtrY - 0.5) * 1.6 * smoothInteract, 2.8);
      }

      // Subtle seamless spatial liquid-breathing on State 0 Monolithic "V"
      if (state0Geos.length && smoothMorph < 1.15) {
        const ptrPushX = (smoothPtrX - 0.5) * 0.12 * smoothInteract;
        const ptrPushY = (smoothPtrY - 0.5) * 0.1 * smoothInteract;
        const t = elapsed * 1.25;
        for (const item of state0Geos) {
          const pos = item.geo.attributes.position as Float32BufferAttribute;
          const arr = pos.array as Float32Array;
          const base = item.base;
          for (let i = 0; i < pos.count; i += 1) {
            const bx = base[i * 3];
            const by = base[i * 3 + 1];
            const bz = base[i * 3 + 2];
            const disp =
              1 +
              0.045 * Math.sin(bx * 2.6 + t) * Math.cos(by * 2.4 - t * 0.85) +
              0.025 * Math.cos(bz * 3.1 + t * 0.7) +
              (bx * ptrPushX - by * ptrPushY);
            arr[i * 3] = bx * disp;
            arr[i * 3 + 1] = by * disp;
            arr[i * 3 + 2] = bz * disp;
          }
          pos.needsUpdate = true;
          item.geo.computeVertexNormals();
        }
      }

      // Organic bio-fluid lobe ripple on State 4 (L-04) when active
      if (state4Geo && state4BasePos && smoothMorph > 2.85 && smoothMorph < 4.95) {
        const pos = state4Geo.attributes.position as Float32BufferAttribute;
        const arr = pos.array as Float32Array;
        const ptrPushX = (smoothPtrX - 0.5) * 0.28 * smoothInteract;
        const ptrPushY = (smoothPtrY - 0.5) * 0.24 * smoothInteract;
        const t = elapsed * 1.35;
        for (let i = 0; i < pos.count; i += 1) {
          const bx = state4BasePos[i * 3];
          const by = state4BasePos[i * 3 + 1];
          const bz = state4BasePos[i * 3 + 2];
          const disp =
            1 +
            0.14 * Math.sin(bx * 2.4 + t) * Math.cos(by * 2.2 - t * 0.85) +
            0.09 * Math.cos(bz * 3.0 + t * 0.7) +
            (bx * ptrPushX - by * ptrPushY);
          arr[i * 3] = bx * disp;
          arr[i * 3 + 1] = by * disp;
          arr[i * 3 + 2] = bz * disp;
        }
        pos.needsUpdate = true;
        state4Geo.computeVertexNormals();
      }

      if (cellOrganellesGroup) {
        cellOrganellesGroup.rotation.z = elapsed * 0.24;
        cellOrganellesGroup.rotation.y = Math.sin(elapsed * 0.35) * 0.22;
      }

      // Cross-dissolve + scale breathe across the 6 studio-lit states
      for (let i = 0; i < states.length; i += 1) {
        const w = MathUtils.smoothstep(1 - Math.abs(smoothMorph - i), 0, 1);
        const st = states[i];
        st.group.visible = w > 0.01;
        if (st.group.visible) {
          st.group.scale.setScalar(0.86 + 0.14 * w);
          for (const entry of st.materials) {
            entry.mat.opacity = entry.baseOpacity * w;
          }
        }
      }

      // Monolithic V stays heroically forward-facing on L-00 (sway ±0.22 rad)
      const vWeight = Math.max(0, 1 - smoothMorph * 1.35);
      const l00Sway = Math.sin(elapsed * 0.55) * 0.22 * vWeight;
      const rotSpin = elapsed * 0.18 * (1 - vWeight) + l00Sway + kf.rotYBias;
      const ptrYaw = (smoothPtrX - 0.5) * 0.48 * smoothInteract;
      const ptrPitch = (smoothPtrY - 0.5) * 0.28 * smoothInteract;
      const heroMobileScale = isPortrait ? 1 - 0.129 * (1 - MathUtils.smoothstep(smoothMorph, 0, 0.85)) : 1;

      organismRoot.position.set(isPortrait ? 0 : kf.orgX, kf.orgY + l00Lift, kf.orgZ);
      organismRoot.scale.setScalar(kf.scale * heroMobileScale);
      organismRoot.rotation.set(Math.sin(elapsed * 0.22) * 0.09 * (1 - vWeight * 0.72) + ptrPitch, rotSpin + ptrYaw, 0);

      // Layer 0b Spores: drift upward on scroll + spiral inward at Singularity (L-05)
      const singularityPull = MathUtils.smoothstep(smoothMorph, 4.1, 5.0);
      for (const plane of sporePlanes) {
        const posAttr = plane.points.geometry.getAttribute('position') as Float32BufferAttribute;
        for (let i = 0; i < posAttr.count; i += 1) {
          const base = plane.baseY[i];
          const wrappedY = ((base + (smoothMorph / 5.0) * plane.speed * 5.0 + 3.8) % 7.6) - 3.8;
          posAttr.setY(i, wrappedY);
        }
        posAttr.needsUpdate = true;
        plane.points.rotation.z = singularityPull * elapsed * 0.35;
        plane.points.scale.setScalar(1 - singularityPull * 0.42);
      }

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
    if (motionQuery.matches) {
      shaft.style.setProperty('--v-scroll-skew', '0deg');
      if (canvas) canvas.classList.remove('is-ready');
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
