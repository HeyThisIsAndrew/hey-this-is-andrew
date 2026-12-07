// ─────────────────────────────────────────────────────────────────────────────
// STATES 07–08 · DEEP SPACE → THE GALAXY (v4 §10C, §10D)
//
// The deep sea opens into space: the fish lights become stars, a nebula
// glows behind, an astronaut drifts, a UFO lifts a cow in its beam (played
// straight and cinematic, not as a cartoon). At the bottom of the page the
// galaxy's spiral arms draw together and align into a DNA double helix, the
// journey's end mirroring its beginning.
//
// Astronaut, UFO and cow are TEMP procedural stand-ins (creature kit).
// ─────────────────────────────────────────────────────────────────────────────
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  MathUtils,
  Mesh,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three';
import { C, CreatureBuilder, creatureMaterial } from './creature-kit.ts';
import { applyCreatureLook, createLazyCreature } from './creature-loader.ts';

type Disposables = { dispose: () => void }[];

export const GALAXY_CENTRE = new Vector3(0, -104.6, -2.4);
const ASTRONAUT_AT = new Vector3(-2.5, -98.2, 1.2);
const UFO_AT = new Vector3(2.9, -97.5, -2.8);

// ── Stars ────────────────────────────────────────────────────────────────────
const STAR_VERT = /* glsl */ `
  attribute vec3 aCol;
  attribute float aSeed;
  uniform float uTime, uPixels;
  varying vec3 vCol;
  varying float vTw;
  void main() {
    vCol = aCol;
    vTw = 0.55 + 0.45 * sin(uTime * (0.8 + aSeed * 2.5) + aSeed * 40.0);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = (0.05 + 0.09 * fract(aSeed * 13.7)) * uPixels / max(-mv.z, 0.1);
    gl_Position = projectionMatrix * mv;
  }
`;
const STAR_FRAG = /* glsl */ `
  uniform float uFade;
  varying vec3 vCol;
  varying float vTw;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = dot(p, p);
    if (r > 1.0) discard;
    float g = exp(-r * 6.0) + 0.25 * exp(-r * 30.0);
    gl_FragColor = vec4(vCol * g * vTw * uFade, 1.0);
  }
`;

// ── Nebula ───────────────────────────────────────────────────────────────────
const NEB_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const NEB_FRAG = /* glsl */ `
  uniform float uTime, uFade, uSeed, uBloom;
  uniform vec3 uCol1, uCol2;
  varying vec2 vUv;
  float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { s += a * n(p); p = p * 2.03 + 7.1; a *= 0.5; }
    return s;
  }
  void main() {
    vec2 uvCentered = (vUv - 0.5) / max(0.35, 0.35 + 0.65 * uBloom) + 0.5;
    vec2 p = uvCentered * 3.0 + uSeed;
    float f = fbm(p + vec2(uTime * 0.01, 0.0) + fbm(p * 1.7 - uTime * 0.008));
    float m = smoothstep(mix(0.68, 0.42, uBloom), 0.85, f);
    float edge = smoothstep(0.5, mix(0.35, 0.14, uBloom), length(vUv - 0.5));
    vec3 c = mix(uCol1, uCol2, smoothstep(0.4, 0.8, fbm(p * 2.3 + 3.0)));
    gl_FragColor = vec4(c * m * edge * 0.45 * uFade, 1.0);
  }
`;

