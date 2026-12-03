import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  AmbientLight,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  EquirectangularReflectionMapping,
  Float32BufferAttribute,
  FogExp2,
  Group,
  HemisphereLight,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  OctahedronGeometry,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Points,
  PointsMaterial,
  Quaternion,
  Raycaster,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  TextureLoader,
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
import {
  createDnaNavigationRig,
  frameDnaAxis,
  type DnaModuleConfig,
  type DnaNavigationController,
} from './world/dna-navigation';
import { createEntrance } from './world/entrance';
import {
  createBotanicalOceanicLayers,
  type BotanicalOceanicController,
} from './world/botanical-oceanic';
import { TextScrambleDecoder } from './world/text-scramble';

gsap.registerPlugin(ScrollTrigger);

// ── Layer 0: Atmospheric Black-Emerald Liquid Shader Sky Backdrop ──────────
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

  vec2 delta = p - ptr;
  float dist = length(delta);
  p += normalize(delta + 0.0001) * (0.16 * uInteract * exp(-dist * dist * 3.8));

  float depthShift = uMorph * 0.28;
  float t = uTime * 0.10 + clamp(uVelocity, -1.5, 1.5) * 0.08;
  vec2 q = vec2(fbm(p * 1.4 + vec2(t, depthShift - t * 0.65)), fbm(p * 1.5 + vec2(-t * 0.55, depthShift + t * 0.8)));
  vec2 r = vec2(fbm(p * 2.0 + 1.7 * q + vec2(1.7, 9.2) + t * 0.4), fbm(p * 1.9 + 1.5 * q + vec2(8.3, 2.8) - t * 0.35));
  float f = fbm(p * 1.65 + 1.3 * r);

  float caustic = smoothstep(0.64, 0.93, f + 0.16 * (1.0 - abs(q.x - q.y)));
  float velFringe = min(0.024, abs(uVelocity) * 0.011);
  float causticHi = smoothstep(0.64, 0.93, fbm((p + vec2(velFringe, 0.0)) * 1.65 + 1.3 * r) + 0.16 * (1.0 - abs(q.x - q.y)));
  float causticLo = smoothstep(0.64, 0.93, fbm((p - vec2(velFringe, 0.0)) * 1.65 + 1.3 * r) + 0.16 * (1.0 - abs(q.x - q.y)));

  vec3 carbon = vec3(0.0353, 0.0549, 0.0471);       // #090E0C
  vec3 blackEmerald = vec3(0.0275, 0.1098, 0.0824); // #071C15
  vec3 impEmerald = vec3(0.0275, 0.3608, 0.2588);   // #075C42
  vec3 venomEmerald = vec3(0.0, 0.5608, 0.3961);    // #008F65
  vec3 biolum = vec3(0.2706, 0.8392, 0.6275);       // #45D6A0
  vec3 oxblood = vec3(0.3961, 0.1686, 0.2078);      // #652B35
  vec3 gold = vec3(0.7020, 0.6039, 0.4392);         // #B39A70

  float sOxblood = smoothstep(2.35, 3.0, uMorph) * (1.0 - smoothstep(3.25, 3.9, uMorph));
  float sGold = smoothstep(3.45, 4.1, uMorph);

  vec3 col = mix(carbon, blackEmerald, smoothstep(0.24, 0.76, f));
  col = mix(col, impEmerald * 0.52, smoothstep(0.52, 0.88, r.x) * 0.55);
  col += venomEmerald * caustic * 0.22;
  col += biolum * pow(caustic, 3.2) * 0.12;
  col += gold * max(0.0, causticHi - caustic) * 0.38;
  col += oxblood * max(0.0, causticLo - caustic) * 0.28;

  col = mix(col, oxblood * 0.34, sOxblood * smoothstep(0.42, 0.85, q.y) * 0.55);
  col += gold * sGold * pow(caustic, 4.0) * 0.11;

  // Atmospheric pointer glow near upper edge / cursor
  col += impEmerald * 0.12 * uInteract * exp(-dist * dist * 2.2);

  float vignette = smoothstep(1.42, 0.22, length(p * vec2(0.84, 0.96)));
  col = mix(carbon, col, 0.30 + 0.70 * vignette);

  // Soft grazing light at the upper corners, with a dark centre for the seal.
  vec2 uv = vUv;
  float left = exp(-5.0*length((uv-vec2(.04,1.06))*vec2(1.,1.18)));
  float right = exp(-5.5*length((uv-vec2(.95,1.03))*vec2(1.,1.2)));
  vec3 chamber = vec3(.025,.038,.046) + vec3(.056,.18,.145)*(left+right)*(.65+f);
  chamber += vec3(.006,.033,.022)*f + (hash(floor(gl_FragCoord.xy))-.5)*.012;
  col = mix(chamber,col,smoothstep(.42,1.4,uMorph));
  gl_FragColor = vec4(col, 1.0);
}
`;

// ── Horizon Plunge Threshold Membrane Shader ───────────────────────────────
const HORIZON_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const HORIZON_FRAG = `
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform float uVelocity;

void main() {
  vec2 centered = vUv * 2.0 - 1.0;
  float radial = length(centered * vec2(0.7, 1.1));
  float wave = sin(centered.x * 8.0 + uTime * 1.4) * cos(centered.y * 6.0 - uTime * 1.1) * 0.04;
  float portal = smoothstep(0.18, 0.65, radial + wave);
  float edgeFade = 1.0 - smoothstep(0.55, 1.05, length(centered));

  vec3 base = vec3(0.0275, 0.1098, 0.0824); // #071C15
  vec3 rim = vec3(0.2706, 0.8392, 0.6275);  // #45D6A0
  float rimBand = smoothstep(0.15, 0.32, radial + wave) * (1.0 - smoothstep(0.32, 0.56, radial + wave));
  vec3 col = mix(base, rim, rimBand * (0.65 + min(0.35, abs(uVelocity) * 0.25)));
  float alpha = portal * edgeFade * 0.72 + rimBand * edgeFade * 0.36;

  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.9));
}
`;

// ── World-Space 3D Glass Artwork Showcase Card Shader ──────────────────────
const ARTWORK_VERT = `
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewPos;
uniform float uTime;
uniform float uVelocity;
uniform float uHover;

void main() {
  vUv = uv;
  vec3 p = position;
  float wave = sin(uv.x * 3.14159 + uTime * 1.6) * sin(uv.y * 3.14159) * (0.04 + abs(uVelocity) * 0.035 + uHover * 0.03);
  p.z += wave;
  vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
  vViewPos = -mvPos.xyz;
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mvPos;
}
`;

const ARTWORK_FRAG = `
precision highp float;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewPos;

uniform sampler2D uMap;
uniform float uHasMap;
uniform float uTime;
uniform float uVelocity;
uniform float uHover;
uniform vec3 uRimColor;

float roundedRectSdf(vec2 p, vec2 halfSize, float radius) {
  vec2 q = abs(p) - halfSize + radius;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}

void main() {
  vec2 centered = vUv - 0.5;
  float d = roundedRectSdf(centered, vec2(0.49, 0.49), 0.055);
  if (d > 0.0) discard;

  float edgeMask = 1.0 - smoothstep(-0.025, 0.0, d);
  float borderBand = smoothstep(-0.016, -0.005, d) * (1.0 - smoothstep(-0.005, 0.0, d));

  // Subtle refractive liquid ripple & velocity RGB chromatic edge split
  float ripple = sin(vUv.y * 14.0 + uTime * 1.4) * 0.0025 * (0.5 + uHover);
  float ca = min(0.016, abs(uVelocity) * 0.0075 + uHover * 0.004);

  vec3 texCol = vec3(0.0275, 0.1098, 0.0824);
  if (uHasMap > 0.5) {
    vec2 uvR = clamp(vUv + vec2(ca + ripple, 0.0), 0.01, 0.99);
    vec2 uvG = clamp(vUv + vec2(ripple * 0.5, 0.0), 0.01, 0.99);
    vec2 uvB = clamp(vUv + vec2(-ca + ripple, 0.0), 0.01, 0.99);
    float r = texture2D(uMap, uvR).r;
    float g = texture2D(uMap, uvG).g;
    float b = texture2D(uMap, uvB).b;
    texCol = vec3(r, g, b);
  } else {
    float g = smoothstep(0.15, 0.85, vUv.y);
    texCol = mix(vec3(0.035, 0.055, 0.047), vec3(0.027, 0.361, 0.259), g * 0.45);
  }

  // Frosted specular sheen & Fresnel glass edge
  float fres = pow(1.0 - clamp(abs(dot(normalize(vNormal), normalize(vViewPos))), 0.0, 1.0), 2.2);
  vec3 col = mix(texCol, uRimColor, 0.08 + uHover * 0.10);
  col += uRimColor * fres * (0.28 + uHover * 0.38);
  col += uRimColor * borderBand * (0.72 + uHover * 0.45);

  float alpha = mix(0.84, 0.96, uHover) * (0.94 + 0.06 * edgeMask);
  gl_FragColor = vec4(col, alpha);
}
`;

// ── Rippling Wet Reflective Subterranean Pool Shader (Zone 3) ───────────────
const POOL_VERT = `
varying vec2 vUv;
varying vec3 vWorldPos;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const POOL_FRAG = `
precision highp float;
varying vec2 vUv;
varying vec3 vWorldPos;

uniform float uTime;
uniform vec2 uPointer;
uniform float uInteract;

void main() {
  vec2 centered = vUv - 0.5;
  float distToRig = length(vec2(vWorldPos.x, vWorldPos.z + 1.5));

  float r1 = sin(vWorldPos.x * 2.4 + uTime * 1.15) * cos(vWorldPos.z * 2.1 - uTime * 0.95);
  float r2 = sin(distToRig * 4.5 - uTime * 1.85);
  float ripple = r1 * 0.5 + r2 * 0.5;

  vec3 carbon = vec3(0.0353, 0.0549, 0.0471);       // #090E0C
  vec3 blackEmerald = vec3(0.0275, 0.1098, 0.0824); // #071C15
  vec3 biolum = vec3(0.2706, 0.8392, 0.6275);       // #45D6A0
  vec3 gold = vec3(0.7020, 0.6039, 0.4392);         // #B39A70

  // Specular reflected columns shimmering across wet surface directly beneath the rig
  float specCol = exp(-abs(vWorldPos.x + ripple * 0.28) * 0.85) * exp(-abs(vWorldPos.z + 1.5 + ripple * 0.35) * 0.22);
  float shimmer = smoothstep(0.15, 0.92, 0.5 + 0.5 * ripple);

  vec3 col = mix(carbon, blackEmerald, exp(-distToRig * 0.16));
  col += biolum * specCol * (0.28 + 0.34 * shimmer);
  col += gold * exp(-distToRig * 0.55) * pow(shimmer, 3.0) * 0.22;
  col += biolum * 0.06 * uInteract * exp(-length(centered - (uPointer - 0.5)) * 4.0);

  float edgeFade = 1.0 - smoothstep(0.32, 0.50, length(centered));
  gl_FragColor = vec4(mix(carbon, col, edgeFade), edgeFade * 0.95);
}
`;

