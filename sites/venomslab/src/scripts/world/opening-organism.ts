// ════════════════════════════════════════════════════════════════════════
// STATE 01 · THE OPENING ORGANISM (v4 §2, Venom's Dec 4 direction)
//
// One suspended biological organism made of thousands of delicate parts:
// translucent leaf-like membranes, fine veins with light travelling through
// them, luminous fibres and microscopic detail. Together they form an
// abstract living planet: microscopic forests, cellular tissue and
// mechanical plates in different regions, in three shells, so the camera
// discovers new layers as it moves round and through it.
//
// Everything is driven by the single scroll timeline (`morph`), so it is
// fully reversible: the membranes open, the colours evolve across the
// surface (emerald → lime → cyan → teal → blue → ultraviolet → orchid), and
// then the organism unravels. Its fibres organise into the two backbones of
// a double helix, its membranes fold and stream down as molecular beads, its
// dust flows between the strands, and the helix runs straight into the DNA.
//
// Custom ShaderMaterials only, no lights, everything disposed, culled by Y.
// ════════════════════════════════════════════════════════════════════════

import {
  AdditiveBlending,
  BackSide,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LineSegments,
  MathUtils,
  Mesh,
  NormalBlending,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  SphereGeometry,
} from 'three';
import { GLSL_SNOISE } from './sculptures.ts';

type Disposables = { dispose: () => void }[];

/** Where the unravelled helix meets the State 02 DNA (dna-navigation rig). */
export const ORGANISM_HELIX = { topY: -1.4, joinY: -22, z: -1.65, radius: 0.52, turnsPerUnit: 0.25 };

// Venom's Dec 4 scroll evolution, as one function of x (0..6).
export const GLSL_EVOLUTION = /* glsl */ `
  vec3 evoColor(float x) {
    vec3 c0 = vec3(0.0, 0.851, 0.5647);    // Venom emerald #00D990
    vec3 c1 = vec3(0.7686, 1.0, 0.2118);   // Electric lime #C4FF36
    vec3 c2 = vec3(0.0, 0.9608, 1.0);      // Fluorescent cyan #00F5FF
    vec3 c3 = vec3(0.0, 1.0, 0.8118);      // Bioluminescent teal #00FFCF
    vec3 c4 = vec3(0.2549, 0.4118, 1.0);   // Electric blue #4169FF
    vec3 c5 = vec3(0.5922, 0.2784, 1.0);   // Ultraviolet #9747FF
    vec3 c6 = vec3(0.9529, 0.302, 1.0);    // Electric orchid #F34DFF
    x = clamp(x, 0.0, 6.0);
    vec3 c = mix(c0, c1, smoothstep(0.0, 1.0, x));
    c = mix(c, c2, smoothstep(1.0, 2.0, x));
    c = mix(c, c3, smoothstep(2.0, 3.0, x));
    c = mix(c, c4, smoothstep(3.0, 4.0, x));
    c = mix(c, c5, smoothstep(4.0, 5.0, x));
    c = mix(c, c6, smoothstep(5.0, 6.0, x));
    return c;
  }
`;

// Path of the unravelled helix, shared by every layer so they agree.
const GLSL_HELIX = /* glsl */ `
  uniform float uSpin;
  vec3 helixPoint(float h, float strand, float rOff) {
    float y = mix(${ORGANISM_HELIX.topY.toFixed(2)}, ${ORGANISM_HELIX.joinY.toFixed(2)}, h);
    float z = mix(0.0, ${ORGANISM_HELIX.z.toFixed(2)}, smoothstep(0.0, 0.6, h));
    // A funnel: wide where it leaves the organism, DNA-width below.
    float r = mix(1.05, ${ORGANISM_HELIX.radius.toFixed(2)}, smoothstep(0.0, 0.35, h)) + rOff;
    // Same phase as the DNA rig at the join, so the strands run straight on.
    float a = (y - (${ORGANISM_HELIX.joinY.toFixed(2)})) * ${(ORGANISM_HELIX.turnsPerUnit * Math.PI * 2).toFixed(4)} * -1.0 - uSpin + strand * 3.14159;
    return vec3(cos(a) * r, y, z + sin(a) * r);
  }
`;

