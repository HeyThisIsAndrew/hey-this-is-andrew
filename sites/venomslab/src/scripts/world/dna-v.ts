// ════════════════════════════════════════════════════════════════════════
// DNA V. The hero seal's living loop:
//   1. the metal V holds;
//   2. its two blades dissolve and unravel into two glowing double helices;
//   3. the helices swing in, twist round each other and merge into a single
//      vertical strand;
//   4. a crystalline X-lattice blooms out of the strand;
//   5. everything folds back into the V, and the cycle starts again.
// Scrolling commits it to the vertical strand (stage 3), which points down
// toward the DNA axis the camera dives into.
// Seal-local (the V spans x ±0.27, y -0.27..0.225; the rim radius is 0.54).
// Custom ShaderMaterials, additive, no depth write, palette colours only.
// ════════════════════════════════════════════════════════════════════════

import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  LineSegments,
  MathUtils,
  Points,
  ShaderMaterial,
} from 'three';

type Disposables = { dispose: () => void }[];

const HELIX_VERT = /* glsl */ `
  attribute vec4 aInfo; // x: t along the strand, y: kind (0 A, 1 B, 2 rung), z: arm (0 left, 1 right), w: rung lerp
  attribute float aSeed;
  uniform float uP, uTime, uPixels, uFade;
  varying float vAlpha;
  varying float vKind;
  varying float vSeed;
  void main() {
    float t = aInfo.x;
    float side = aInfo.z * 2.0 - 1.0;
    // Stage weights.
    float unravel = smoothstep(0.04, 0.3, uP);
    float merge = smoothstep(0.3, 0.62, uP);
    float bloom = smoothstep(0.66, 0.9, uP);
    // Arm axis: the blade centreline swings in to one vertical strand.
    vec3 a0 = vec3(side * 0.36, 0.42, 0.0);
    vec3 a1 = vec3(side * 0.02, -0.3, 0.0);
    vec3 b0 = vec3(0.0, 0.62, 0.0);
    vec3 b1 = vec3(0.0, -0.9, 0.0);
    float bow = sin(3.14159 * merge);
    vec3 p0 = mix(a0, b0, merge) + vec3(side * 0.2 * bow, 0.0, 0.12 * bow * side);
    vec3 p1 = mix(a1, b1, merge);
    vec3 axis = mix(p0, p1, t) + vec3(side * 0.07 * sin(t * 3.14159) * bow, 0.0, 0.0);
    vec3 T = normalize(p1 - p0);
    vec3 N = normalize(cross(T, vec3(0.0, 0.0, 1.0)));
    vec3 B = cross(T, N);
    // Helix: grows out of the blade, spins, tightens as the strands merge.
    float R = mix(0.075, 0.095, merge) * unravel * (1.0 - 0.35 * bloom);
    float turns = mix(2.6, 4.2, merge);
    float spin = uTime * 1.3;
    float off = (1.0 - merge) * aInfo.z * 1.7 + merge * aInfo.z * 0.25;
    float ang = t * 6.28318 * turns + spin + off;
    vec3 sa = axis + R * (cos(ang) * N + sin(ang) * B);
    vec3 sb = axis + R * (cos(ang + 3.14159) * N + sin(ang + 3.14159) * B);
    vec3 p = aInfo.y < 0.5 ? sa : (aInfo.y < 1.5 ? sb : mix(sa, sb, aInfo.w));
    // Stray sparks peel off while unravelling and when the lattice blooms.
    float stray = step(0.93, aSeed) * (unravel * (1.0 - merge) + bloom);
    p += normalize(vec3(sin(aSeed * 91.0), cos(aSeed * 57.0), sin(aSeed * 23.0))) * stray * (0.05 + 0.12 * fract(uTime * 0.3 + aSeed * 7.0));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float depth = max(0.2, -mv.z);
    gl_Position = projectionMatrix * mv;
    float size = aInfo.y > 1.5 ? 0.014 : 0.026;
    gl_PointSize = clamp(uPixels * size / depth, 1.5, 30.0);
    // Reveal along the strand from the blade tip down, then fully present.
    float reveal = smoothstep(0.0, 0.12, unravel * 1.25 - (1.0 - t) * 0.9 + 0.12);
    float kindA = aInfo.y > 1.5 ? 0.5 : 1.0;
    float pulse = 0.75 + 0.25 * sin(t * 40.0 - uTime * 4.0);
    vAlpha = reveal * kindA * pulse * uFade * (1.0 - 0.45 * bloom);
    vKind = aInfo.y;
    vSeed = aSeed;
  }
`;