// ── Helpers: Bokeh Texture & Procedural Studio Softbox Env Map ────────────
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

function createStudioEnvTexture(): CanvasTexture | null {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#090E0C';
  ctx.fillRect(0, 0, 256, 128);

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

  paintSoftbox(128, 18, 86, 14, 0, 'rgba(229, 225, 214, 0.95)', 'rgba(229, 225, 214, 0.28)');
  paintSoftbox(52, 46, 54, 15, -0.28, 'rgba(69, 214, 160, 0.92)', 'rgba(69, 214, 160, 0.24)');
  paintSoftbox(204, 78, 60, 16, 0.24, 'rgba(0, 143, 101, 0.88)', 'rgba(7, 92, 66, 0.28)');
  paintSoftbox(224, 34, 34, 10, -0.18, 'rgba(179, 154, 112, 0.72)', 'rgba(179, 154, 112, 0.16)');

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.mapping = EquirectangularReflectionMapping;
  tex.needsUpdate = true;
  return tex;
}

interface WorldArtworkItem {
  id: string;
  code: string;
  title: string;
  href: string;
  src: string;
  width: number;
  height: number;
  temp: boolean;
}

interface WorldDataPayload {
  experiments: WorldArtworkItem[];
  observations: WorldArtworkItem[];
  specimens: WorldArtworkItem[];
  dnaNav?: DnaModuleConfig[];
}

interface ArtworkPlaneBundle {
  mesh: Mesh;
  mat: ShaderMaterial;
  baseX: number;
  baseY: number;
  baseZ: number;
  baseRotY: number;
  baseRotX: number;
  href: string;
  hoverTarget: number;
  hoverCurrent: number;
  isOrbital: boolean;
  orbitAngle: number;
}

interface WorldKeyframe {
  pos: number;
  camX: number;
  camY: number;
  camZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
}

// Unified continuous vertical world coordinate spline (y = 0 -> y = -112)
const WORLD_KEYFRAMES: WorldKeyframe[] = [
  { pos: 0.0, camX: 0.0, camY: 0.0, camZ: 6.2, lookX: 0.0, lookY: 0.0, lookZ: 0.0 },
  { pos: 0.18, camX: 0.15, camY: -0.16, camZ: 5.6, lookX: 0, lookY: -0.24, lookZ: 0 },
  { pos: 0.35, camX: -0.48, camY: -3.2, camZ: 3.9, lookX: 0, lookY: -4.3, lookZ: -0.3 },
  { pos: 0.5, camX: 0.0, camY: -11.5, camZ: 5.4, lookX: 0.0, lookY: -15.5, lookZ: -0.6 },
  // Pass within a few metres of the first glass plate, then reveal the full axis.
  { pos: 0.76, camX: -0.42, camY: -26.1, camZ: 4.55, lookX: 0, lookY: -26.4, lookZ: 1.1 },
  { pos: 1.0, camX: 0.0, camY: -29.0, camZ: 6.4, lookX: 0.0, lookY: -29.0, lookZ: -1.5 },
  { pos: 2.0, camX: -0.9, camY: -49.0, camZ: 6.8, lookX: 0.0, lookY: -50.0, lookZ: -1.2 },
  { pos: 3.0, camX: 0.9, camY: -68.0, camZ: 6.2, lookX: 0.4, lookY: -68.5, lookZ: -1.2 },
  { pos: 4.0, camX: -0.4, camY: -85.0, camZ: 6.9, lookX: 0.0, lookY: -85.5, lookZ: -1.0 },
  { pos: 5.0, camX: 0.0, camY: -105.2, camZ: 7.6, lookX: 0.0, lookY: -106.4, lookZ: -1.5 },
];

const FLOOR_META = [
  { code: 'L-00', depthNum: 0 },
  { code: 'L-01', depthNum: -100 },
  { code: 'L-02', depthNum: -200 },
  { code: 'L-03', depthNum: -300 },
  { code: 'L-04', depthNum: -400 },
  { code: 'L-05', depthNum: -500 },
];