// ── Leaves / membranes / plates ──────────────────────────────────────────
const LEAF_VERT = /* glsl */ `
  attribute vec3 aDir;     // unit direction on the sphere
  attribute vec4 aSeed;    // x rand, y shell (0 inner..1 outer), z size, w phase
  attribute vec2 aInfo;    // x region (0 forest, 1 tissue, 2 mechanical), y unravel order 0..1
  uniform float uTime, uOpen, uUnravel, uBreath;
  varying vec2 vLeaf;      // x across (-1..1), y along (0..1)
  varying vec3 vN, vView, vWorld, vPlanetN;
  varying float vRegion, vShade, vUnr, vSeed;
  ${GLSL_SNOISE}
  ${GLSL_HELIX}
  void main() {
    vec2 uv = position.xy + vec2(0.0, 0.5); // x -0.5..0.5, y 0..1
    vLeaf = vec2(uv.x * 2.0, uv.y);
    vRegion = aInfo.x;
    vSeed = aSeed.x;
    float order = aInfo.y;
    // Per-membrane unravel progress (bottom of the organism leaves first).
    float k = smoothstep(order * 0.72, order * 0.72 + 0.28, uUnravel);
    k = k * k * (3.0 - 2.0 * k);
    vUnr = k;
    vec3 N = aDir;
    vec3 up = abs(N.y) > 0.92 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
    vec3 T = normalize(cross(up, N));
    vec3 B = cross(N, T);
    float ph = aSeed.w * 6.2832;
    vec3 T2 = T * cos(ph) + B * sin(ph);
    vec3 B2 = cross(N, T2);
    // Shell radius breathes; noise gives the surface real relief.
    float relief = snoise(N * 2.3 + vec3(0.0, uTime * 0.05, 0.0));
    float shellR = mix(0.92, 1.58, aSeed.y) * (1.0 + 0.05 * relief) * (1.0 + 0.018 * sin(uTime * 0.6 + aSeed.w * 6.28) * uBreath);
    // Forests stand up, tissue lies flat, plates sit flush. Scrolling opens them.
    float stand = vRegion < 0.5 ? 1.15 : (vRegion < 1.5 ? 0.35 : 0.08);
    float open = mix(0.25, 1.0, uOpen);
    float tilt = stand * open + 0.12 * sin(uTime * 0.7 + aSeed.w * 9.0) * uBreath;
    // Membrane shape: cupped across, curled along; folds shut as it unravels.
    float size = aSeed.z * (1.0 - 0.78 * k);
    float x = uv.x * (vRegion > 1.5 ? 1.0 : 0.62);
    float y = uv.y;
    float cup = (0.35 + 0.9 * k) * x * x * 2.0;
    float curl = 0.22 * y * y * (1.0 - k);
    vec3 axisY = cos(tilt) * B2 + sin(tilt) * N;
    vec3 axisZ = -sin(tilt) * B2 + cos(tilt) * N;
    vec3 centre = N * shellR;
    vec3 local = T2 * x + axisY * y + axisZ * (cup + curl);
    vec3 pSphere = centre + local * size;
    // Unravelled: a molecular bead on the helix, aligned along it.
    float strand = mod(floor(aSeed.x * 1000.0), 2.0);
    vec3 hp = helixPoint(order, strand, (aSeed.x - 0.5) * 0.12);
    vec3 hp2 = helixPoint(order + 0.004, strand, (aSeed.x - 0.5) * 0.12);
    vec3 tan = normalize(hp2 - hp);
    vec3 side = normalize(cross(tan, vec3(0.0, 0.0, 1.0)));
    vec3 pHelix = hp + (side * x + tan * (y - 0.5)) * size * 0.9 + cross(tan, side) * cup * size;
    // Path from the sphere to the helix swings round, it does not cut through.
    vec3 swirl = normalize(vec3(N.x, 0.0, N.z) + 1e-4) * sin(k * 3.14159) * 0.9;
    vec3 p = mix(pSphere, pHelix, k) + swirl;
    vec3 nrm = normalize(mix(axisZ, cross(tan, side), k));
    vec4 world = modelMatrix * vec4(p, 1.0);
    vWorld = world.xyz;
    vN = normalize(mat3(modelMatrix) * nrm);
    vPlanetN = normalize(mat3(modelMatrix) * aDir);
    vView = normalize(cameraPosition - world.xyz);
    vShade = relief;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const LEAF_FRAG = /* glsl */ `
  uniform float uTime, uEvo, uFade;
  uniform vec3 uLightDir;
  varying vec2 vLeaf;
  varying vec3 vN, vView, vWorld, vPlanetN;
  varying float vRegion, vShade, vUnr, vSeed;
  ${GLSL_EVOLUTION}
  float hexMask(vec2 p) {
    p = abs(p);
    return max(p.x * 0.866 + p.y * 0.5, p.y);
  }
  void main() {
    float u = vLeaf.x, v = vLeaf.y;
    float mask, edge;
    if (vRegion > 1.5) {
      // Mechanical plate: a honeycomb hexagon with dual precision encoder grooves + micro-lattice.
      float h = hexMask(vec2(u, (v - 0.5) * 2.0));
      if (h > 0.98) discard;
      mask = 1.0;
      float ringA = smoothstep(0.032, 0.0, abs(h - 0.62));
      float ringB = smoothstep(0.024, 0.0, abs(h - 0.34));
      float ticks = step(0.65, fract(atan(v - 0.5, u) * 3.8197));
      edge = smoothstep(0.78, 0.98, h) + 0.72 * ringA + 0.52 * ringB * (0.4 + 0.6 * ticks);
    } else {
      // Leaf membrane: lanceolate outline.
      float w = pow(sin(3.14159 * clamp(v, 0.0, 1.0)), 0.75) * (vRegion < 0.5 ? 1.0 : 0.8);
      float a = abs(u);
      if (a > w) discard;
      mask = 1.0;
      edge = smoothstep(w - 0.12, w, a);
    }
    // Veins: midrib plus lateral veins; light pulses travel outward along them.
    float mid = exp(-pow(u / 0.05, 2.0));
    float lat = smoothstep(0.1, 0.0, abs(fract(v * 7.0 - abs(u) * 2.4) - 0.5) - 0.38) * step(vRegion, 1.5);
    float veins = max(mid, lat * 0.7);
    float pulse = smoothstep(0.12, 0.0, abs(fract(v * 1.4 + abs(u) * 0.6 - uTime * 0.45 - vSeed * 3.0) - 0.5) - 0.38);
    // Colour comes from the organism itself and spans multiple Dec 4 fluorescents from morph=0:
    // forests mix emerald/lime/acid/cyan, tissue shifts cyan/blue/UV, mechanical plates carry UV/orchid + oxblood anchor grooves.
    float x = vRegion < 0.5
      ? (uEvo * 0.45 + vShade * 1.15 + vSeed * 1.35)
      : vRegion < 1.5
        ? (2.1 + uEvo * 0.45 + vShade * 0.9 + vSeed * 2.15)
        : (4.15 + uEvo * 0.38 + vShade * 0.65 + vSeed * 1.65);
    vec3 base = evoColor(x);
    vec3 alt = evoColor(x + 1.65);
    vec3 N = normalize(vN);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(vView);
    float ndv = abs(dot(N, V));
    float fres = pow(1.0 - ndv, 2.6);
    vec3 L = normalize(uLightDir);
    // Almost black until the light catches it; backlight shines through membranes.
    // Planet-scale terminator: the side turned from the light is night.
    float day = smoothstep(-0.25, 0.55, dot(normalize(vPlanetN), L));
    day = mix(day, 1.0, vUnr);
    float catchL = pow(max(dot(N, L), 0.0), 4.0) * day;
    // Translucency only where the membrane faces away from the light and the
    // eye looks into it: a glow through the edge, not a wash over everything.
    float through = pow(max(dot(V, -L), 0.0), 4.0) * smoothstep(0.0, 0.6, -dot(N, L))
      * (1.0 - ndv * 0.6) * (vRegion > 1.5 ? 0.1 : 1.0);
    vec3 iri = mix(base, alt, fres);
    vec3 col = vec3(0.0314, 0.0431, 0.0353) * 0.5;
    col += iri * (0.006 + 0.85 * catchL + 0.4 * through);
    col += iri * fres * fres * 0.28 * (0.3 + catchL);
    if (vRegion > 1.5) {
      // Machined plate: a studio-strip reflection + deliberate oxblood encoder groove anchor.
      vec3 R = reflect(-V, N);
      float strip = exp(-pow((dot(R, L) - 0.55) / 0.06, 2.0));
      float hPlate = hexMask(vec2(u, (v - 0.5) * 2.0));
      float oxGroove = smoothstep(0.038, 0.0, abs(hPlate - 0.34)) + smoothstep(0.84, 0.98, hPlate) * 0.45;
      col += vec3(0.898, 0.8824, 0.8392) * strip * 0.35 + base * edge * 0.24;
      col += vec3(0.3961, 0.1686, 0.2078) * oxGroove * (0.45 + 0.65 * day);
    } else {
      col += base * veins * (0.08 + 0.9 * pulse) * (0.28 + 0.72 * day) + mix(base, vec3(1.0), 0.25) * veins * pulse * 0.25;
      col += alt * edge * 0.16;
    }
    // Molecular beads (unravelled) glow a little brighter.
    col += base * vUnr * 0.3;
    // Leaves right at the lens dissolve, so flying through the shells never
    // fills the screen with a white haze.
    float near = smoothstep(0.35, 1.4, length(cameraPosition - vWorld));
    float alpha = (vRegion > 1.5 ? 0.9 : 0.62 + 0.2 * fres + 0.15 * veins) * mask * uFade * near;
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

// ── Fibres: core → shell; they become the two helix backbones ───────────
const FIBRE_VERT = /* glsl */ `
  attribute vec3 aEnd;      // shell end (start is near the core)
  attribute vec3 aInfo;     // x t along the fibre, y fibre index 0..1, z strand
  attribute vec2 aSeg;      // the stretch of backbone this fibre becomes (start, length)
  uniform float uTime, uUnravel, uOpen;
  varying float vT, vIdx, vK;
  ${GLSL_HELIX}
  void main() {
    float t = aInfo.x;
    vT = t; vIdx = aInfo.y;
    float k = smoothstep(aInfo.y * 0.6, aInfo.y * 0.6 + 0.4, uUnravel);
    k = k * k * (3.0 - 2.0 * k);
    vK = k;
    vec3 start = aEnd * 0.16;
    vec3 ctrl = normalize(aEnd + vec3(0.3 * sin(aInfo.y * 40.0), 0.2, 0.3 * cos(aInfo.y * 31.0))) * 0.95;
    vec3 pS = mix(mix(start, ctrl, t), mix(ctrl, aEnd * mix(0.85, 1.02, uOpen), t), t);
    // Each fibre becomes one segment of a backbone; together they tile both.
    vec3 pH = helixPoint(aSeg.x + t * aSeg.y, aInfo.z, 0.0);
    vec3 p = mix(pS, pH, k);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const FIBRE_FRAG = /* glsl */ `
  uniform float uTime, uEvo, uFade;
  varying float vT, vIdx, vK;
  ${GLSL_EVOLUTION}
  void main() {
    float pulse = smoothstep(0.1, 0.0, abs(fract(vT - uTime * 0.35 - vIdx * 7.0) - 0.5) - 0.4);
    vec3 c = evoColor(1.75 + uEvo * 0.6 + vIdx * 3.85);
    c += vec3(0.3961, 0.1686, 0.2078) * 0.22 * (1.0 - vT);
    float a = (0.05 + 0.55 * pulse) * (0.35 + 0.65 * vK) * uFade;
    gl_FragColor = vec4(c * a, 1.0);
  }
`;

// ── Microscopic dust: inside the shells; then flows between the strands ──
const DUST_VERT = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uTime, uUnravel, uPixels;
  varying float vA, vS;
  ${GLSL_HELIX}
  void main() {
    vec3 p = position;
    p += 0.04 * vec3(sin(uTime * 0.4 + aSeed.x * 20.0), cos(uTime * 0.33 + aSeed.y * 17.0), sin(uTime * 0.37 + aSeed.z * 13.0));
    float k = smoothstep(aSeed.w * 0.7, aSeed.w * 0.7 + 0.3, uUnravel);
    // Between the strands: rungs and the space round them.
    float h = fract(aSeed.w + uTime * 0.01);
    vec3 a = helixPoint(h, 0.0, 0.0);
    vec3 b = helixPoint(h, 1.0, 0.0);
    vec3 pH = mix(a, b, aSeed.x) + (aSeed.yzx - 0.5) * 0.15;
    p = mix(p, pH, k);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float d = max(0.2, -mv.z);
    gl_PointSize = clamp(uPixels * (0.006 + 0.014 * aSeed.z) / d, 1.0, 14.0);
    vA = 0.5 + 0.5 * sin(uTime * (1.0 + aSeed.y * 2.0) + aSeed.x * 30.0);
    vS = aSeed.x;
  }
`;

const DUST_FRAG = /* glsl */ `
  uniform float uEvo, uFade;
  varying float vA, vS;
  ${GLSL_EVOLUTION}
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = dot(c, c);
    if (d > 0.25) discard;
    float g = exp(-d * 18.0);
    vec3 col = evoColor(1.25 + uEvo * 0.65 + vS * 4.5);
    gl_FragColor = vec4(col * g * (0.35 + 0.65 * vA) * uFade, 1.0);
  }
`;

// ── Atmosphere: the planet's soft limb ───────────────────────────────────
const ATMO_VERT = /* glsl */ `
  varying vec3 vN, vV;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vN = normalize(mat3(modelMatrix) * normal);
    vV = normalize(cameraPosition - w.xyz);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const ATMO_FRAG = /* glsl */ `
  uniform float uEvo, uFade;
  varying vec3 vN, vV;
  ${GLSL_EVOLUTION}
  void main() {
    float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 3.0);
    vec3 c = mix(evoColor(2.15 + uEvo * 0.45), evoColor(4.55 + uEvo * 0.45), smoothstep(-0.35, 0.75, vN.y));
    gl_FragColor = vec4(c * f * 0.34 * uFade, 1.0);
  }
