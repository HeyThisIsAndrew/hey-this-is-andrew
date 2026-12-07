// ─────────────────────────────────────────────────────────────────────────────
// STATE 05 · THE MOUNTAIN (v4 §10, Venom's Dec 4 storyboard IMG_1358/1359)
//
// Between the tree and the ocean. The camera rises through the canopy, the
// world crystallises into a mountain summit where a husky sits beneath the
// aurora, crystalline snowflakes fall, then the snow melts and the camera
// follows the meltwater down the flanks into the water.
//
// Everything here is procedural: a faceted crystal mountain with a glowing
// wireframe, aurora curtains, six-fold snowflakes and a crystal husky.
// The husky is a TEMP procedural stand-in until a real model is supplied.
// ─────────────────────────────────────────────────────────────────────────────
import { C, CreatureBuilder, creatureMaterial, type V3 } from './creature-kit.ts';
import { applyCreatureLook, createLazyCreature } from './creature-loader.ts';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  MathUtils,
  Mesh,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three';

type Disposables = { dispose: () => void }[];

// Mountain placement (world units). It rises out of the water behind the tree.
const MTN = { x: 0.5, baseY: -80.5, z: -17, R: 11, H: 17 };
const LEDGE = { x: -1.7, z: 3.3 };

// ── Height field (JS, so the husky ledge and summit are exact) ───────────────
function hash2(ix: number, iy: number): number {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
function ridged(x: number, y: number): number {
  let amp = 0.5;
  let f = 1;
  let s = 0;
  for (let o = 0; o < 5; o += 1) {
    const n = 1 - Math.abs(vnoise(x * f, y * f) * 2 - 1);
    s += n * n * amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return s;
}
function rawHeight(x: number, z: number): number {
  const r = Math.hypot(x, z) / MTN.R;
  if (r >= 1.12) return -1.6;
  const prof = Math.max(0, 1 - Math.pow(r, 1.45));
  // Two shoulder peaks so the silhouette reads as a range, not a cone.
  const s1 = 0.42 * Math.exp(-((x - 4.6) ** 2 + (z + 1.5) ** 2) / 7);
  const s2 = 0.3 * Math.exp(-((x + 5.2) ** 2 + (z + 2.6) ** 2) / 6);
  const rough = 0.8 + 0.38 * ridged(x * 0.24 + 3.1, z * 0.24 + 7.7);
  const edge = 1 - MathUtils.smoothstep(r, 0.95, 1.12);
  return MTN.H * (prof * rough + s1 + s2) * edge - 1.6 * (1 - edge);
}
const LEDGE_H = rawHeight(LEDGE.x, LEDGE.z);
function heightAt(x: number, z: number): number {
  const h = rawHeight(x, z);
  const d = Math.hypot(x - LEDGE.x, z - LEDGE.z);
  const m = 1 - MathUtils.smoothstep(d, 0.45, 0.95);
  return h * (1 - m) + LEDGE_H * m;
}

/** Where the husky sits, and the summit: the camera keyframes aim at these. */
export const HUSKY_WORLD = new Vector3(MTN.x + LEDGE.x, MTN.baseY + LEDGE_H, MTN.z + LEDGE.z);
export const SUMMIT_WORLD = new Vector3(MTN.x, MTN.baseY + heightAt(0, 0), MTN.z);
export const MOUNTAIN_WORLD = { x: MTN.x, baseY: MTN.baseY, z: MTN.z };

// ── Mountain surface ─────────────────────────────────────────────────────────
const MTN_VERT = /* glsl */ `
  attribute vec2 aGrid;
  varying vec3 vWorld, vLocal;
  varying vec2 vGrid;
  varying float vH;
  uniform float uHeight;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    vLocal = position;
    vGrid = aGrid;
    vH = position.y / uHeight;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const MTN_FRAG = /* glsl */ `
  uniform float uTime, uMelt, uFade, uSnowLine, uWire;
  uniform vec3 uLightDir, uAurora;
  varying vec3 vWorld, vLocal;
  varying vec2 vGrid;
  varying float vH;
  void main() {
    vec3 N = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
    vec3 V = normalize(cameraPosition - vWorld);
    if (dot(N, V) < 0.0) N = -N;
    float ndv = max(dot(N, V), 0.0);
    float fres = pow(1.0 - ndv, 3.0);
    vec3 L = normalize(uLightDir);
    float diff = max(dot(N, L), 0.0);
    // Each facet is its own crystal: tint keyed to the facet's orientation.
    float facet = fract(sin(dot(floor(N * 9.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    vec3 ice = mix(vec3(0.0, 0.9608, 1.0), vec3(0.2549, 0.4118, 1.0), facet);
    ice = mix(ice, vec3(0.5922, 0.2784, 1.0), smoothstep(0.72, 1.0, facet) * 0.7);
    ice = mix(ice, vec3(0.0, 1.0, 0.8118), smoothstep(0.3, 0.0, facet) * 0.6);
    vec3 col = vec3(0.0314, 0.0431, 0.0353) * 0.7;
    col += ice * (0.035 + 0.32 * diff * diff);
    col += ice * fres * 0.55;
    vec3 R = reflect(-V, N);
    col += vec3(0.898, 0.8824, 0.8392) * pow(max(dot(R, L), 0.0), 36.0) * 0.9;
    // The aurora lights the upper slopes.
    col += uAurora * smoothstep(0.35, 1.0, vH) * max(N.y, 0.0) * 0.22;
    // Snow cap; the snow line climbs as it melts.
    float wob = 0.05 * sin(vWorld.x * 3.1) * sin(vWorld.z * 2.7);
    float snow = smoothstep(uSnowLine - 0.04, uSnowLine + 0.04, vH + wob) * smoothstep(0.3, 0.7, N.y);
    vec3 snowCol = vec3(0.898, 0.8824, 0.8392) * (0.12 + 0.55 * diff) + vec3(0.0, 0.9608, 1.0) * fres * 0.25;
    snowCol += vec3(1.0) * step(0.985, fract(sin(dot(floor(vWorld * 40.0), vec3(7.1, 3.7, 5.3))) * 9183.1)) * 0.8 * diff;
    col = mix(col, snowCol, snow);
    // Meltwater channels run straight down the flanks and widen into shimmering liquid sheets as it melts.
    float r = length(vLocal.xz);
    float a = atan(vLocal.z, vLocal.x);
    float u = a * 12.0 / 6.2832 + 0.18 * sin(r * 0.9 + a * 3.0);
    float d = abs(fract(u) - 0.5);
    float chanW = mix(0.055, 0.22, uMelt);
    float chan = smoothstep(chanW, 0.0, d) * smoothstep(0.99, 0.28, vH) * (1.0 - snow * 0.85);
    float flow = 0.35 + 0.65 * pow(fract(r * 0.62 - uTime * 0.85 + floor(u) * 0.37), 2.4);
    vec3 water = mix(vec3(0.0, 1.0, 0.8118), vec3(0.0, 0.9608, 1.0), flow);
    water = mix(water, vec3(0.2549, 0.4118, 1.0), smoothstep(0.45, 0.0, vH) * 0.45);
    col += water * chan * flow * (0.18 + 2.1 * uMelt);
    // Wet rock / sheet melt glistening near the ocean waterline
    float sheetMelt = smoothstep(0.55, 0.05, vH) * uMelt;
    col = mix(col, col * 0.65 + water * (0.28 + 0.55 * fres + 0.45 * pow(max(dot(R, L), 0.0), 18.0)), sheetMelt * (1.0 - snow));
    col += water * (1.0 - snow) * uMelt * 0.09 * (0.5 + 0.5 * sin(vWorld.y * 5.0 + uTime * 2.2));
    // Glowing survey wireframe over the crystal.
    vec2 g = vGrid * vec2(0.5, 0.5);
    vec2 gw = abs(fract(g - 0.5) - 0.5) / max(fwidth(g), 1e-4);
    float line = 1.0 - min(min(gw.x, gw.y), 1.0);
    float dist = length(cameraPosition - vWorld);
    float wireFade = smoothstep(40.0, 5.0, dist) * uWire;
    col += mix(vec3(0.0, 0.851, 0.5647), vec3(0.0, 0.9608, 1.0), vH) * line * wireFade * (0.35 - 0.2 * snow);
    // Distance haze into obsidian.
    col = mix(col, vec3(0.0314, 0.0431, 0.0353), smoothstep(16.0, 46.0, dist) * 0.65);
    gl_FragColor = vec4(col * uFade, 1.0);
  }
`;

// ── Aurora curtains ──────────────────────────────────────────────────────────
const AURORA_VERT = /* glsl */ `
  uniform float uTime, uPhase;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    p.z += sin(p.x * 0.22 + uTime * 0.18 + uPhase) * 2.2 + sin(p.x * 0.07 - uTime * 0.1) * 3.0;
    p.y += sin(p.x * 0.15 + uTime * 0.25 + uPhase) * 0.6;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const AURORA_FRAG = /* glsl */ `
  uniform float uTime, uFade, uPhase, uScroll;
  uniform vec3 uCol1, uCol2;
  varying vec2 vUv;
  vec3 auroraPalette(float t) {
    vec3 em = vec3(0.0, 0.851, 0.5647);
    vec3 cy = vec3(0.0, 0.9608, 1.0);
    vec3 bl = vec3(0.2549, 0.4118, 1.0);
    vec3 uv = vec3(0.5922, 0.2784, 1.0);
    vec3 mg = vec3(0.9529, 0.302, 1.0);
    t = clamp(t, 0.0, 1.0) * 4.0;
    vec3 c = mix(em, cy, smoothstep(0.0, 1.0, t));
    c = mix(c, bl, smoothstep(1.0, 2.0, t));
    c = mix(c, uv, smoothstep(2.0, 3.0, t));
    c = mix(c, mg, smoothstep(3.0, 4.0, t));
    return c;
  }
  void main() {
    float x = vUv.x;
    float rays = 0.5 + 0.5 * sin(x * 130.0 + sin(x * 11.0 + uTime * 0.38 + uPhase) * 6.0);
    rays = pow(rays, 2.0);
    float band = smoothstep(0.0, 0.16, vUv.y) * pow(1.0 - vUv.y, 1.35);
    float wave = 0.55 + 0.45 * sin(x * 8.0 - uTime * 0.42 + uPhase);
    vec3 evo1 = auroraPalette(uScroll * 0.72 + 0.12 * sin(x * 4.0 + uPhase));
    vec3 evo2 = auroraPalette(uScroll * 0.72 + 0.35 + 0.15 * cos(x * 3.0 + uTime * 0.15));
    vec3 c = mix(mix(uCol1, evo1, 0.68), mix(uCol2, evo2, 0.68), clamp(vUv.y * 1.25 + 0.2 * sin(x * 5.0 + uTime * 0.2), 0.0, 1.0));
    float a = band * (0.42 + 0.58 * rays) * wave * smoothstep(0.0, 0.1, x) * smoothstep(1.0, 0.9, x);
    gl_FragColor = vec4(c * a * 2.1 * uFade, 1.0);
  }
`;

// ── Crystalline snowflakes ───────────────────────────────────────────────────
const SNOW_VERT = /* glsl */ `
  attribute vec3 aOff;
  attribute vec4 aSeed;
  uniform float uTime, uY0, uY1, uMelt;
  varying vec2 vUv;
  varying float vSeed, vTw;
  void main() {
    vUv = uv;
    vSeed = aSeed.x;
    float span = uY1 - uY0;
    float fall = 0.35 + aSeed.y * 0.5 + uMelt * 1.4;
    vec3 p = aOff;
    p.y = uY0 + mod(aOff.y - uY0 - uTime * fall, span);
    p.x += sin(uTime * 0.4 + aSeed.z * 6.28) * 0.7;
    p.z += cos(uTime * 0.33 + aSeed.w * 6.28) * 0.5;
    vec4 mv = viewMatrix * vec4(p, 1.0);
    float ang = uTime * (aSeed.w - 0.5) * 0.9 + aSeed.z * 6.28;
    float s = (0.05 + 0.09 * aSeed.y) * (1.0 - 0.45 * uMelt);
    vec2 q = position.xy;
    mv.xy += vec2(q.x * cos(ang) - q.y * sin(ang), q.x * sin(ang) + q.y * cos(ang)) * s * 2.0;
    vTw = 0.5 + 0.5 * sin(uTime * (2.0 + aSeed.x * 3.0) + aSeed.z * 20.0);
    gl_Position = projectionMatrix * mv;
  }
`;
const SNOW_FRAG = /* glsl */ `
  uniform float uFade, uMelt;
  varying vec2 vUv;
  varying float vSeed, vTw;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    float a = atan(p.y, p.x);
    float sec = 1.0471976;
    float a6 = mod(a + sec * 0.5, sec) - sec * 0.5;
    vec2 q = r * vec2(cos(a6), abs(sin(a6)));
    float arm = smoothstep(0.075, 0.0, q.y) * smoothstep(0.95, 0.85, r);
    // Side branches at 60 degrees, two pairs per arm.
    float br = 0.0;
    for (int k = 0; k < 2; k++) {
      float bx = 0.38 + float(k) * 0.26;
      vec2 b = q - vec2(bx, 0.0);
      float along = dot(b, vec2(0.5, 0.866));
      float off = abs(dot(b, vec2(-0.866, 0.5)));
      br += smoothstep(0.06, 0.0, off) * step(0.0, along) * step(along, 0.28 - float(k) * 0.08);
    }
    float plate = smoothstep(0.2, 0.17, max(abs(p.x) * 0.866 + abs(p.y) * 0.5, abs(p.y)));
    float flake = max(max(arm, br), plate * 0.6);
    float drop = smoothstep(0.55, 0.3, r);
    float shape = mix(flake, drop, uMelt);
    vec3 col = mix(vec3(0.898, 0.8824, 0.8392), vec3(0.0, 0.9608, 1.0), 0.35 + 0.3 * vSeed);
    col = mix(col, vec3(0.0, 1.0, 0.8118), uMelt);
    gl_FragColor = vec4(col * shape * (0.45 + 0.75 * vTw) * uFade, 1.0);
  }
`;

// ── Husky (TEMP procedural stand-in) ────────────────────────────────────────
// A sitting husky built from faceted crystal primitives: dark saddle and cap,
// ivory face mask, chest and legs, ice-blue eyes. Local +x is the nose.
function buildHuskyGeo(isMobile: boolean) {
  const d = isMobile ? 1 : 2;
  const b = new CreatureBuilder();
  const pivot = [0.14, 0.7];
  const lift = 0.38;
  const R = (x: number, y: number): [number, number] => {
    const dx = x - pivot[0];
    const dy = y - pivot[1];
    return [pivot[0] + dx * Math.cos(lift) - dy * Math.sin(lift), pivot[1] + dx * Math.sin(lift) + dy * Math.cos(lift)];
  };
  const H = (x: number, y: number, z: number): V3 => {
    const [rx, ry] = R(x, y);
    return [rx, ry, z];
  };
  // Haunches, torso, chest, neck.
  b.ellipsoid([-0.17, 0.2, 0], [0.25, 0.2, 0.21], (_p, n) => (n.y > 0.05 || n.x < -0.6 ? 0 : 1), { detail: d });
  b.ellipsoid([0.0, 0.38, 0], [0.2, 0.31, 0.17], (_p, n) => (n.x > 0.25 ? 1 : n.y < -0.55 ? 1 : 0), { detail: d, rot: [0, 0, -0.5] });
  b.ellipsoid([0.13, 0.46, 0], [0.15, 0.21, 0.15], (_p, n) => (n.x > -0.15 ? 1 : 0), { detail: d, rot: [0, 0, -0.2] });
  b.ellipsoid([0.14, 0.66, 0], [0.11, 0.14, 0.115], (_p, n) => (n.x > 0.15 ? 1 : 0), { detail: d });
  // Head, raised toward the aurora: dark cap, ivory mask.
  b.ellipsoid(H(0.2, 0.8, 0), [0.13, 0.12, 0.115], (p, n) => (n.x > 0.45 || n.y < -0.25 || (Math.abs(p.z) > 0.04 && n.x > 0.2 && n.y < 0.45) ? 1 : 0), { detail: d, rot: [0, 0, lift] });
  b.ellipsoid(H(0.34, 0.765, 0), [0.11, 0.058, 0.066], (_p, n) => (n.y > 0.55 ? 0.35 : 1), { detail: d, rot: [0, 0, lift] });
  b.ellipsoid(H(0.445, 0.775, 0), [0.03, 0.025, 0.032], 0, { detail: 1, rot: [0, 0, lift] });
  for (const z of [0.066, -0.066]) {
    b.cone(H(0.17, 0.89, z), H(0.15, 1.06, z * 1.3), 0.048, 0, { radial: 5 });
    b.ellipsoid(H(0.29, 0.842, z * 0.85), [0.02, 0.016, 0.012], 2, { detail: 1, rot: [0, 0, lift] });
    // Front legs and paws.
    b.tube([[0.15, 0.42, z * 1.15], [0.16, 0.22, z * 1.15], [0.18, 0.05, z * 1.15]], () => [0.045, 0.042], 1, { segs: 4, radial: 7 });
    b.ellipsoid([0.2, 0.025, z * 1.15], [0.06, 0.026, 0.045], 1, { detail: 1 });
    // Folded hind paws.
    b.ellipsoid([0.0, 0.035, z * 2.0], [0.11, 0.036, 0.05], 1, { detail: 1 });
  }
  // A plush tail curled over the back.
  b.tube(
    [[-0.36, 0.17, 0.03], [-0.48, 0.3, 0.06], [-0.46, 0.47, 0.09], [-0.31, 0.54, 0.1]],
    (t) => [0.075 * (1 - 0.45 * t), 0.07 * (1 - 0.45 * t)],
    (_p, n) => (n.y < -0.25 ? 1 : 0),
    { segs: 10, radial: 8 },
  );
  return b.build();
}

export interface MountainChapter {
  root: Group;
  update(dt: number, time: number, morph: number, camY: number, pixels: number): void;
}

export function createMountain(isMobile: boolean, disposables: Disposables): MountainChapter {
  const root = new Group();
  root.name = 'mountain-chapter';

  // Mountain mesh: rings around the summit.
  const NR = isMobile ? 40 : 72;
  const NS = isMobile ? 72 : 144;
  const verts: number[] = [];
  const grid: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= NR; i += 1) {
    const rr = Math.pow(i / NR, 0.9) * MTN.R * 1.12;
    for (let j = 0; j <= NS; j += 1) {
      const a = (j / NS) * Math.PI * 2;
      const x = Math.cos(a) * rr;
      const z = Math.sin(a) * rr;
      verts.push(x, heightAt(x, z), z);
      grid.push(i, j);
    }
  }
  for (let i = 0; i < NR; i += 1) {
    for (let j = 0; j < NS; j += 1) {
      const a = i * (NS + 1) + j;
      const b = a + NS + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const mGeo = new BufferGeometry();
  mGeo.setAttribute('position', new BufferAttribute(new Float32Array(verts), 3));
  mGeo.setAttribute('aGrid', new BufferAttribute(new Float32Array(grid), 2));
  mGeo.setIndex(idx);
  const auroraTint = new Vector3(0.0, 1.0, 0.8118);
  const mMat = new ShaderMaterial({
    vertexShader: MTN_VERT,
    fragmentShader: MTN_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uMelt: { value: 0 },
      uFade: { value: 1 },
      uSnowLine: { value: 0.55 },
      uWire: { value: 1 },
      uHeight: { value: MTN.H },
      uLightDir: { value: new Vector3(-0.4, 0.75, 0.5) },
      uAurora: { value: auroraTint },
    },
    side: DoubleSide,
  });
  const mountain = new Mesh(mGeo, mMat);
  mountain.position.set(MTN.x, MTN.baseY, MTN.z);
  mountain.frustumCulled = false;
  root.add(mountain);
  disposables.push(mGeo, mMat);

  // Aurora: three sweeping curtains visible right behind the summit and husky frame, evolving with scroll.
  const curtains: ShaderMaterial[] = [];
  const cGeo = new PlaneGeometry(42, 16, isMobile ? 64 : 128, 1);
  disposables.push(cGeo);
  const cSpecs = [
    { x: MTN.x - 1.5, y: SUMMIT_WORLD.y + 1.8, z: MTN.z - 9, ry: -0.18, c1: [0.0, 0.851, 0.5647], c2: [0.5922, 0.2784, 1.0], ph: 0 },
    { x: MTN.x + 1.2, y: SUMMIT_WORLD.y + 4.5, z: MTN.z - 14, ry: -0.22, c1: [0.0, 0.9608, 1.0], c2: [0.2549, 0.4118, 1.0], ph: 2.1 },
    { x: MTN.x - 3.2, y: SUMMIT_WORLD.y + 0.4, z: MTN.z - 6, ry: -0.12, c1: [0.0, 0.9608, 1.0], c2: [0.9529, 0.302, 1.0], ph: 4.2 },
  ];
  for (const s of cSpecs) {
    const mat = new ShaderMaterial({
      vertexShader: AURORA_VERT,
      fragmentShader: AURORA_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uFade: { value: 0 },
        uPhase: { value: s.ph },
        uScroll: { value: 0 },
        uCol1: { value: new Vector3(s.c1[0], s.c1[1], s.c1[2]) },
        uCol2: { value: new Vector3(s.c2[0], s.c2[1], s.c2[2]) },
      },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
    });
    const m = new Mesh(cGeo, mat);
    m.position.set(s.x, s.y, s.z);
    m.rotation.set(-0.22, s.ry, 0);
    m.frustumCulled = false;
    root.add(m);
    curtains.push(mat);
    disposables.push(mat);
  }

  // Snowflakes.
  const SN = isMobile ? 320 : 900;
  const sBase = new PlaneGeometry(1, 1);
  const sGeo = new InstancedBufferGeometry();
  sGeo.index = sBase.index;
  sGeo.setAttribute('position', sBase.getAttribute('position'));
  sGeo.setAttribute('uv', sBase.getAttribute('uv'));
  const off = new Float32Array(SN * 3);
  const sd = new Float32Array(SN * 4);
  const Y0 = MTN.baseY + 1;
  const Y1 = SUMMIT_WORLD.y + 8;
  for (let i = 0; i < SN; i += 1) {
    off[i * 3] = MTN.x - 9 + Math.random() * 19;
    off[i * 3 + 1] = Y0 + Math.random() * (Y1 - Y0);
    off[i * 3 + 2] = MTN.z - 6 + Math.random() * 14;
    for (let k = 0; k < 4; k += 1) sd[i * 4 + k] = Math.random();
  }
  sGeo.setAttribute('aOff', new InstancedBufferAttribute(off, 3));
  sGeo.setAttribute('aSeed', new InstancedBufferAttribute(sd, 4));
  sGeo.instanceCount = SN;
  const sMat = new ShaderMaterial({
    vertexShader: SNOW_VERT,
    fragmentShader: SNOW_FRAG,
    uniforms: { uTime: { value: 0 }, uFade: { value: 0 }, uMelt: { value: 0 }, uY0: { value: Y0 }, uY1: { value: Y1 } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const snow = new Mesh(sGeo, sMat);
  snow.frustumCulled = false;
  root.add(snow);
  disposables.push(sBase, sGeo, sMat);

  // Husky on the ledge, facing the aurora; the camera sees it three-quarter.
  const hGeo = buildHuskyGeo(isMobile);
  const hMat = creatureMaterial({
    dark: C.mix(C.scale(C.blue, 0.13), C.scale(C.ivory, 0.06), 0.5),
    light: C.scale(C.ivory, 0.9),
    rim: C.scale(C.teal, 0.55),
    glow: C.cyan,
    wire: 0.22,
  });
  hMat.uniforms.uLightDir.value.set(0.5, 0.8, 0.6);
  const husky = new Mesh(hGeo, hMat);
  husky.name = 'husky-temp-procedural';
  husky.position.copy(HUSKY_WORLD);
  husky.rotation.y = Math.PI / 2 - 0.85;
  husky.scale.setScalar(1.25);
  husky.frustumCulled = false;
  root.add(husky);
  disposables.push(hGeo, hMat);

  const lazyHusky = createLazyCreature({
    url: '/models/husky.glb',
    name: 'husky-vinci-glb',
    targetSize: 1.65,
    alignYaw: Math.PI / 2,
    preferredClips: ['Idle_2', 'Idle'],
    styleMaterial: (mat) => {
      mat.roughness = 0.42;
      mat.metalness = 0.12;
      mat.emissive.setHex(0x004438);
      mat.emissiveIntensity = 0.04;
      applyCreatureLook(mat, 'aurora', 0x00ffcf);
    },
    disposables,
  });
  lazyHusky.state.group.position.copy(HUSKY_WORLD).add(new Vector3(0, 0.35, 0));
  lazyHusky.state.group.rotation.y = Math.PI / 2 - 0.85;
  root.add(lazyHusky.state.group);

  const light = mMat.uniforms.uLightDir.value as Vector3;
  const auroraA = new Vector3(0, 1.0, 0.8118);
  const auroraB = new Vector3(0.5922, 0.2784, 1.0);

  return {
    root,
    update(_dt, time, morph, camY, _pixels) {
      if (morph >= 2.4) lazyHusky.ensureLoaded();
      root.visible = morph > 2.55 && morph < 4.3 && camY < -44 && camY > -98;
      if (!root.visible) return;
      const rimPulse = 0.4 + 0.3 * Math.sin(time * 0.6);
      (hMat.uniforms.uRim.value as Vector3).copy(auroraA).lerp(auroraB, 0.5 + 0.5 * Math.sin(time * 0.2)).multiplyScalar(rimPulse);
      const crystal = MathUtils.smoothstep(morph, 2.7, 3.15);
      const melt = MathUtils.smoothstep(morph, 3.18, 3.55);
      const aurora = MathUtils.smoothstep(morph, 2.88, 3.16) * (1 - MathUtils.smoothstep(morph, 3.45, 3.60));
      const huskyOn = MathUtils.smoothstep(morph, 3.06, 3.18) * (1 - MathUtils.smoothstep(morph, 3.38, 3.52));
      const under = 1 - MathUtils.smoothstep(camY, -90, -78);
      mMat.uniforms.uTime.value = time;
      mMat.uniforms.uMelt.value = melt;
      mMat.uniforms.uFade.value = (0.25 + 0.75 * crystal) * (1 - 0.6 * under);
      mMat.uniforms.uSnowLine.value = 0.42 + 0.85 * melt;
      mMat.uniforms.uWire.value = crystal;
      light.set(-0.4 + 0.25 * Math.sin(time * 0.07), 0.75, 0.5).normalize();
      const scrollHue = MathUtils.clamp((morph - 2.9) / 0.65, 0, 1);
      auroraTint.copy(auroraA).lerp(auroraB, Math.min(1, 0.35 + scrollHue * 0.65)).multiplyScalar(aurora);
      for (const c of curtains) {
        c.uniforms.uTime.value = time;
        c.uniforms.uFade.value = aurora;
        c.uniforms.uScroll.value = scrollHue;
      }
      sMat.uniforms.uTime.value = time;
      sMat.uniforms.uMelt.value = melt;
      sMat.uniforms.uFade.value = MathUtils.smoothstep(morph, 2.85, 3.1) * (1 - MathUtils.smoothstep(morph, 3.45, 3.56));
      snow.visible = sMat.uniforms.uFade.value > 0.001;
      hMat.uniforms.uTime.value = time;
      hMat.uniforms.uFade.value = huskyOn;
      if (lazyHusky.state.ready) {
        husky.visible = false;
        lazyHusky.state.group.visible = huskyOn > 0.001;
        lazyHusky.state.group.position.y = HUSKY_WORLD.y + 0.35 + Math.sin(time * 1.4) * 0.018;
        if (lazyHusky.state.mixer) lazyHusky.state.mixer.setTime(time);
        const emMix = 0.5 + 0.5 * Math.sin(time * 0.2);
        for (const m of lazyHusky.state.materials) {
          m.opacity = huskyOn;
          m.emissive.setRGB(
            auroraA.x * (1 - emMix) + auroraB.x * emMix,
            auroraA.y * (1 - emMix) + auroraB.y * emMix,
            auroraA.z * (1 - emMix) + auroraB.z * emMix,
          );
          m.emissiveIntensity = 0.05;
        }
      } else {
        husky.visible = huskyOn > 0.001;
      }
    },
  };
}

/** World-space height of the mountain surface at (x, z); the camera keeps clear of it. */
export function mountainSurfaceY(x: number, z: number): number {
  return MTN.baseY + heightAt(x - MTN.x, z - MTN.z);
}
