import {
  AdditiveBlending,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  MathUtils,
  Mesh,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { taperedTube } from './sculptures.ts';

// Venom's fluorescent deep-sea accents (shader-only; Doc 2 palette).
const ORCHID: [number, number, number] = [0.8353, 0.2941, 0.9216]; // #D54BEB Electric Orchid
const CORAL: [number, number, number] = [1.0, 0.3294, 0.4392]; // #FF5470 Cellular Coral
const CYAN: [number, number, number] = [0.2078, 0.851, 0.9098]; // #35D9E8 Fluorescent Cyan

const FOG_DENSITY = 0.028;

const FOG = /* glsl */ `
  uniform float uFogDensity;
  varying float vFogDepth;
  float fogFactor() { float d = uFogDensity * vFogDepth; return 1.0 - exp(-d * d); }
`;

// ── State 06: botanical veins framing the L-03 knot ─────────────────────────
const VEIN_VERT = /* glsl */ `
  uniform float uTime, uSeed;
  varying vec3 vN, vEye;
  varying vec2 vUv;
  varying float vFogDepth;
  void main() {
    vUv = uv;
    vec3 p = position;
    // Tips drift like roots in a slow current; roots stay anchored.
    float sway = uv.x * uv.x;
    p.x += sin(uTime * 0.45 + uSeed * 9.0 + p.y * 0.35) * 0.18 * sway;
    p.z += cos(uTime * 0.38 + uSeed * 7.0 + p.y * 0.3) * 0.14 * sway;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vN = normalMatrix * normal;
    vEye = -mv.xyz;
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const VEIN_FRAG = /* glsl */ `
  uniform float uTime, uSeed, uGain;
  varying vec3 vN, vEye;
  varying vec2 vUv;
  ${FOG}
  void main() {
    vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
    vec3 V = normalize(vEye);
    float nv = abs(dot(N, V));
    float fres = pow(1.0 - nv, 2.2);
    vec3 R = reflect(-V, N);
    vec3 col = vec3(0.012, 0.045, 0.034);
    col += vec3(0.0, 0.5608, 0.3961) * fres * 0.55;
    col += vec3(0.2706, 0.8392, 0.6275) * pow(1.0 - nv, 5.0) * 0.6;
    float sd = 1.0 - dot(R, normalize(vec3(0.6, 0.7, 0.3)));
    col += vec3(0.898, 0.8824, 0.8392) * exp(-sd * sd / 0.004) * 0.45;
    // Sap pulse travelling root → tip.
    float pulse = pow(0.5 + 0.5 * sin(vUv.x * 9.0 - uTime * 0.9 + uSeed * 6.2831), 18.0);
    col += vec3(0.2706, 0.8392, 0.6275) * pulse * 0.9;
    float tip = 1.0 - smoothstep(0.62, 1.0, vUv.x);
    float root = smoothstep(0.0, 0.06, vUv.x);
    float alpha = tip * root * (0.5 + 0.5 * fres) * uGain * (1.0 - fogFactor());
    gl_FragColor = vec4(col, alpha);
  }
`;

// ── State 07: oceanic caustic water surface, light sheets and jellyfish ──
const WATER_SURFACE_VERT = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vNormalDir;
  varying vec3 vViewVec;
  varying float vFogDepth;
  float h(vec2 p) {
    return sin(p.x * 0.75 + uTime * 1.1) * cos(p.y * 0.62 - uTime * 0.9) * 0.22
      + sin((p.x + p.y) * 1.25 - uTime * 1.6) * 0.08
      + sin(p.x * 2.7 - p.y * 1.9 + uTime * 2.3) * 0.03;
  }
  void main() {
    vUv = uv;
    vec3 pos = position;
    pos.z += h(pos.xy);
    float e = 0.05;
    vec3 n = normalize(vec3(-(h(pos.xy + vec2(e, 0.0)) - h(pos.xy - vec2(e, 0.0))) / (2.0 * e),
                            -(h(pos.xy + vec2(0.0, e)) - h(pos.xy - vec2(0.0, e))) / (2.0 * e), 1.0));
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    vNormalDir = normalize(normalMatrix * n);
    vViewVec = -mv.xyz;
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const WATER_SURFACE_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vNormalDir;
  varying vec3 vViewVec;
  ${FOG}
  float caustic(vec2 p, float t) {
    vec2 q = p;
    float c = 0.0;
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      q += vec2(sin(q.y * 1.7 + t * (0.6 + 0.1 * fi)), cos(q.x * 1.5 - t * (0.5 + 0.13 * fi))) * 0.42;
      c += abs(sin(q.x * 2.1 + q.y * 1.3));
    }
    c /= 3.0;
    return pow(1.0 - c, 4.0);
  }
  void main() {
    vec2 centered = (vUv - 0.5) * 2.0;
    float radial = clamp(1.0 - dot(centered, centered), 0.0, 1.0);
    if (radial < 0.01) discard;
    float c = caustic(vUv * 14.0, uTime * 0.8);
    float c2 = caustic(vUv * 22.0 + 3.1, -uTime * 0.65);
    float caustics = clamp(c * 0.8 + c2 * 0.45, 0.0, 1.0);
    vec3 N = normalize(vNormalDir) * (gl_FrontFacing ? 1.0 : -1.0);
    vec3 V = normalize(vViewVec);
    float fres = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.0);
    // Snell's window: looking up, the sky through the surface reads as a bright disc.
    float window = smoothstep(0.55, 0.05, length(centered)) * 0.35;
    vec3 deepWater = vec3(0.027, 0.110, 0.082);
    vec3 biolum = vec3(0.271, 0.839, 0.627);
    vec3 electric = vec3(0.208, 0.851, 0.910);
    vec3 uvRim = vec3(0.545, 0.361, 0.965);
    vec3 col = deepWater * 0.8 + mix(biolum, electric, 0.6) * (caustics * 1.25 + window);
    col += mix(electric, uvRim, 0.4) * fres * 0.45;
    float alpha = radial * (0.32 + caustics * 0.55 + window + fres * 0.18) * (1.0 - 0.55 * fogFactor());
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
  }
`;

const LIGHT_SHAFT_VERT = /* glsl */ `
  varying vec2 vUv;
  varying float vFogDepth;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const LIGHT_SHAFT_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform float uGain;
  varying vec2 vUv;
  ${FOG}
  void main() {
    float x = vUv.x + 0.04 * sin(vUv.y * 4.0 + uTime * 0.5 + uSeed * 6.0);
    float horiz = pow(clamp(1.0 - abs(x * 2.0 - 1.0), 0.0, 1.0), 1.8);
    float vert = smoothstep(0.0, 0.35, vUv.y) * pow(vUv.y, 0.7);
    // Moving caustic striations: the sheets are cut by the ripples overhead.
    float s = sin(x * 31.0 + uTime * 1.3 + sin(vUv.y * 3.0 + uTime) * 1.5 + uSeed * 20.0);
    float s2 = sin(x * 13.0 - uTime * 0.8 + uSeed * 9.0);
    float striation = 0.45 + 0.35 * s * s + 0.2 * s2;
    float flicker = 0.75 + 0.25 * sin(uTime * 0.9 + uSeed * 12.0);
    vec3 col = mix(vec3(0.271, 0.839, 0.627), vec3(0.208, 0.851, 0.910), vUv.y);
    float a = horiz * vert * striation * flicker * uGain * (1.0 - fogFactor());
    gl_FragColor = vec4(col * a, 1.0);
  }
`;

const JELLY_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  varying vec3 vNormalDir;
  varying vec3 vViewVec;
  varying vec3 vObj;
  varying float vFogDepth;
  void main() {
    vec3 pos = position;
    float pulse = sin(uTime * 1.6 + uPhase);
    float skirt = smoothstep(0.3, -0.1, pos.y);
    pos.xz *= 1.0 + skirt * pulse * 0.16;
    pos.y *= 1.0 - pulse * 0.06;
    vObj = position;
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    vNormalDir = normalize(normalMatrix * normal);
    vViewVec = -mv.xyz;
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const JELLY_FRAG = /* glsl */ `
  varying vec3 vNormalDir;
  varying vec3 vViewVec;
  varying vec3 vObj;
  uniform vec3 uTint;
  uniform vec3 uRim;
  uniform float uTime;
  uniform float uPhase;
  ${FOG}
  void main() {
    float nv = clamp(abs(dot(normalize(vNormalDir), normalize(vViewVec))), 0.0, 1.0);
    float fres = pow(1.0 - nv, 3.0);
    vec3 biolum = vec3(0.271, 0.839, 0.627);
    float ribs = pow(abs(sin(atan(vObj.z, vObj.x) * 8.0)), 24.0);
    float gonad = smoothstep(0.1, 0.0, abs(length(vObj.xz) - 0.16)) * smoothstep(0.05, 0.3, vObj.y);
    float throb = 0.82 + 0.18 * sin(uTime * 1.7 + uPhase);
    // Fluorescent bell: saturated body glow, hot rim, emerald ribs and a luminous core.
    vec3 col = uTint * (0.16 + 0.84 * fres) * 1.05 * throb;
    col += uRim * pow(fres, 2.2) * 0.55;
    col += mix(biolum, uRim, 0.4) * ribs * 0.22 * (0.3 + fres);
    col += uRim * gonad * 0.5 * throb;
    float a = (1.0 - fogFactor()) * smoothstep(-0.32, 0.05, vObj.y + 0.3);
    gl_FragColor = vec4(col * a, 1.0);
  }
`;

const TENDRIL_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  varying float vAlong;
  varying float vFogDepth;
  void main() {
    vec3 p = position;
    float d = clamp(-p.y / 2.4, 0.0, 1.0);
    p.x += sin(-p.y * 2.6 + uTime * 1.6 + uPhase + p.z * 9.0) * 0.12 * d;
    p.z += cos(-p.y * 2.1 + uTime * 1.2 + uPhase) * 0.08 * d;
    vAlong = d;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const TENDRIL_FRAG = /* glsl */ `
  varying float vAlong;
  uniform vec3 uTint;
  uniform vec3 uRim;
  ${FOG}
  void main() {
    vec3 c = mix(uTint, uRim, vAlong * 0.7);
    gl_FragColor = vec4(c * 0.5 * (1.0 - vAlong) * (1.0 - fogFactor()), 1.0);
  }
`;

const BUBBLE_VERT = /* glsl */ `
attribute vec3 aSeed;
uniform float uTime;
uniform float uHeight;
varying float vAlpha;

void main() {
  vec3 pos = position;
  float cycle = fract(aSeed.x + uTime * (0.045 + aSeed.y * 0.04));
  pos.y = -uHeight + cycle * uHeight;
  pos.x += sin(uTime * (0.9 + aSeed.z) + aSeed.x * 12.0) * 0.24;
  pos.z += cos(uTime * (0.7 + aSeed.y) + aSeed.z * 10.0) * 0.22;
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp((10.0 + aSeed.z * 14.0) / max(1.0, -mv.z), 1.5, 5.5);
  vAlpha = smoothstep(0.0, 0.14, cycle) * smoothstep(1.0, 0.82, cycle) * (0.35 + aSeed.y * 0.45);
}
`;

const BUBBLE_FRAG = /* glsl */ `
precision highp float;
varying float vAlpha;

void main() {
  vec2 p = gl_PointCoord - 0.5;
  float r = length(p);
  if (r > 0.5) discard;
  float ring = smoothstep(0.5, 0.28, r) * (0.45 + 0.55 * smoothstep(0.18, 0.42, r));
  vec3 col = mix(vec3(0.271, 0.839, 0.627), vec3(0.208, 0.851, 0.910), 0.6);
  gl_FragColor = vec4(col, ring * vAlpha);
}
`;

export interface BotanicalOceanicController {
  botanicalGroup: Group;
  oceanicGroup: Group;
  /** Anchor the layers to the hero sculptures for the current viewport. */
  layout: (opts: { knotX: number; organismX: number; mobile: boolean }) => void;
  update: (elapsed: number, cameraY: number, ptrX: number, ptrY: number) => void;
}

export const KNOT_Y = -68;
export const WATER_Y = -79.6;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

export function createBotanicalOceanicLayers(options: {
  isMobile: boolean;
  disposables: { dispose: () => void }[];
}): BotanicalOceanicController {
  const { isMobile, disposables } = options;
  const rand = rng(77123);

  // ── 1. State 06: organic veins orbiting the knot at radius 3.8–5.2 ───────
  // They stay outside the knot's 2.5 bounding radius and sweep around the
  // right-hand side and the back, so they frame the sculpture without ever
  // crossing the typography column on the left.
  const botanicalGroup = new Group();
  botanicalGroup.position.set(1.5, KNOT_Y, -1.6);
  botanicalGroup.visible = false;
  const leftVeins = new Group();
  const rightVeins = new Group();
  botanicalGroup.add(rightVeins, leftVeins);

  const veinMats: ShaderMaterial[] = [];
  const makeVeinMat = (seed: number, gain: number) => {
    const mat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uSeed: { value: seed },
        uGain: { value: gain },
        uFogDensity: { value: FOG_DENSITY },
      },
      vertexShader: VEIN_VERT,
      fragmentShader: VEIN_FRAG,
    });
    veinMats.push(mat);
    disposables.push(mat);
    return mat;
  };

  const veinCount = isMobile ? 4 : 7;
  const segs = isMobile ? 90 : 150;
  const radial = isMobile ? 5 : 7;
  const buildVein = (theta0: number, sweep: number, r0: number, mirror: boolean, index: number) => {
    const pts: Vector3[] = [];
    const steps = 8;
    const top = 5.6 + rand() * 1.6;
    const fall = 11.5 + rand() * 2.5;
    for (let k = 0; k <= steps; k += 1) {
      const t = k / steps;
      const theta = theta0 + sweep * t + 0.16 * Math.sin(t * Math.PI * 2 + index);
      const r = r0 + 0.55 * Math.sin(t * Math.PI * 1.3 + index * 1.7);
      const x = r * Math.cos(theta);
      // Veins that wrap in front are pulled back so they never pass between camera and knot.
      const sinT = Math.sin(theta);
      const z = sinT > 0 ? -r * sinT * 0.95 - 0.6 : -r * sinT * 0.8 - 0.3;
      pts.push(new Vector3(mirror ? -x : x, top - t * fall + 0.35 * Math.sin(t * 7 + index), z));
    }
    const geo = taperedTube(pts, segs, radial, 0.034 + rand() * 0.018, 0.0025);
    const mat = makeVeinMat(rand(), 0.85);
    const mesh = new Mesh(geo, mat);
    disposables.push(geo);

    // One fine side root branching off the main vein.
    const at = Math.floor(steps * (0.3 + rand() * 0.25));
    const origin = pts[at];
    const outward = new Vector3(origin.x, 0, origin.z).normalize();
    const branchPts = [0, 1, 2, 3].map((j) => {
      const t = j / 3;
      return origin
        .clone()
        .addScaledVector(outward, t * 1.1)
        .add(new Vector3(0, -t * 2.2 - t * t * 0.6, -t * 0.5));
    });
    const bGeo = taperedTube(branchPts, Math.round(segs / 3), radial - 2, 0.014, 0.0015);
    const bMesh = new Mesh(bGeo, makeVeinMat(rand(), 0.7));
    disposables.push(bGeo);
    return [mesh, bMesh];
  };

  for (let i = 0; i < veinCount; i += 1) {
    const f = i / (veinCount - 1);
    const theta0 = MathUtils.lerp(-1.05, 1.35, f) + (rand() - 0.5) * 0.2;
    const sweep = (rand() - 0.5) * 1.1;
    const r0 = 3.8 + rand() * 1.4;
    rightVeins.add(...buildVein(theta0, sweep, r0, false, i));
    leftVeins.add(...buildVein(theta0, sweep, r0, true, i + 11));
  }
  leftVeins.visible = isMobile;

  // ── 2. State 07: oceanic caustic water surface & abyss ──────────────────
  const oceanicGroup = new Group();
  oceanicGroup.position.set(1.5, WATER_Y, -1.2);
  oceanicGroup.visible = false;

  const waterGeo = new PlaneGeometry(48, 48, isMobile ? 28 : 56, isMobile ? 28 : 56);
  const waterMat = new ShaderMaterial({
    vertexShader: WATER_SURFACE_VERT,
    fragmentShader: WATER_SURFACE_FRAG,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uFogDensity: { value: FOG_DENSITY * 0.55 },
    },
  });
  const waterSurface = new Mesh(waterGeo, waterMat);
  waterSurface.rotation.x = -Math.PI / 2;
  oceanicGroup.add(waterSurface);
  disposables.push(waterGeo, waterMat);

  // Volumetric caustic light sheets falling from the surface through the chamber.
  const shaftMats: ShaderMaterial[] = [];
  const shaftGeo = new PlaneGeometry(1, 17, 1, 1);
  disposables.push(shaftGeo);
  const shaftSpecs = isMobile
    ? [
        { x: -1.8, z: -3.2, w: 1.6, rz: 0.12, ry: 0.3, seed: 0.1, gain: 0.2 },
        { x: 0.2, z: -4.4, w: 2.6, rz: -0.06, ry: -0.2, seed: 0.47, gain: 0.24 },
        { x: 1.9, z: -2.6, w: 1.4, rz: -0.15, ry: -0.35, seed: 0.83, gain: 0.18 },
      ]
    : [
        { x: -4.6, z: -3.8, w: 2.4, rz: 0.16, ry: 0.35, seed: 0.1, gain: 0.14 },
        { x: -1.8, z: -5.2, w: 3.4, rz: 0.08, ry: 0.15, seed: 0.33, gain: 0.18 },
        { x: 0.4, z: -3.4, w: 2.2, rz: -0.05, ry: -0.1, seed: 0.58, gain: 0.26 },
        { x: 2.6, z: -4.6, w: 3.0, rz: -0.12, ry: -0.3, seed: 0.71, gain: 0.22 },
        { x: 4.8, z: -6.2, w: 2.6, rz: -0.2, ry: -0.42, seed: 0.92, gain: 0.16 },
      ];
  for (const s of shaftSpecs) {
    const mat = new ShaderMaterial({
      vertexShader: LIGHT_SHAFT_VERT,
      fragmentShader: LIGHT_SHAFT_FRAG,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uSeed: { value: s.seed },
        uGain: { value: s.gain },
        uFogDensity: { value: FOG_DENSITY * 0.6 },
      },
    });
    const shaft = new Mesh(shaftGeo, mat);
    shaft.scale.x = s.w;
    shaft.position.set(s.x, -8.3, s.z);
    shaft.rotation.set(0, s.ry, s.rz);
    oceanicGroup.add(shaft);
    shaftMats.push(mat);
    disposables.push(mat);
  }

  // Ascending bubbles & marine particles
  const bubbleCount = isMobile ? 90 : 210;
  const bubbleHeight = 17;
  const bPos = new Float32Array(bubbleCount * 3);
  const bSeed = new Float32Array(bubbleCount * 3);
  for (let i = 0; i < bubbleCount; i += 1) {
    const ang = rand() * Math.PI * 2;
    const rad = 1.6 + rand() * (isMobile ? 3.2 : 5.4);
    bPos[i * 3] = Math.cos(ang) * rad;
    bPos[i * 3 + 1] = -rand() * bubbleHeight;
    bPos[i * 3 + 2] = Math.sin(ang) * rad - 1.4;
    bSeed[i * 3] = rand();
    bSeed[i * 3 + 1] = rand();
    bSeed[i * 3 + 2] = rand();
  }
  const bubbleGeo = new BufferGeometry();
  bubbleGeo.setAttribute('position', new Float32BufferAttribute(bPos, 3));
  bubbleGeo.setAttribute('aSeed', new Float32BufferAttribute(bSeed, 3));
  const bubbleMat = new ShaderMaterial({
    vertexShader: BUBBLE_VERT,
    fragmentShader: BUBBLE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uHeight: { value: bubbleHeight },
    },
  });
  const bubblePoints = new Points(bubbleGeo, bubbleMat);
  bubblePoints.frustumCulled = false;
  oceanicGroup.add(bubblePoints);
  disposables.push(bubbleGeo, bubbleMat);

  // Ethereal jellyfish drifting deep in the fog.
  const jellyGeo = new SphereGeometry(0.4, isMobile ? 18 : 28, isMobile ? 10 : 16, 0, Math.PI * 2, 0, Math.PI * 0.55);
  disposables.push(jellyGeo);
  const jellies: { group: Group; mats: ShaderMaterial[]; baseX: number; baseY: number; phase: number }[] = [];
  const jellySpecs = isMobile
    ? [
        { x: -1.4, y: -6.6, z: -4.2, scale: 0.85, phase: 0.4, tint: ORCHID, rim: CORAL },
        { x: 1.6, y: -10.6, z: -5.6, scale: 0.7, phase: 2.6, tint: CORAL, rim: ORCHID },
      ]
    : [
        { x: 3.6, y: -6.4, z: -4.8, scale: 1.0, phase: 0.4, tint: ORCHID, rim: CORAL },
        { x: 5.4, y: -10.2, z: -7.6, scale: 0.8, phase: 2.6, tint: CORAL, rim: ORCHID },
        { x: -1.4, y: -12.6, z: -9.5, scale: 0.9, phase: 4.1, tint: CYAN, rim: ORCHID },
        { x: 2.2, y: -14.2, z: -8.4, scale: 0.6, phase: 5.3, tint: ORCHID, rim: CYAN },
      ];
  const tendrilCount = isMobile ? 5 : 8;
  for (const js of jellySpecs) {
    const jGroup = new Group();
    jGroup.position.set(js.x, js.y, js.z);
    jGroup.scale.setScalar(js.scale);
    const bellMat = new ShaderMaterial({
      vertexShader: JELLY_VERT,
      fragmentShader: JELLY_FRAG,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPhase: { value: js.phase },
        uTint: { value: new Color(...js.tint) },
        uRim: { value: new Color(...js.rim) },
        uFogDensity: { value: FOG_DENSITY },
      },
    });
    const tendrilMat = new ShaderMaterial({
      vertexShader: TENDRIL_VERT,
      fragmentShader: TENDRIL_FRAG,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPhase: { value: js.phase },
        uTint: { value: new Color(...js.tint) },
        uRim: { value: new Color(...js.rim) },
        uFogDensity: { value: FOG_DENSITY },
      },
    });
    jGroup.add(new Mesh(jellyGeo, bellMat));
    for (let t = 0; t < tendrilCount; t += 1) {
      const a = (t / tendrilCount) * Math.PI * 2;
      const rr = 0.22 + 0.08 * Math.sin(t * 3.1);
      const len = 1.6 + rand() * 0.9;
      const tCurve = new CatmullRomCurve3([
        new Vector3(Math.cos(a) * rr, 0.02, Math.sin(a) * rr),
        new Vector3(Math.cos(a) * rr * 0.8, -len * 0.4, Math.sin(a) * rr * 0.8),
        new Vector3(Math.cos(a) * rr * 0.55, -len, Math.sin(a) * rr * 0.55),
      ]);
      const tGeo = new TubeGeometry(tCurve, 24, 0.0045, 4, false);
      jGroup.add(new Mesh(tGeo, tendrilMat));
      disposables.push(tGeo);
    }
    oceanicGroup.add(jGroup);
    jellies.push({ group: jGroup, mats: [bellMat, tendrilMat], baseX: js.x, baseY: js.y, phase: js.phase });
    disposables.push(bellMat, tendrilMat);
  }

  const layout = ({ knotX, organismX, mobile }: { knotX: number; organismX: number; mobile: boolean }) => {
    botanicalGroup.position.x = knotX;
    botanicalGroup.scale.setScalar(mobile ? 0.62 : 1);
    leftVeins.visible = mobile;
    oceanicGroup.position.x = organismX;
  };

  const update = (elapsed: number, cameraY: number, ptrX: number, ptrY: number) => {
    const botVisible = cameraY < -52 && cameraY > -84;
    botanicalGroup.visible = botVisible;
    if (botVisible) {
      botanicalGroup.rotation.y = Math.sin(elapsed * 0.12) * 0.06 + (ptrX - 0.5) * 0.08;
      for (const m of veinMats) m.uniforms.uTime.value = elapsed;
    }

    const oceanVisible = cameraY < -64 && cameraY > -98;
    oceanicGroup.visible = oceanVisible;
    if (oceanVisible) {
      waterMat.uniforms.uTime.value = elapsed;
      bubbleMat.uniforms.uTime.value = elapsed;
      for (const sm of shaftMats) {
        sm.uniforms.uTime.value = elapsed;
      }
      for (const j of jellies) {
        for (const m of j.mats) m.uniforms.uTime.value = elapsed;
        j.group.position.y = j.baseY + Math.sin(elapsed * 0.5 + j.phase) * 0.45;
        j.group.position.x = j.baseX + Math.cos(elapsed * 0.3 + j.phase) * 0.25 + (ptrX - 0.5) * 0.2;
        j.group.rotation.z = Math.sin(elapsed * 0.4 + j.phase) * 0.12 + MathUtils.clamp((ptrY - 0.5) * 0.12, -0.12, 0.12);
      }
    }
  };

  return { botanicalGroup, oceanicGroup, layout, update };
}