const HELIX_FRAG = /* glsl */ `
  varying float vAlpha;
  varying float vKind;
  varying float vSeed;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = dot(c, c);
    if (d > 0.25) discard;
    float core = exp(-d * 60.0);
    float glow = exp(-d * 12.0) * 0.5;
    vec3 emerald = vec3(0.2706, 0.8392, 0.6275);
    vec3 cyan = vec3(0.2078, 0.851, 0.9098);
    vec3 ivory = vec3(0.898, 0.882, 0.839);
    vec3 col = vKind > 1.5 ? mix(emerald, cyan, vSeed) : mix(emerald, ivory, 0.25 + 0.3 * vSeed);
    gl_FragColor = vec4((col * glow * 1.4 + mix(col, vec3(1.0), 0.55) * core * 1.3) * vAlpha, 1.0);
  }
`;

const LATTICE_VERT = /* glsl */ `
  attribute vec2 aInfo; // x: distance from the centre (0..1), y: main line weight
  uniform float uL, uTime, uFade;
  varying float vAlpha;
  varying float vMain;
  void main() {
    vec3 p = position * 1.35 * mix(0.35, 1.0, smoothstep(0.0, 1.0, uL));
    p.z += 0.03 * sin(uTime * 1.4 + position.x * 9.0 + position.y * 7.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    float front = smoothstep(aInfo.x - 0.15, aInfo.x + 0.05, uL * 1.2);
    float shimmer = 0.7 + 0.3 * sin(uTime * 3.0 + aInfo.x * 18.0);
    vAlpha = front * shimmer * uFade * smoothstep(0.0, 0.08, uL) * mix(0.6, 1.7, aInfo.y);
    vMain = aInfo.y;
  }
`;

const LATTICE_FRAG = /* glsl */ `
  varying float vAlpha;
  varying float vMain;
  void main() {
    vec3 emerald = vec3(0.2706, 0.8392, 0.6275);
    vec3 ivory = vec3(0.898, 0.882, 0.839);
    vec3 gold = vec3(0.702, 0.6039, 0.4392);
    vec3 col = mix(mix(emerald, gold, 0.18), ivory, vMain * 0.22);
    gl_FragColor = vec4(col * vAlpha, 1.0);
  }
`;

export interface DnaV {
  root: Group;
  /** Current evolution 0..1 (0 = the metal V); drives the blade dissolve. */
  progress: number;
  update(dt: number, time: number, morph: number, pixels: number, fade: number): void;
}

// Loop timing (seconds): hold V, unravel to lattice, hold lattice, fold back.
const HOLD_V = 1.8;
const EVOLVE = 4.6;
const HOLD_L = 1.4;
const FOLD = 2.4;
const CYCLE = HOLD_V + EVOLVE + HOLD_L + FOLD;