`;

export interface OpeningOrganism {
  root: Group;
  /** morph: the shared scroll timeline. spin: the DNA rig's axis spin. */
  update(dt: number, time: number, morph: number, camY: number, pixels: number, spin: number): void;
}

export function createOpeningOrganism(isMobile: boolean, disposables: Disposables): OpeningOrganism {
  const root = new Group();
  root.name = 'opening-organism';

  const rand = (() => {
    let s = 20261204;
    return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  })();
  // Cheap smooth noise for region assignment (CPU side).
  const regionAt = (x: number, y: number, z: number) => {
    const n = Math.sin(x * 2.1 + 1.3) * Math.cos(y * 1.7 - 0.4) + Math.sin(z * 2.4 + y * 0.9) * 0.8;
    return n > 0.45 ? 2 : n < -0.35 ? 0 : 1;
  };

  // ── Membranes ───────────────────────────────────────────────────────────
  const shells = isMobile
    ? [{ n: 420, shell: 0, size: 0.12 }, { n: 650, shell: 0.5, size: 0.2 }, { n: 520, shell: 1, size: 0.32 }]
    : [{ n: 1400, shell: 0, size: 0.095 }, { n: 2400, shell: 0.5, size: 0.165 }, { n: 2000, shell: 1, size: 0.26 }];
  const total = shells.reduce((a, s) => a + s.n, 0);
  const dirs = new Float32Array(total * 3);
  const seeds = new Float32Array(total * 4);
  const infos = new Float32Array(total * 2);
  const golden = Math.PI * (3 - Math.sqrt(5));
  let i = 0;
  for (const sh of shells) {
    const off = rand();
    for (let j = 0; j < sh.n; j += 1) {
      // Fibonacci sphere: mathematically organised, evenly packed.
      const y = 1 - ((j + 0.5) / sh.n) * 2;
      const r = Math.sqrt(1 - y * y);
      const th = golden * j + off * 6.28;
      const x = Math.cos(th) * r;
      const z = Math.sin(th) * r;
      dirs.set([x, y, z], i * 3);
      const region = regionAt(x, y, z);
      // Mechanical plates mostly on the middle shell; forests on the outer one.
      const reg = sh.shell === 1 && region === 2 ? 0 : sh.shell === 0 && region === 0 ? 1 : region;
      seeds.set([rand(), sh.shell + (rand() - 0.5) * 0.12, sh.size * (0.7 + rand() * 0.6) * (reg === 2 ? 0.75 : 1), rand()], i * 4);
      // Unravel order: from the bottom pole (0) upward (1), a little scattered.
      infos.set([reg, MathUtils.clamp((y + 1) / 2 + (rand() - 0.5) * 0.06, 0, 1)], i * 2);
      i += 1;
    }
  }

  const seg = isMobile ? [3, 5] : [4, 7];
  const leafBase = new PlaneGeometry(1, 1, seg[0], seg[1]);
  const leafGeo = new InstancedBufferGeometry();
  leafGeo.index = leafBase.index;
  leafGeo.setAttribute('position', leafBase.getAttribute('position'));
  leafGeo.setAttribute('aDir', new InstancedBufferAttribute(dirs, 3));
  leafGeo.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 4));
  leafGeo.setAttribute('aInfo', new InstancedBufferAttribute(infos, 2));
  leafGeo.instanceCount = total;
  const leafMat = new ShaderMaterial({
    vertexShader: LEAF_VERT,
    fragmentShader: LEAF_FRAG,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: NormalBlending,
    premultipliedAlpha: true,
    uniforms: {
      uTime: { value: 0 },
      uOpen: { value: 0 },
      uUnravel: { value: 0 },
      uBreath: { value: 1 },
      uEvo: { value: 0 },
      uFade: { value: 1 },
      uSpin: { value: 0 },
      uLightDir: { value: [0.6, 0.7, 0.4] },
    },
  });
  // ShaderMaterial wants a Vector3-like for vec3 uniforms; plain arrays work.
  const leaves = new Mesh(leafGeo, leafMat);
  leaves.frustumCulled = false;
  root.add(leaves);
  disposables.push(leafBase, leafGeo, leafMat);

  // ── Fibres ──────────────────────────────────────────────────────────────
  const FIB = isMobile ? 96 : 240;
  const FSEG = isMobile ? 14 : 24;
  const fPos: number[] = [];
  const fEnd: number[] = [];
  const fInfo: number[] = [];
  const fSeg: number[] = [];
  const half = FIB / 2;
  for (let f = 0; f < FIB; f += 1) {
    const y = 1 - ((f + 0.5) / FIB) * 2;
    const r = Math.sqrt(1 - y * y);
    const th = golden * f * 7;
    const end = [Math.cos(th) * r * 1.5, y * 1.5, Math.sin(th) * r * 1.5];
    const idx = f / FIB;
    const strand = f % 2;
    for (let s = 0; s < FSEG; s += 1) {
      for (const t of [s / FSEG, (s + 1) / FSEG]) {
        fPos.push(0, 0, 0);
        fEnd.push(...end);
        fInfo.push(t, idx, strand);
        fSeg.push(Math.floor(f / 2) / half, 1 / half);
      }
    }
  }
  const fGeo = new BufferGeometry();
  fGeo.setAttribute('position', new Float32BufferAttribute(fPos, 3));
  fGeo.setAttribute('aEnd', new Float32BufferAttribute(fEnd, 3));
  fGeo.setAttribute('aInfo', new Float32BufferAttribute(fInfo, 3));
  fGeo.setAttribute('aSeg', new Float32BufferAttribute(fSeg, 2));
  const fMat = new ShaderMaterial({
    vertexShader: FIBRE_VERT,
    fragmentShader: FIBRE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uUnravel: { value: 0 }, uOpen: { value: 0 }, uEvo: { value: 0 }, uFade: { value: 1 }, uSpin: { value: 0 } },
  });
  const fibres = new LineSegments(fGeo, fMat);
  fibres.frustumCulled = false;
  root.add(fibres);
  disposables.push(fGeo, fMat);

  // ── Core and dust ───────────────────────────────────────────────────────
  const DN = isMobile ? 900 : 3200;
  const dPos = new Float32Array(DN * 3);
  const dSeed = new Float32Array(DN * 4);
  for (let k = 0; k < DN; k += 1) {
    const core = k < DN * 0.3;
    const rr = core ? Math.pow(rand(), 2) * 0.32 : 0.35 + rand() * 1.2;
    const u = rand() * 2 - 1;
    const th = rand() * 6.283;
    const s = Math.sqrt(1 - u * u);
    dPos.set([Math.cos(th) * s * rr, u * rr, Math.sin(th) * s * rr], k * 3);
    dSeed.set([rand(), rand(), rand(), rand()], k * 4);
  }
  const dGeo = new BufferGeometry();
  dGeo.setAttribute('position', new Float32BufferAttribute(dPos, 3));
  dGeo.setAttribute('aSeed', new Float32BufferAttribute(dSeed, 4));
  const dMat = new ShaderMaterial({
    vertexShader: DUST_VERT,
    fragmentShader: DUST_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uUnravel: { value: 0 }, uPixels: { value: 900 }, uEvo: { value: 0 }, uFade: { value: 1 }, uSpin: { value: 0 } },
  });
  const dust = new Points(dGeo, dMat);
  dust.frustumCulled = false;
  root.add(dust);
  disposables.push(dGeo, dMat);

  // ── Atmosphere ──────────────────────────────────────────────────────────
  const aGeo = new SphereGeometry(1.75, isMobile ? 32 : 56, isMobile ? 24 : 40);
  const aMat = new ShaderMaterial({
    vertexShader: ATMO_VERT,
    fragmentShader: ATMO_FRAG,
    transparent: true,
    depthWrite: false,
    side: BackSide,
    blending: AdditiveBlending,
    uniforms: { uEvo: { value: 0 }, uFade: { value: 1 } },
  });
  const atmo = new Mesh(aGeo, aMat);
  root.add(atmo);
  disposables.push(aGeo, aMat);

  const light = [0.6, 0.7, 0.4];

  return {
    root,
    update(_dt, time, morph, camY, pixels, spin) {
      root.visible = camY > -30 && morph < 1.05;
      if (!root.visible) return;
      const open = MathUtils.smoothstep(morph, 0.0, 0.2);
      const unravel = MathUtils.smoothstep(morph, 0.14, 0.58);
      // Colour evolves across the opening: emerald → lime → cyan → teal → blue → UV → orchid.
      const evo = 0.15 + MathUtils.smoothstep(morph, 0.0, 0.92) * 5.45 + 0.22 * Math.sin(time * 0.12);
      const fade = 1 - MathUtils.smoothstep(morph, 0.9, 1.04);
      // A slow orbiting key light: surfaces wake as it passes.
      const la = time * 0.16;
      // A raking light from behind and to the side: most of the near face
      // stays dark, a lit crescent sweeps slowly across the surface.
      light[0] = Math.sin(la) * 0.95;
      light[1] = 0.45 + 0.3 * Math.sin(time * 0.11);
      light[2] = -0.45 + 0.3 * Math.cos(la);
      for (const m of [leafMat, fMat, dMat]) {
        m.uniforms.uTime.value = time;
        m.uniforms.uUnravel.value = unravel;
        m.uniforms.uEvo.value = evo;
        m.uniforms.uFade.value = fade;
        m.uniforms.uSpin.value = spin;
      }
      leafMat.uniforms.uOpen.value = open;
      leafMat.uniforms.uLightDir.value = light;
      fMat.uniforms.uOpen.value = open;
      dMat.uniforms.uPixels.value = pixels;
      aMat.uniforms.uEvo.value = evo;
      aMat.uniforms.uFade.value = fade * (1 - unravel);
      // Deterministic slow turn that stops as it unravels so helix aligns cleanly on forward & reverse scroll.
      const turn = (time * 0.05) % (Math.PI * 2);
      const wrapped = turn > Math.PI ? turn - Math.PI * 2 : turn;
      root.rotation.y = wrapped * (1 - unravel);
    },
  };
}
