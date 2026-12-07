// ─────────────────────────────────────────────────────────────────────────────
// STATE 06 · OCEAN LIFE (v4 §10B, Venom's Dec 4 direction)
//
// Below the water surface: a shark and an axolotl swim a choreographed pair
// (they circle each other like the two strands of the helix), a humpback
// whale cruises past with a school of fish that dissolve into points of
// light, and the tree's roots have become glowing coral on the sea floor.
//
// All creatures are TEMP procedural stand-ins built with the creature kit.
// ─────────────────────────────────────────────────────────────────────────────
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LineSegments,
  MathUtils,
  Mesh,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three';
import { C, CREATURE_FRAG, CreatureBuilder, creatureMaterial, type V3 } from './creature-kit.ts';
import { applyCreatureLook, createLazyCreature, extractMeshGeometry } from './creature-loader.ts';

type Disposables = { dispose: () => void }[];

const PAIR_CENTRE = new Vector3(-1.7, -85.8, 1.6);
const WHALE_ORBIT = { x: 0.5, y: -90.2, z: -10.5, r: 7.5 };
const FLOOR_Y = -93.6;

// ── Geometry ─────────────────────────────────────────────────────────────────
function sharkGeo(d: boolean) {
  const b = new CreatureBuilder();
  const prof = (t: number) => (t < 0.3 ? Math.sqrt(t / 0.3) : Math.pow(1 - (t - 0.3) / 0.7, 1.15) * 0.93 + 0.07);
  const mark = (p: Vector3, n: Vector3) => {
    if (Math.abs(n.z) > 0.75 && Math.abs(p.y) < 0.035 && p.x > -0.85 && p.x < 0.75 && Math.abs(p.x * 37) % 2 < 0.8) return 2;
    return n.y < -0.25 ? 1 : 0;
  };
  b.tube([[1.2, -0.02, 0], [0.8, 0.02, 0], [0.2, 0.04, 0], [-0.5, 0.0, 0], [-1.05, 0.04, 0]], (t) => [0.27 * prof(t), 0.22 * prof(t)], mark, {
    segs: d ? 22 : 14,
    radial: d ? 12 : 8,
  });
  b.fin([[0.28, 0.2, 0], [-0.18, 0.18, 0], [-0.06, 0.64, 0]], 0);
  b.fin([[-0.62, 0.1, 0], [-0.78, 0.08, 0], [-0.76, 0.24, 0]], 0);
  b.fin([[-0.6, -0.08, 0], [-0.76, -0.07, 0], [-0.74, -0.2, 0]], 0);
  b.fin([[-1.0, 0.04, 0], [-1.48, 0.58, 0], [-1.24, 0.03, 0]], 0);
  b.fin([[-1.0, 0.02, 0], [-1.24, 0.02, 0], [-1.36, -0.34, 0]], 0);
  for (const z of [1, -1]) {
    b.fin([[0.48, -0.12, 0.14 * z], [0.16, -0.12, 0.17 * z], [0.0, -0.3, 0.66 * z]], 1, 1);
    b.ellipsoid([0.92, 0.07, 0.085 * z], [0.025, 0.022, 0.02], 2, { detail: 1 });
    for (let g = 0; g < 4; g += 1) b.fin([[0.58 - g * 0.05, 0.05, 0.2 * z], [0.58 - g * 0.05, -0.1, 0.19 * z], [0.56 - g * 0.05, -0.02, 0.215 * z]], 0);
  }
  return b.build();
}

