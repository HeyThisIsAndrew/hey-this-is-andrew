import {
  BufferAttribute,
  ACESFilmicToneMapping,
  AdditiveBlending,
  AmbientLight,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DirectionalLight,
  EquirectangularReflectionMapping,
  Float32BufferAttribute,
  FogExp2,
  Group,
  HemisphereLight,
  MathUtils,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Object3D,
  Points,
  PointsMaterial,
  Raycaster,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  TorusGeometry,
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
import { createOpeningOrganism, type OpeningOrganism } from './world/opening-organism';
import { createParticleFx, type ParticleFx } from './world/particle-fx';
import { SPINE_BOTTOM_Y } from './world/spine-tree';
import {
  createBotanicalOceanicLayers,
  type BotanicalOceanicController,
} from './world/botanical-oceanic';
import { createEvolutionStream, type EvolutionStream } from './world/evolution-stream.ts';
import { createSpineTree, type SpineTree } from './world/spine-tree.ts';
import { createOceanLife, type OceanLife } from './world/ocean-life.ts';
import { createSpace, type SpaceChapter } from './world/space.ts';
import { createMountain, HUSKY_WORLD as HK, mountainSurfaceY, SUMMIT_WORLD as SM, type MountainChapter } from './world/mountain.ts';
import { createWaterCrossing, type WaterCrossing, type WaterPostState } from './world/water-crossing.ts';
import { createGlassCards, type CardSpec, type GlassCard, type GlassCardSystem } from './world/glass-cards.ts';
import { createCinematicPost, type CinematicPost } from './world/cinematic-post.ts';
import { TextScrambleDecoder } from './world/text-scramble';
import {
  createLiquidOrganism,
  createMobius,
  createSingularity,
  PALETTE,
  setPointPixels,
  studioChrome,
  type Sculpture,
} from './world/sculptures';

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

  vec3 carbon = vec3(0.0314, 0.0431, 0.0353);       // #080B09
  vec3 blackEmerald = vec3(0.0275, 0.1098, 0.0824); // #071C15
  vec3 impEmerald = vec3(0.0275, 0.3608, 0.2588);   // #075C42
  vec3 venomEmerald = vec3(0.0, 0.5608, 0.3961);    // #008F65
  vec3 biolum = vec3(0.0, 0.851, 0.5647);       // #00D990
  vec3 cyan = vec3(0.0, 0.9608, 1.0);          // #00F5FF (shader-only)
  vec3 oxblood = vec3(0.3961, 0.1686, 0.2078);      // #652B35
  vec3 ivory = vec3(0.898, 0.8824, 0.8392);         // #E5E1D6

  // Per-floor weights (L-01 .. L-05) so every chamber has its own air.
  float w1 = clamp(1.0 - abs(uMorph - 1.0), 0.0, 1.0);
  float w2 = clamp(1.0 - abs(uMorph - 2.0), 0.0, 1.0);
  float w3 = clamp(1.0 - abs(uMorph - 3.0), 0.0, 1.0);
  float w4 = clamp(1.0 - abs(uMorph - 4.0), 0.0, 1.0);
  float w5 = clamp(uMorph - 4.0, 0.0, 1.0);

  vec3 deep = carbon;
  deep = mix(deep, vec3(0.022, 0.07, 0.054), w1);
  deep = mix(deep, vec3(0.02, 0.078, 0.058), w2);
  deep = mix(deep, vec3(0.03, 0.034, 0.033), w3);
  deep = mix(deep, vec3(0.012, 0.058, 0.066), w4);
  deep = mix(deep, vec3(0.012, 0.022, 0.019), w5);

  // Ultra-deep volumetric nebula wisps.
  float wisps = smoothstep(0.38, 0.95, f) * smoothstep(0.25, 0.9, r.y);
  vec3 col = mix(carbon * 0.82, deep, smoothstep(0.18, 0.8, f));
  col += impEmerald * wisps * 0.16;
  col += venomEmerald * caustic * 0.09;
  col += biolum * pow(caustic, 3.2) * 0.07 * (1.0 - w3 * 0.7);
  col += cyan * max(0.0, causticHi - caustic) * 0.16;
  col += oxblood * max(0.0, causticLo - caustic) * 0.2;

  // L-03: brutalist shadow with a low Oxblood hearth glowing up from below.
  float hearth = exp(-2.6 * length((vUv - vec2(0.68, -0.08)) * vec2(1.15, 2.1)));
  col += oxblood * hearth * 0.34 * w3;
  col += ivory * pow(hearth, 3.0) * 0.03 * w3;

  // L-04: abyssal caustic god-rays fanning down from the surface overhead.
  float ray = pow(0.5 + 0.5 * sin(p.x * 7.0 + p.y * 1.4 + fbm(vec2(p.x * 3.0, uTime * 0.12)) * 5.0), 7.0);
  ray *= smoothstep(-0.7, 0.55, p.y) * (0.6 + 0.4 * caustic);
  col += mix(biolum, cyan, 0.55) * ray * 0.07 * w4;
  col += cyan * pow(caustic, 2.0) * 0.05 * w4;

  // L-05: obsidian chamber with a faint gravitational swirl above centre.
  vec2 sv = (vUv - vec2(0.5, 0.7)) * vec2(aspect, 1.0);
  float sr = length(sv);
  float swirl = pow(0.5 + 0.5 * sin(atan(sv.y, sv.x) * 3.0 + log(sr + 0.02) * 6.0 - uTime * 0.35), 6.0);
  col += venomEmerald * swirl * exp(-sr * 3.2) * 0.07 * w5;
  col *= 1.0 - 0.35 * exp(-sr * 9.0) * w5;

  // Atmospheric pointer glow near upper edge / cursor
  col += impEmerald * 0.1 * uInteract * exp(-dist * dist * 2.2);

  float vignette = smoothstep(1.42, 0.22, length(p * vec2(0.84, 0.96)));
  col = mix(carbon * 0.7, col, 0.28 + 0.72 * vignette);

  // Soft grazing light at the upper corners, with a dark centre for the seal.
  vec2 uv = vUv;
  float left = exp(-5.0*length((uv-vec2(.04,1.06))*vec2(1.,1.18)));
  float right = exp(-5.5*length((uv-vec2(.95,1.03))*vec2(1.,1.2)));
  vec3 chamber = vec3(.025,.038,.046) + vec3(.056,.18,.145)*(left+right)*(.65+f);
  chamber += vec3(.006,.033,.022)*f + (hash(floor(gl_FragCoord.xy))-.5)*.012;
  col = mix(chamber,col,smoothstep(.42,1.4,uMorph));
  // Film grain + triangular dither: removes 8-bit banding on dark panels.
  vec2 gp = gl_FragCoord.xy + fract(uTime * 7.31) * vec2(97.0, 57.0);
  float dither = hash(gp) + hash(gp + 17.3) - 1.0;
  col += dither * (1.4 / 255.0) + (hash(gp * 0.5) - 0.5) * 0.008;
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

// ── Horizon Plunge Threshold Membrane Shader ───────────────────────────────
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
uniform vec2 uCenter;

float strip(float x, float w) { return exp(-x * x / (w * w)); }

void main() {
  vec2 centered = vUv - 0.5;
  vec2 rel = vWorldPos.xz - uCenter;
  float d = length(rel);

  // Slow concentric ripples spreading out from beneath the singularity.
  float ring = sin(d * 5.2 - uTime * 1.4) * exp(-d * 0.32);
  float cross = sin(vWorldPos.x * 2.3 + uTime * 0.9) * cos(vWorldPos.z * 1.9 - uTime * 0.7);
  float ripple = ring * 0.7 + cross * 0.3;

  vec3 carbon = vec3(0.0314, 0.0431, 0.0353);       // #080B09
  vec3 obsidian = vec3(0.012, 0.02, 0.017);
  vec3 blackEmerald = vec3(0.0275, 0.1098, 0.0824); // #071C15
  vec3 biolum = vec3(0.0, 0.851, 0.5647);       // #00D990
  vec3 pearl = vec3(0.898, 0.8824, 0.8392); // Laboratory Ivory

  // Mirror of the vortex: a vertical smear of light toward the viewer,
  // broken up by the ripples like a reflection on wet concrete.
  float wob = ripple * 0.22;
  float smear = strip(rel.x + wob, 0.55 + 0.05 * d) * exp(-max(rel.y, 0.0) * 0.09) * smoothstep(-3.0, 0.5, rel.y);
  float glint = pow(max(0.0, 0.5 + 0.5 * ripple), 10.0);
  float halo = strip(d - 2.4 - wob, 0.25) * 0.5;

  vec3 col = mix(obsidian, blackEmerald, exp(-d * 0.2) * 0.7);
  col += biolum * smear * (0.22 + 0.4 * glint);
  col += pearl * smear * glint * 0.18;
  col += biolum * halo * (0.25 + 0.5 * glint);
  col += pearl * exp(-d * 0.6) * glint * 0.1;
  col += biolum * 0.05 * uInteract * exp(-length(centered - (uPointer - 0.5)) * 4.0);

  float edgeFade = 1.0 - smoothstep(0.3, 0.5, length(centered));
  gl_FragColor = vec4(mix(carbon, col, edgeFade), edgeFade * 0.96);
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

  ctx.fillStyle = '#080B09';
  ctx.fillRect(0, 0, 256, 128);

  const horizon = ctx.createLinearGradient(0, 42, 0, 96);
  horizon.addColorStop(0, 'rgba(7, 28, 21, 0)');
  horizon.addColorStop(0.5, 'rgba(7, 28, 21, 0.92)');
  horizon.addColorStop(1, 'rgba(8, 11, 9, 0)');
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
    g.addColorStop(1, 'rgba(8, 11, 9, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  paintSoftbox(128, 18, 86, 14, 0, 'rgba(229, 225, 214, 0.95)', 'rgba(229, 225, 214, 0.28)');
  paintSoftbox(52, 46, 54, 15, -0.28, 'rgba(0, 217, 144, 0.92)', 'rgba(0, 217, 144, 0.24)');
  paintSoftbox(204, 78, 60, 16, 0.24, 'rgba(0, 143, 101, 0.88)', 'rgba(7, 92, 66, 0.28)');
  paintSoftbox(224, 34, 34, 10, -0.18, 'rgba(229, 225, 214, 0.72)', 'rgba(229, 225, 214, 0.16)');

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
  cards?: { experiments: CardSpec[]; notes: CardSpec[]; theories: CardSpec[]; specimens: CardSpec[] };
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

// Unified continuous vertical world coordinate spline (y = 0 -> y = -112).
// Doc 2 §4 order: V (0) → trefoil (-8) → cell (-17) → DNA (-22..-36, L-01)
// → spine (-37..-57, L-02) → tree (-57..-76, L-03) → water surface (-79.6)
// → ocean (L-04) → Möbius (-95) → singularity (L-05).
const WORLD_KEYFRAMES: WorldKeyframe[] = [
  // v4 State 01: the opening organism, a living planet. The camera circles
  // in close, passes through its outer shells, then follows the unravelling
  // helix down into the DNA.
  { pos: 0.0, camX: 0.0, camY: 0.15, camZ: 5.6, lookX: 0.0, lookY: 0.0, lookZ: 0.0 },
  { pos: 0.12, camX: 1.9, camY: 0.55, camZ: 3.7, lookX: 0.0, lookY: 0.0, lookZ: 0.0 },
  { pos: 0.24, camX: 1.0, camY: -0.7, camZ: 2.3, lookX: 0.0, lookY: -0.8, lookZ: 0.0 },
  { pos: 0.36, camX: 0.7, camY: -2.6, camZ: 3.6, lookX: 0.0, lookY: -4.6, lookZ: -0.5 },
  // State 02: travelling down the helix into the DNA.
  { pos: 0.52, camX: 0.4, camY: -14.6, camZ: 3.9, lookX: 0.0, lookY: -16.8, lookZ: -1.2 },
  // State 04: the helix is released; pass the first glass plate, then reveal the axis.
  { pos: 0.76, camX: -0.42, camY: -25.6, camZ: 4.8, lookX: 0, lookY: -26.4, lookZ: 1.1 },
  { pos: 1.0, camX: 0.0, camY: -29.0, camZ: 6.4, lookX: 0.0, lookY: -29.0, lookZ: -1.5 },
  // State 05: the spinal column.
  { pos: 1.55, camX: -0.5, camY: -40.0, camZ: 6.6, lookX: 0.0, lookY: -41.0, lookZ: -1.6 },
  { pos: 2.0, camX: -0.9, camY: -49.0, camZ: 6.8, lookX: 0.0, lookY: -50.0, lookZ: -1.4 },
  // State 06: through the canopy, then the whole trunk.
  { pos: 2.5, camX: -0.4, camY: -57.8, camZ: 8.2, lookX: 0.0, lookY: -59.2, lookZ: -1.8 },
  { pos: 3.0, camX: 0.6, camY: -65.2, camZ: 10.6, lookX: 0.0, lookY: -63.6, lookZ: -1.8 },
  // v4 mountain (storyboard 01-04): up through the branches, the summit with
  // the husky beneath the aurora, then down the meltwater into the water.
  { pos: 3.12, camX: 1.6, camY: -60.2, camZ: 2.2, lookX: 0.6, lookY: SM.y - 2.5, lookZ: -14.0 },
  { pos: 3.22, camX: HK.x + 1.5, camY: HK.y + 0.75, camZ: HK.z + 2.9, lookX: HK.x - 0.2, lookY: HK.y + 0.9, lookZ: HK.z - 3.0 },
  { pos: 3.32, camX: HK.x + 2.6, camY: HK.y + 1.2, camZ: HK.z + 6.0, lookX: SM.x - 0.5, lookY: SM.y + 3.5, lookZ: SM.z - 6.0 },
  { pos: 3.42, camX: 13.0, camY: -64.0, camZ: -13.0, lookX: 7.0, lookY: -80.0, lookZ: -7.0 },
  // State 06: the meltwater reaches the sea; through the surface.
  { pos: 3.5, camX: 9.5, camY: -77.2, camZ: -6.5, lookX: 4.0, lookY: -80.5, lookZ: -4.0 },
  { pos: 3.6, camX: 5.2, camY: -82.6, camZ: -3.0, lookX: 1.0, lookY: -84.4, lookZ: 0.0 },
  { pos: 4.0, camX: -0.4, camY: -85.0, camZ: 6.9, lookX: 0.0, lookY: -85.5, lookZ: -1.0 },
  // The deep sea thins out past the Möbius band and opens into space.
  { pos: 4.5, camX: 0.2, camY: -94.6, camZ: 6.6, lookX: 0.8, lookY: -95.0, lookZ: -1.8 },
  // State 07: deep space; the astronaut, the UFO and the cow.
  { pos: 4.7, camX: 0.0, camY: -98.0, camZ: 6.8, lookX: 0.2, lookY: -98.7, lookZ: -1.2 },
  // State 08: the galaxy aligns into DNA as the visitor reaches the bottom.
  { pos: 4.86, camX: 0.0, camY: -101.8, camZ: 9.0, lookX: 0.0, lookY: -104.6, lookZ: -2.4 },
  { pos: 5.0, camX: 0.0, camY: -104.6, camZ: 9.4, lookX: 0.0, lookY: -104.6, lookZ: -2.4 },
];

// Doc 2 §4 states, keyed by scroll morph (floors 0..5). States 02, 03 and 08
// live in the transit between floors; the HUD reports whichever one is in view.
const MORPH_STATES: { until: number; label: string }[] = [
  // v4: one organism opens, unravels and becomes the DNA. Mountain, space and
  // galaxy states arrive in later phases and will be numbered in then.
  { until: 0.42, label: 'STATE 01 · THE ORGANISM' },
  { until: 1.3, label: 'STATE 02 · THE DNA' },
  { until: 2.3, label: 'STATE 03 · ANATOMICAL STRUCTURE' },
  { until: 3.08, label: 'STATE 04 · BOTANICAL STRUCTURE' },
  { until: 3.47, label: 'STATE 05 · THE MOUNTAIN' },
  { until: 4.55, label: 'STATE 06 · OCEANIC ENVIRONMENT' },
  { until: 4.8, label: 'STATE 07 · DEEP SPACE' },
  { until: Infinity, label: 'STATE 08 · THE GALAXY' },
];
// Camera height where STATE 02 (the DNA) hands over to the spinal column
// (morph 1.3): spine navigation never responds above it.
const NAV_STAGE_TOP = -35.2;
const stateForMorph = (m: number) => MORPH_STATES.find((s) => m < s.until)!.label;

const FLOOR_META = [
  { code: 'L-00', depthNum: 0 },
  { code: 'L-01', depthNum: -100 },
  { code: 'L-02', depthNum: -200 },
  { code: 'L-03', depthNum: -300 },
  { code: 'L-04', depthNum: -400 },
  { code: 'L-05', depthNum: -500 },
];

// Editorial framing: on desktop every hero sculpture breathes on the right
// (typography owns the left column, like frameDnaAxis on L-01); on phones
// it sits on the centre line behind the copy.
const HERO = {
  knot: { x: 1.5, mobileX: 0, y: -8, z: -1.6 },
  cell: { x: 1.55, mobileX: 0, y: -17, z: -1.5 },
  organism: { x: 1.5, mobileX: 0, y: -85, z: -1.8 },
  mobius: { x: 1.5, mobileX: 0, y: -95, z: -1.8 },
  singularity: { x: 0, mobileX: 0, y: -104.6, z: -2.4 },
};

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
  const hudState = hud?.querySelector<HTMLElement>('[data-hud-state]') ?? null;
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
    const rawMorph = computeDomMorphTarget();
    // Snap the counter onto a floor when the visitor is parked at it, and onto
    // -500m at the very bottom, so the readout always agrees with the elevator.
    const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
    const nearest = Math.round(rawMorph);
    const domMorph = atBottom ? 5 : Math.abs(rawMorph - nearest) < 0.06 ? nearest : rawMorph;
    const floorIdx = atBottom ? 5 : floorEls.length ? computeDomFloorIndex() : Math.min(5, Math.round(domMorph));
    const depthMeters = Math.round((domMorph / 5.0) * -500);
    if (hudState) hudState.textContent = stateForMorph(domMorph);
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

  const jumpToFloor = (targetId: string) => {
      const target = document.getElementById(targetId);
      if (!target) return;
      setMobilePanelOpen(false);
      const offset = targetId === 'floor-00' ? -getHeaderHeight() - 120 : -getHeaderHeight() - 6;
      // Lenis also subtracts CSS scroll-margin from element targets. Use the
      // same absolute destination as native scrolling so L-00 clears the header.
      const top = Math.max(0, Math.round(target.getBoundingClientRect().top + window.scrollY + offset));
      if (lenis && !motionQuery.matches && !isMotionPaused) {
        lenis.scrollTo(top, { duration: 1.05, force: true });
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
  };
  for (const btn of stopButtons) {
    scope.on(btn, 'click', () => {
      const targetId = btn.dataset.floorJump;
      if (targetId) jumpToFloor(targetId);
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
  let poolMat: ShaderMaterial | null = null;
  let keyLight: DirectionalLight | null = null;
  let emeraldBack: DirectionalLight | null = null;
  let rimLight: PointLight | null = null;
  let dynamicAccentLight: PointLight | null = null;

  let openingOrganism: OpeningOrganism | null = null;
  let organism: ReturnType<typeof createLiquidOrganism> | null = null;
  let singularity: ReturnType<typeof createSingularity> | null = null;
  let evolution: EvolutionStream | null = null;
  let post: CinematicPost | null = null;
  // Adaptive quality: steps down (bloom → pixel ratio → bypass) only when frames run long.
  let prCap = 2;
  let perfEma = 16;
  let perfSlowFor = 0;
  let perfStep = 0;
  const transitionTint = new Color();
  // Palette grade keys per state (V, DNA, spine, tree, ocean, singularity).
  const SHADOW_KEYS = [0x9747ff, 0x00f5ff, 0x652b35, 0xf34dff, 0x00f5ff, 0x9747ff].map((c) => new Color(c));
  const HI_KEYS = [0xe5e1d6, 0x00f5ff, 0xe5e1d6, 0xf34dff, 0x00f5ff, 0xf34dff].map((c) => new Color(c));
  const gradeShadow = new Color();
  const gradeHi = new Color();
  // Per-floor transition glow: L-00 … L-05 (Venom emerald → biolum → oxblood → cyan → ultraviolet).
  const FLOOR_TINTS = [0x008f65, 0x00f5ff, 0x00d990, 0xf34dff, 0x00f5ff, 0x9747ff].map((hex) => new Color(hex));
  let spineTree: SpineTree | null = null;
  let lastHoverSerial = 0;
  let mountainChapter: MountainChapter | null = null;
  let oceanLife: OceanLife | null = null;
  let spaceChapter: SpaceChapter | null = null;
  let waterCrossing: WaterCrossing | null = null;
  let waterState: WaterPostState | undefined;
  let mobius: Sculpture | null = null;
  let zoneMobius: Group | null = null;
  let zoneOrganism: Group | null = null;
  let zoneSublevel: Group | null = null;
  const sublevelMats: ShaderMaterial[] = [];
  let organismCenterX = HERO.organism.x;

  let dnaNavRig: DnaNavigationController | null = null;
  let botanicalOceanic: BotanicalOceanicController | null = null;

  // Interactive 3D World Showcase Artwork Glass Planes & Spark Trail Pool
  let glassCards: GlassCardSystem | null = null;
  let particleFx: ParticleFx | null = null;
  const fxOrigin = new Vector3();
  let fxLastHalfState = -1;
  let fxSpineAcc = 0;
  let fxTrailAcc = 0;
  const fxDrift = new Vector3(0, 0.12, 0);
  // Hero sculptures that can be selected for an eased camera focus (root → local pick radius).
  const FOCUS_RADIUS = new Map<Object3D, number>();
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
      renderer.setClearColor(0x080b09, 1);

      scene = new Scene();
      scene.fog = new FogExp2(0x080b09, 0.028);
      post = createCinematicPost(renderer, { mobile: isMobile });
      disposables.push({ dispose: () => post?.dispose() });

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
      const hemi = new HemisphereLight(0x00d990, 0x071c15, 1.35);
      const amb = new AmbientLight(0x071c15, 0.72);
      keyLight = new DirectionalLight(0xe5e1d6, 2.2);
      keyLight.position.set(3.4, 4.4, 4.2);
      emeraldBack = new DirectionalLight(0x008f65, 2.3);
      emeraldBack.position.set(-3.6, -2.5, 3.0);
      rimLight = new PointLight(0x00d990, 6.4, 24);
      rimLight.position.set(-3.2, 2.2, 2.8);
      dynamicAccentLight = new PointLight(0x00d990, 4.8, 22);
      dynamicAccentLight.position.set(0.8, -2.2, 3.8);
      scene.add(hemi, amb, keyLight, emeraldBack, rimLight, dynamicAccentLight);


      const bokehTex = createBokehSporeTexture();
      if (bokehTex) disposables.push(bokehTex);

      // Pointer Light-Trail Spark Pool
      {
        sparkGeo = new BufferGeometry();
        sparkGeo.setAttribute('position', new BufferAttribute(sparkPositions, 3));
        for (let i = 0; i < SPARK_COUNT; i += 1) {
          sparkPositions[i * 3 + 1] = 9999;
          sparkLife[i] = 0;
        }
        const sparkMat = new PointsMaterial({
          color: 0x00d990,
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
        // v4 §2: the opening is one organism. The V seal, hero field, trefoil
        // and cell no longer appear here (kept in the codebase for reuse).
        openingOrganism = createOpeningOrganism(isMobile, disposables);
        scene.add(openingOrganism.root);

        // (The old y = -14 horizon plane is gone: the cell membrane is the threshold now.)
      }

      // ════════════════════════════════════════════════════════════════════
      // STATES 05–06 (y = -36 -> -92): the helix condenses into a vertebral
      // spine, which grows into the great tree whose roots become coral.
      // ════════════════════════════════════════════════════════════════════
      spineTree = createSpineTree(isMobile, disposables);
      scene.add(spineTree.root);
      mountainChapter = createMountain(isMobile, disposables);
      scene.add(mountainChapter.root);
      oceanLife = createOceanLife(isMobile, disposables);
      scene.add(oceanLife.root);
      spaceChapter = createSpace(isMobile, disposables);
      scene.add(spaceChapter.root);
      waterCrossing = createWaterCrossing(isMobile, disposables);
      scene.add(waterCrossing.root);

      // ════════════════════════════════════════════════════════════════════
      // State 02 (y = -8): Trefoil · State 03 (y = -17): Artificial Cell
      // State 07 (y = -85): Liquid Organism · State 08 (y = -95): Möbius.
      // ════════════════════════════════════════════════════════════════════
      {


        // Experiment 000: the DNA stream, Growth tree and depth field that tie every floor together.
        evolution = createEvolutionStream(isMobile, disposables);
        scene.add(evolution.root);

        organism = createLiquidOrganism(isMobile, disposables);
        zoneOrganism = organism.root;
        FOCUS_RADIUS.set(organism.root, 1.3);
        scene.add(zoneOrganism);

        mobius = createMobius(isMobile, disposables);
        zoneMobius = mobius.root;
        FOCUS_RADIUS.set(mobius.root, 2.0);
        scene.add(zoneMobius);
      }

      // ════════════════════════════════════════════════════════════════════
      // 3D GLASS CARDS (Doc 2 §5): curved smoked-emerald glass panels orbiting
      // the axis: Experiments round the DNA, Lab Notes round the spine, Venom
      // Theories round the trunk, Specimens round the ocean organism.
      // ════════════════════════════════════════════════════════════════════
      {
        glassCards = createGlassCards(isMobile, disposables);
        scene.add(glassCards.root);
        particleFx = createParticleFx(isMobile, disposables);
        scene.add(particleFx.root);
        const fxForWater = particleFx;
        waterCrossing?.setEmitter((o, opts) => fxForWater.emit(o, opts));
        const c = worldData.cards;
        if (c) {
          glassCards.addRing(c.experiments, {
            axis: { x: 0, mobileX: 0, z: -1.65 },
            radius: 3.3, mobileRadius: 2.0,
            yTop: -34.6, yStep: 2.3, angle0: 0.55, angleStep: 2.09,
            width: 1.72, height: 2.32, morphAnchor: 1.3,
            visibleFrom: -18, visibleTo: -50,
          });
          glassCards.addRing(c.notes, {
            axis: { x: -1.45, mobileX: 0, z: -1.55 },
            radius: 3.45, mobileRadius: 1.55,
            yTop: -44.4, yStep: 2.8, angle0: -0.35, angleStep: 2.2,
            width: 1.66, height: 2.26, morphAnchor: 2.0,
            visibleFrom: -32, visibleTo: -63,
          });
          glassCards.addRing(c.theories, {
            axis: { x: 0, mobileX: 0, z: -1.9 },
            radius: 2.5, mobileRadius: 1.85,
            yTop: -66.3, yStep: 1.9, angle0: 0.4, angleStep: 2.4,
            width: 1.86, height: 2.5, morphAnchor: 3.0,
            visibleFrom: -54, visibleTo: -79,
          });
          glassCards.addRing(c.specimens, {
            axis: { x: HERO.organism.x, mobileX: 0, z: -2.0 },
            radius: 4.35, mobileRadius: 2.35,
            yTop: -83.2, yStep: 1.35, angle0: 0.0, angleStep: (Math.PI * 2) / Math.max(1, c.specimens.length),
            width: 1.32, height: 1.72, morphAnchor: 4.0,
            visibleFrom: -70, visibleTo: -99,
          });
        }
      }

      // ════════════════════════════════════════════════════════════════════
      // ZONE 3 (y = -100 -> -112): Brutalist containment chamber, the
      // Singularity vortex and the rippling wet floor.
      // ════════════════════════════════════════════════════════════════════
      {
        zoneSublevel = new Group();
        scene.add(zoneSublevel);
        const rigMat = studioChrome({
          base: [0.008, 0.014, 0.012],
          band: PALETTE.impEmerald,
          hot: [0.5, 0.58, 0.54],
          warm: PALETTE.ultraviolet,
          rim: [0.05, 0.26, 0.19],
          rimPower: 2.6,
          localScale: 0.35,
          sheen: 0.6,
        });
        const cableMat = studioChrome({
          base: [0.006, 0.01, 0.009],
          band: [0.02, 0.18, 0.13],
          hot: [0.38, 0.44, 0.41],
          warm: PALETTE.ultraviolet,
          rim: [0.03, 0.16, 0.12],
          rimPower: 2.8,
          localScale: 0.3,
          sheen: 0.45,
          opacity: 0.6,
        });
        sublevelMats.push(rigMat, cableMat);
        disposables.push(rigMat, cableMat);

        const cz = HERO.singularity.z;
        const topRingA = new TorusGeometry(3.3, 0.05, 16, 120);
        const topRingB = new TorusGeometry(2.92, 0.032, 12, 120);
        const baseRing = new TorusGeometry(3.6, 0.075, 16, 140);
        const pillarGeo = new CylinderGeometry(0.035, 0.035, 10.2, 8, 1);
        disposables.push(topRingA, topRingB, baseRing, pillarGeo);

        const rA = new Mesh(topRingA, rigMat);
        rA.position.set(0, -100.4, cz);
        rA.rotation.x = Math.PI / 2;
        const rB = new Mesh(topRingB, rigMat);
        rB.position.set(0, -101.1, cz);
        rB.rotation.x = Math.PI / 2;
        const rBase = new Mesh(baseRing, rigMat);
        rBase.position.set(0, -110.9, cz);
        rBase.rotation.x = Math.PI / 2;
        zoneSublevel.add(rA, rB, rBase);

        // Pillars only stand in the back half of the chamber so they frame
        // the vortex instead of slicing through the typography.
        for (let i = 0; i < 6; i += 1) {
          const ang = Math.PI * (1.1 + (0.8 * i) / 5);
          const pMesh = new Mesh(pillarGeo, rigMat);
          pMesh.position.set(Math.cos(ang) * 4.4, -105.6, cz + Math.sin(ang) * 4.4);
          zoneSublevel.add(pMesh);
        }

        // Thin, dark conduits draped from the far walls into the top ring.
        for (let i = 0; i < 10; i += 1) {
          const side = i % 2 === 0 ? 1 : -1;
          const k = Math.floor(i / 2);
          const wallX = side * (6.4 + k * 1.1);
          const wallZ = cz - 5.5 - (k % 3) * 1.2;
          // Land on the back arc of the top ring (radius 3.3).
          const endX = side * Math.min(3.0, 0.9 + k * 0.52);
          const endZ = cz - Math.sqrt(3.3 * 3.3 - endX * endX);
          const cCurve = new CatmullRomCurve3([
            new Vector3(wallX, -97.2 - (k % 3) * 0.6, wallZ),
            new Vector3((wallX + endX) * 0.5, -101.4 - (k % 2) * 0.9, (wallZ + endZ) * 0.5),
            new Vector3(endX, -100.5, endZ),
          ]);
          const cGeo = new TubeGeometry(cCurve, 32, 0.011 + (k % 2) * 0.006, 6, false);
          zoneSublevel.add(new Mesh(cGeo, cableMat));
          disposables.push(cGeo);
        }

        singularity = createSingularity(isMobile, disposables);
        singularity.root.position.set(HERO.singularity.x, HERO.singularity.y, cz);
        zoneSublevel.add(singularity.root);
        FOCUS_RADIUS.set(singularity.root, 1.2);

        // Rippling wet reflective floor (y = -111.2)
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
            uCenter: { value: new Vector2(HERO.singularity.x, cz) },
          },
        });
        const poolMesh = new Mesh(poolGeo, poolMat);
        poolMesh.position.set(0, -111.2, cz);
        poolMesh.rotation.x = -Math.PI / 2;
        zoneSublevel.add(poolMesh);
        disposables.push(poolGeo, poolMat);
      }

      if (worldData.dnaNav?.length) {
        dnaNavRig = createDnaNavigationRig(worldData.dnaNav, {
          isMobile,
          worldY: -29.0,
          disposables,
        });
        dnaNavRig.rootGroup.visible = false;
        dnaNavRig.setAutoIndex(!motionQuery.matches);
        scene.add(dnaNavRig.rootGroup);
      }

      botanicalOceanic = createBotanicalOceanicLayers({ isMobile, disposables });
      scene.add(botanicalOceanic.oceanicGroup);

      if (stage) {
        stage.dataset.artworkPlanes = String(glassCards?.cards.length ?? 0);
        stage.dataset.glassCards = String(glassCards?.cards.length ?? 0);
        stage.dataset.dnaModules = String(dnaNavRig?.getModuleCount() ?? 0);
        stage.dataset.oceanicReady = '1';
      }

      const resizeStage = () => {
        if (!renderer || !camera) return;
        const w = Math.max(1, window.innerWidth);
        const h = Math.max(1, window.innerHeight);
        const mobileViewport = w < 768;
        const pr = Math.min(window.devicePixelRatio || 1, mobileViewport ? 1.5 : 2, prCap);
        renderer.setPixelRatio(pr);
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        liquidBgMat?.uniforms.uResolution.value.set(w, h);
        if (liquidBgMat) liquidBgMat.uniforms.uMobile.value = mobileViewport ? 1.0 : 0.0;


        // Tablet widths split the difference between centred and editorial framing.
        const frame = w >= 960 ? 1 : w >= 768 ? 0.55 : 0;
        const place = (obj: Group | null, h: { x: number; mobileX: number; y: number; z: number }, mobileScale: number) => {
          if (!obj) return;
          obj.position.set(MathUtils.lerp(h.mobileX, h.x, frame), h.y, h.z);
          obj.scale.setScalar(mobileViewport ? mobileScale : 1);
        };
        place(zoneOrganism, HERO.organism, 0.82);
        place(zoneMobius, HERO.mobius, 0.72);
        spineTree?.layout({ mobile: mobileViewport });
        glassCards?.layout({ mobile: mobileViewport, frame });
        if (singularity) singularity.root.scale.setScalar(mobileViewport ? 0.74 : 1);
        organismCenterX = MathUtils.lerp(HERO.organism.mobileX, HERO.organism.x, frame);
        evolution?.layout({
          frame,
          knotX: MathUtils.lerp(HERO.knot.mobileX, HERO.knot.x, frame),
          mobile: mobileViewport,
        });
        botanicalOceanic?.layout({
          knotX: MathUtils.lerp(HERO.knot.mobileX, HERO.knot.x, frame),
          organismX: organismCenterX,
          mobile: mobileViewport,
        });
        post?.resize();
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
              dnaNavRig.rootGroup.visible = camera.position.y < -6 && camera.position.y > -66;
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
  const dnaPanel = document.getElementById('v-dna-a11y-nav');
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
  const dnaCamFly = { mix: 0, depth: 3.4, x: 0, y: -29, z: 4, lookX: 0, lookY: -29, lookZ: -2 };
  let dnaFlyIdx = -1;
  // Navigation lives on the spine stage only; the DNA stage above it is not a control.
  const inNavStage = () => Boolean(camera && camera.position.y < NAV_STAGE_TOP && camera.position.y > -64);
  let lastPointerType = '';
  // Where the visitor stood on the axis when they entered a category.
  let navReturnY = -1;
  let touchFocusIdx = -1;
  const navLeanVec = new Vector3();
  // Camera pose before the access flight: the carriage rides this, so a flight never drags it.
  const navBaseCam = new Vector3();
  const dnaTargetVec = new Vector3();

  // ── Object focus camera: eased dolly in/out when a sculpture or artwork is selected ──
  const focusCam = { mix: 0, x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0 };
  let focusTween: gsap.core.Tween | null = null;
  let focusedRoot: Object3D | null = null;
  let focusScrollY = 0;
  let focusNavigating = false;
  const focusCenter = new Vector3();
  const focusDir = new Vector3();
  const focusScale = new Vector3();

  const focusFinalCam = new Vector3();
  const focusIn = (center: Vector3, distance: number, onArrive?: () => void, duration = 1.15): Vector3 => {
    if (!camera) return focusFinalCam;
    focusDir.copy(camera.position).sub(center);
    focusDir.y *= 0.35;
    if (focusDir.lengthSq() < 1e-4) focusDir.set(0, 0, 1);
    focusDir.normalize();
    // Freeze the start pose at the current camera so the blend begins exactly where we are.
    // On wide screens keep the subject in the right-hand third (the copy column stays clear):
    // slide camera + target together along X so the object lands at ~NDC x = 0.36.
    const wide = camera.aspect > 1.2;
    const slide = wide ? 0.36 * Math.tan(MathUtils.degToRad(camera.fov * 0.5)) * camera.aspect * distance : 0;
    focusCam.x = center.x + focusDir.x * distance - slide;
    focusCam.y = center.y + focusDir.y * distance;
    focusCam.z = center.z + focusDir.z * distance;
    focusCam.lookX = center.x - slide;
    focusCam.lookY = center.y;
    focusCam.lookZ = center.z;
    focusFinalCam.set(focusCam.x, focusCam.y, focusCam.z);
    focusScrollY = window.scrollY;
    focusTween?.kill();
    focusTween = gsap.to(focusCam, {
      mix: 1,
      duration,
      ease: 'power3.inOut',
      onComplete: onArrive,
    });
    return focusFinalCam;
  };

  const focusOut = (duration = 0.95) => {
    focusedRoot = null;
    if (focusCam.mix <= 0.001 && !focusTween) return;
    focusTween?.kill();
    focusTween = gsap.to(focusCam, {
      mix: 0,
      duration,
      ease: 'power2.inOut',
      onComplete: () => { focusTween = null; },
    });
  };

  const pickSculpture = (ndc: Vector2): Object3D | null => {
    if (!camera) return null;
    raycaster.setFromCamera(ndc, camera);
    let best: Object3D | null = null;
    let bestDist = Infinity;
    for (const [root, radius] of FOCUS_RADIUS) {
      let shown = true;
      for (let o: Object3D | null = root; o; o = o.parent) {
        if (!o.visible) { shown = false; break; }
      }
      if (!shown) continue;
      root.getWorldPosition(focusCenter);
      root.getWorldScale(focusScale);
      const r = radius * focusScale.x;
      if (raycaster.ray.distanceSqToPoint(focusCenter) > r * r) continue;
      const d = camera.position.distanceTo(focusCenter);
      if (d < bestDist) { bestDist = d; best = root; }
    }
    return best;
  };

  const focusSculpture = (root: Object3D) => {
    root.getWorldPosition(focusCenter);
    root.getWorldScale(focusScale);
    const r = (FOCUS_RADIUS.get(root) ?? 1.2) * focusScale.x;
    focusedRoot = root;
    focusIn(focusCenter.clone(), r * (camera && camera.aspect < 0.85 ? 4.6 : 3.6));
  };

  // ── 3D glass card focus (Doc 2 §5 + Venom's Dec 3 notes) ──────────────
  // Click/tap 1 focuses: the camera eases to the card, the card turns toward
  // the camera, comes forward and clears. Click/tap 2 (or ENTER) travels
  // through it into the section. Esc, the back button, a click on empty
  // space or scrolling away returns.
  const cardFocusUi = document.getElementById('v-card-focus');
  const cardFocusCode = cardFocusUi?.querySelector<HTMLElement>('[data-card-focus-code]') ?? null;
  const cardFocusTitle = cardFocusUi?.querySelector<HTMLElement>('[data-card-focus-title]') ?? null;
  const cardFocusEnter = cardFocusUi?.querySelector<HTMLAnchorElement>('[data-card-focus-enter]') ?? null;
  const cardFocusBack = cardFocusUi?.querySelector<HTMLButtonElement>('[data-card-focus-back]') ?? null;
  let cardHistoryPushed = false;
  const cardFocusPos = new Vector3();
  const cardCamPos = new Vector3();

  const setCardUi = (card: GlassCard | null) => {
    if (stage) stage.dataset.cardFocus = card?.spec.id ?? '';
    document.documentElement.classList.toggle('v-card-focused', !!card);
    if (!cardFocusUi) return;
    if (!card) {
      cardFocusUi.hidden = true;
      cardFocusUi.classList.remove('is-open');
      return;
    }
    if (cardFocusCode) cardFocusCode.textContent = card.spec.code;
    if (cardFocusTitle) cardFocusTitle.textContent = card.spec.title;
    if (cardFocusEnter) {
      cardFocusEnter.href = card.spec.href;
      cardFocusEnter.textContent = `${card.spec.cta} →`;
    }
    cardFocusUi.hidden = false;
    requestAnimationFrame(() => cardFocusUi.classList.add('is-open'));
  };

  const focusCard = (card: GlassCard, fromKeyboard = false) => {
    if (!camera || !glassCards || focusNavigating) return;
    const reduce = motionQuery.matches;
    const { opts } = card.ring;
    const mobileVp = window.innerWidth < 768;
    const w = opts.width * (isMobile ? 0.82 : 1);
    const h = opts.height * (isMobile ? 0.82 : 1);
    const tanHalf = Math.tan(MathUtils.degToRad(camera.fov * 0.5));
    // Fit the card: ~72% of the screen height on desktop, ~84% of the width on phones.
    const distance = Math.max(h / (2 * tanHalf * 0.72), mobileVp ? w / (2 * tanHalf * camera.aspect * 0.84) : 0, 1.4);
    glassCards.ringPosition(card, cardFocusPos);
    // Bring the card forward toward the viewer, off the orbit.
    cardCamPos.copy(camera.position).sub(cardFocusPos).setY(0).normalize();
    cardFocusPos.addScaledVector(cardCamPos, 0.9);
    const finalCam = focusIn(cardFocusPos.clone(), distance, undefined, reduce ? 0.01 : 1.15);
    glassCards.focus(card, cardFocusPos, finalCam);
    focusedRoot = card.mesh;
    setCardUi(card);
    window.dispatchEvent(new CustomEvent('venom:card-focused'));
    if (!cardHistoryPushed && !fromKeyboard) {
      try {
        history.pushState({ ...(history.state ?? {}), venomCard: card.spec.id }, '');
        cardHistoryPushed = true;
      } catch { /* history unavailable (sandboxed iframe) */ }
    }
  };

  const releaseFocus = (fromPopState = false) => {
    if (glassCards?.focused) {
      glassCards.clearFocus();
      setCardUi(null);
      if (cardHistoryPushed && !fromPopState) {
        cardHistoryPushed = false;
        history.back();
      }
      cardHistoryPushed = false;
    }
    focusOut();
  };

  // v2 §3: ENTER projects the record in place; it never loads a subpage.
  const openView = (href: string) => {
    window.dispatchEvent(new CustomEvent('venom:open-view', { detail: { href } }));
  };

  const enterCard = (card: GlassCard) => {
    // The record is projected in place; the card returns to its orbit behind it.
    if (cardHistoryPushed) {
      try { history.replaceState({ ...(history.state ?? {}), venomCard: null }, ''); } catch { /* noop */ }
      cardHistoryPushed = false;
    }
    openView(card.spec.href);
  };

  // Bridge from the view router (scripts/venom-views.ts).
  scope.on(window, 'venom:fly-floor', (e: Event) => {
    const detail = (e as CustomEvent<{ floor: string; keepFocus?: boolean }>).detail;
    if (!detail?.floor) return;
    if (glassCards?.focused && !detail.keepFocus) {
      cardHistoryPushed = false;
      releaseFocus(true);
    }
    jumpToFloor(detail.floor);
  });
  scope.on(window, 'venom:view-opened', () => {
    lenis?.stop();
    // v2 §4: the cards in view dissolve into particles while a record is projected.
    if (glassCards && particleFx && !motionQuery.matches) {
      for (const c of glassCards.cards) {
        if (c.ring.group.visible) particleFx.emit(c.mesh.position, { count: 60, radius: 0.8, speed: 1.1, life: 1.8, size: 0.035 });
      }
    }
    glassCards?.setDissolve(1);
    cardHistoryPushed = false;
    if (glassCards?.focused) releaseFocus(true);
    if (dnaDecryptOverlay) dnaDecryptOverlay.hidden = true;
  });
  // Esc / BACK / RETURN TO THE AXIS from a section: fly back to the overview.
  scope.on(window, 'venom:return-axis', () => {
    abortDnaTransition();
    if (navReturnY >= 0) {
      const y = navReturnY;
      navReturnY = -1;
      if (lenis && !motionQuery.matches && !isMotionPaused) lenis.scrollTo(y, { duration: 1.05, force: true });
      else window.scrollTo({ top: y, behavior: 'auto' });
    } else {
      jumpToFloor('floor-02');
    }
  });
  scope.on(window, 'venom:view-closed', () => {
    lenis?.start();
    // A record entered from the axis (Archive, Subject) returns to the axis.
    if (navReturnY >= 0 && !document.documentElement.dataset.view) {
      window.setTimeout(() => window.dispatchEvent(new CustomEvent('venom:return-axis')), 0);
    }
    // ...and reform from particles on return.
    if (glassCards && particleFx && !motionQuery.matches) {
      for (const c of glassCards.cards) {
        if (c.ring.group.visible) particleFx.emit(c.mesh.position, { count: 50, radius: 1.1, speed: 0.5, condense: 1, life: 1.4, size: 0.03 });
      }
    }
    glassCards?.setDissolve(0);
    focusNavigating = false;
    abortDnaTransition();
  });

  scope.on(window, 'popstate', () => {
    if (glassCards?.focused) releaseFocus(true);
  });
  // Automated QA only: report where a card or spine-nav panel sits on screen so tests can hover/click it.
  if (navigator.webdriver) {
    (window as unknown as {
      __venomCardScreen?: (id: string) => { x: number; y: number; visible: boolean } | null;
      __venomNavModuleScreen?: (idx: number) => { x: number; y: number; worldZ: number; inFrontOfSpine: boolean; visible: boolean; displayedLabel: string; scrambling: boolean } | null;
    }).__venomCardScreen = (id: string) => {
      const card = glassCards?.cardById(id);
      if (!card || !camera) return null;
      const v = card.mesh.getWorldPosition(new Vector3()).project(camera);
      return { x: (v.x + 1) * 0.5 * window.innerWidth, y: (1 - v.y) * 0.5 * window.innerHeight, visible: card.ring.group.visible && v.z < 1 };
    };
    (window as unknown as {
      __venomNavModuleScreen?: (idx: number) => { x: number; y: number; worldZ: number; inFrontOfSpine: boolean; visible: boolean; displayedLabel: string; scrambling: boolean } | null;
    }).__venomNavModuleScreen = (idx: number) => {
      if (!dnaNavRig || !camera) return null;
      const wp = new Vector3();
      dnaNavRig.getWorldTargetForModule(idx, wp);
      const worldZ = wp.z;
      const v = wp.clone().project(camera);
      const hs = dnaNavRig.getModuleHoverState(idx);
      return {
        x: (v.x + 1) * 0.5 * window.innerWidth,
        y: (1 - v.y) * 0.5 * window.innerHeight,
        worldZ,
        inFrontOfSpine: worldZ > -1.65,
        visible: dnaNavRig.rootGroup.visible && v.z < 1,
        displayedLabel: hs.displayedLabel,
        scrambling: hs.scrambling,
      };
    };
  }
  if (cardFocusBack) scope.on(cardFocusBack, 'click', () => releaseFocus());
  if (cardFocusEnter) {
    scope.on(cardFocusEnter, 'click', (e) => {
      const card = glassCards?.focused;
      if (!card || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      enterCard(card);
    });
  }
  // Keyboard: the accessible card links drive the same 3D focus.
  for (const link of Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-card-id]'))) {
    scope.on(link, 'focus', () => {
      const card = glassCards?.cardById(link.dataset.cardId ?? '');
      if (card && document.documentElement.classList.contains('v-world-3d')) focusCard(card, true);
    });
    scope.on(link, 'blur', (e) => {
      const next = (e as FocusEvent).relatedTarget as HTMLElement | null;
      if (!next?.closest('[data-card-id], #v-card-focus') && glassCards?.focused) releaseFocus();
    });
  }

  scope.on(window, 'pageshow', () => {
    // Returning via back/forward cache: ease back out to the scroll-driven camera.
    focusNavigating = false;
    if (glassCards?.focused) {
      glassCards.clearFocus();
      setCardUi(null);
      cardHistoryPushed = false;
    }
    if (focusCam.mix > 0.001) focusOut(0.7);
  });
  scope.on(window, 'keydown', (e) => {
    if (e.key === 'Escape' && focusedRoot && !focusNavigating) releaseFocus();
  });
  scope.cleanup(() => {
    focusTween?.kill();
    focusTween = null;
  });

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
        dnaNavRig.setModuleExtend(i, 0);
        dnaNavRig.setDissolveProgress(i, 0);
        dnaNavRig.setAccessLogLines(i, []);
      }
    }
    if (dnaCamFly.mix > 0.001) {
      gsap.to(dnaCamFly, { mix: 0, onComplete: () => { dnaFlyIdx = -1; }, duration: 0.35, ease: 'power2.out', overwrite: true });
    }
    if (wasActive) {
      if (!document.documentElement.classList.contains('v-view-open')) glassCards?.setDissolve(0);
      syncDnaTelemetryUi(true);
    }
  };

  // Her exact system-access fragments (Dec 4), the category substituted into the first.
  const accessFragments = (label: string) => [
    `module.request(${label})`,
    'neural.connection.establish()',
    'motor.axis.align()',
    'archive.decode()',
    'access.granted = true',
  ];

  const launchDnaFlythrough = (modIdx: number) => {
    const cfg = dnaNavRig?.getModuleByIndex(modIdx);
    if (!dnaNavRig || !cfg?.href) return;
    if (motionQuery.matches) {
      openView(cfg.href);
      return;
    }

    abortDnaTransition();
    dnaTransitionActive = true;
    navReturnY = window.scrollY;
    const frags = accessFragments(cfg.label);
    const totalChars = frags.reduce((n, f) => n + f.length, 0);
    // Typed progressively inside the glass; the DOM log only mirrors it for screen readers.
    const typer = { chars: 0 };
    let lastTyped = -1;
    const renderTyped = () => {
      if (!dnaTransitionActive || !dnaNavRig) return;
      const n = Math.floor(typer.chars);
      if (n === lastTyped) return;
      lastTyped = n;
      const out: string[] = [];
      let left = n;
      for (const f of frags) {
        if (left <= 0) break;
        if (left >= f.length) { out.push(f); left -= f.length; }
        else { out.push(`${f.slice(0, left)}_`); left = 0; }
      }
      dnaNavRig.setAccessLogLines(modIdx, out);
    };
    const setStage = (stageLabel: string, upTo: number) => {
      if (!dnaTransitionActive) return;
      if (dnaDecryptStageEl) dnaDecryptStageEl.textContent = stageLabel;
      if (dnaDecryptLogEl) dnaDecryptLogEl.textContent = frags.slice(0, upTo).join('\n');
      syncDnaTelemetryUi(true);
    };

    if (dnaDecryptOverlay) dnaDecryptOverlay.hidden = false;
    // The surrounding structure makes way: content cards step back while the panel opens.
    glassCards?.setDissolve(1);

    // Request received: immediate feedback on click; the panel extends from its bearing.
    dnaNavRig.setModuleStatusOverride('ALIGNING');
    dnaNavRig.setDimOthers(modIdx, 1.0);
    dnaNavRig.triggerModuleHover(modIdx);
    dnaNavRig.setModuleExtend(modIdx, 0.35);
    setStage('ACCESS // REQUEST', 1);

    const tl = gsap.timeline();
    dnaTransitionTl = tl;
    tl.to(typer, { chars: totalChars, duration: 0.95, ease: 'none', onUpdate: renderTyped }, 0.02);

    // The panel aligns to the camera; the arm extends fully.
    tl.call(() => {
      dnaNavRig?.alignModuleForEntry(modIdx);
      dnaNavRig?.setModuleExtend(modIdx, 1.0);
      setStage('ACCESS // ALIGN', 3);
    }, [], 0.18);

    tl.call(() => {
      dnaNavRig?.setModuleStatusOverride('DECRYPTING');
      dnaScramble.decode(dnaVisualLabel, cfg.label, { reducedMotion: false });
      setStage('ACCESS // DECODE', 4);
    }, [], 0.5);

    // The surface turns transparent, revealing the preview behind the text.
    tl.call(() => {
      dnaNavRig?.setDecryptionProgress(modIdx, 1.0);
      dnaNavRig?.setModuleStatusOverride('GRANTED');
      setStage('ACCESS // GRANTED', 5);
    }, [], 0.78);

    // The camera travels toward the panel while the sequence types, then
    // through the dissolving glass.
    dnaFlyIdx = modIdx;
    dnaCamFly.depth = 3.4;
    tl.to(dnaCamFly, { mix: 0.82, duration: 0.75, ease: 'power2.inOut' }, 0.2);
    tl.call(() => {
      if (!dnaTransitionActive || !dnaNavRig) return;
      dnaNavRig.setDissolveProgress(modIdx, 1.0);
    }, [], 1.0);
    tl.to(dnaCamFly, { mix: 1, depth: 0.45, duration: 0.55, ease: 'power3.inOut' }, 1.0);

    // The view opens in place (hash route only, never a page load).
    tl.call(() => {
      if (!dnaTransitionActive || scope.signal.aborted) return;
      if (dnaDecryptOverlay) dnaDecryptOverlay.hidden = true;
      openView(cfg.href);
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
  // Keyboard: tabbing onto a category brings its panel to the front (the
  // panel itself shows focus: it turns, lights and scrambles); Enter or Space
  // runs the same system-access sequence as a click.
  const keyFocusModule = (idx: number) => {
    if (dnaTransitionActive) abortDnaTransition();
    if (!inNavStage()) jumpToFloor('floor-02');
    dnaNavRig?.focusModule(idx);
    dnaNavRig?.triggerModuleHover(idx);
    syncDnaTelemetryUi(true);
    const cfg = dnaNavRig?.getModuleByIndex(idx);
    if (cfg) dnaScramble.decode(dnaVisualLabel, cfg.label, { reducedMotion: motionQuery.matches });
  };
  for (const pill of dnaPillBtns) {
    const idx = Number(pill.dataset.dnaPill ?? 0);
    scope.on(pill, 'focus', () => keyFocusModule(idx));
    scope.on(pill, 'click', () => {
      if (dnaTransitionActive) return;
      dnaNavRig?.focusModule(idx);
      launchDnaFlythrough(idx);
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
    const overInteractiveDom = Boolean(targetEl?.closest('a, button, input, dialog, #venom-elevator-hud, #site-header, #v-dna-a11y-nav'));

    let hitModIdx = -1;
    if (camera && dnaNavRig && inNavStage()) {
      hitModIdx = dnaNavRig.raycastPointer(raycaster, pointerNdc, camera);
      if (hitModIdx >= 0 && !overInteractiveDom) {
        dnaNavRig.triggerModuleHover(hitModIdx);
      } else {
        dnaNavRig.clearModuleHover();
      }
    } else {
      dnaNavRig?.clearModuleHover();
    }

    if (camera && glassCards?.meshes.length) {
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = overInteractiveDom ? [] : raycaster.intersectObjects(glassCards.meshes, false);
      hoveredMesh = hits.length > 0 ? (hits[0].object as Mesh) : null;
      glassCards.setHover(glassCards.cardForMesh(hoveredMesh));
    }

    const hoverSculpture = !hoveredMesh && hitModIdx < 0 && !overInteractiveDom ? pickSculpture(pointerNdc) : null;
    document.body.style.cursor = (hoveredMesh || hitModIdx >= 0 || hoverSculpture) && !overInteractiveDom
      ? (hoverSculpture && hoverSculpture === focusedRoot ? 'zoom-out' : hoverSculpture ? 'zoom-in' : 'pointer')
      : '';
  };

  scope.on(window, 'pointermove', onPointerMove, { passive: true });
  scope.on(window, 'pointerdown', (e) => {
    lastPointerType = e.pointerType;
    onPointerMove(e);
    const targetEl = e.target as HTMLElement | null;
    const overDom = Boolean(targetEl?.closest('a, button, input, dialog, #venom-elevator-hud, #site-header, #v-dna-a11y-nav'));
    if (!overDom && camera && dnaNavRig && inNavStage()) {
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
    glassCards?.setHover(null);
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
    if (targetEl?.closest('a, button, input, dialog, #venom-elevator-hud, #site-header, #v-dna-a11y-nav')) return;
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    pointerNdc.set((e.clientX / w) * 2 - 1, -((e.clientY / h) * 2 - 1));
    if (dnaNavRig && inNavStage()) {
      const modIdx = dnaNavRig.raycastPointer(raycaster, pointerNdc, camera);
      const modCfg = modIdx >= 0 ? dnaNavRig.getModuleByIndex(modIdx) : undefined;
      if (!modCfg) touchFocusIdx = -1;
      if (modCfg?.href) {
        // Touch: the first tap brings the panel round and wakes it; a second
        // tap on that same panel enters. (Pointer-down hover can't be used to
        // tell them apart, so the tapped-to-focus panel is tracked here.)
        const isTouch = lastPointerType === 'touch' || window.matchMedia('(hover: none)').matches;
        if (isTouch && touchFocusIdx !== modIdx) {
          touchFocusIdx = modIdx;
          dnaNavRig.focusModule(modIdx);
          dnaNavRig.triggerModuleHover(modIdx);
          syncDnaTelemetryUi(true);
          dnaScramble.decode(dnaVisualLabel, modCfg.label, { reducedMotion: motionQuery.matches });
        } else {
          touchFocusIdx = -1;
          launchDnaFlythrough(modIdx);
        }
        return;
      }
    }
    if (focusNavigating) return;
    if (glassCards?.meshes.length) {
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(glassCards.meshes, false);
      const card = glassCards.cardForMesh(hits[0]?.object as Mesh | undefined);
      if (card) {
        // First click/tap focuses; a second one on the focused card enters it.
        if (glassCards.focused === card) enterCard(card);
        else focusCard(card);
        return;
      }
    }
    const picked = pickSculpture(pointerNdc);
    if (picked && picked !== focusedRoot && !motionQuery.matches) {
      if (glassCards?.focused) releaseFocus();
      focusSculpture(picked);
    } else if (focusedRoot) {
      // Second click (on the object or empty space) eases back out.
      releaseFocus();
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

    // Adaptive quality (skipped under automation so QA captures stay deterministic).
    if (renderer && !navigator.webdriver && deltaMs > 0 && deltaMs < 250) {
      perfEma += (deltaMs - perfEma) * 0.05;
      perfSlowFor = perfEma > 24 ? perfSlowFor + dt : Math.max(0, perfSlowFor - dt * 0.5);
      if (perfSlowFor > 2 && perfStep < 3) {
        perfStep += 1;
        perfSlowFor = 0;
        perfEma = 16;
        if (perfStep === 1) post?.setQuality(1);
        if (perfStep >= 2) {
          prCap = perfStep === 2 ? 1.25 : 1;
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, prCap));
          renderer.setSize(window.innerWidth, window.innerHeight, false);
          post?.resize();
        }
        if (perfStep === 3) post?.setQuality(2);
      }
    }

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
      // v4: the whole organism has to fit a phone's width at rest; the extra
      // pullback eases out as the camera dives into it.
      const portraitPullback = isPortrait
        ? (0.85 - camera.aspect) * (3.8 + 9.0 * (1 - MathUtils.smoothstep(smoothMorph, 0, 0.3)))
        : 0;
      const xScale = isPortrait ? 0.42 : 1.0;
      const l00PortraitOffset = isPortrait ? -0.78 * (1 - MathUtils.smoothstep(smoothMorph, 0, 0.7)) : 0;

      const targetFov = 44 + Math.min(7.0, Math.abs(smoothVelocity) * 3.0);
      if (Math.abs(camera.fov - targetFov) > 0.02) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }

      const camPosX = kf.camX * xScale + (smoothPtrX - 0.5) * 1.1 * smoothInteract;
      const camPosY = kf.camY + l00PortraitOffset - (smoothPtrY - 0.5) * 0.65 * smoothInteract;
      const camPosZ = kf.camZ + portraitPullback + frameDnaAxis(camera, window.innerWidth, smoothMorph, focusCam.mix);
      // The access flight tracks the panel as it aligns and extends.
      if (dnaFlyIdx >= 0 && dnaNavRig && dnaCamFly.mix > 0.001) {
        dnaNavRig.getWorldTargetForModule(dnaFlyIdx, dnaTargetVec);
        dnaCamFly.x = dnaTargetVec.x;
        dnaCamFly.y = dnaTargetVec.y;
        dnaCamFly.z = dnaTargetVec.z + dnaCamFly.depth;
        dnaCamFly.lookX = dnaTargetVec.x;
        dnaCamFly.lookY = dnaTargetVec.y;
        dnaCamFly.lookZ = dnaTargetVec.z - 2.2;
      }
      const flyMix = dnaCamFly.mix;
      navBaseCam.set(camPosX, camPosY, camPosZ);
      let px = camPosX;
      // v4: never let the camera dip into the mountain's slopes.
      let py = smoothMorph > 3.0 && smoothMorph < 3.47 ? Math.max(camPosY, mountainSurfaceY(camPosX, camPosZ) + 1.4) : camPosY;
      let pz = camPosZ;
      let lx = kf.lookX * xScale;
      let ly = kf.lookY + l00PortraitOffset;
      let lz = kf.lookZ;
      if (flyMix > 0.001) {
        px = MathUtils.lerp(px, dnaCamFly.x, flyMix);
        py = MathUtils.lerp(py, dnaCamFly.y, flyMix);
        pz = MathUtils.lerp(pz, dnaCamFly.z, flyMix);
        lx = MathUtils.lerp(lx, dnaCamFly.lookX, flyMix);
        ly = MathUtils.lerp(ly, dnaCamFly.lookY, flyMix);
        lz = MathUtils.lerp(lz, dnaCamFly.lookZ, flyMix);
      }
      // Navigation focus: the camera leans a little toward the module in focus
      // to show its depth and curvature.
      if (dnaNavRig && !motionQuery.matches && flyMix < 0.5) {
        const lean = dnaNavRig.getFocusLean(navLeanVec);
        if (lean > 0.001) {
          px = MathUtils.lerp(px, navLeanVec.x, 0.08 * lean);
          py = MathUtils.lerp(py, navLeanVec.y, 0.1 * lean);
          pz -= 0.45 * lean;
          lx = MathUtils.lerp(lx, navLeanVec.x, 0.12 * lean);
          ly = MathUtils.lerp(ly, navLeanVec.y, 0.12 * lean);
        }
      }
      // Selected-object focus: ease-in/ease-out dolly layered over the scroll camera.
      if (focusedRoot && !focusNavigating && Math.abs(window.scrollY - focusScrollY) > 60) releaseFocus();
      const focusMix = focusCam.mix;
      if (focusMix > 0.001) {
        // Keep a little pointer parallax alive while focused so the shot still breathes.
        const breatheX = (smoothPtrX - 0.5) * 0.25 * smoothInteract;
        const breatheY = -(smoothPtrY - 0.5) * 0.18 * smoothInteract;
        px = MathUtils.lerp(px, focusCam.x + breatheX, focusMix);
        py = MathUtils.lerp(py, focusCam.y + breatheY, focusMix);
        pz = MathUtils.lerp(pz, focusCam.z, focusMix);
        lx = MathUtils.lerp(lx, focusCam.lookX, focusMix);
        ly = MathUtils.lerp(ly, focusCam.lookY, focusMix);
        lz = MathUtils.lerp(lz, focusCam.lookZ, focusMix);
      }
      camera.position.set(px, py, pz);
      camera.lookAt(lx, ly, lz);
      camera.rotation.z += -(smoothPtrX - 0.5) * 0.045 * smoothInteract * (1 - Math.max(flyMix, focusMix));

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
        const sDeep = MathUtils.smoothstep(smoothMorph, 3.4, 4.1);
        dynamicAccentLight.color.setHex(0x00d990);
        if (sOxblood > 0.05) dynamicAccentLight.color.lerp({ r: 0.3961, g: 0.1686, b: 0.2078 } as never, sOxblood);
        if (sDeep > 0.05) dynamicAccentLight.color.lerp({ r: 0.2078, g: 0.851, b: 0.9098 } as never, sDeep);
      }

      if (liquidBgMat) {
        liquidBgMat.uniforms.uTime.value = elapsed;
        liquidBgMat.uniforms.uMorph.value = smoothMorph;
        liquidBgMat.uniforms.uVelocity.value = smoothVelocity;
        liquidBgMat.uniforms.uPointer.value.set(smoothPtrX, smoothPtrY);
        liquidBgMat.uniforms.uInteract.value = smoothInteract;
      }
      if (poolMat) {
        poolMat.uniforms.uTime.value = elapsed;
        poolMat.uniforms.uPointer.value.set(smoothPtrX, smoothPtrY);
        poolMat.uniforms.uInteract.value = smoothInteract;
      }

      openingOrganism?.update(Math.min(dt, 0.1), elapsed, smoothMorph, camera.position.y, renderer.domElement.height, dnaNavRig?.getAxisSpin() ?? 0);
      if (openingOrganism && stage && !stage.dataset.sealReady && elapsed > 1.65) stage.dataset.sealReady = '1';

      // Zone culling: each floor's sculpture only exists inside its camera envelope.
      const camY = camera.position.y;
      const ptrX = 0.5 + (smoothPtrX - 0.5) * smoothInteract;
      const ptrY = 0.5 + (smoothPtrY - 0.5) * smoothInteract;
      const pixels = renderer.domElement.height;
      if (dnaNavRig && spineTree) {
        const serial = dnaNavRig.getHoverSerial();
        if (serial !== lastHoverSerial) {
          lastHoverSerial = serial;
          if (!motionQuery.matches) spineTree.kick(elapsed, dnaNavRig.getPulseTargetY());
        }
      }
      spineTree?.update(elapsed, camY, pixels, dnaNavRig?.getAxisSpin() ?? 0);
      mountainChapter?.update(dt, elapsed, smoothMorph, camY, pixels);
      oceanLife?.update(dt, elapsed, smoothMorph, camY, pixels);
      spaceChapter?.update(dt, elapsed, smoothMorph, camY, pixels);
      if (waterCrossing && camera) waterState = waterCrossing.update(Math.min(dt, 0.1), elapsed, camera, pixels);
      evolution?.update(elapsed, camY, pixels, ptrX);
      if (zoneMobius && mobius) {
        zoneMobius.visible = camY < -84 && camY > -108;
        if (zoneMobius.visible) mobius.update(elapsed, ptrX, ptrY);
      }
      if (zoneOrganism && organism) {
        zoneOrganism.visible = camY < -70 && camY > -100;
        if (zoneOrganism.visible) organism.update(elapsed, ptrX, ptrY);
      }
      if (zoneSublevel && singularity) {
        // v4: the galaxy that aligns into DNA replaces the singularity.
        zoneSublevel.visible = false;
        if (zoneSublevel.visible) {
          setPointPixels(singularity.root, pixels);
          singularity.update(elapsed, ptrX, ptrY);
          for (const m of sublevelMats) m.uniforms.uTime.value = elapsed;
        }
      }

      glassCards?.update(dt, elapsed, smoothMorph, camera, ptrX);
      if (particleFx && !motionQuery.matches) {
        // v2 §4: every morph sheds particles that condense back into the next form.
        const half = Math.round(smoothMorph * 2);
        if (fxLastHalfState >= 0 && half !== fxLastHalfState) {
          fxOrigin.set(lx, ly, lz);
          particleFx.emit(fxOrigin, { count: isMobile ? 220 : 380, radius: 1.5, speed: 2.0, condense: 0.7, life: 2.4, size: 0.075 });
        }
        fxLastHalfState = half;
        // Moving hologram cards leave a trail.
        fxTrailAcc += dt;
        if (glassCards && fxTrailAcc > 0.05) {
          fxTrailAcc = 0;
          for (const c of glassCards.cards) {
            if (c.motion < 0.2 || !c.ring.group.visible) continue;
            particleFx.emit(c.mesh.position, { count: Math.ceil(c.motion * 4), radius: 0.7, speed: 0.15, life: 1.4, size: 0.028 });
          }
        }
        // The densest cloud of the descent circulates at the base of the spine.
        if (camY < SPINE_BOTTOM_Y + 12 && camY > SPINE_BOTTOM_Y - 12) {
          fxSpineAcc += dt * (isMobile ? 30 : 70);
          const n = Math.floor(fxSpineAcc);
          if (n > 0) {
            fxSpineAcc -= n;
            fxOrigin.set(0, SPINE_BOTTOM_Y + 0.5, -1.65);
            particleFx.emit(fxOrigin, { count: n, radius: 1.6, speed: 0.35, condense: 0.4, life: 3.2, size: 0.03, drift: fxDrift });
          }
        }
      }
      particleFx?.update(dt, elapsed, camY, pixels);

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
        const dnaInView = camera.position.y < -6 && camera.position.y > -66;
        dnaNavRig.rootGroup.visible = dnaInView;
        if (dnaInView) {
          dnaNavRig.update(dt, elapsed, smoothMorph, dnaCamFly.mix > 0.001 ? navBaseCam : camera.position);
          syncDnaTelemetryUi(false);
        }
      }

      if (botanicalOceanic) {
        botanicalOceanic.update(elapsed, camera.position.y, smoothPtrX, smoothPtrY, smoothMorph);
      }

      if (post) {
        // Membrane crossing: peaks midway between two biological states while moving.
        const fl = Math.floor(MathUtils.clamp(smoothMorph, 0, 5));
        const fr = MathUtils.clamp(smoothMorph, 0, 5) - fl;
        const moving = Math.min(1, Math.abs(smoothVelocity) / 1.1);
        const crossing = Math.pow(Math.sin(fr * Math.PI), 2) * (0.35 + 0.65 * moving);
        transitionTint.copy(FLOOR_TINTS[fl]).lerp(FLOOR_TINTS[Math.min(5, fl + 1)], fr);
        post.render(scene, camera, {
          time: elapsed,
          transition: crossing,
          velocity: smoothVelocity,
          tint: transitionTint,
          shadowKey: gradeShadow.copy(SHADOW_KEYS[fl]).lerp(SHADOW_KEYS[Math.min(5, fl + 1)], fr),
          hiKey: gradeHi.copy(HI_KEYS[fl]).lerp(HI_KEYS[Math.min(5, fl + 1)], fr),
          water: waterState,
        });
      } else {
        renderer.render(scene, camera);
      }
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