export function createDnaV(isMobile: boolean, disposables: Disposables): DnaV {
  const root = new Group();
  root.name = 'dna-v';

  // ── Helices ─────────────────────────────────────────────────────────────
  const STRAND = isMobile ? 200 : 360;
  const RUNGS = isMobile ? 16 : 26;
  const RUNG_PTS = isMobile ? 6 : 9;
  const info: number[] = [];
  const seeds: number[] = [];
  for (let arm = 0; arm < 2; arm += 1) {
    for (let k = 0; k < 2; k += 1) {
      for (let i = 0; i < STRAND; i += 1) {
        info.push(i / (STRAND - 1), k, arm, 0);
        seeds.push(Math.random());
      }
    }
    for (let r = 0; r < RUNGS; r += 1) {
      const t = (r + 0.5) / RUNGS;
      for (let j = 1; j < RUNG_PTS; j += 1) {
        info.push(t, 2, arm, j / RUNG_PTS);
        seeds.push(Math.random());
      }
    }
  }
  const hGeo = new BufferGeometry();
  hGeo.setAttribute('position', new Float32BufferAttribute(new Float32Array(seeds.length * 3), 3));
  hGeo.setAttribute('aInfo', new Float32BufferAttribute(info, 4));
  hGeo.setAttribute('aSeed', new Float32BufferAttribute(seeds, 1));
  const hMat = new ShaderMaterial({
    vertexShader: HELIX_VERT,
    fragmentShader: HELIX_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uP: { value: 0 }, uTime: { value: 0 }, uPixels: { value: 900 }, uFade: { value: 1 } },
  });
  const helix = new Points(hGeo, hMat);
  helix.frustumCulled = false;
  root.add(helix);
  disposables.push(hGeo, hMat);

  // ── Crystalline X-lattice ───────────────────────────────────────────────
  const lPos: number[] = [];
  const lInfo: number[] = [];
  const EXT = 1.0;
  const seg = (x0: number, y0: number, x1: number, y1: number, main: number) => {
    const z = (Math.random() - 0.5) * 0.08;
    lPos.push(x0, y0, z, x1, y1, z);
    const d0 = Math.min(1, Math.hypot(x0, y0) / EXT);
    const d1 = Math.min(1, Math.hypot(x1, y1) / EXT);
    lInfo.push(d0, main, d1, main);
  };
  const FAM = isMobile ? 15 : 25;
  for (const dir of [1, -1]) {
    // Line family along (1, dir); offset perpendicular to it.
    for (let i = 0; i < FAM; i += 1) {
      const o = ((i / (FAM - 1)) * 2 - 1) * 0.78;
      const len = 0.98 - Math.abs(o) * 0.75 + Math.random() * 0.08;
      const ux = Math.SQRT1_2, uy = dir * Math.SQRT1_2;
      const nx = -uy, ny = ux;
      // Upper wings run longer than the lower point, like the GIF's chevron.
      const top = len * 1.08, bottom = len * 0.82;
      seg(nx * o - ux * bottom, ny * o - uy * bottom, nx * o + ux * top, ny * o + uy * top, 0);
    }
    // The two bold diagonals of the X, doubled for weight.
    for (const w of [-0.006, 0, 0.006]) {
      seg(-0.98 + w, -dir * 0.98, 0.98 + w, dir * 0.98, 1);
    }
  }
  // Nested chevrons inside the wings.
  const CHEV = isMobile ? 5 : 8;
  for (let i = 1; i <= CHEV; i += 1) {
    const s = i / CHEV;
    const y = 0.08 + s * 0.55;
    seg(-0.85 * s, y + 0.4 * s, 0, y - 0.25, 0);
    seg(0, y - 0.25, 0.85 * s, y + 0.4 * s, 0);
  }
  const lGeo = new BufferGeometry();
  lGeo.setAttribute('position', new Float32BufferAttribute(lPos, 3));
  lGeo.setAttribute('aInfo', new Float32BufferAttribute(lInfo, 2));
  const lMat = new ShaderMaterial({
    vertexShader: LATTICE_VERT,
    fragmentShader: LATTICE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uL: { value: 0 }, uTime: { value: 0 }, uFade: { value: 1 } },
  });
  const lattice = new LineSegments(lGeo, lMat);
  lattice.frustumCulled = false;
  root.add(lattice);
  disposables.push(lGeo, lMat);

  let clock = 0;
  let scrollHold = 0;
  const api: DnaV = {
    root,
    progress: 0,
    update(dt, time, morph, pixels, fade) {
      root.visible = fade > 0.001;
      if (!root.visible) return;
      clock += dt;
      const c = clock % CYCLE;
      let loop: number;
      if (c < HOLD_V) loop = 0;
      else if (c < HOLD_V + EVOLVE) loop = (c - HOLD_V) / EVOLVE;
      else if (c < HOLD_V + EVOLVE + HOLD_L) loop = 1;
      else loop = 1 - MathUtils.smootherstep(c - HOLD_V - EVOLVE - HOLD_L, 0, FOLD);
      // Scrolling commits to the vertical strand.
      const target = MathUtils.smoothstep(morph, 0.004, 0.1);
      scrollHold += (target - scrollHold) * Math.min(1, dt * 4);
      const p = MathUtils.lerp(loop, 0.62, scrollHold);
      api.progress = p;
      hMat.uniforms.uP.value = p;
      hMat.uniforms.uTime.value = time;
      hMat.uniforms.uPixels.value = pixels;
      hMat.uniforms.uFade.value = fade;
      const l = MathUtils.smoothstep(p, 0.64, 0.95);
      lMat.uniforms.uL.value = l;
      lMat.uniforms.uTime.value = time;
      lMat.uniforms.uFade.value = fade;
      lattice.visible = l > 0.001;
    },
  };
  return api;
}