function axolotlGeo(d: boolean) {
  const b = new CreatureBuilder();
  b.tube([[0.36, 0, 0], [0.15, 0, 0], [-0.15, 0.0, 0], [-0.55, 0.012, 0]], (t) => {
    if (t < 0.2) return [0.085, 0.11];
    const k = (t - 0.2) / 0.8;
    return [0.085 * (1 - k) + 0.012, 0.085 * Math.pow(1 - k, 1.6) + 0.006];
  }, (_p, n) => (n.y > 0.65 ? 0.75 : 1), { segs: d ? 28 : 16, radial: d ? 18 : 12 });
  b.ellipsoid([0.3, 0.0, 0], [0.12, 0.072, 0.135], 1, { detail: d ? 3 : 2 });
  b.fin([[-0.08, 0.07, 0], [-0.56, 0.025, 0], [-0.32, 0.14, 0]], 0.85);
  b.fin([[-0.12, -0.06, 0], [-0.56, 0.0, 0], [-0.34, -0.11, 0]], 0.85);
  for (const z of [1, -1]) {
    // Four short legs with splayed toes.
    for (const x of [0.17, -0.12]) {
      b.tube([[x, -0.03, 0.07 * z], [x + 0.03, -0.08, 0.14 * z], [x + 0.06, -0.1, 0.2 * z]], () => [0.016, 0.016], 1, { segs: 5, radial: 8, part: 1 });
      for (const a of [-0.5, 0, 0.5]) b.cone([x + 0.06, -0.1, 0.2 * z], [x + 0.06 + Math.sin(a) * 0.05, -0.11, (0.2 + Math.cos(a) * 0.05) * z], 0.008, 1, { radial: 6, part: 1 });
    }
    // Feathery external gills: three glowing stalks with fronds.
    for (let g = 0; g < 3; g += 1) {
      const y0 = 0.02 + g * 0.035;
      const tip: V3 = [0.08 - g * 0.03, 0.15 + g * 0.05, (0.25 - g * 0.02) * z];
      b.tube([[0.25, y0, 0.11 * z], [0.18, y0 + 0.07, 0.2 * z], tip], () => [0.012, 0.012], 2, { segs: 7, radial: 8 });
      for (let f = 0; f < 5; f += 1) {
        const t = 0.35 + f * 0.13;
        const px = 0.25 + (tip[0] - 0.25) * t;
        const py = y0 + (tip[1] - y0) * t;
        const pz = (0.11 + (Math.abs(tip[2]) - 0.11) * t) * z;
        b.cone([px, py, pz], [px - 0.035, py + 0.03, pz + 0.025 * z], 0.006, 2, { radial: 6 });
      }
    }
    b.ellipsoid([0.37, 0.045, 0.095 * z], [0.016, 0.016, 0.012], 0, { detail: 2 });
  }
  return b.build();
}

function whaleGeo(d: boolean) {
  const b = new CreatureBuilder();
  const prof = (t: number) => {
    const pts = [[0, 0.32], [0.18, 0.84], [0.45, 0.82], [0.7, 0.5], [0.88, 0.2], [1, 0.1]];
    for (let i = 0; i < pts.length - 1; i += 1) {
      if (t <= pts[i + 1][0]) {
        const k = (t - pts[i][0]) / (pts[i + 1][0] - pts[i][0]);
        return pts[i][1] + (pts[i + 1][1] - pts[i][1]) * (k * k * (3 - 2 * k));
      }
    }
    return 0.1;
  };
  let seed = 3;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const mark = (p: Vector3, n: Vector3) => {
    if (n.y < -0.3 && p.x > -0.5) return Math.floor(p.z * 14 + 100) % 2 === 0 ? 1 : 0.55;
    if (rnd() < 0.025 && n.y > -0.2) return 2;
    return n.y < -0.45 ? 0.8 : 0;
  };
  b.tube([[3.5, -0.05, 0], [2.6, 0.1, 0], [1, 0.15, 0], [-1, 0.05, 0], [-2.6, 0, 0], [-3.3, 0, 0]], (t) => [prof(t) * 0.82, prof(t)], mark, {
    segs: d ? 30 : 18,
    radial: d ? 16 : 10,
  });
  b.fin([[-1.4, 0.55, 0], [-1.9, 0.5, 0], [-1.75, 0.82, 0]], 0);
  for (const z of [1, -1]) {
    b.fin([[1.7, -0.3, 0.62 * z], [0.95, -0.36, 0.68 * z], [0.35, -0.95, 3.0 * z], [0.85, -0.85, 2.85 * z]], (_p, n) => (n.y < 0 ? 1 : 0.15), 1);
    b.fin([[-3.2, 0.0, 0.02 * z], [-4.05, 0.08, 1.45 * z], [-3.85, 0.02, 0.6 * z], [-3.62, 0.0, 0.05 * z]], 0, 0);
    b.ellipsoid([2.25, -0.12, 0.62 * z], [0.05, 0.04, 0.03], 2, { detail: 1 });
  }
  return b.build();
}

function fishGeo() {
  const b = new CreatureBuilder();
  b.tube([[0.09, 0, 0], [0.02, 0.004, 0], [-0.07, 0, 0]], (t) => [0.03 * Math.sin(Math.PI * Math.min(1, 0.15 + t)), 0.014 * Math.sin(Math.PI * Math.min(1, 0.15 + t))], (_p, n) => (n.y < -0.2 ? 1 : 0.3), {
    segs: 5,
    radial: 6,
  });
  b.fin([[-0.06, 0, 0], [-0.11, 0.035, 0], [-0.1, -0.035, 0]], 0.6);
  return b.build();
}