function sampleWorldCamera(pos: number): Omit<WorldKeyframe, 'pos'> {
  const c = MathUtils.clamp(pos, 0, 5);
  let i0 = 0;
  for (let i = 0; i < WORLD_KEYFRAMES.length - 1; i += 1) {
    if (c >= WORLD_KEYFRAMES[i].pos) i0 = i;
  }
  const i1 = Math.min(WORLD_KEYFRAMES.length - 1, i0 + 1);
  const a = WORLD_KEYFRAMES[i0];
  const b = WORLD_KEYFRAMES[i1];
  const span = Math.max(0.0001, b.pos - a.pos);
  const t = MathUtils.smoothstep((c - a.pos) / span, 0, 1);
  return {
    camX: MathUtils.lerp(a.camX, b.camX, t),
    camY: MathUtils.lerp(a.camY, b.camY, t),
    camZ: MathUtils.lerp(a.camZ, b.camZ, t),
    lookX: MathUtils.lerp(a.lookX, b.lookX, t),
    lookY: MathUtils.lerp(a.lookY, b.lookY, t),
    lookZ: MathUtils.lerp(a.lookZ, b.lookZ, t),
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
    document.documentElement.classList.remove('lenis-smooth', 'v-world-3d');
    document.body.style.cursor = '';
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
  const floorEls = Array.from(shaft.querySelectorAll<HTMLElement>('[data-floor-index]'));

  let worldData: WorldDataPayload = { experiments: [], observations: [], specimens: [] };
  const worldEl = document.getElementById('venom-world-data');
  if (worldEl?.textContent) {
    try {
      worldData = JSON.parse(worldEl.textContent) as WorldDataPayload;
    } catch {}
  }

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let isMotionPaused = document.documentElement.dataset.venomMotionPaused === '1';
  let activeFloor = 0;
  let lastGlitchAt = -1000;
  let scrollProgress = 0;
  let smoothMorph = 0;
  let glitchStrength = 0;

  const getHeaderHeight = () =>
    Math.round(document.getElementById('site-header')?.getBoundingClientRect().height || 0);

  const computeDomMorphTarget = (): number => {
    if (window.scrollY <= 0) return 0;
    if (floorEls.length < 2) return scrollProgress * 5.0;
    const pivotY = getHeaderHeight() + window.innerHeight * 0.36;
    const anchors = floorEls.map((el) => {
      const rect = el.getBoundingClientRect();
      return rect.top + Math.min(el.offsetHeight * 0.22, window.innerHeight * 0.28);
    });
    // Start at the actual top. Using a viewport pivot for the first anchor
    // jumped straight past the seal as soon as the visitor moved the wheel.
    anchors[0] = pivotY - window.scrollY;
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
      // Lenis also subtracts CSS scroll-margin from element targets. Use the
      // same absolute destination as native scrolling so L-00 clears the header.
      const top = Math.max(0, Math.round(target.getBoundingClientRect().top + window.scrollY + offset));
      if (lenis && !motionQuery.matches && !isMotionPaused) {
        lenis.scrollTo(top, { duration: 1.05 });
      } else if (motionQuery.matches || isMotionPaused) {
        window.scrollTo({ top, behavior: 'auto' });
      } else {
        const scrollProxy = { y: window.scrollY };
        const tween = gsap.to(scrollProxy, {
          y: top,
          duration: 0.55,
          ease: 'power3.out',
          onUpdate: () => window.scrollTo({ top: Math.round(scrollProxy.y), behavior: 'instant' }),
        });
        const cancelTween = () => tween.kill();
        window.addEventListener('touchstart', cancelTween, { once: true, passive: true });
        window.addEventListener('wheel', cancelTween, { once: true, passive: true });
      }
    });
  }

  const syncFallbackScroll = () => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const p = MathUtils.clamp(window.scrollY / maxScroll, 0, 1);
    updateHudFromProgress(p, !motionQuery.matches);
  };

  if (motionQuery.matches) {
    document.documentElement.classList.remove('v-world-3d');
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

  // ── 2. Three.js Full Continuous 3D Architectural Lab World ───────────────
  const isMobile = window.innerWidth < 768;
  let renderer: WebGLRenderer | null = null;
  let scene: Scene | null = null;
  let camera: PerspectiveCamera | null = null;
  let liquidBgMat: ShaderMaterial | null = null;
  let horizonMat: ShaderMaterial | null = null;
  let poolMat: ShaderMaterial | null = null;
  let keyLight: DirectionalLight | null = null;
  let emeraldBack: DirectionalLight | null = null;
  let rimLight: PointLight | null = null;
  let dynamicAccentLight: PointLight | null = null;

  let entrance: ReturnType<typeof createEntrance> | null = null;
  let cellOrganellesGroup: Group | null = null;
  let knotMesh: Mesh | null = null;
  let knotScannerRingA: Mesh | null = null;
  let knotScannerRingB: Mesh | null = null;
  let sphereOrganismGeo: BufferGeometry | null = null;
  let sphereOrganismBasePos: Float32Array | null = null;
  let chamberCrystalGroup: Group | null = null;

  let dnaNavRig: DnaNavigationController | null = null;
  let botanicalOceanic: BotanicalOceanicController | null = null;

  // Interactive 3D World Showcase Artwork Glass Planes & Spark Trail Pool
  const artworkPlanes: ArtworkPlaneBundle[] = [];
  const artworkMeshes: Mesh[] = [];
  const raycaster = new Raycaster();
  const pointerNdc = new Vector2(0, 0);
  const SPARK_COUNT = 36;
  const sparkPositions = new Float32Array(SPARK_COUNT * 3);
  const sparkVel = new Float32Array(SPARK_COUNT * 3);
  const sparkLife = new Float32Array(SPARK_COUNT);
  let sparkCursor = 0;
  let sparkPoints: Points | null = null;
  let sparkGeo: BufferGeometry | null = null;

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
      scene.fog = new FogExp2(0x090e0c, 0.028);

      camera = new PerspectiveCamera(44, Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight), 0.1, 65);
      camera.position.set(0, 0, 6.2);

      const ptrVec = new Vector2(0.5, 0.5);

      // Layer 0a: Full-screen moving GLSL liquid sky background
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

      // Camera-tracking 5-light studio softbox rig
      const hemi = new HemisphereLight(0x45d6a0, 0x071c15, 1.35);
      const amb = new AmbientLight(0x071c15, 0.72);
      keyLight = new DirectionalLight(0xe5e1d6, 2.2);
      keyLight.position.set(3.4, 4.4, 4.2);
      emeraldBack = new DirectionalLight(0x008f65, 2.3);
      emeraldBack.position.set(-3.6, -2.5, 3.0);
      rimLight = new PointLight(0x45d6a0, 6.4, 24);
      rimLight.position.set(-3.2, 2.2, 2.8);
      dynamicAccentLight = new PointLight(0x45d6a0, 4.8, 22);
      dynamicAccentLight.position.set(0.8, -2.2, 3.8);
      scene.add(hemi, amb, keyLight, emeraldBack, rimLight, dynamicAccentLight);

      const makePhysical = (
        params: NonNullable<ConstructorParameters<typeof MeshPhysicalMaterial>[0]>,
        rimVec: [number, number, number] = [0.271, 0.839, 0.627],
        rimPower = 1.65,
      ): MeshPhysicalMaterial => {
        const mat = new MeshPhysicalMaterial(params);
        const key = `${rimVec.join(',')}-${rimPower}-${params.flatShading ? 'flat' : 'smooth'}`;
        mat.customProgramCacheKey = () => `venom-fresnel-${key}`;
        mat.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
             float vFres = pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 2.35);
             totalEmissiveRadiance += vec3(${rimVec[0].toFixed(3)}, ${rimVec[1].toFixed(3)}, ${rimVec[2].toFixed(3)}) * vFres * ${rimPower.toFixed(2)};`,
          );
        };
        disposables.push(mat);
        return mat;
      };

      const bokehTex = createBokehSporeTexture();
      if (bokehTex) disposables.push(bokehTex);

      // Pointer Light-Trail Spark Pool
      {
        sparkGeo = new BufferGeometry();
        sparkGeo.setAttribute('position', new Float32BufferAttribute(sparkPositions, 3));
        for (let i = 0; i < SPARK_COUNT; i += 1) {
          sparkPositions[i * 3 + 1] = 9999;
          sparkLife[i] = 0;
        }
        const sparkMat = new PointsMaterial({
          color: 0x45d6a0,
          size: 0.19,
          map: bokehTex ?? undefined,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
          blending: AdditiveBlending,
        });
        sparkPoints = new Points(sparkGeo, sparkMat);
        sparkPoints.frustumCulled = false;
        scene.add(sparkPoints);
        disposables.push(sparkGeo, sparkMat);
      }

      // ════════════════════════════════════════════════════════════════════
      // ZONE 0: Reflective seal, folded ribbon and suspended particles
      // ════════════════════════════════════════════════════════════════════
      {
        entrance = createEntrance(isMobile, disposables);
        scene.add(entrance.root);

        // Tilted horizon plunge membrane threshold at y = -14
        const hGeo = new PlaneGeometry(26, 12, 1, 1);
        horizonMat = new ShaderMaterial({
          vertexShader: HORIZON_VERT,
          fragmentShader: HORIZON_FRAG,
          transparent: true,
          depthWrite: false,
          side: DoubleSide,
          uniforms: {
            uTime: { value: 0 },
            uVelocity: { value: 0 },
          },
        });
        const hMesh = new Mesh(hGeo, horizonMat);
        hMesh.position.set(0, -14, -0.5);
        hMesh.rotation.x = -0.36;
        scene.add(hMesh);
        disposables.push(hGeo, horizonMat);
      }

      // ════════════════════════════════════════════════════════════════════
      // ZONE 1 (y = -18 -> -76): Central Biomechanical DNA Spine + Cell
      // ════════════════════════════════════════════════════════════════════
      {
        const spinePts: Vector3[] = [];
        const numSpine = 40;
        for (let i = 0; i <= numSpine; i += 1) {
          const t = i / numSpine;
          const y = -18 - t * 58;
          const x = Math.sin(t * Math.PI * 3.2) * 0.42;
          const z = -1.65 + Math.cos(t * Math.PI * 2.4) * 0.28;
          spinePts.push(new Vector3(x, y, z));
        }
        const spineCurve = new CatmullRomCurve3(spinePts, false);
        const outerSpineGeo = new TubeGeometry(spineCurve, isMobile ? 120 : 180, 0.22, isMobile ? 14 : 20, false);
        const outerSpineMat = makePhysical({
          color: 0x075c42,
          emissive: 0x042d1f,
          emissiveIntensity: 0.48,
          roughness: 0.08,
          metalness: 0.22,
          clearcoat: 1.0,
          envMapIntensity: 2.25,
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
        });
        scene.add(new Mesh(outerSpineGeo, outerSpineMat));
        disposables.push(outerSpineGeo);

        const strandSteps = isMobile ? 120 : 180;
        const strandAPts: Vector3[] = [];
        const strandBPts: Vector3[] = [];
        const rungMatrices: Matrix4[] = [];
        const upAxis = new Vector3(0, 1, 0);

        for (let i = 0; i <= strandSteps; i += 1) {
          const u = i / strandSteps;
          const c = spineCurve.getPointAt(u);
          const tan = spineCurve.getTangentAt(u).normalize();
          const b1 = new Vector3(-tan.y, tan.x, 0).normalize();
          const b2 = new Vector3().crossVectors(tan, b1).normalize();
          const twist = u * Math.PI * 20;
          const hr = 0.26;
          const pA = c.clone().addScaledVector(b1, Math.cos(twist) * hr).addScaledVector(b2, Math.sin(twist) * hr);
          const pB = c.clone().addScaledVector(b1, -Math.cos(twist) * hr).addScaledVector(b2, -Math.sin(twist) * hr);
          strandAPts.push(pA);
          strandBPts.push(pB);

          if (i % 2 === 0) {
            const mid = new Vector3().addVectors(pA, pB).multiplyScalar(0.5);
            const dir = new Vector3().subVectors(pB, pA);
            const q = new Quaternion().setFromUnitVectors(upAxis, dir.clone().normalize());
            const m = new Matrix4().compose(mid, q, new Vector3(1, dir.length(), 1));
            rungMatrices.push(m);
          }
        }

        const strandGeoA = new TubeGeometry(new CatmullRomCurve3(strandAPts), isMobile ? 140 : 220, 0.024, 8, false);
        const strandGeoB = new TubeGeometry(new CatmullRomCurve3(strandBPts), isMobile ? 140 : 220, 0.024, 8, false);
        const strandMat = makePhysical({
          color: 0x45d6a0,
          emissive: 0x45d6a0,
          emissiveIntensity: 1.0,
          roughness: 0.16,
          metalness: 0.15,
        });
        scene.add(new Mesh(strandGeoA, strandMat), new Mesh(strandGeoB, strandMat));
        disposables.push(strandGeoA, strandGeoB);

        const rungGeo = new CylinderGeometry(0.013, 0.013, 1, 6, 1);
        const rungMat = makePhysical({
          color: 0x008f65,
          emissive: 0x008f65,
          emissiveIntensity: 0.72,
          roughness: 0.2,
          metalness: 0.5,
        });
        const rungInst = new InstancedMesh(rungGeo, rungMat, rungMatrices.length);
        for (let i = 0; i < rungMatrices.length; i += 1) {
          rungInst.setMatrixAt(i, rungMatrices[i]);
        }
        rungInst.instanceMatrix.needsUpdate = true;
        scene.add(rungInst);
        disposables.push(rungGeo);

        // Artificial Cell Chamber at y = -49
        const cellGroup = new Group();
        cellGroup.position.set(0.3, -49, -1.5);
        const cellGeo = new SphereGeometry(1.52, isMobile ? 32 : 46, isMobile ? 24 : 34);
        const cellMat = makePhysical({
          color: 0x075c42,
          emissive: 0x04281d,
          emissiveIntensity: 0.44,
          roughness: 0.06,
          metalness: 0.16,
          clearcoat: 1.0,
          envMapIntensity: 2.3,
          transparent: true,
          opacity: 0.34,
          depthWrite: false,
        });
        cellGroup.add(new Mesh(cellGeo, cellMat));
        disposables.push(cellGeo);

        cellOrganellesGroup = new Group();
        const nucGeo = new SphereGeometry(0.36, 28, 22);
        const vesGeo = new SphereGeometry(0.115, 18, 14);
        const ringGeo = new TorusGeometry(0.76, 0.02, 14, 64);
        const nucMat = makePhysical({ color: 0x008f65, emissive: 0x075c42, emissiveIntensity: 0.85, roughness: 0.14 });
        const coreMat = makePhysical({ color: 0x45d6a0, emissive: 0x45d6a0, emissiveIntensity: 0.95, roughness: 0.14 });

        const nuc = new Mesh(nucGeo, nucMat);
        nuc.position.set(-0.2, 0.12, 0.08);
        cellOrganellesGroup.add(nuc);
        for (const [vx, vy, vz, vs] of [
          [0.56, -0.26, 0.18, 1.15],
          [0.48, 0.42, -0.24, 0.88],
          [-0.58, -0.38, -0.16, 0.95],
          [-0.45, 0.58, 0.25, 0.75],
          [0.18, -0.68, -0.28, 0.82],
        ]) {
          const vm = new Mesh(vesGeo, nucMat);
          vm.position.set(vx, vy, vz);
          vm.scale.setScalar(vs);
          cellOrganellesGroup.add(vm);
        }
        const cellRingA = new Mesh(ringGeo, coreMat);
        cellRingA.rotation.set(0.65, 0.42, 0.18);
        const cellRingB = new Mesh(ringGeo, nucMat);
        cellRingB.scale.setScalar(0.84);
        cellRingB.rotation.set(-0.78, 0.52, -0.35);
        cellOrganellesGroup.add(cellRingA, cellRingB);
        cellGroup.add(cellOrganellesGroup);
        scene.add(cellGroup);
        disposables.push(nucGeo, vesGeo, ringGeo);
      }

      // ════════════════════════════════════════════════════════════════════
      // ZONE 2 (y = -68 & y = -85): Oxblood Trefoil Knot + Liquid Organism
      // ════════════════════════════════════════════════════════════════════
      {
        const knotGeo = new TorusKnotGeometry(1.25, 0.29, isMobile ? 96 : 144, isMobile ? 18 : 26, 2, 3);
        const knotMat = makePhysical({
          color: 0x071c15,
          emissive: 0x3b131b,
          emissiveIntensity: 0.46,
          roughness: 0.06,
          metalness: 0.3,
          clearcoat: 1.0,
          envMapIntensity: 2.3,
          iridescence: 0.28,
        }, [0.58, 0.22, 0.28], 1.88);
        knotMesh = new Mesh(knotGeo, knotMat);
        knotMesh.position.set(0.85, -68, -1.6);
        scene.add(knotMesh);
        disposables.push(knotGeo);

        const scanGeo = new TorusGeometry(2.05, 0.02, 12, 88);
        const scanMat = makePhysical({
          color: 0x652b35,
          emissive: 0x652b35,
          emissiveIntensity: 0.55,
          roughness: 0.18,
          metalness: 0.72,
        }, [0.702, 0.604, 0.439], 1.3);
        knotScannerRingA = new Mesh(scanGeo, scanMat);
        knotScannerRingA.position.copy(knotMesh.position);
        knotScannerRingA.rotation.set(0.95, 0.35, 0.2);
        knotScannerRingB = new Mesh(scanGeo, scanMat);
        knotScannerRingB.position.copy(knotMesh.position);
        knotScannerRingB.scale.setScalar(1.18);
        knotScannerRingB.rotation.set(-0.75, -0.45, 0.4);
        scene.add(knotScannerRingA, knotScannerRingB);
        disposables.push(scanGeo);

        // Golden-rimmed Liquid Organism Sphere at y = -85
        const orgGeo = new SphereGeometry(1.18, isMobile ? 40 : 56, isMobile ? 30 : 42);
        sphereOrganismGeo = orgGeo;
        const pos = orgGeo.attributes.position as Float32BufferAttribute;
        sphereOrganismBasePos = new Float32Array(pos.array.length);
        sphereOrganismBasePos.set(pos.array as Float32Array);
        const orgMat = makePhysical({
          color: 0x075c42,
          emissive: 0x162b1c,
          emissiveIntensity: 0.38,
          roughness: 0.05,
          metalness: 0.28,
          clearcoat: 1.0,
          envMapIntensity: 2.25,
          iridescence: 0.32,
        }, [0.702, 0.604, 0.439], 1.9);
        const orgMesh = new Mesh(orgGeo, orgMat);
        orgMesh.position.set(0.35, -85, -1.8);
        scene.add(orgMesh);
        disposables.push(orgGeo);
      }

      // ════════════════════════════════════════════════════════════════════
      // 3D WORLD SHOWCASE GLASS ARTWORK PLANES (Experiments, Notes, Specimens)
      // ════════════════════════════════════════════════════════════════════
      {
        const texLoader = new TextureLoader();
        const planeGeo = new PlaneGeometry(1, 1, 8, 8);
        disposables.push(planeGeo);

        const spawnArtworkPlane = (
          item: WorldArtworkItem,
          aspectW: number,
          aspectH: number,
          x: number,
          y: number,
          z: number,
          rotY: number,
          rotX: number,
          rimHex: number,
          isOrbital = false,
          orbitAngle = 0,
        ) => {
          const mat = new ShaderMaterial({
            vertexShader: ARTWORK_VERT,
            fragmentShader: ARTWORK_FRAG,
            transparent: true,
            side: DoubleSide,
            uniforms: {
              uMap: { value: null },
              uHasMap: { value: 0 },
              uTime: { value: 0 },
              uVelocity: { value: 0 },
              uHover: { value: 0 },
              uRimColor: { value: new Color(rimHex) },
            },
          });
          disposables.push(mat);

          if (item.src) {
            texLoader.load(
              item.src,
              (tex: Texture) => {
                if (scope.signal.aborted) {
                  tex.dispose();
                  return;
                }
                tex.colorSpace = SRGBColorSpace;
                mat.uniforms.uMap.value = tex;
                mat.uniforms.uHasMap.value = 1;
                disposables.push(tex);
              },
              undefined,
              () => {},
            );
          }

          const mesh = new Mesh(planeGeo, mat);
          mesh.scale.set(aspectW, aspectH, 1);
          mesh.position.set(isMobile ? x * 0.42 : x, y, z);
          mesh.rotation.set(rotX, rotY, 0);
          mesh.userData.href = item.href;
          scene!.add(mesh);
          artworkMeshes.push(mesh);
          artworkPlanes.push({
            mesh,
            mat,
            baseX: x,
            baseY: y,
            baseZ: z,
            baseRotY: rotY,
            baseRotX: rotX,
            href: item.href,
            hoverTarget: 0,
            hoverCurrent: 0,
            isOrbital,
            orbitAngle,
          });
        };

        // L-01 Experiments (3 portrait glass planes framing the DNA Navigation Hub)
        const expLayouts: [number, number, number, number, number][] = [
          [2.75, -21.0, -2.5, -0.26, 0.05],
          [-2.35, -36.5, -2.6, 0.22, -0.04],
          [2.85, -39.6, -2.7, -0.30, 0.06],
        ];
        worldData.experiments.slice(0, 3).forEach((item, i) => {
          const [px, py, pz, ry, rx] = expLayouts[i];
          spawnArtworkPlane(item, 1.92, 2.4, px, py, pz, ry, rx, 0x45d6a0);
        });

        // L-02 Observations (3 archival/microscope vertical glass slabs)
        const obsLayouts: [number, number, number, number, number][] = [
          [2.1, -44.8, -0.9, -0.28, 0.04],
          [-0.1, -49.8, -0.4, 0.12, -0.05],
          [1.85, -54.8, -1.0, -0.24, 0.06],
        ];
        worldData.observations.slice(0, 3).forEach((item, i) => {
          const [px, py, pz, ry, rx] = obsLayouts[i];
          spawnArtworkPlane(item, 1.68, 2.75, px, py, pz, ry, rx, 0xb39a70);
        });

        // L-04 Specimens (6 glass slabs orbiting smoothly around Liquid Organism)
        const specCount = Math.min(6, worldData.specimens.length);
        for (let i = 0; i < specCount; i += 1) {
          const angle = (i / Math.max(1, specCount)) * Math.PI * 2;
          const ox = 0.35 + Math.cos(angle) * 2.55;
          const oz = -1.8 + Math.sin(angle) * 2.0;
          const oy = -82.0 - (i / Math.max(1, specCount - 1)) * 6.0;
          spawnArtworkPlane(worldData.specimens[i], 1.65, 2.06, ox, oy, oz, -angle * 0.25, 0.04, 0xb39a70, true, angle);
        }
      }

      // ════════════════════════════════════════════════════════════════════
      // ZONE 3 (y = -100 -> -112): Subterranean Containment Rig + Wet Pool
      // ════════════════════════════════════════════════════════════════════
      {
        const rigMat = makePhysical({
          color: 0x071c15,
          emissive: 0x042318,
          emissiveIntensity: 0.45,
          roughness: 0.16,
          metalness: 0.78,
          clearcoat: 0.9,
          envMapIntensity: 2.3,
        }, [0.271, 0.839, 0.627], 1.15);

        const topRingA = new TorusGeometry(2.55, 0.075, 16, 84);
        const topRingB = new TorusGeometry(2.15, 0.055, 14, 72);
        const baseRing = new TorusGeometry(2.75, 0.10, 16, 84);
        const pillarGeo = new CylinderGeometry(0.045, 0.045, 8.4, 8, 1);
        disposables.push(topRingA, topRingB, baseRing, pillarGeo);

        const rA = new Mesh(topRingA, rigMat);
        rA.position.set(0, -101.6, -1.5);
        rA.rotation.x = Math.PI / 2;
        const rB = new Mesh(topRingB, rigMat);
        rB.position.set(0, -102.4, -1.5);
        rB.rotation.x = Math.PI / 2;
        const rBase = new Mesh(baseRing, rigMat);
        rBase.position.set(0, -109.8, -1.5);
        rBase.rotation.x = Math.PI / 2;
        scene.add(rA, rB, rBase);

        for (let i = 0; i < 6; i += 1) {
          const ang = (i / 6) * Math.PI * 2 + 0.26;
          const pMesh = new Mesh(pillarGeo, rigMat);
          pMesh.position.set(Math.cos(ang) * 2.55, -105.7, -1.5 + Math.sin(ang) * 2.55);
          scene.add(pMesh);
        }

        // 14 Draped Catenary Conduit Cables arching into the containment rig
        const cableMat = makePhysical({
          color: 0x090e0c,
          emissive: 0x071c15,
          emissiveIntensity: 0.35,
          roughness: 0.25,
          metalness: 0.65,
        });
        for (let i = 0; i < 14; i += 1) {
          const ang = (i / 14) * Math.PI * 2;
          const side = Math.cos(ang) >= 0 ? 1 : -1;
          const wallX = side * (6.2 + (i % 3) * 1.4);
          const wallZ = -1.5 + Math.sin(ang) * 5.2;
          const ringR = i % 2 === 0 ? 2.45 : 2.05;
          const endX = Math.cos(ang) * ringR;
          const endZ = -1.5 + Math.sin(ang) * ringR;
          const endY = i % 2 === 0 ? -102.2 : -109.6;

          const cCurve = new CatmullRomCurve3([
            new Vector3(wallX, -98.4 - (i % 3) * 0.7, wallZ),
            new Vector3(wallX * 0.56, -103.5 - (i % 2) * 1.1, wallZ * 0.62 - 0.6),
            new Vector3(endX, endY, endZ),
          ]);
          const cGeo = new TubeGeometry(cCurve, 28, 0.022 + (i % 2) * 0.01, 6, false);
          scene.add(new Mesh(cGeo, cableMat));
          disposables.push(cGeo);
        }

        // Suspended Crystalline "V" Sculpture in Containment Rig (y = -106.2)
        chamberCrystalGroup = new Group();
        chamberCrystalGroup.position.set(0, -106.2, -1.5);
        const crystalMat = makePhysical({
          color: 0x071c15,
          emissive: 0x075c42,
          emissiveIntensity: 0.52,
          roughness: 0.08,
          metalness: 0.45,
          clearcoat: 1.0,
          flatShading: true,
          envMapIntensity: 2.4,
        }, [0.271, 0.839, 0.627], 1.9);

        const crystalCurve = new CatmullRomCurve3([
          new Vector3(-1.02, 1.15, 0.08),
          new Vector3(-0.42, -0.45, -0.05),
          new Vector3(0.0, -1.12, 0.10),
          new Vector3(0.42, -0.45, -0.05),
          new Vector3(1.02, 1.15, 0.08),
        ]);
        const facetedV = new TubeGeometry(crystalCurve, 32, 0.24, 6, false);
        const gemGeo = new OctahedronGeometry(0.18, 0);
        const gemMat = makePhysical({
          color: 0x45d6a0,
          emissive: 0xb39a70,
          emissiveIntensity: 0.85,
          roughness: 0.1,
          metalness: 0.6,
          flatShading: true,
        });
        chamberCrystalGroup.add(new Mesh(facetedV, crystalMat));
        for (const t of [0.15, 0.5, 0.85]) {
          const gp = crystalCurve.getPointAt(t);
          const gm = new Mesh(gemGeo, gemMat);
          gm.position.copy(gp);
          gm.scale.setScalar(t === 0.5 ? 1.55 : 1.0);
          chamberCrystalGroup.add(gm);
        }
        scene.add(chamberCrystalGroup);
        disposables.push(facetedV, gemGeo);

        // Soft Additive Volumetric Light Beams descending through rig
        const coneGeo = new ConeGeometry(3.2, 9.6, 28, 1, true);
        const coneMat = new MeshBasicMaterial({
          color: 0x45d6a0,
          transparent: true,
          opacity: 0.06,
          side: DoubleSide,
          depthWrite: false,
          blending: AdditiveBlending,
        });
        const coneMesh = new Mesh(coneGeo, coneMat);
        coneMesh.position.set(0, -106.0, -1.5);
        scene.add(coneMesh);
        disposables.push(coneGeo, coneMat);

        // Rippling Wet Reflective Floor Pool (y = -111.2)
        const poolGeo = new PlaneGeometry(36, 26, 1, 1);
        poolMat = new ShaderMaterial({
          vertexShader: POOL_VERT,
          fragmentShader: POOL_FRAG,
          transparent: true,
          depthWrite: false,
          uniforms: {
            uTime: { value: 0 },
            uPointer: { value: ptrVec },
            uInteract: { value: 0.3 },
          },
        });
        const poolMesh = new Mesh(poolGeo, poolMat);
        poolMesh.position.set(0, -111.2, -1.5);
        poolMesh.rotation.x = -Math.PI / 2;
        scene.add(poolMesh);
        disposables.push(poolGeo, poolMat);
      }

      if (worldData.dnaNav?.length) {
        dnaNavRig = createDnaNavigationRig(worldData.dnaNav, {
          isMobile,
          worldY: -29.0,
          disposables,
        });
        dnaNavRig.rootGroup.visible = false;
        scene.add(dnaNavRig.rootGroup);
      }

      botanicalOceanic = createBotanicalOceanicLayers({ isMobile, disposables });
      scene.add(botanicalOceanic.botanicalGroup, botanicalOceanic.oceanicGroup);

      if (stage) {
        stage.dataset.artworkPlanes = String(artworkMeshes.length);
        stage.dataset.dnaModules = String(dnaNavRig?.getModuleCount() ?? 0);
        stage.dataset.oceanicReady = '1';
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

        const xFactor = mobileViewport ? 0.42 : 1.0;
        for (const bundle of artworkPlanes) {
          if (!bundle.isOrbital) bundle.mesh.position.x = bundle.baseX * xFactor;
        }
      };

      resizeStage();
      renderer.render(scene, camera);
      canvas.classList.add('is-ready');
      document.documentElement.classList.add('v-world-3d');
      ScrollTrigger.refresh();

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
            if (dnaNavRig && camera) {
              dnaNavRig.rootGroup.visible = true;
              renderer.compile(scene, camera);
              dnaNavRig.rootGroup.visible = camera.position.y < -6 && camera.position.y > -56;
            }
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
          document.documentElement.classList.remove('v-world-3d');
        },
        { signal: scope.signal },
      );
    } catch {
      renderer = null;
      document.documentElement.classList.remove('v-world-3d');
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

  // ── 3. Pointer / Touch Interference + Raycast 3D Cards + Live Coordinates ─
  let targetPtrX = 0.731;
  let targetPtrY = 0.482;
  let smoothPtrX = 0.731;
  let smoothPtrY = 0.482;
  let lastSparkX = 0.731;
  let lastSparkY = 0.482;
  let targetInteract = 0.28;
  let smoothInteract = 0.28;
  let smoothVelocity = 0;
  let smoothSkew = 0;
  let lastScrollY = window.scrollY;
  let elapsed = 0;
  let hoveredMesh: Mesh | null = null;

  const updateTelemetryCoords = (px: number, py: number, pScroll: number) => {
    const zVal = MathUtils.clamp(0.908 - pScroll * 0.42 + (px - 0.5) * 0.12, 0.1, 0.999);
    if (coordX) coordX.textContent = px.toFixed(3);
    if (coordY) coordY.textContent = py.toFixed(3);
    if (coordZ) coordZ.textContent = zVal.toFixed(3);
  };

  const spawnSpark = (px: number, py: number) => {
    if (!camera) return;
    const ndcX = px * 2 - 1;
    const ndcY = -(py * 2 - 1);
    const vec = new Vector3(ndcX, ndcY, 0.45).unproject(camera);
    const dir = vec.sub(camera.position).normalize();
    const spawnPos = camera.position.clone().addScaledVector(dir, 3.6);

    const idx = sparkCursor % SPARK_COUNT;
    sparkCursor += 1;
    sparkPositions[idx * 3] = spawnPos.x;
    sparkPositions[idx * 3 + 1] = spawnPos.y;
    sparkPositions[idx * 3 + 2] = spawnPos.z;
    sparkVel[idx * 3] = (px - lastSparkX) * 1.4;
    sparkVel[idx * 3 + 1] = -(py - lastSparkY) * 1.4 + 0.12;
    sparkVel[idx * 3 + 2] = 0;
    sparkLife[idx] = 1.0;
    lastSparkX = px;
    lastSparkY = py;
  };

  const dnaScramble = new TextScrambleDecoder();
  const dnaPanel = document.getElementById('v-dna-telemetry');
  const dnaMotorEl = dnaPanel?.querySelector<HTMLElement>('[data-dna-motor]') ?? null;
  const dnaStatusEl = dnaPanel?.querySelector<HTMLElement>('[data-dna-status]') ?? null;
  const dnaRotEl = dnaPanel?.querySelector<HTMLElement>('[data-dna-rot]') ?? null;
  const dnaTargetEl = dnaPanel?.querySelector<HTMLElement>('[data-dna-target]') ?? null;
  const dnaBpEl = dnaPanel?.querySelector<HTMLElement>('[data-dna-bp]') ?? null;
  const dnaRecordEl = dnaPanel?.querySelector<HTMLElement>('[data-dna-record]') ?? null;
  const dnaEnterLink = dnaPanel?.querySelector<HTMLAnchorElement>('[data-dna-enter]') ?? null;
  const dnaSrLabel = dnaPanel?.querySelector<HTMLElement>('[data-dna-sr-label]') ?? null;
  const dnaVisualLabel = dnaPanel?.querySelector<HTMLElement>('[data-dna-visual-label]') ?? null;
  const dnaEnvEl = dnaPanel?.querySelector<HTMLElement>('[data-dna-env]') ?? null;
  const dnaPrevBtn = dnaPanel?.querySelector<HTMLButtonElement>('[data-dna-prev]') ?? null;
  const dnaNextBtn = dnaPanel?.querySelector<HTMLButtonElement>('[data-dna-next]') ?? null;
  const dnaPillBtns = Array.from(dnaPanel?.querySelectorAll<HTMLButtonElement>('[data-dna-pill]') ?? []);
  const dnaDecryptOverlay = document.getElementById('v-dna-decrypt-overlay');
  const dnaDecryptStageEl = dnaDecryptOverlay?.querySelector<HTMLElement>('[data-dna-decrypt-stage]') ?? null;
  const dnaDecryptLogEl = dnaDecryptOverlay?.querySelector<HTMLElement>('[data-dna-decrypt-log]') ?? null;
  const dnaCancelBtn = dnaDecryptOverlay?.querySelector<HTMLButtonElement>('[data-dna-cancel]') ?? null;

  let lastDnaLabel = '';
  let lastDnaTelemetryAt = 0;
  let dnaDragActive = false;
  let dnaDragStartX = 0;
  let dnaLastDragX = 0;
  let dnaDragDistance = 0;
  let dnaTransitionActive = false;
  let dnaTransitionTl: gsap.core.Timeline | null = null;
  const dnaCamFly = { mix: 0, x: 0, y: -29, z: 4, lookX: 0, lookY: -29, lookZ: -2 };
  const dnaTargetVec = new Vector3();

  const syncDnaTelemetryUi = (force = false) => {
    if (!dnaNavRig || !dnaPanel) return;
    const now = performance.now();
    if (!force && now - lastDnaTelemetryAt < 75) return;
    lastDnaTelemetryAt = now;

    const snap = dnaNavRig.getTelemetry();
    if (dnaMotorEl) dnaMotorEl.textContent = snap.motorId;
    if (dnaStatusEl) dnaStatusEl.textContent = snap.status;
    if (dnaRotEl) dnaRotEl.textContent = snap.rotationDeg;
    if (dnaTargetEl) dnaTargetEl.textContent = snap.targetAlignmentDeg;
    if (dnaBpEl) dnaBpEl.textContent = snap.basePair;
    if (dnaRecordEl) dnaRecordEl.textContent = snap.recordId;
    if (dnaEnvEl) dnaEnvEl.textContent = `${snap.envName} →`;
    if (dnaEnterLink) {
      dnaEnterLink.href = snap.href;
      dnaEnterLink.setAttribute('aria-label', `${snap.label} — ${snap.envName}`);
    }
    if (dnaSrLabel) dnaSrLabel.textContent = `${snap.label} — ${snap.envName}`;

    if (snap.label !== lastDnaLabel) {
      lastDnaLabel = snap.label;
      dnaScramble.decode(dnaVisualLabel, snap.label, { reducedMotion: motionQuery.matches });
    }

    for (const pill of dnaPillBtns) {
      const selected = Number(pill.dataset.dnaPill) === snap.activeIndex;
      pill.classList.toggle('is-active', selected);
      pill.setAttribute('aria-pressed', String(selected));
    }
  };

  const abortDnaTransition = () => {
    const wasActive = dnaTransitionActive || Boolean(dnaTransitionTl);
    if (dnaTransitionTl) {
      dnaTransitionTl.kill();
      dnaTransitionTl = null;
    }
    dnaTransitionActive = false;
    if (dnaDecryptOverlay) dnaDecryptOverlay.hidden = true;
    if (dnaDecryptLogEl) dnaDecryptLogEl.textContent = '';
    if (dnaNavRig) {
      dnaNavRig.setDimOthers(null, 0);
      dnaNavRig.setModuleStatusOverride(null);
      dnaNavRig.clearModuleHover();
      const total = dnaNavRig.getModuleCount();
      for (let i = 0; i < total; i += 1) {
        dnaNavRig.setDecryptionProgress(i, 0);
      }
    }
    if (dnaCamFly.mix > 0.001) {
      gsap.to(dnaCamFly, { mix: 0, duration: 0.35, ease: 'power2.out', overwrite: true });
    }
    if (wasActive) syncDnaTelemetryUi(true);
  };

  const launchDnaFlythrough = (modIdx: number) => {
    const cfg = dnaNavRig?.getModuleByIndex(modIdx);
    if (!dnaNavRig || !cfg?.href) return;
    if (motionQuery.matches) {
      window.location.assign(cfg.href);
      return;
    }

    abortDnaTransition();
    dnaTransitionActive = true;
    const lines: string[] = [];
    const pushStage = (stageLabel: string, nextLines: string[]) => {
      if (!dnaTransitionActive) return;
      if (dnaDecryptStageEl) dnaDecryptStageEl.textContent = stageLabel;
      lines.push(...nextLines);
      if (dnaDecryptLogEl) dnaDecryptLogEl.textContent = lines.join('\n');
      syncDnaTelemetryUi(true);
    };

    if (dnaDecryptOverlay) dnaDecryptOverlay.hidden = false;

    const tl = gsap.timeline();
    dnaTransitionTl = tl;

    // STAGE 01: REQUEST RECEIVED
    tl.call(() => {
      dnaNavRig?.setModuleStatusOverride('ALIGNING');
      dnaNavRig?.setDimOthers(modIdx, 1.0);
      dnaNavRig?.triggerModuleHover(modIdx);
      pushStage('STAGE_01 // REQUEST RECEIVED', [`> module.request(${cfg.label})`]);
    }, [], 0);

    // STAGE 02: AXIS ALIGNMENT
    tl.call(() => {
      dnaNavRig?.alignModuleForEntry(modIdx);
      pushStage('STAGE_02 // AXIS ALIGNMENT', [
        '> neural.connection.establish()',
        '> motor.axis.align()',
      ]);
    }, [], 0.18);

    // STAGE 03: DECRYPTION
    tl.call(() => {
      dnaNavRig?.setModuleStatusOverride('DECRYPTING');
      dnaScramble.decode(dnaVisualLabel, cfg.label, { reducedMotion: false });
      pushStage('STAGE_03 // DECRYPTION', [
        '> rotation.lock()',
        '> archive.decrypt()',
      ]);
    }, [], 0.42);

    // STAGE 04: MATERIAL TRANSFORMATION
    tl.call(() => {
      dnaNavRig?.setDecryptionProgress(modIdx, 1.0);
      dnaNavRig?.setModuleStatusOverride('GRANTED');
      pushStage('STAGE_04 // MATERIAL TRANSFORMATION', ['> access.granted = true']);
    }, [], 0.78);

    // STAGE 05: ENVIRONMENTAL TRANSITION (camera dives through the unlocked glass panel)
    tl.call(() => {
      if (!dnaTransitionActive || !dnaNavRig) return;
      dnaNavRig.getWorldTargetForModule(modIdx, dnaTargetVec);
      dnaCamFly.x = dnaTargetVec.x;
      dnaCamFly.y = dnaTargetVec.y;
      dnaCamFly.z = dnaTargetVec.z + 0.55;
      dnaCamFly.lookX = dnaTargetVec.x;
      dnaCamFly.lookY = dnaTargetVec.y;
      dnaCamFly.lookZ = dnaTargetVec.z - 2.2;
      if (dnaDecryptStageEl) dnaDecryptStageEl.textContent = 'STAGE_05 // ENVIRONMENTAL TRANSITION';
    }, [], 1.0);
    tl.to(dnaCamFly, { mix: 1, duration: 0.55, ease: 'power3.inOut' }, 1.0);

    // STAGE 06: CONTENT RECONSTRUCTION
    tl.call(() => {
      if (!dnaTransitionActive || scope.signal.aborted) return;
      if (dnaDecryptStageEl) dnaDecryptStageEl.textContent = 'STAGE_06 // CONTENT RECONSTRUCTION';
      window.location.assign(cfg.href);
    }, [], 1.58);
  };

  if (dnaCancelBtn) {
    scope.on(dnaCancelBtn, 'click', () => abortDnaTransition());
  }
  scope.on(window, 'keydown', (e) => {
    if (e.key === 'Escape' && dnaTransitionActive) {
      e.preventDefault();
      abortDnaTransition();
    }
  });
  scope.cleanup(() => {
    dnaTransitionTl?.kill();
    dnaTransitionTl = null;
    dnaScramble.cancel();
  });

  if (dnaEnterLink) {
    scope.on(dnaEnterLink, 'click', (e) => {
      if (!dnaNavRig || motionQuery.matches) return;
      e.preventDefault();
      launchDnaFlythrough(dnaNavRig.getTelemetry().activeIndex);
    });
  }

  if (dnaPrevBtn) {
    scope.on(dnaPrevBtn, 'click', () => {
      if (dnaTransitionActive) abortDnaTransition();
      dnaNavRig?.spinBySteps(-1);
      syncDnaTelemetryUi(true);
    });
  }
  if (dnaNextBtn) {
    scope.on(dnaNextBtn, 'click', () => {
      if (dnaTransitionActive) abortDnaTransition();
      dnaNavRig?.spinBySteps(1);
      syncDnaTelemetryUi(true);
    });
  }
  for (const pill of dnaPillBtns) {
    scope.on(pill, 'click', () => {
      if (dnaTransitionActive) abortDnaTransition();
      const idx = Number(pill.dataset.dnaPill ?? 0);
      dnaNavRig?.focusModule(idx);
      dnaNavRig?.triggerModuleHover(idx);
      syncDnaTelemetryUi(true);
      const cfg = dnaNavRig?.getModuleByIndex(idx);
      if (cfg) {
        dnaScramble.decode(dnaVisualLabel, cfg.label, { reducedMotion: motionQuery.matches });
      }
    });
  }
  if (dnaPanel) {
    scope.on(dnaPanel, 'keydown', (e) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (dnaTransitionActive) abortDnaTransition();
        dnaNavRig?.spinBySteps(-1);
        syncDnaTelemetryUi(true);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (dnaTransitionActive) abortDnaTransition();
        dnaNavRig?.spinBySteps(1);
        syncDnaTelemetryUi(true);
      } else if (e.key === 'Enter' && e.target === dnaPanel && dnaNavRig) {
        e.preventDefault();
        launchDnaFlythrough(dnaNavRig.getTelemetry().activeIndex);
      }
    });
  }

  const onPointerMove = (e: PointerEvent) => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    targetPtrX = MathUtils.clamp(e.clientX / w, 0, 1);
    targetPtrY = MathUtils.clamp(e.clientY / h, 0, 1);
    pointerNdc.set(targetPtrX * 2 - 1, -(targetPtrY * 2 - 1));
    targetInteract = 1;
    updateTelemetryCoords(targetPtrX, targetPtrY, scrollProgress);

    if (dnaDragActive && dnaNavRig) {
      const dx = e.clientX - dnaLastDragX;
      dnaLastDragX = e.clientX;
      dnaDragDistance += Math.abs(e.clientX - dnaDragStartX);
      dnaDragStartX = e.clientX;
      dnaNavRig.onDragDelta(dx);
      syncDnaTelemetryUi(true);
    }

    const moveDist = Math.hypot(targetPtrX - lastSparkX, targetPtrY - lastSparkY);
    if (moveDist > 0.025) spawnSpark(targetPtrX, targetPtrY);

    const targetEl = e.target as HTMLElement | null;
    const overInteractiveDom = Boolean(targetEl?.closest('a, button, input, dialog, #venom-elevator-hud, #site-header, #v-dna-telemetry'));

    let hitModIdx = -1;
    if (camera && dnaNavRig && camera.position.y < -14 && camera.position.y > -46) {
      hitModIdx = dnaNavRig.raycastPointer(raycaster, pointerNdc, camera);
      if (hitModIdx >= 0 && !overInteractiveDom) {
        dnaNavRig.triggerModuleHover(hitModIdx);
      } else {
        dnaNavRig.clearModuleHover();
      }
    } else {
      dnaNavRig?.clearModuleHover();
    }

    if (camera && artworkMeshes.length) {
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(artworkMeshes, false);
      hoveredMesh = hits.length > 0 ? (hits[0].object as Mesh) : null;
      for (const b of artworkPlanes) {
        b.hoverTarget = b.mesh === hoveredMesh ? 1 : 0;
      }
    }

    document.body.style.cursor = (hoveredMesh || hitModIdx >= 0) && !overInteractiveDom ? 'pointer' : '';
  };

  scope.on(window, 'pointermove', onPointerMove, { passive: true });
  scope.on(window, 'pointerdown', (e) => {
    onPointerMove(e);
    const targetEl = e.target as HTMLElement | null;
    const overDom = Boolean(targetEl?.closest('a, button, input, dialog, #venom-elevator-hud, #site-header, #venom-home-terminal, #v-dna-telemetry'));
    if (!overDom && camera && dnaNavRig && camera.position.y < -15 && camera.position.y > -44) {
      dnaDragActive = true;
      dnaDragStartX = e.clientX;
      dnaLastDragX = e.clientX;
      dnaDragDistance = 0;
    }
  }, { passive: true });
  scope.on(window, 'pointerup', () => {
    if (dnaDragActive) {
      dnaDragActive = false;
      dnaNavRig?.onDragEnd();
    }
  }, { passive: true });
  scope.on(window, 'pointercancel', () => {
    if (dnaDragActive) {
      dnaDragActive = false;
      dnaNavRig?.onDragEnd();
    }
  }, { passive: true });
  scope.on(window, 'pointerleave', () => {
    targetInteract = 0.28;
    hoveredMesh = null;
    for (const b of artworkPlanes) b.hoverTarget = 0;
    dnaNavRig?.clearModuleHover();
    if (dnaDragActive) {
      dnaDragActive = false;
      dnaNavRig?.onDragEnd();
    }
    document.body.style.cursor = '';
  }, { passive: true });

  scope.on(window, 'click', (e) => {
    if (!camera || e.defaultPrevented || dnaDragDistance > 12) return;
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest('a, button, input, dialog, #venom-elevator-hud, #site-header, #venom-home-terminal, #v-dna-telemetry')) return;
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    pointerNdc.set((e.clientX / w) * 2 - 1, -((e.clientY / h) * 2 - 1));
    if (dnaNavRig && camera.position.y < -14 && camera.position.y > -46) {
      const modIdx = dnaNavRig.raycastPointer(raycaster, pointerNdc, camera);
      const modCfg = modIdx >= 0 ? dnaNavRig.getModuleByIndex(modIdx) : undefined;
      if (modCfg?.href) {
        const isTouch = window.matchMedia('(hover: none)').matches;
        if (isTouch && dnaNavRig.getTelemetry().hoveredIndex !== modIdx) {
          dnaNavRig.focusModule(modIdx);
          dnaNavRig.triggerModuleHover(modIdx);
          syncDnaTelemetryUi(true);
          dnaScramble.decode(dnaVisualLabel, modCfg.label, { reducedMotion: motionQuery.matches });
        } else {
          launchDnaFlythrough(modIdx);
        }
        return;
      }
    }
    if (!artworkMeshes.length) return;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(artworkMeshes, false);
    const href = hits[0]?.object?.userData?.href as string | undefined;
    if (href) {
      window.location.href = href;
    }
  });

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

    const floor00 = document.getElementById('floor-00');
    if (floor00) {
      gsap.to('.v-entry-inner', {
        opacity: 0, ease: 'none',
        scrollTrigger: { trigger: floor00, start: 'top top', end: '32% top', scrub: true },
      });
    }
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
        gsap.fromTo(el, { yPercent: 12, rotationX: 4, rotationY: -3, transformPerspective: 1100 }, {
          yPercent: -12,
          rotationX: -3,
          rotationY: 3,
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
        gsap.fromTo(el, { yPercent: 14 }, {
          yPercent: -14,
          ease: 'none',
          scrollTrigger: { trigger: el.closest('[data-floor-index]') || el, start: 'top bottom', end: 'bottom top', scrub: true },
        });
      });
    });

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
  }, shaft);

  smoothMorph = computeDomMorphTarget();
  syncFallbackScroll();
  scope.timeout(() => ScrollTrigger.refresh(), 120);

  // ── 5. Master Continuous 3D Flythrough Frame Loop ────────────────────────
  const doorIntroEl = document.getElementById('venom-door-intro');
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
    const morphDt = Math.min(0.2, Math.max(0.001, deltaMs * 0.001));
    elapsed += dt;

    const dy = window.scrollY - lastScrollY;
    lastScrollY = window.scrollY;
    const targetVel = MathUtils.clamp(dy / Math.max(dt * 1200, 1), -2.2, 2.2);
    const damp = 1 - Math.exp(-6.5 * dt);
    const morphDamp = 1 - Math.exp(-10.5 * morphDt);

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

    const doorPlaying = doorIntroEl?.dataset.doorPlaying === '1';
    if (renderer && scene && camera && !doorPlaying) {
      const kf = sampleWorldCamera(smoothMorph);
      const isPortrait = camera.aspect < 0.85;
      const portraitPullback = isPortrait ? (0.85 - camera.aspect) * 3.8 : 0;
      const xScale = isPortrait ? 0.42 : 1.0;
      const l00PortraitOffset = isPortrait ? -0.78 * (1 - MathUtils.smoothstep(smoothMorph, 0, 0.7)) : 0;

      const targetFov = 44 + Math.min(7.0, Math.abs(smoothVelocity) * 3.0);
      if (Math.abs(camera.fov - targetFov) > 0.02) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }

      const camPosX = kf.camX * xScale + (smoothPtrX - 0.5) * 1.1 * smoothInteract;
      const camPosY = kf.camY + l00PortraitOffset - (smoothPtrY - 0.5) * 0.65 * smoothInteract;
      const camPosZ = kf.camZ + portraitPullback + frameDnaAxis(camera, window.innerWidth, smoothMorph);
      const flyMix = dnaCamFly.mix;
      if (flyMix > 0.001) {
        camera.position.set(
          MathUtils.lerp(camPosX, dnaCamFly.x, flyMix),
          MathUtils.lerp(camPosY, dnaCamFly.y, flyMix),
          MathUtils.lerp(camPosZ, dnaCamFly.z, flyMix),
        );
        camera.lookAt(
          MathUtils.lerp(kf.lookX * xScale, dnaCamFly.lookX, flyMix),
          MathUtils.lerp(kf.lookY + l00PortraitOffset, dnaCamFly.lookY, flyMix),
          MathUtils.lerp(kf.lookZ, dnaCamFly.lookZ, flyMix),
        );
      } else {
        camera.position.set(camPosX, camPosY, camPosZ);
        camera.lookAt(kf.lookX * xScale, kf.lookY + l00PortraitOffset, kf.lookZ);
      }
      camera.rotation.z += -(smoothPtrX - 0.5) * 0.045 * smoothInteract * (1 - flyMix);

      if (stage) {
        stage.dataset.cameraY = camPosY.toFixed(2);
      }

      // Studio lighting tracks the descending camera continuously
      if (keyLight && emeraldBack && rimLight && dynamicAccentLight) {
        keyLight.position.set(3.4, camPosY + 4.4, 4.2);
        emeraldBack.position.set(-3.6, camPosY - 2.5, 3.0);
        rimLight.position.set(
          -3.0 + (smoothPtrX - 0.5) * 2.6 * smoothInteract,
          camPosY + 2.0 - (smoothPtrY - 0.5) * 1.8 * smoothInteract,
          2.8,
        );
        dynamicAccentLight.position.set(0.8, camPosY - 2.2, 3.8);

        const sOxblood = MathUtils.smoothstep(smoothMorph, 2.35, 3.0) * (1 - MathUtils.smoothstep(smoothMorph, 3.2, 3.85));
        const sGold = MathUtils.smoothstep(smoothMorph, 3.4, 4.1);
        dynamicAccentLight.color.setHex(0x45d6a0);
        if (sOxblood > 0.05) dynamicAccentLight.color.lerp({ r: 0.72, g: 0.24, b: 0.31 } as never, sOxblood);
        if (sGold > 0.05) dynamicAccentLight.color.lerp({ r: 0.85, g: 0.71, b: 0.45 } as never, sGold);
      }

      if (liquidBgMat) {
        liquidBgMat.uniforms.uTime.value = elapsed;
        liquidBgMat.uniforms.uMorph.value = smoothMorph;
        liquidBgMat.uniforms.uVelocity.value = smoothVelocity;
        liquidBgMat.uniforms.uPointer.value.set(smoothPtrX, smoothPtrY);
        liquidBgMat.uniforms.uInteract.value = smoothInteract;
      }
      if (horizonMat) {
        horizonMat.uniforms.uTime.value = elapsed;
        horizonMat.uniforms.uVelocity.value = smoothVelocity;
      }
      if (poolMat) {
        poolMat.uniforms.uTime.value = elapsed;
        poolMat.uniforms.uPointer.value.set(smoothPtrX, smoothPtrY);
        poolMat.uniforms.uInteract.value = smoothInteract;
      }

      const settled = entrance?.update(dt, elapsed, smoothMorph, (smoothPtrX-.5)*smoothInteract,
        (smoothPtrY-.5)*smoothInteract, renderer.domElement.height);
      if (settled && stage && !stage.dataset.sealReady) stage.dataset.sealReady = '1';

      if (cellOrganellesGroup && camera.position.y < -35 && camera.position.y > -64) {
        cellOrganellesGroup.rotation.z = elapsed * 0.24;
        cellOrganellesGroup.rotation.y = Math.sin(elapsed * 0.35) * 0.24;
      }

      if (knotMesh && knotScannerRingA && knotScannerRingB && camera.position.y < -54 && camera.position.y > -82) {
        knotMesh.rotation.y = elapsed * 0.22;
        knotMesh.rotation.x = Math.sin(elapsed * 0.28) * 0.18;
        knotScannerRingA.rotation.z = elapsed * 0.32;
        knotScannerRingB.rotation.z = -elapsed * 0.24;
      }

      if (sphereOrganismGeo && sphereOrganismBasePos && camera.position.y < -70 && camera.position.y > -100) {
        const pos = sphereOrganismGeo.attributes.position as Float32BufferAttribute;
        const arr = pos.array as Float32Array;
        const ptrPushX = (smoothPtrX - 0.5) * 0.26 * smoothInteract;
        const ptrPushY = (smoothPtrY - 0.5) * 0.22 * smoothInteract;
        const t = elapsed * 1.35;
        for (let i = 0; i < pos.count; i += 1) {
          const bx = sphereOrganismBasePos[i * 3];
          const by = sphereOrganismBasePos[i * 3 + 1];
          const bz = sphereOrganismBasePos[i * 3 + 2];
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
        sphereOrganismGeo.computeVertexNormals();
      }

      if (chamberCrystalGroup && camera.position.y < -90) {
        chamberCrystalGroup.rotation.y = Math.sin(elapsed * 0.42) * 0.38 + (smoothPtrX - 0.5) * 0.32 * smoothInteract;
        chamberCrystalGroup.position.y = -106.2 + Math.sin(elapsed * 1.1) * 0.14;
      }

      // Animate all 3D glass artwork showcase planes
      for (const b of artworkPlanes) {
        b.hoverCurrent += (b.hoverTarget - b.hoverCurrent) * Math.min(1, dt * 8);
        b.mat.uniforms.uTime.value = elapsed;
        b.mat.uniforms.uVelocity.value = smoothVelocity;
        b.mat.uniforms.uHover.value = b.hoverCurrent;

        if (b.isOrbital) {
          const orbitAng = b.orbitAngle + elapsed * 0.12 + (smoothMorph - 4.0) * 0.55;
          const rX = (isPortrait ? 1.2 : 2.55);
          const rZ = (isPortrait ? 1.1 : 2.0);
          b.mesh.position.x = (isPortrait ? 0.12 : 0.35) + Math.cos(orbitAng) * rX;
          b.mesh.position.z = -1.8 + Math.sin(orbitAng) * rZ;
          b.mesh.rotation.y = -orbitAng * 0.25 + (smoothPtrX - 0.5) * 0.15;
        } else {
          b.mesh.position.y = b.baseY + Math.sin(elapsed * 0.9 + b.baseX) * 0.08;
          b.mesh.rotation.y = b.baseRotY + (smoothPtrX - 0.5) * 0.12 * smoothInteract;
        }
      }

      // Update pointer light-trail spark pool
      if (sparkGeo) {
        let dirty = false;
        for (let i = 0; i < SPARK_COUNT; i += 1) {
          if (sparkLife[i] > 0) {
            dirty = true;
            sparkLife[i] = Math.max(0, sparkLife[i] - dt * 2.2);
            if (sparkLife[i] <= 0) {
              sparkPositions[i * 3 + 1] = 9999;
            } else {
              sparkPositions[i * 3] += sparkVel[i * 3] * dt;
              sparkPositions[i * 3 + 1] += sparkVel[i * 3 + 1] * dt;
            }
          }
        }
        if (dirty) {
          (sparkGeo.attributes.position as Float32BufferAttribute).needsUpdate = true;
        }
      }

      if (dnaNavRig) {
        const dnaInView = camera.position.y < -6 && camera.position.y > -56;
        dnaNavRig.rootGroup.visible = dnaInView;
        if (dnaInView) {
          dnaNavRig.update(dt, elapsed, smoothMorph, camera.position);
          syncDnaTelemetryUi(false);
        }
      }

      if (botanicalOceanic) {
        botanicalOceanic.update(elapsed, camera.position.y, smoothPtrX, smoothPtrY);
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
      document.documentElement.classList.remove('v-world-3d');
      shaft.style.setProperty('--v-scroll-skew', '0deg');
      if (canvas) canvas.classList.remove('is-ready');
      glitchOverlay?.classList.remove('is-pulsing');
    }
  });

  scope.cleanup(() => {
    dnaScramble.destroy();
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