// ── Tractor beam ─────────────────────────────────────────────────────────────
const BEAM_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vN, vV;
  void main() {
    vUv = uv;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vN = normalize(mat3(modelMatrix) * normal);
    vV = normalize(cameraPosition - w.xyz);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const BEAM_FRAG = /* glsl */ `
  uniform float uTime, uFade;
  varying vec2 vUv;
  varying vec3 vN, vV;
  void main() {
    float side = 1.0 - abs(dot(normalize(vN), normalize(vV)));
    float body = 0.35 + 0.65 * pow(side, 1.5);
    float rings = 0.55 + 0.45 * sin(vUv.y * 38.0 + uTime * 3.0);
    float streak = 0.6 + 0.4 * sin(vUv.x * 60.0 + sin(uTime * 0.7 + vUv.y * 4.0) * 2.0);
    float fall = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.85, vUv.y);
    vec3 c = mix(vec3(0.0, 1.0, 0.8118), vec3(0.7686, 1.0, 0.2118), vUv.y * 0.6);
    float a = body * rings * streak * fall;
    gl_FragColor = vec4(c * a * 0.22 * uFade, 1.0);
  }
`;

// ── Galaxy that aligns into DNA ──────────────────────────────────────────────
const GAL_VERT = /* glsl */ `
  attribute vec3 aDna;
  attribute vec4 aInfo; // x order (0 core .. 1 rim), y kind (0,1 strands, 2 rung), z seed, w colour key
  uniform float uTime, uAlign, uPixels, uTilt;
  varying vec3 vCol;
  varying float vA;
  vec3 pal(float k) {
    vec3 a = vec3(0.0, 0.9608, 1.0);
    vec3 b = vec3(0.5922, 0.2784, 1.0);
    vec3 c = vec3(0.9529, 0.302, 1.0);
    vec3 d = vec3(0.2549, 0.4118, 1.0);
    k = fract(k) * 4.0;
    if (k < 1.0) return mix(a, b, k);
    if (k < 2.0) return mix(b, c, k - 1.0);
    if (k < 3.0) return mix(c, d, k - 2.0);
    return mix(d, a, k - 3.0);
  }
  void main() {
    float order = aInfo.x;
    // Galaxy: differential rotation, inner stars orbit faster.
    float spin = uTime * (0.09 / (0.35 + order));
    vec3 g = position;
    g.xz = mat2(cos(spin), -sin(spin), sin(spin), cos(spin)) * g.xz;
    float ct = cos(uTilt), st = sin(uTilt);
    g = vec3(g.x, g.y * ct - g.z * st, g.y * st + g.z * ct);
    // DNA: a slowly turning double helix.
    vec3 d = aDna;
    float ds = uTime * 0.35;
    d.xz = mat2(cos(ds), -sin(ds), sin(ds), cos(ds)) * d.xz;
    // The rim aligns last; stars swing round on the way in.
    float k = smoothstep(order * 0.45, order * 0.45 + 0.55, uAlign);
    k = k * k * (3.0 - 2.0 * k);
    vec3 p = mix(g, d, k);
    p.xz += vec2(-p.z, p.x) * sin(k * 3.14159) * 0.35;
    vec3 galCol = mix(vec3(0.898, 0.8824, 0.8392), pal(aInfo.w), smoothstep(0.0, 0.35, order));
    vec3 dnaCol = aInfo.y > 1.5 ? vec3(0.9529, 0.302, 1.0) : (aInfo.y > 0.5 ? vec3(0.0, 0.9608, 1.0) : vec3(0.0, 0.851, 0.5647));
    vCol = mix(galCol, dnaCol, k);
    vA = mix(0.55 + 0.45 * (1.0 - order), 0.9, k);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = (0.04 + 0.05 * fract(aInfo.z * 9.1) + 0.03 * k) * uPixels / max(-mv.z, 0.1);
    gl_Position = projectionMatrix * mv;
  }
`;
const GAL_FRAG = /* glsl */ `
  uniform float uFade;
  varying vec3 vCol;
  varying float vA;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = dot(p, p);
    if (r > 1.0) discard;
    float g = exp(-r * 4.5);
    gl_FragColor = vec4(vCol * g * vA * uFade, 1.0);
  }
`;

function astronautGeo(d: boolean) {
  const b = new CreatureBuilder();
  const det = d ? 2 : 1;
  b.ellipsoid([0, 0, 0], [0.24, 0.3, 0.17], 1, { detail: det });
  b.ellipsoid([0, 0.04, -0.19], [0.2, 0.26, 0.1], 0.7, { detail: 1 });
  b.ellipsoid([0, 0.43, 0], [0.17, 0.17, 0.17], 1, { detail: det });
  b.ellipsoid([0, 0.43, 0.075], [0.13, 0.105, 0.11], 2, { detail: det });
  b.ellipsoid([0, 0.1, 0.165], [0.08, 0.05, 0.02], 2, { detail: 1 });
  for (const s of [1, -1]) {
    b.tube([[0.24 * s, 0.18, 0], [0.42 * s, 0.0, 0.1], [0.38 * s, -0.18, 0.22]], () => [0.07, 0.07], 1, { segs: 6, radial: 8 });
    b.ellipsoid([0.38 * s, -0.22, 0.24], [0.06, 0.07, 0.05], 0, { detail: 1 });
    b.tube([[0.1 * s, -0.26, 0], [0.15 * s, -0.55, 0.1], [0.13 * s, -0.8, 0.0]], () => [0.085, 0.085], 1, { segs: 6, radial: 8 });
    b.ellipsoid([0.13 * s, -0.86, 0.04], [0.08, 0.06, 0.12], 0, { detail: 1 });
  }
  return b.build();
}

function ufoGeo(d: boolean) {
  const b = new CreatureBuilder();
  const det = d ? 3 : 2;
  b.ellipsoid([0, 0, 0], [1.15, 0.17, 1.15], 0, { detail: det });
  b.ellipsoid([0, 0.1, 0], [0.75, 0.16, 0.75], 0.45, { detail: det });
  b.ellipsoid([0, 0.24, 0], [0.38, 0.26, 0.38], 2, { detail: det });
  b.ellipsoid([0, -0.15, 0], [0.26, 0.05, 0.26], 2, { detail: 2 });
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    b.ellipsoid([Math.cos(a) * 1.02, -0.01, Math.sin(a) * 1.02], [0.05, 0.035, 0.05], 2, { detail: 1 });
  }
  return b.build();
}