function coralGeo(d: boolean) {
  const b = new CreatureBuilder();
  let seed = 11;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const branch = (base: Vector3, dir: Vector3, len: number, r: number, depth: number, hue: number) => {
    const end = base.clone().addScaledVector(dir, len);
    const mid = base.clone().lerp(end, 0.5).add(new Vector3((rnd() - 0.5) * len * 0.3, 0, (rnd() - 0.5) * len * 0.3));
    b.tube([[base.x, base.y, base.z], [mid.x, mid.y, mid.z], [end.x, end.y, end.z]], (t) => [r * (1 - 0.45 * t), r * (1 - 0.45 * t)], hue, {
      segs: d ? 5 : 3,
      radial: d ? 6 : 5,
    });
    if (depth === 0) {
      b.ellipsoid([end.x, end.y, end.z], [r * 1.5, r * 1.5, r * 1.5], 2, { detail: 1 });
      return;
    }
    const kids = 2 + (rnd() < 0.4 ? 1 : 0);
    for (let k = 0; k < kids; k += 1) {
      const nd = dir.clone().add(new Vector3((rnd() - 0.5) * 1.3, 0.25 + rnd() * 0.4, (rnd() - 0.5) * 1.3)).normalize();
      branch(end, nd, len * (0.62 + rnd() * 0.15), r * 0.62, depth - 1, hue);
    }
  };
  const clumps: V3[] = [[-3.2, 0, -4.5], [-1.2, 0, -6.5], [1.5, 0, -5.2], [3.8, 0, -3.4], [5.2, 0, -7.5], [-4.8, 0, -1.2], [2.6, 0, 0.6], [0.2, 0, -2.8]];
  clumps.forEach((c, i) => {
    const roots = 2 + (i % 3);
    for (let r = 0; r < roots; r += 1) {
      const dir = new Vector3((rnd() - 0.5) * 0.6, 1, (rnd() - 0.5) * 0.6).normalize();
      branch(new Vector3(c[0] + (rnd() - 0.5) * 0.5, FLOOR_Y - 0.2, c[2] + (rnd() - 0.5) * 0.5), dir, 0.55 + rnd() * 0.45, 0.07, d ? 3 : 2, i % 2 === 0 ? 0 : 1);
    }
  });
  return b.build();
}

// ── Fish school (instanced) and the points of light it becomes ───────────────
// Combines whale-avoiding organic flocking with smooth mathematical formations
// (spiral, torus, helix, Fibonacci ring) before dissolving into starlight.
const SCHOOL_GLSL = /* glsl */ `
  uniform vec3 uCentre;
  uniform float uTime, uLightify, uFormMix;
  vec3 schoolPos(vec4 orb, out vec3 fwd) {
    float idx = orb.z * 3.183;
    float a = orb.z + uTime * orb.w;
    // Orbiting boid motion with flow turbulence around the whale.
    vec3 boid = uCentre + vec3(
      cos(a) * orb.x + sin(uTime * 0.7 + idx) * 0.32,
      orb.y + sin(uTime * 0.8 + orb.z * 3.0) * 0.25,
      sin(a) * orb.x * 0.78
    );
    vec3 boidFwd = normalize(vec3(-sin(a), cos(uTime * 0.8 + orb.z * 3.0) * 0.08, cos(a) * 0.78) * sign(orb.w));

    // Periodic mathematical formation: cycles smoothly between spiral, torus, helix, Fibonacci ring.
    float mode = mod(floor(uTime * 0.14), 3.0);
    float u = fract(orb.z * 0.15915 + orb.x * 0.27);
    float ph = u * 6.28318 * 3.0 + uTime * 0.38 * sign(orb.w);
    vec3 mathOff;
    if (mode < 0.5) {
      // Logarithmic spiral
      float sr = 1.1 + u * 2.8;
      mathOff = vec3(cos(ph) * sr, (u - 0.5) * 1.4, sin(ph) * sr);
    } else if (mode < 1.5) {
      // Torus knot flow
      float tr = 2.2 + 0.75 * cos(ph * 2.0);
      mathOff = vec3(cos(ph * 0.333) * tr, 0.75 * sin(ph * 2.0), sin(ph * 0.333) * tr);
    } else {
      // Double-helix / Fibonacci ring
      float fibR = 0.85 + sqrt(u) * 2.55;
      float fibA = orb.z * 13.7508 + uTime * 0.35;
      mathOff = vec3(cos(fibA) * fibR, sin(u * 6.28318 + uTime * 0.6) * 0.85, sin(fibA) * fibR);
    }
    vec3 mathPos = uCentre + mathOff;
    vec3 mathFwd = normalize(vec3(-mathOff.z, 0.08 * cos(ph), mathOff.x + 0.001));

    fwd = normalize(mix(boidFwd, mathFwd, uFormMix));
    return mix(boid, mathPos, uFormMix);
  }
`;
const FISH_VERT = /* glsl */ `
  attribute vec3 aBary;
  attribute float aMark;
  attribute vec4 aOrb;
  ${SCHOOL_GLSL}
  varying vec3 vWorld, vBary, vLocal, vN;
  varying float vMark;
  void main() {
    vec3 local = position;
    local.z += sin(uTime * 11.0 + aOrb.z * 10.0 - position.x * 40.0) * 0.018 * clamp(0.5 - position.x / 0.12, 0.0, 1.0);
    vec3 fwd;
    vec3 c = schoolPos(aOrb, fwd);
    vec3 up = vec3(0.0, 1.0, 0.0);
    vec3 side = normalize(cross(fwd, up));
    vec3 wp = c + (fwd * local.x + up * local.y + side * local.z) * (1.6 * (1.0 - uLightify));
    vLocal = position;
    vBary = aBary;
    vMark = aMark;
    vN = normalize(mat3(viewMatrix) * (fwd * normal.x + up * normal.y + side * normal.z));
    vWorld = wp;
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  }
`;
const LIGHT_VERT = /* glsl */ `
  attribute vec4 aOrb;
  attribute vec3 aCol;
  uniform float uPixels, uConstellate;
  ${SCHOOL_GLSL}
  varying vec3 vCol;
  void main() {
    vec3 fwd;
    vec3 c = schoolPos(aOrb, fwd);
    // Freed of their bodies, the lights drift upward and assemble into a rotating constellation.
    c.y += uLightify * uLightify * (2.5 + fract(aOrb.z * 7.3) * 5.0);
    c.xz += (c.xz - uCentre.xz) * uLightify * 0.8;
    float ca = aOrb.z + uTime * 0.14;
    float cr = 2.6 + fract(aOrb.x * 0.71) * 3.8;
    vec3 conPos = uCentre + vec3(cos(ca) * cr, -2.5 + (fract(aOrb.z * 3.7) - 0.5) * 4.5, sin(ca) * cr);
    c = mix(c, conPos, uConstellate);
    vCol = mix(aCol, vec3(0.5922, 0.2784, 1.0), uConstellate * 0.45);
    vec4 mv = viewMatrix * vec4(c, 1.0);
    gl_PointSize = (0.06 + 0.11 * uLightify + 0.04 * uConstellate) * uPixels / max(-mv.z, 0.1);
    gl_Position = projectionMatrix * mv;
  }
`;
const LIGHT_FRAG = /* glsl */ `
  uniform float uLightify, uFade;
  varying vec3 vCol;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = dot(p, p);
    if (r > 1.0) discard;
    float g = exp(-r * 4.0) + 0.4 * exp(-r * 18.0);
    gl_FragColor = vec4(vCol * g * uLightify * uFade, 1.0);
  }
`;