function cowGeo(d: boolean) {
  const b = new CreatureBuilder();
  const det = d ? 2 : 1;
  const patches = (p: Vector3) => (Math.sin(p.x * 9.0 + 1.3) * Math.sin(p.z * 11.0 + 0.4) * Math.sin(p.y * 7.0 + 2.0) > 0.08 ? 0 : 1);
  b.ellipsoid([0, 0, 0], [0.42, 0.22, 0.2], patches, { detail: det });
  b.ellipsoid([0.5, 0.08, 0], [0.15, 0.11, 0.1], patches, { detail: det, rot: [0, 0, -0.35] });
  b.ellipsoid([0.62, 0.02, 0], [0.08, 0.07, 0.085], 0.8, { detail: 1 });
  for (const z of [1, -1]) {
    b.cone([0.5, 0.17, 0.07 * z], [0.53, 0.27, 0.17 * z], 0.022, 1, { radial: 5 });
    b.cone([0.46, 0.13, 0.09 * z], [0.43, 0.12, 0.21 * z], 0.035, 0, { radial: 5 });
    for (const x of [0.27, -0.28]) {
      b.tube([[x, -0.12, 0.12 * z], [x + 0.02, -0.32, 0.12 * z], [x, -0.5, 0.12 * z]], () => [0.048, 0.048], patches, { segs: 4, radial: 6, part: 1 });
      b.ellipsoid([x, -0.53, 0.12 * z], [0.05, 0.03, 0.05], 0, { detail: 1 });
    }
  }
  b.ellipsoid([-0.12, -0.2, 0], [0.09, 0.05, 0.08], 1, { detail: 1 });
  b.tube([[-0.42, 0.08, 0], [-0.5, -0.1, 0], [-0.48, -0.32, 0]], () => [0.016, 0.016], 0, { segs: 5, radial: 5 });
  return b.build();
}

export interface SpaceChapter {
  root: Group;
  update(dt: number, time: number, morph: number, camY: number, pixels: number): void;
}