export interface OceanLife {
  root: Group;
  update(dt: number, time: number, morph: number, camY: number, pixels: number): void;
}

export function createOceanLife(isMobile: boolean, disposables: Disposables): OceanLife {
  const root = new Group();
  root.name = 'ocean-life';
  const d = !isMobile;

  // Shark and axolotl: a choreographed pair.
  const sGeo = sharkGeo(d);
  const sMat = creatureMaterial({
    dark: C.mix(C.scale(C.blue, 0.16), C.obsidian, 0.4),
    light: C.scale(C.ivory, 0.62),
    rim: C.scale(C.cyan, 0.5),
    glow: C.cyan,
    wire: 0.18,
    swim: { amp: 0.13, freq: 3.4, k: 2.2, headX: 1.2, tailX: -1.48, flap: 0.06 },
  });
  const shark = new Mesh(sGeo, sMat);
  shark.name = 'shark-temp-procedural';
  shark.frustumCulled = false;
  root.add(shark);

  const aGeo = axolotlGeo(d);
  const aMat = creatureMaterial({
    dark: C.mix(C.scale(C.orchid, 0.35), C.scale(C.ultraviolet, 0.3), 0.5),
    light: C.mix(C.scale(C.ivory, 0.85), C.scale(C.orchid, 0.8), 0.35),
    rim: C.scale(C.cyan, 0.72),
    glow: C.mix(C.orchid, C.cyan, 0.35),
    wire: 0.0,
    swim: { amp: 0.06, freq: 2.4, k: 6.0, headX: 0.42, tailX: -0.56, flap: 0.3 },
  });
  aMat.uniforms.uGlowAmt.value = 1.65;
  const axolotl = new Mesh(aGeo, aMat);
  axolotl.name = 'axolotl-temp-procedural';
  axolotl.scale.setScalar(1.7);
  axolotl.frustumCulled = false;
  root.add(axolotl);

  // Whale.
  const wGeo = whaleGeo(d);
  const wMat = creatureMaterial({
    dark: C.mix(C.scale(C.blue, 0.13), C.obsidian, 0.5),
    light: C.scale(C.ivory, 0.7),
    rim: C.scale(C.teal, 0.6),
    glow: C.teal,
    wire: 0.0,
    swim: { amp: 0.28, freq: 0.85, k: 0.55, headX: 3.5, tailX: -4.05, axis: [0, 1], flap: 0.035 },
  });
  const whale = new Mesh(wGeo, wMat);
  whale.name = 'whale-temp-procedural';
  whale.frustumCulled = false;
  root.add(whale);

  // Lazy-loaded meshopt GLBs (IMG_0712 crystal shark & IMG_0714 starry whale)
  const lazyShark = createLazyCreature({
    url: '/models/shark.glb',
    name: 'shark-crystal-glb',
    targetSize: 2.65,
    alignYaw: Math.PI / 2,
    preferredClips: ['Swim'],
    styleMaterial: (mat) => {
      mat.color.setHex(0x88f4ff);
      mat.roughness = 0.06;
      mat.metalness = 0.38;
      mat.emissive.setHex(0x005577);
      mat.emissiveIntensity = 0.06;
      mat.opacity = 0.72;
      applyCreatureLook(mat, 'crystal', 0x00f5ff);
    },
    disposables,
  });
  root.add(lazyShark.state.group);

  const lazyWhale = createLazyCreature({
    url: '/models/whale.glb',
    name: 'whale-starry-glb',
    targetSize: 7.4,
    alignYaw: Math.PI / 2,
    preferredClips: ['Swim'],
    styleMaterial: (mat) => {
      mat.color.setHex(0x162b5a);
      mat.roughness = 0.18;
      mat.metalness = 0.42;
      mat.emissive.setHex(0x082840);
      mat.emissiveIntensity = 0.05;
      mat.opacity = 0.82;
      applyCreatureLook(mat, 'starry', 0x00ffcf);
    },
    disposables,
  });
  root.add(lazyWhale.state.group);

  // Fish school around the whale.
  const FN = isMobile ? 110 : 280;
  const fBase = fishGeo();
  const fGeo = new InstancedBufferGeometry();
  for (const name of ['position', 'normal', 'aBary', 'aMark']) fGeo.setAttribute(name, fBase.getAttribute(name));
  const orb = new Float32Array(FN * 4);
  const fcol = new Float32Array(FN * 3);
  const lightCols = [C.cyan, C.teal, C.ultraviolet, C.ivory, C.emerald, C.orchid];
  for (let i = 0; i < FN; i += 1) {
    orb[i * 4] = 1.6 + Math.random() * 2.2;
    orb[i * 4 + 1] = (Math.random() - 0.5) * 1.8;
    orb[i * 4 + 2] = Math.random() * Math.PI * 2;
    orb[i * 4 + 3] = (0.32 + Math.random() * 0.22) * (i % 7 === 0 ? -1 : 1);
    const c = lightCols[i % lightCols.length];
    fcol.set(c, i * 3);
  }
  fGeo.setAttribute('aOrb', new InstancedBufferAttribute(orb, 4));
  fGeo.instanceCount = FN;
  const schoolCentre = new Vector3();
  const fMat = new ShaderMaterial({
    vertexShader: FISH_VERT,
    fragmentShader: CREATURE_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uLightify: { value: 0 },
      uFormMix: { value: 0 },
      uCentre: { value: schoolCentre },
      uFade: { value: 1 },
      uWire: { value: 0.3 },
      uGlowAmt: { value: 1 },
      uDark: { value: new Vector3(...C.scale(C.blue, 0.25)) },
      uLightCol: { value: new Vector3(...C.scale(C.ivory, 0.8)) },
      uRim: { value: new Vector3(...C.scale(C.cyan, 0.6)) },
      uGlow: { value: new Vector3(...C.cyan) },
      uLightDir: { value: new Vector3(0.3, 1, 0.4) },
    },
    side: DoubleSide,
    transparent: true,
  });
  const school = new Mesh(fGeo, fMat);
  school.frustumCulled = false;
  root.add(school);

  const lGeo = new BufferGeometry();
  lGeo.setAttribute('position', new BufferAttribute(new Float32Array(FN * 3), 3));
  lGeo.setAttribute('aOrb', new BufferAttribute(orb, 4));
  lGeo.setAttribute('aCol', new BufferAttribute(fcol, 3));
  const lMat = new ShaderMaterial({
    vertexShader: LIGHT_VERT,
    fragmentShader: LIGHT_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uLightify: { value: 0 },
      uConstellate: { value: 0 },
      uFormMix: { value: 0 },
      uCentre: { value: schoolCentre },
      uPixels: { value: 800 },
      uFade: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const lights = new Points(lGeo, lMat);
  lights.frustumCulled = false;
  root.add(lights);

  // Constellation star-lines connecting orbiting light nodes during Ocean → Space.
  const CN = Math.min(FN, 72);
  const conOrb = new Float32Array(CN * 2 * 4);
  for (let i = 0; i < CN; i += 1) {
    const j = (i + 1 + (i % 3)) % CN;
    for (let k = 0; k < 4; k += 1) {
      conOrb[i * 8 + k] = orb[i * 4 + k];
      conOrb[i * 8 + 4 + k] = orb[j * 4 + k];
    }
  }
  const conGeo = new BufferGeometry();
  conGeo.setAttribute('position', new BufferAttribute(new Float32Array(CN * 2 * 3), 3));
  conGeo.setAttribute('aOrb', new BufferAttribute(conOrb, 4));
  const conMat = new ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute vec4 aOrb;
      uniform float uConstellate;
      ${SCHOOL_GLSL}
      void main() {
        vec3 fwd;
        vec3 c = schoolPos(aOrb, fwd);
        c.y += uLightify * uLightify * (2.5 + fract(aOrb.z * 7.3) * 5.0);
        c.xz += (c.xz - uCentre.xz) * uLightify * 0.8;
        float ca = aOrb.z + uTime * 0.14;
        float cr = 2.6 + fract(aOrb.x * 0.71) * 3.8;
        vec3 conPos = uCentre + vec3(cos(ca) * cr, -2.5 + (fract(aOrb.z * 3.7) - 0.5) * 4.5, sin(ca) * cr);
        c = mix(c, conPos, uConstellate);
        gl_Position = projectionMatrix * viewMatrix * vec4(c, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uConstellate, uFade;
      void main() {
        float a = uConstellate * uFade * 0.42;
        if (a < 0.005) discard;
        gl_FragColor = vec4(vec3(0.0, 0.9608, 1.0) * a, 1.0);
      }
    `,
    uniforms: {
      uTime: { value: 0 },
      uLightify: { value: 0 },
      uFormMix: { value: 0 },
      uConstellate: { value: 0 },
      uCentre: { value: schoolCentre },
      uFade: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const constellation = new LineSegments(conGeo, conMat);
  constellation.frustumCulled = false;
  root.add(constellation);

  // Coral → cosmic dust particles sampled from cGeo vertices.
  const cGeo = coralGeo(d);
  const cPosAttr = cGeo.getAttribute('position');
  const CD_STEP = d ? 2 : 5;
  const cdCount = Math.max(1, Math.floor(cPosAttr.count / CD_STEP));
  const cdPos = new Float32Array(cdCount * 3);
  const cdSeed = new Float32Array(cdCount * 3);
  for (let i = 0; i < cdCount; i += 1) {
    const idx = i * CD_STEP;
    cdPos[i * 3] = cPosAttr.getX(idx);
    cdPos[i * 3 + 1] = cPosAttr.getY(idx);
    cdPos[i * 3 + 2] = cPosAttr.getZ(idx);
    cdSeed[i * 3] = ((i * 1973) % 997) / 997;
    cdSeed[i * 3 + 1] = ((i * 3571) % 997) / 997;
    cdSeed[i * 3 + 2] = ((i * 7919) % 997) / 997;
  }
  const cdGeo = new BufferGeometry();
  cdGeo.setAttribute('position', new BufferAttribute(cdPos, 3));
  cdGeo.setAttribute('aSeed', new BufferAttribute(cdSeed, 3));
  const cdMat = new ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute vec3 aSeed;
      uniform float uTime, uDissolve, uPixels;
      varying float vA;
      varying vec3 vCol;
      void main() {
        vec3 p = position;
        float k = smoothstep(aSeed.x * 0.45, aSeed.x * 0.45 + 0.55, uDissolve);
        p.y += k * (1.8 + aSeed.y * 5.2);
        p.x += sin(uTime * 0.8 + aSeed.z * 20.0) * k * 1.4;
        p.z += cos(uTime * 0.7 + aSeed.y * 18.0) * k * 1.2 - k * 2.2;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((0.03 + 0.08 * aSeed.z) * uPixels / max(-mv.z, 0.2), 1.0, 9.0);
        vA = sin(k * 3.14159) * (0.45 + 0.55 * sin(uTime * 2.0 + aSeed.x * 30.0));
        vCol = mix(vec3(0.0, 1.0, 0.8118), vec3(0.9529, 0.302, 1.0), aSeed.y * 0.7 + k * 0.3);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vA;
      varying vec3 vCol;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float r = dot(c, c);
        if (r > 0.25) discard;
        gl_FragColor = vec4(vCol * exp(-r * 14.0) * vA, 1.0);
      }
    `,
    uniforms: { uTime: { value: 0 }, uDissolve: { value: 0 }, uPixels: { value: 800 } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const coralDust = new Points(cdGeo, cdMat);
  coralDust.frustumCulled = false;
  root.add(coralDust);

  // Whale → celestial points of light sampled from wGeo vertices.
  const wPosAttr = wGeo.getAttribute('position');
  const WD_STEP = d ? 2 : 4;
  const wdCount = Math.max(1, Math.floor(wPosAttr.count / WD_STEP));
  const wdPos = new Float32Array(wdCount * 3);
  const wdSeed = new Float32Array(wdCount * 3);
  for (let i = 0; i < wdCount; i += 1) {
    const idx = i * WD_STEP;
    wdPos[i * 3] = wPosAttr.getX(idx);
    wdPos[i * 3 + 1] = wPosAttr.getY(idx);
    wdPos[i * 3 + 2] = wPosAttr.getZ(idx);
    wdSeed[i * 3] = ((i * 1511) % 991) / 991;
    wdSeed[i * 3 + 1] = ((i * 4219) % 991) / 991;
    wdSeed[i * 3 + 2] = ((i * 6133) % 991) / 991;
  }
  const wdGeo = new BufferGeometry();
  wdGeo.setAttribute('position', new BufferAttribute(wdPos, 3));
  wdGeo.setAttribute('aSeed', new BufferAttribute(wdSeed, 3));
  const wdMat = new ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute vec3 aSeed;
      uniform float uTime, uWhaleLight, uPixels;
      varying float vA;
      varying vec3 vCol;
      void main() {
        vec3 p = position;
        float k = smoothstep(aSeed.x * 0.4, aSeed.x * 0.4 + 0.6, uWhaleLight);
        p.y += k * (1.5 + aSeed.y * 5.8);
        p += normalize(position + vec3(0.01)) * k * (0.8 + aSeed.z * 2.4);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((0.03 + 0.09 * aSeed.z) * uPixels / max(-mv.z, 0.2), 1.0, 10.0);
        vA = smoothstep(0.05, 0.35, k) * (1.0 - smoothstep(0.8, 1.0, uWhaleLight));
        vCol = mix(vec3(0.0, 0.9608, 1.0), vec3(0.9529, 0.302, 1.0), aSeed.y);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vA;
      varying vec3 vCol;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float r = dot(c, c);
        if (r > 0.25) discard;
        gl_FragColor = vec4(vCol * exp(-r * 12.0) * vA, 1.0);
      }
    `,
    uniforms: { uTime: { value: 0 }, uWhaleLight: { value: 0 }, uPixels: { value: 800 } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const whaleLights = new Points(wdGeo, wdMat);
  whaleLights.frustumCulled = false;
  root.add(whaleLights);

  // Roots become coral on the sea floor.
  const cMat = creatureMaterial({
    dark: C.mix(C.scale(C.emerald, 0.18), C.scale(C.ultraviolet, 0.2), 0.5),
    light: C.mix(C.scale(C.orchid, 0.55), C.scale(C.teal, 0.4), 0.4),
    rim: C.scale(C.teal, 0.45),
    glow: C.lime,
    wire: 0.2,
  });
  const coral = new Mesh(cGeo, cMat);
  coral.name = 'root-coral';
  coral.frustumCulled = false;
  root.add(coral);

  disposables.push(sGeo, sMat, aGeo, aMat, wGeo, wMat, fBase, fGeo, fMat, lGeo, lMat, conGeo, conMat, cdGeo, cdMat, wdGeo, wdMat, cGeo, cMat);

  const mats = [sMat, aMat, wMat, cMat];
  const tmp = new Vector3();
  let fishGlbRequested = false;

  return {
    root,
    update(dt, time, morph, camY, pixels) {
      if (morph >= 2.95) {
        lazyShark.ensureLoaded();
        lazyWhale.ensureLoaded();
        if (!fishGlbRequested) {
          fishGlbRequested = true;
          void extractMeshGeometry('/models/fish.glb', 0.16, Math.PI / 2).then((geo) => {
            if (!geo) return;
            for (const name of ['position', 'normal', 'aBary', 'aMark']) {
              const attr = geo.getAttribute(name);
              if (attr) fGeo.setAttribute(name, attr);
            }
            disposables.push(geo);
          });
        }
      }

      root.visible = morph > 3.45 && morph < 4.95 && camY < -78.5 && camY > -104;
      if (!root.visible) return;
      const fade = MathUtils.smoothstep(morph, 3.45, 3.62) * (1 - MathUtils.smoothstep(morph, 4.55, 4.85));
      for (const m of mats) {
        m.uniforms.uTime.value = time;
        m.uniforms.uFade.value = fade;
      }
      // The pair circles a common centre, offset by half a turn, rising and
      // falling in opposition: two strands of one helix; axolotl turns curiously toward shark.
      const w = 0.32;
      for (const [obj, ph, r, bob] of [[shark, 0, 1.75, 0.45], [axolotl, Math.PI, 1.15, -0.45]] as const) {
        const a = time * w + ph;
        obj.position.set(PAIR_CENTRE.x + Math.cos(a) * r, PAIR_CENTRE.y + Math.sin(time * 0.5 + ph) * bob, PAIR_CENTRE.z + Math.sin(a) * r);
        const curiosity = obj === axolotl ? Math.sin(time * 0.9) * 0.28 : 0;
        obj.rotation.set(0, -a - Math.PI / 2 + curiosity, Math.cos(time * 0.5 + ph) * bob * 0.25);
      }
      if (lazyShark.state.ready) {
        shark.visible = false;
        lazyShark.state.group.visible = fade > 0.001;
        lazyShark.state.group.position.copy(shark.position);
        lazyShark.state.group.rotation.copy(shark.rotation);
        if (lazyShark.state.mixer) lazyShark.state.mixer.setTime(time);
        for (const m of lazyShark.state.materials) m.opacity = fade * 0.72;
      } else {
        shark.visible = fade > 0.001;
      }

      // Whale: a long slow arc behind the pair; becomes celestial silhouette -> points of light.
      const wa = time * 0.045 + 1.2;
      const whaleLight = MathUtils.smoothstep(morph, 4.22, 4.68);
      whale.position.set(WHALE_ORBIT.x + Math.cos(wa) * WHALE_ORBIT.r, WHALE_ORBIT.y + Math.sin(time * 0.2) * 0.4, WHALE_ORBIT.z + Math.sin(wa) * WHALE_ORBIT.r * 0.45);
      whale.rotation.set(0, Math.atan2(-Math.cos(wa) * 0.45, -Math.sin(wa)), Math.sin(time * 0.2) * 0.05);
      whaleLights.position.copy(whale.position);
      whaleLights.rotation.copy(whale.rotation);
      wdMat.uniforms.uTime.value = time;
      wdMat.uniforms.uWhaleLight.value = whaleLight;
      wdMat.uniforms.uPixels.value = pixels;
      whaleLights.visible = whaleLight > 0.005;
      const whaleBodyFade = fade * (1 - MathUtils.smoothstep(whaleLight, 0.25, 0.72));

      if (lazyWhale.state.ready) {
        whale.visible = false;
        lazyWhale.state.group.visible = whaleBodyFade > 0.001;
        lazyWhale.state.group.position.copy(whale.position);
        lazyWhale.state.group.rotation.copy(whale.rotation);
        if (lazyWhale.state.mixer) lazyWhale.state.mixer.setTime(time * 0.55);
        for (const m of lazyWhale.state.materials) {
          m.opacity = whaleBodyFade * 0.82;
          m.emissiveIntensity = 0.06 + whaleLight * 0.65;
        }
      } else {
        whale.visible = whaleBodyFade > 0.001;
        wMat.uniforms.uFade.value = whaleBodyFade;
      }

      const coralDissolve = MathUtils.smoothstep(morph, 4.18, 4.66);
      cMat.uniforms.uFade.value = fade * (1 - coralDissolve);
      coral.visible = cMat.uniforms.uFade.value > 0.005;
      cdMat.uniforms.uTime.value = time;
      cdMat.uniforms.uDissolve.value = coralDissolve;
      cdMat.uniforms.uPixels.value = pixels;
      coralDust.visible = coralDissolve > 0.005 && morph < 4.92;

      tmp.set(2.2, 0.3, 0).applyEuler(whale.rotation);
      schoolCentre.copy(whale.position).add(tmp);
      const lightify = MathUtils.smoothstep(morph, 4.2, 4.6);
      const constellate = MathUtils.smoothstep(morph, 4.28, 4.74);
      const formMix = 0.5 + 0.5 * Math.sin(time * 0.28 + morph * 2.1);
      fMat.uniforms.uTime.value = time;
      fMat.uniforms.uLightify.value = lightify;
      fMat.uniforms.uFormMix.value = formMix;
      fMat.uniforms.uFade.value = fade * (1 - lightify);
      school.visible = lightify < 0.99;
      lMat.uniforms.uTime.value = time;
      lMat.uniforms.uLightify.value = lightify;
      lMat.uniforms.uConstellate.value = constellate;
      lMat.uniforms.uFormMix.value = formMix;
      lMat.uniforms.uPixels.value = pixels;
      lMat.uniforms.uFade.value = MathUtils.smoothstep(morph, 3.45, 3.62) * (1 - MathUtils.smoothstep(morph, 4.85, 4.95));
      lights.visible = lightify > 0.001;
      conMat.uniforms.uTime.value = time;
      conMat.uniforms.uLightify.value = lightify;
      conMat.uniforms.uFormMix.value = formMix;
      conMat.uniforms.uConstellate.value = constellate;
      conMat.uniforms.uFade.value = lMat.uniforms.uFade.value;
      constellation.visible = constellate > 0.01 && lights.visible;
    },
  };
}