export function createSpace(isMobile: boolean, disposables: Disposables): SpaceChapter {
  const root = new Group();
  root.name = 'space-chapter';
  const d = !isMobile;

  // Starfield around the lower world.
  const SN = isMobile ? 2200 : 5200;
  const sPos = new Float32Array(SN * 3);
  const sCol = new Float32Array(SN * 3);
  const sSeed = new Float32Array(SN);
  const cols = [C.ivory, C.cyan, C.ultraviolet, C.blue, C.orchid, C.teal];
  for (let i = 0; i < SN; i += 1) {
    const u = Math.random() * 2 - 1;
    const th = Math.random() * Math.PI * 2;
    const r = 14 + Math.random() * 40;
    const s = Math.sqrt(1 - u * u);
    sPos[i * 3] = Math.cos(th) * s * r;
    sPos[i * 3 + 1] = -101 + u * r * 0.7;
    sPos[i * 3 + 2] = Math.sin(th) * s * r - 6;
    const c = i % 3 === 0 ? C.ivory : cols[i % cols.length];
    sCol.set(c, i * 3);
    sSeed[i] = Math.random();
  }
  const stGeo = new BufferGeometry();
  stGeo.setAttribute('position', new BufferAttribute(sPos, 3));
  stGeo.setAttribute('aCol', new BufferAttribute(sCol, 3));
  stGeo.setAttribute('aSeed', new BufferAttribute(sSeed, 1));
  const stMat = new ShaderMaterial({
    vertexShader: STAR_VERT,
    fragmentShader: STAR_FRAG,
    uniforms: { uTime: { value: 0 }, uPixels: { value: 800 }, uFade: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const stars = new Points(stGeo, stMat);
  stars.frustumCulled = false;
  root.add(stars);

  // Nebula clouds behind.
  const nGeo = new PlaneGeometry(36, 24);
  const nebulae: ShaderMaterial[] = [];
  const nSpecs = [
    { p: [-8, -99, -26], c1: C.ultraviolet, c2: C.orchid, s: 1.3 },
    { p: [9, -104, -30], c1: C.blue, c2: C.cyan, s: 4.1 },
    { p: [0, -110, -28], c1: C.orchid, c2: C.ultraviolet, s: 7.7 },
  ];
  for (const n of nSpecs) {
    const m = new ShaderMaterial({
      vertexShader: NEB_VERT,
      fragmentShader: NEB_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uFade: { value: 0 },
        uBloom: { value: 0 },
        uSeed: { value: n.s },
        uCol1: { value: new Vector3(...n.c1) },
        uCol2: { value: new Vector3(...n.c2) },
      },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
    });
    const mesh = new Mesh(nGeo, m);
    mesh.position.set(n.p[0], n.p[1], n.p[2]);
    mesh.frustumCulled = false;
    root.add(mesh);
    nebulae.push(m);
  }

  // Astronaut.
  const asGeo = astronautGeo(d);
  const asMat = creatureMaterial({
    dark: C.mix(C.scale(C.blue, 0.12), C.obsidian, 0.5),
    light: C.scale(C.ivory, 0.88),
    rim: C.scale(C.blue, 0.5),
    glow: C.mix(C.gold, C.cyan, 0.35),
    wire: 0.0,
  });
  asMat.uniforms.uGlowAmt.value = 0.75;
  asMat.uniforms.uLightDir.value.set(0.7, 0.5, 0.6);
  const astronaut = new Mesh(asGeo, asMat);
  astronaut.name = 'astronaut-temp-procedural';
  astronaut.scale.setScalar(1.3);
  astronaut.frustumCulled = false;
  root.add(astronaut);

  // UFO, beam and cow.
  const uGeo = ufoGeo(d);
  const uMat = creatureMaterial({
    dark: C.mix(C.scale(C.ultraviolet, 0.1), C.obsidian, 0.5),
    light: C.scale(C.ivory, 0.55),
    rim: C.scale(C.cyan, 0.55),
    glow: C.teal,
    wire: 0.0,
  });
  uMat.uniforms.uLightDir.value.set(-0.4, 0.8, 0.5);
  const ufo = new Mesh(uGeo, uMat);
  ufo.name = 'ufo-temp-procedural';
  ufo.frustumCulled = false;
  root.add(ufo);

  const bGeo = new CylinderGeometry(0.3, 1.05, 3.0, d ? 40 : 24, 1, true);
  const bMat = new ShaderMaterial({
    vertexShader: BEAM_VERT,
    fragmentShader: BEAM_FRAG,
    uniforms: { uTime: { value: 0 }, uFade: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
  });
  const beam = new Mesh(bGeo, bMat);
  beam.position.set(UFO_AT.x, UFO_AT.y - 1.65, UFO_AT.z);
  beam.frustumCulled = false;
  root.add(beam);

  const cGeo = cowGeo(d);
  const cMat = creatureMaterial({
    dark: C.mix(C.obsidian, C.scale(C.blue, 0.1), 0.5),
    light: C.scale(C.ivory, 0.85),
    rim: C.scale(C.teal, 0.6),
    glow: C.teal,
    wire: 0.0,
  });
  cMat.uniforms.uLightDir.value.set(0.2, 1.0, 0.3);
  const cow = new Mesh(cGeo, cMat);
  cow.name = 'cow-temp-procedural';
  cow.scale.setScalar(0.95);
  cow.frustumCulled = false;
  root.add(cow);

  // Lazy-loaded meshopt GLBs (Astronaut with reflective visor, metallic UFO, peaceful cow)
  const lazyAstro = createLazyCreature({
    url: '/models/astronaut.glb',
    name: 'astronaut-glb',
    targetSize: 2.15,
    alignYaw: 0,
    styleMaterial: (mat, meshName) => {
      const n = (meshName + mat.name).toLowerCase();
      if (n.includes('visor') || n.includes('helmet') || n.includes('glass')) {
        mat.metalness = 1.0;
        mat.roughness = 0.02;
        mat.color.setHex(0x9747ff);
        mat.emissive.setHex(0x181028);
        mat.emissiveIntensity = 0.12;
        applyCreatureLook(mat, 'visor', 0x00f5ff);
      } else {
        mat.roughness = 0.42;
        mat.metalness = 0.22;
        mat.emissive.setHex(0x141022);
        mat.emissiveIntensity = 0.05;
        applyCreatureLook(mat, 'moon', 0x4169ff);
      }
    },
    disposables,
  });
  root.add(lazyAstro.state.group);

  const lazyUfo = createLazyCreature({
    url: '/models/ufo.glb',
    name: 'ufo-glb',
    targetSize: 2.6,
    alignYaw: 0,
    styleMaterial: (mat, meshName) => {
      mat.metalness = 0.92;
      mat.roughness = 0.1;
      const n = (meshName + mat.name).toLowerCase();
      if (n.includes('glow') || n.includes('ring') || n.includes('dome') || n.includes('light')) {
        mat.emissive.setHex(0x00f5ff);
        mat.emissiveIntensity = 0.85;
        applyCreatureLook(mat, 'crystal', 0xf34dff);
      } else {
        mat.emissive.setHex(0x0e1824);
        mat.emissiveIntensity = 0.06;
        applyCreatureLook(mat, 'ufo', 0x00f5ff);
      }
    },
    disposables,
  });
  root.add(lazyUfo.state.group);

  const lazyCow = createLazyCreature({
    url: '/models/cow.glb',
    name: 'cow-glb',
    targetSize: 1.55,
    alignYaw: Math.PI / 2,
    preferredClips: ['Idle'],
    styleMaterial: (mat) => {
      mat.roughness = 0.48;
      mat.metalness = 0.08;
      mat.emissive.setHex(0x06201c);
      mat.emissiveIntensity = 0.05;
      applyCreatureLook(mat, 'moon', 0x00ffcf);
    },
    disposables,
  });
  root.add(lazyCow.state.group);

  // Galaxy → DNA.
  const GN = isMobile ? 6000 : 15000;
  const gPos = new Float32Array(GN * 3);
  const gDna = new Float32Array(GN * 3);
  const gInfo = new Float32Array(GN * 4);
  const ARMS = 3;
  const HELIX_H = 8.5;
  const TURNS = 3.5;
  for (let i = 0; i < GN; i += 1) {
    const core = Math.random() < 0.18;
    const order = core ? Math.random() * 0.18 : Math.pow(Math.random(), 0.7);
    const r = order * 5.6;
    const arm = i % ARMS;
    const th = (arm / ARMS) * Math.PI * 2 + r * 0.95 + (Math.random() - 0.5) * (0.5 + (core ? 3 : 0));
    const thick = (Math.random() - 0.5) * 0.35 * (1 - order) + (core ? (Math.random() - 0.5) * 0.4 : 0);
    gPos[i * 3] = Math.cos(th) * r;
    gPos[i * 3 + 1] = thick;
    gPos[i * 3 + 2] = Math.sin(th) * r;
    const kind = i % 5 === 4 ? 2 : i % 2;
    const u = Math.random();
    const y = (u - 0.5) * HELIX_H;
    const a = u * TURNS * Math.PI * 2;
    const R = 0.72;
    if (kind < 2) {
      const aa = a + kind * Math.PI;
      gDna[i * 3] = Math.cos(aa) * R + (Math.random() - 0.5) * 0.06;
      gDna[i * 3 + 1] = y + (Math.random() - 0.5) * 0.06;
      gDna[i * 3 + 2] = Math.sin(aa) * R + (Math.random() - 0.5) * 0.06;
    } else {
      // Base-pair rungs, quantised along the helix.
      const uq = Math.round(u * 40) / 40;
      const yq = (uq - 0.5) * HELIX_H;
      const aq = uq * TURNS * Math.PI * 2;
      const t = Math.random() * 2 - 1;
      gDna[i * 3] = Math.cos(aq) * R * t;
      gDna[i * 3 + 1] = yq;
      gDna[i * 3 + 2] = Math.sin(aq) * R * t;
    }
    gInfo[i * 4] = order;
    gInfo[i * 4 + 1] = kind;
    gInfo[i * 4 + 2] = Math.random();
    gInfo[i * 4 + 3] = arm / ARMS + order * 0.6 + Math.random() * 0.15;
  }
  const gGeo = new BufferGeometry();
  gGeo.setAttribute('position', new BufferAttribute(gPos, 3));
  gGeo.setAttribute('aDna', new BufferAttribute(gDna, 3));
  gGeo.setAttribute('aInfo', new BufferAttribute(gInfo, 4));
  const gMat = new ShaderMaterial({
    vertexShader: GAL_VERT,
    fragmentShader: GAL_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uAlign: { value: 0 },
      uPixels: { value: 800 },
      uTilt: { value: 1.05 },
      uFade: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const galaxy = new Points(gGeo, gMat);
  galaxy.name = 'galaxy-to-dna';
  galaxy.position.copy(GALAXY_CENTRE);
  galaxy.frustumCulled = false;
  root.add(galaxy);

  disposables.push(stGeo, stMat, nGeo, ...nebulae, asGeo, asMat, uGeo, uMat, bGeo, bMat, cGeo, cMat, gGeo, gMat);
  const creatureMats = [asMat, uMat, cMat];

  return {
    root,
    update(_dt, time, morph, camY, pixels) {
      if (morph >= 3.85) {
        lazyAstro.ensureLoaded();
        lazyUfo.ensureLoaded();
        lazyCow.ensureLoaded();
      }
      root.visible = morph > 4.3 && camY < -88;
      if (!root.visible) return;
      const space = MathUtils.smoothstep(morph, 4.4, 4.62);
      const actors = MathUtils.smoothstep(morph, 4.5, 4.64) * (1 - MathUtils.smoothstep(morph, 4.86, 4.96));
      // Reversible scroll-driven interaction: beam sweeps over cow, cow drifts up, astronaut turns to watch.
      const trioEvent = MathUtils.smoothstep(morph, 4.52, 4.74) * (1 - MathUtils.smoothstep(morph, 4.8, 4.92));

      stMat.uniforms.uTime.value = time;
      stMat.uniforms.uPixels.value = pixels;
      stMat.uniforms.uFade.value = space;
      const nebBloom = MathUtils.smoothstep(morph, 4.18, 4.65);
      for (const n of nebulae) {
        n.uniforms.uTime.value = time;
        n.uniforms.uFade.value = space;
        n.uniforms.uBloom.value = nebBloom;
      }
      for (const m of creatureMats) {
        m.uniforms.uTime.value = time;
        m.uniforms.uFade.value = actors;
      }
      beam.visible = actors > 0.001;

      const xScale = isMobile ? 0.48 : 1.0;
      const ufoX = (UFO_AT.x - 0.55 * (1 - trioEvent)) * xScale;
      const ufoY = UFO_AT.y + Math.sin(time * 0.5) * 0.08;
      ufo.position.set(ufoX, ufoY, UFO_AT.z);
      ufo.rotation.set(0.12, time * 0.35, 0.05);
      beam.position.set(ufoX, ufoY - 1.65, UFO_AT.z);

      cow.position.set(
        (UFO_AT.x + Math.sin(time * 0.3) * 0.08 * (1 - trioEvent * 0.6)) * xScale,
        UFO_AT.y - 2.35 + trioEvent * 0.85 + Math.sin(time * 0.24) * 0.35,
        UFO_AT.z,
      );
      cow.rotation.set(Math.sin(time * 0.2) * 0.25, time * 0.18, 0.15 + Math.sin(time * 0.17) * 0.2);

      // Astronaut turns toward the UFO/cow beam as trioEvent rises.
      astronaut.position.set((ASTRONAUT_AT.x + Math.sin(time * 0.13) * 0.4) * xScale, ASTRONAUT_AT.y + Math.sin(time * 0.21) * 0.25, ASTRONAUT_AT.z);
      astronaut.rotation.set(
        0.35 * (1 - trioEvent * 0.65) + Math.sin(time * 0.11) * 0.2,
        0.6 + trioEvent * 0.72 + time * 0.05 * (1 - trioEvent),
        -0.25 * (1 - trioEvent * 0.5) + Math.sin(time * 0.09) * 0.2,
      );

      if (lazyAstro.state.ready) {
        astronaut.visible = false;
        lazyAstro.state.group.visible = actors > 0.001;
        lazyAstro.state.group.position.copy(astronaut.position);
        lazyAstro.state.group.rotation.copy(astronaut.rotation);
        for (const m of lazyAstro.state.materials) m.opacity = actors;
      } else {
        astronaut.visible = actors > 0.001;
      }
      if (lazyUfo.state.ready) {
        ufo.visible = false;
        lazyUfo.state.group.visible = actors > 0.001;
        lazyUfo.state.group.position.copy(ufo.position);
        lazyUfo.state.group.rotation.copy(ufo.rotation);
        for (const m of lazyUfo.state.materials) m.opacity = actors;
      } else {
        ufo.visible = actors > 0.001;
      }
      if (lazyCow.state.ready) {
        cow.visible = false;
        lazyCow.state.group.visible = actors > 0.001;
        lazyCow.state.group.position.copy(cow.position);
        lazyCow.state.group.rotation.copy(cow.rotation);
        if (lazyCow.state.mixer) lazyCow.state.mixer.setTime(time);
        for (const m of lazyCow.state.materials) m.opacity = actors;
      } else {
        cow.visible = actors > 0.001;
      }

      bMat.uniforms.uTime.value = time;
      bMat.uniforms.uFade.value = actors * (0.45 + 0.55 * trioEvent);
      // Galaxy aligning into DNA as the visitor reaches the bottom.
      gMat.uniforms.uTime.value = time;
      gMat.uniforms.uPixels.value = pixels;
      gMat.uniforms.uFade.value = MathUtils.smoothstep(morph, 4.6, 4.8);
      gMat.uniforms.uAlign.value = MathUtils.smoothstep(morph, 4.82, 4.99);
      gMat.uniforms.uTilt.value = MathUtils.lerp(1.05, 0, gMat.uniforms.uAlign.value);
      galaxy.visible = gMat.uniforms.uFade.value > 0.001;
    },
  };
}
