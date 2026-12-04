// ════════════════════════════════════════════════════════════════════════
// EXPERIMENT_000 · THE EVOLUTION STREAM
//
// One uninterrupted transformation running the full depth of the lab:
//   L-00 origin → a living DNA double helix streams down into the L-01 hub,
//   re-emerges behind the artificial cell, descends into the crown of a
//   bioluminescent tree behind the trefoil (Phase 03 · The Growth), whose roots
//   pierce the water into the fluorescent ocean (Phase 04 · The Unknown) and
//   re-braid into a helix that spirals into the singularity (Phase 05).
//
// Also owns the parallax depth field (plankton, far stars, nebula veils) that
// gives the backdrop real volume as the camera descends.
//
// Rules honoured: no lights, custom ShaderMaterials only, every geometry and
// material is pushed to `disposables`, and every piece is culled by camera Y.
// ════════════════════════════════════════════════════════════════════════

import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  MathUtils,
  Mesh,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three';
import { FOG_DENSITY, GLSL_FOG, taperedTube } from './sculptures.ts';

type Disposables = { dispose: () => void }[];

/** Tree origin (world Y) — the trunk rises behind the L-03 trefoil. */
export const TREE_Y = -66;
const STREAM_Z = -6.2;
const HUB_Z = -1.65;
const TREE_Z = -8.4;

// Depth palette shared by every evolution shader (Venom's Doc 2 palette; the
// fluorescent accents are shader-only).
const GLSL_EVO = /* glsl */ `
  vec3 evoColor(float y) {
    float t = -y;
    vec3 emer = vec3(0.0, 0.5608, 0.3961);    // #008F65 Venom Emerald
    vec3 bio = vec3(0.2706, 0.8392, 0.6275);  // #45D6A0 Bioluminescence
    vec3 cyan = vec3(0.2078, 0.851, 0.9098);  // #35D9E8 Fluorescent Cyan
    vec3 orch = vec3(0.8353, 0.2941, 0.9216); // #D54BEB Electric Orchid
    vec3 uvc = vec3(0.5451, 0.3608, 0.9647);  // #8B5CF6 Ultraviolet
    vec3 c = mix(emer, bio, smoothstep(8.0, 40.0, t));
    c = mix(c, cyan, smoothstep(78.0, 90.0, t) * 0.7);
    c = mix(c, orch, smoothstep(88.0, 100.0, t) * 0.55);
    c = mix(c, uvc, smoothstep(97.0, 108.0, t) * 0.75);
    return c;
  }
  // Desktop editorial framing: the stream follows the heroes (x ≈ +1.55)
  // between the DNA hub and the singularity; uFrame = 0 keeps it centred.
  float deskShift(float y) {
    float a = 1.0 - smoothstep(-50.0, -44.5, y);
    float b = smoothstep(-99.0, -90.0, y);
    return 1.55 * a * b;
  }
`;

const STREAM_VERT = /* glsl */ `
  attribute float aKind;
  attribute float aFade;
  attribute float aCz;
  uniform float uFrame;
  uniform float uSpin;
  varying vec3 vN;
  varying vec3 vEye;
  varying float vY;
  varying float vKind;
  varying float vFade;
  varying float vFogDepth;
  ${GLSL_EVO}
  void main() {
    // The whole helix turns about its own axis, which reads as matter flowing down.
    float c = cos(uSpin);
    float s = sin(uSpin);
    vec2 rel = vec2(position.x, position.z - aCz);
    vec3 p = vec3(c * rel.x - s * rel.y, position.y, aCz + s * rel.x + c * rel.y);
    vec3 n = vec3(c * normal.x - s * normal.z, normal.y, s * normal.x + c * normal.z);
    vec4 w = modelMatrix * vec4(p, 1.0);
    w.x += deskShift(w.y) * uFrame;
    vY = w.y;
    vKind = aKind;
    vFade = aFade;
    vec4 mv = viewMatrix * w;
    vN = normalize(mat3(viewMatrix) * normalize(mat3(modelMatrix) * n));
    vEye = -mv.xyz;
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const STREAM_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec3 vN;
  varying vec3 vEye;
  varying float vY;
  varying float vKind;
  varying float vFade;
  ${GLSL_FOG}
  ${GLSL_EVO}
  void main() {
    float nv = abs(dot(normalize(vN), normalize(vEye)));
    float fres = pow(1.0 - nv, 2.0);
    vec3 base = evoColor(vY);
    vec3 cyan = vec3(0.2078, 0.851, 0.9098);
    // Electrical pulses race down the strand; a slower breath rides underneath.
    float wave = sin(vY * 0.85 + uTime * 3.0);
    float pulse = pow(max(wave, 0.0), 24.0);
    float breath = 0.5 + 0.5 * sin(vY * 0.21 + uTime * 0.9);
    vec3 col;
    if (vKind < 0.5) {
      col = base * (0.2 + 0.95 * fres) * (0.7 + 0.3 * breath);
      col += mix(cyan, vec3(0.898, 0.8824, 0.8392), 0.3) * pulse * 1.15;
    } else {
      col = mix(base, vec3(0.898, 0.882, 0.839), 0.25) * (0.14 + 0.5 * fres) * (0.6 + 0.4 * breath);
      col += cyan * pulse * 0.55;
    }
    col *= vFade * (1.0 - fogFactor());
    gl_FragColor = vec4(col, 1.0);
  }
`;

const BEAD_VERT = /* glsl */ `
  attribute float aSeed;
  attribute float aCz;
  uniform float uFrame;
  uniform float uSpin;
  uniform float uPixels;
  uniform float uTime;
  varying float vY;
  varying float vSeed;
  varying float vFogDepth;
  ${GLSL_EVO}
  void main() {
    float c = cos(uSpin);
    float s = sin(uSpin);
    vec2 rel = vec2(position.x, position.z - aCz);
    vec3 p = vec3(c * rel.x - s * rel.y, position.y, aCz + s * rel.x + c * rel.y);
    vec4 w = modelMatrix * vec4(p, 1.0);
    w.x += deskShift(w.y) * uFrame;
    vY = w.y;
    vSeed = aSeed;
    vec4 mv = viewMatrix * w;
    vFogDepth = -mv.z;
    gl_PointSize = clamp(uPixels * (0.022 + 0.03 * aSeed) / max(0.1, -mv.z), 1.0, 14.0);
    gl_Position = projectionMatrix * mv;
  }
`;

const BEAD_FRAG = /* glsl */ `
  uniform float uTime;
  varying float vY;
  varying float vSeed;
  ${GLSL_FOG}
  ${GLSL_EVO}
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    a *= a;
    float wave = pow(max(sin(vY * 0.85 + uTime * 3.0 + 0.4), 0.0), 10.0);
    float tw = 0.55 + 0.45 * sin(uTime * (1.2 + vSeed * 2.0) + vSeed * 40.0);
    vec3 col = mix(evoColor(vY), vec3(0.898, 0.8824, 0.8392), 0.35 + 0.4 * wave);
    gl_FragColor = vec4(col * a * (0.35 * tw + 1.1 * wave) * (1.0 - fogFactor()), 1.0);
  }
`;

const TREE_VERT = /* glsl */ `
  attribute float aLevel;
  varying vec3 vN;
  varying vec3 vEye;
  varying vec3 vWorld;
  varying float vLevel;
  varying float vFogDepth;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    vLevel = aLevel;
    vec4 mv = viewMatrix * w;
    vN = normalize(normalMatrix * normal);
    vEye = -mv.xyz;
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const TREE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uTreeY;
  varying vec3 vN;
  varying vec3 vEye;
  varying vec3 vWorld;
  varying float vLevel;
  ${GLSL_FOG}
  void main() {
    vec3 N = normalize(vN);
    vec3 V = normalize(vEye);
    float nv = abs(dot(N, V));
    float fres = pow(1.0 - nv, 2.4);
    vec3 bark = vec3(0.012, 0.03, 0.024);
    vec3 bio = vec3(0.2706, 0.8392, 0.6275);
    vec3 emer = vec3(0.0, 0.5608, 0.3961);
    vec3 cyan = vec3(0.2078, 0.851, 0.9098);
    // Sap: luminous pulses climb from the roots to the crown.
    float h = vWorld.y - uTreeY;
    float sap = pow(max(sin(h * 1.3 - uTime * 2.2 + vLevel * 0.7), 0.0), 16.0);
    // Fine bark striations catch a cold studio sheen.
    float stri = 0.5 + 0.5 * sin(vWorld.x * 22.0 + vWorld.y * 3.0 + vWorld.z * 17.0);
    vec3 col = bark + emer * 0.05 * stri;
    col += mix(emer, bio, 0.5 + 0.5 * vLevel / 3.0) * fres * 0.85;
    col += mix(bio, cyan, step(h, -11.5)) * sap * (0.55 + 0.45 * fres);
    gl_FragColor = vec4(applyFog(col), 1.0);
  }
`;

const LEAF_VERT = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uTime;
  uniform float uPixels;
  varying float vSeed;
  varying float vHue;
  varying float vFogDepth;
  void main() {
    vec3 p = position;
    p.x += sin(uTime * (0.4 + aSeed.x * 0.6) + aSeed.y * 6.28) * 0.06;
    p.y += sin(uTime * (0.3 + aSeed.z * 0.5) + aSeed.x * 6.28) * 0.05;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vSeed = aSeed.y;
    vHue = aSeed.w;
    vFogDepth = -mv.z;
    gl_PointSize = clamp(uPixels * (0.012 + 0.028 * aSeed.z) / max(0.1, -mv.z), 1.0, 11.0);
    gl_Position = projectionMatrix * mv;
  }
`;

const LEAF_FRAG = /* glsl */ `
  uniform float uTime;
  varying float vSeed;
  varying float vHue;
  ${GLSL_FOG}
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    a *= a;
    vec3 bio = vec3(0.2706, 0.8392, 0.6275);
    vec3 cyan = vec3(0.2078, 0.851, 0.9098);
    vec3 orch = vec3(0.8353, 0.2941, 0.9216);
    vec3 col = bio;
    col = mix(col, cyan, step(0.84, vHue));
    col = mix(col, orch, step(0.94, vHue));
    float tw = 0.45 + 0.55 * pow(0.5 + 0.5 * sin(uTime * (0.8 + vSeed * 2.4) + vSeed * 31.0), 2.0);
    gl_FragColor = vec4(col * a * tw * 0.95 * (1.0 - fogFactor()), 1.0);
  }
`;

const DUST_VERT = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uTime;
  uniform float uPixels;
  varying float vY;
  varying float vSeed;
  varying float vDepth;
  void main() {
    vec3 p = position;
    p.x += sin(uTime * 0.07 + aSeed.x * 6.28) * 0.4 * aSeed.z;
    p.y += sin(uTime * 0.11 + aSeed.y * 6.28) * 0.3 * aSeed.z;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vY = p.y;
    vSeed = aSeed.w;
    vDepth = -mv.z;
    gl_PointSize = clamp(uPixels * (0.008 + 0.02 * aSeed.z) / max(0.5, -mv.z), 1.0, 6.0);
    gl_Position = projectionMatrix * mv;
  }
`;

const DUST_FRAG = /* glsl */ `
  uniform float uTime;
  varying float vY;
  varying float vSeed;
  varying float vDepth;
  ${GLSL_EVO}
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.05, d);
    float tw = 0.4 + 0.6 * pow(0.5 + 0.5 * sin(uTime * (0.6 + vSeed * 1.8) + vSeed * 53.0), 3.0);
    vec3 col = mix(evoColor(vY), vec3(0.898, 0.882, 0.839), 0.35 * step(0.82, vSeed));
    float atten = exp(-pow(vDepth * 0.02, 2.0));
    gl_FragColor = vec4(col * a * tw * 0.55 * atten, 1.0);
  }
`;

const VEIL_VERT = /* glsl */ `
  attribute vec2 aCorner;
  attribute float aSize;
  attribute float aSeed;
  varying vec2 vUv;
  varying float vY;
  varying float vSeed;
  void main() {
    vec4 center = modelViewMatrix * vec4(position, 1.0);
    center.xy += aCorner * aSize;
    vUv = aCorner;
    vY = position.y;
    vSeed = aSeed;
    gl_Position = projectionMatrix * center;
  }
`;

const VEIL_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying float vY;
  varying float vSeed;
  ${GLSL_EVO}
  void main() {
    float r = length(vUv);
    float ang = atan(vUv.y, vUv.x);
    float wisp = 0.75 + 0.25 * sin(ang * 3.0 + vSeed * 9.0 + uTime * 0.05) * sin(r * 5.0 - uTime * 0.07 + vSeed * 4.0);
    float a = exp(-r * r * 3.2) * wisp;
    gl_FragColor = vec4(evoColor(vY - 6.0 * vSeed) * a * 0.075, 1.0);
  }
`;

// ── Geometry helpers ─────────────────────────────────────────────────────

const ss = (e0: number, e1: number, x: number) => {
  const t = MathUtils.clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Helix axis depth: behind the heroes, joining the hub and the tree crown/roots. */
export function streamCenterZ(y: number): number {
  let z = STREAM_Z;
  z = MathUtils.lerp(z, HUB_Z, Math.max(ss(-11, -15.5, y), ss(-48.5, -44.5, y)));
  z = MathUtils.lerp(z, TREE_Z, Math.max(ss(-54, -61.5, y), ss(-88.5, -84, y)));
  return z;
}

interface StreamChunk {
  y0: number;
  y1: number;
  growIn: number; // units over which the helix radius grows from zero
  shrinkOut: number; // units over which it collapses at the end
}

const CHUNKS: StreamChunk[] = [
  { y0: -1.5, y1: -15.5, growIn: 2.5, shrinkOut: 1.5 },
  { y0: -44.5, y1: -61.5, growIn: 1.5, shrinkOut: 3.5 },
  { y0: -84, y1: -101.5, growIn: 3.2, shrinkOut: 4.5 },
];

interface Buf {
  pos: number[];
  nrm: number[];
  kind: number[];
  fade: number[];
  cz: number[];
  idx: number[];
}

function pushTube(b: Buf, pts: Vector3[], radius: number, radial: number, kind: number, fades: number[], czs: number[]) {
  const base = b.pos.length / 3;
  let prevN = new Vector3(1, 0, 0);
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[Math.max(0, i - 1)];
    const c = pts[Math.min(pts.length - 1, i + 1)];
    const tan = c.clone().sub(a).normalize();
    let n = prevN.clone().sub(tan.clone().multiplyScalar(prevN.dot(tan)));
    if (n.lengthSq() < 1e-6) n = new Vector3(0, 0, 1).cross(tan);
    n.normalize();
    prevN = n;
    const bn = new Vector3().crossVectors(tan, n).normalize();
    for (let j = 0; j <= radial; j += 1) {
      const ang = (j / radial) * Math.PI * 2;
      const dx = n.x * Math.cos(ang) + bn.x * Math.sin(ang);
      const dy = n.y * Math.cos(ang) + bn.y * Math.sin(ang);
      const dz = n.z * Math.cos(ang) + bn.z * Math.sin(ang);
      b.pos.push(pts[i].x + dx * radius, pts[i].y + dy * radius, pts[i].z + dz * radius);
      b.nrm.push(dx, dy, dz);
      b.kind.push(kind);
      b.fade.push(fades[i]);
      b.cz.push(czs[i]);
    }
  }
  for (let i = 0; i < pts.length - 1; i += 1) {
    for (let j = 0; j < radial; j += 1) {
      const p = base + i * (radial + 1) + j;
      const q = p + radial + 1;
      b.idx.push(p, q, p + 1, q, q + 1, p + 1);
    }
  }
}

function bufToGeometry(b: Buf): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(b.pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(b.nrm, 3));
  g.setAttribute('aKind', new Float32BufferAttribute(b.kind, 1));
  g.setAttribute('aFade', new Float32BufferAttribute(b.fade, 1));
  g.setAttribute('aCz', new Float32BufferAttribute(b.cz, 1));
  g.setIndex(b.idx);
  return g;
}

/** Concatenate indexed geometries that share position/normal/uv (+ a per-geometry level). */
function mergeWithLevel(parts: { geo: BufferGeometry; level: number }[]): BufferGeometry {
  const pos: number[] = [];
  const nrm: number[] = [];
  const lvl: number[] = [];
  const idx: number[] = [];
  for (const { geo, level } of parts) {
    const base = pos.length / 3;
    const p = geo.getAttribute('position');
    const n = geo.getAttribute('normal');
    for (let i = 0; i < p.count; i += 1) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nrm.push(n.getX(i), n.getY(i), n.getZ(i));
      lvl.push(level);
    }
    const ix = geo.getIndex();
    if (ix) for (let i = 0; i < ix.count; i += 1) idx.push(base + ix.getX(i));
    geo.dispose();
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nrm, 3));
  g.setAttribute('aLevel', new Float32BufferAttribute(lvl, 1));
  g.setIndex(idx);
  return g;
}

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── Public API ───────────────────────────────────────────────────────────

export interface EvolutionStream {
  root: Group;
  /** Stream chunks, tree and depth bands (exposed for tests). */
  parts: { stream: Group[]; tree: Group; depth: Group[] };
  layout(opts: { frame: number; knotX: number; mobile: boolean }): void;
  update(time: number, cameraY: number, pixels: number, ptrX: number): void;
}

export function createEvolutionStream(isMobile: boolean, disposables: Disposables): EvolutionStream {
  const root = new Group();
  root.name = 'evolution-stream';
  const rand = mulberry(0x5eed);

  // ── 1. DNA stream chunks ───────────────────────────────────────────────
  const streamMat = new ShaderMaterial({
    vertexShader: STREAM_VERT,
    fragmentShader: STREAM_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uFrame: { value: 1 },
      uSpin: { value: 0 },
      uFogDensity: { value: FOG_DENSITY },
    },
  });
  const beadMat = new ShaderMaterial({
    vertexShader: BEAD_VERT,
    fragmentShader: BEAD_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uFrame: { value: 1 },
      uSpin: { value: 0 },
      uPixels: { value: 900 },
      uFogDensity: { value: FOG_DENSITY },
    },
  });
  disposables.push(streamMat, beadMat);

  const HELIX_R = 0.34;
  const PITCH = 3.4;
  const streamGroups: Group[] = [];
  for (const ch of CHUNKS) {
    const g = new Group();
    g.userData.y0 = ch.y0;
    g.userData.y1 = ch.y1;
    const buf: Buf = { pos: [], nrm: [], kind: [], fade: [], cz: [], idx: [] };
    const step = isMobile ? 0.16 : 0.11;
    const span = ch.y0 - ch.y1;
    const n = Math.ceil(span / step);
    const strands: Vector3[][] = [[], []];
    const fades: number[] = [];
    const czs: number[] = [];
    const radiusAt = (y: number) => {
      const d0 = ch.y0 - y;
      const d1 = y - ch.y1;
      return HELIX_R * ss(0, ch.growIn, d0) * (0.15 + 0.85 * ss(0, ch.shrinkOut, d1));
    };
    const fadeAt = (y: number) => ss(0, 1.6, ch.y0 - y) * ss(0, 1.2, y - ch.y1);
    for (let i = 0; i <= n; i += 1) {
      const y = ch.y0 - (i / n) * span;
      const cz = streamCenterZ(y);
      const r = radiusAt(y);
      const th = (-y / PITCH) * Math.PI * 2;
      strands[0].push(new Vector3(Math.cos(th) * r, y, cz + Math.sin(th) * r));
      strands[1].push(new Vector3(Math.cos(th + Math.PI) * r, y, cz + Math.sin(th + Math.PI) * r));
      fades.push(fadeAt(y));
      czs.push(cz);
    }
    const radial = isMobile ? 5 : 7;
    pushTube(buf, strands[0], 0.042, radial, 0, fades, czs);
    pushTube(buf, strands[1], 0.042, radial, 0, fades, czs);

    // Base-pair rungs + bead nucleotides.
    const beadPos: number[] = [];
    const beadSeed: number[] = [];
    const beadCz: number[] = [];
    const rungStep = 0.34;
    for (let y = ch.y0 - 0.4; y > ch.y1 + 0.3; y -= rungStep) {
      const cz = streamCenterZ(y);
      const r = radiusAt(y);
      if (r < 0.06) continue;
      const th = (-y / PITCH) * Math.PI * 2;
      const a = new Vector3(Math.cos(th) * r, y, cz + Math.sin(th) * r);
      const b = new Vector3(Math.cos(th + Math.PI) * r, y, cz + Math.sin(th + Math.PI) * r);
      const f = fadeAt(y);
      pushTube(buf, [a, a.clone().lerp(b, 0.5), b], 0.012, 4, 1, [f, f, f], [cz, cz, cz]);
      for (const p of [a, b]) {
        beadPos.push(p.x, p.y, p.z);
        beadSeed.push(rand());
        beadCz.push(cz);
      }
    }
    const geo = bufToGeometry(buf);
    const mesh = new Mesh(geo, streamMat);
    mesh.frustumCulled = false;
    g.add(mesh);
    const beadGeo = new BufferGeometry();
    beadGeo.setAttribute('position', new Float32BufferAttribute(beadPos, 3));
    beadGeo.setAttribute('aSeed', new Float32BufferAttribute(beadSeed, 1));
    beadGeo.setAttribute('aCz', new Float32BufferAttribute(beadCz, 1));
    const beads = new Points(beadGeo, beadMat);
    beads.frustumCulled = false;
    g.add(beads);
    disposables.push(geo, beadGeo);
    streamGroups.push(g);
    root.add(g);
  }

  // ── 2. Phase 03 · The Growth: bioluminescent tree ──────────────────────
  const tree = new Group();
  tree.name = 'evolution-tree';
  tree.position.set(1.5, TREE_Y, TREE_Z);
  const treeMat = new ShaderMaterial({
    vertexShader: TREE_VERT,
    fragmentShader: TREE_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uTreeY: { value: TREE_Y },
      uFogDensity: { value: FOG_DENSITY },
    },
  });
  const leafMat = new ShaderMaterial({
    vertexShader: LEAF_VERT,
    fragmentShader: LEAF_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixels: { value: 900 },
      uFogDensity: { value: FOG_DENSITY },
    },
  });
  disposables.push(treeMat, leafMat);

  const parts: { geo: BufferGeometry; level: number }[] = [];
  const tips: Vector3[] = [];
  const seg = isMobile ? 8 : 14;
  const rad = isMobile ? 5 : 7;
  const grow = (start: Vector3, dir: Vector3, len: number, r: number, level: number, maxLevel: number) => {
    const bend = new Vector3((rand() - 0.5) * 0.5, 0.25 + rand() * 0.2, (rand() - 0.5) * 0.35);
    const p1 = start.clone().addScaledVector(dir, len * 0.35).addScaledVector(bend, len * 0.12);
    const p2 = start.clone().addScaledVector(dir, len * 0.7).addScaledVector(bend, len * 0.22);
    const end = start.clone().addScaledVector(dir, len).addScaledVector(bend, len * 0.28);
    parts.push({ geo: taperedTube([start, p1, p2, end], seg, rad, r, r * 0.5), level });
    if (level >= maxLevel) {
      tips.push(end);
      return;
    }
    const kids = level === 0 ? 3 : 2;
    for (let k = 0; k < kids; k += 1) {
      const at = 0.62 + k * (0.38 / kids) + rand() * 0.08;
      const from = start.clone().lerp(end, at);
      const spread = (k / Math.max(1, kids - 1) - 0.5) * 1.3 + (rand() - 0.5) * 0.4;
      const ndir = dir.clone();
      ndir.x += Math.sin(spread) * 0.8;
      ndir.y += 0.35;
      ndir.z += (rand() - 0.5) * 0.7;
      ndir.normalize();
      grow(from, ndir, len * 0.62, r * 0.55, level + 1, maxLevel);
    }
  };

  // Trunk (roots at the bottom rise into the crown), slightly sinuous.
  const trunkPts = [
    new Vector3(0, -12.2, 0),
    new Vector3(0.18, -9.4, 0.08),
    new Vector3(-0.14, -6.4, -0.05),
    new Vector3(0.1, -3.6, 0.06),
    new Vector3(0, -1.2, 0),
  ];
  parts.push({ geo: taperedTube(trunkPts, isMobile ? 18 : 30, isMobile ? 7 : 10, 0.52, 0.24), level: 0 });
  const maxLevel = isMobile ? 2 : 3;
  const mains = isMobile ? 5 : 6;
  for (let i = 0; i < mains; i += 1) {
    const t = i / (mains - 1);
    const ang = (t - 0.5) * 2.4; // −69° … +69° from vertical
    const start = new Vector3(0, -1.2 - (i % 2) * 1.5, 0);
    const dir = new Vector3(Math.sin(ang), Math.cos(ang) * 0.95 + 0.1, (rand() - 0.5) * 0.6).normalize();
    grow(start, dir, 2.5 + rand() * 0.4, 0.19, 1, maxLevel);
  }
  // Roots: spread down and out, piercing the water into the ocean below.
  const roots = isMobile ? 4 : 7;
  for (let i = 0; i < roots; i += 1) {
    const t = i / (roots - 1);
    const sx = (t - 0.5) * 2;
    const start = new Vector3(sx * 0.2, -11.6, 0);
    const pts = [
      start,
      new Vector3(sx * 1.1, -13.2 - rand() * 0.4, (rand() - 0.5) * 0.8),
      new Vector3(sx * 2.2, -15.2 - rand() * 0.8, (rand() - 0.5) * 1.4),
      new Vector3(sx * 2.6 * (0.8 + rand() * 0.3), -18 - rand() * 1.6, (rand() - 0.5) * 1.6),
    ];
    parts.push({ geo: taperedTube(pts, seg, rad, 0.2, 0.025), level: 0.5 });
  }
  const treeGeo = mergeWithLevel(parts);
  const treeMesh = new Mesh(treeGeo, treeMat);
  tree.add(treeMesh);
  disposables.push(treeGeo);

  // Glowing canopy clustered around the branch tips.
  const perTip = isMobile ? 14 : 30;
  const leafPos: number[] = [];
  const leafSeed: number[] = [];
  for (const tip of tips) {
    for (let k = 0; k < perTip; k += 1) {
      const u = rand() * Math.PI * 2;
      const v = Math.acos(2 * rand() - 1);
      const r = Math.pow(rand(), 0.6) * 0.75;
      leafPos.push(
        tip.x + Math.sin(v) * Math.cos(u) * r * 1.2,
        tip.y + Math.cos(v) * r * 0.7 + 0.1,
        tip.z + Math.sin(v) * Math.sin(u) * r,
      );
      leafSeed.push(rand(), rand(), rand(), rand());
    }
  }
  const leafGeo = new BufferGeometry();
  leafGeo.setAttribute('position', new Float32BufferAttribute(leafPos, 3));
  leafGeo.setAttribute('aSeed', new Float32BufferAttribute(leafSeed, 4));
  const leaves = new Points(leafGeo, leafMat);
  leaves.frustumCulled = false;
  tree.add(leaves);
  disposables.push(leafGeo);
  root.add(tree);

  // ── 3. Parallax depth field: dust/plankton, far stars and nebula veils ─
  const dustMat = new ShaderMaterial({
    vertexShader: DUST_VERT,
    fragmentShader: DUST_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPixels: { value: 900 } },
  });
  const veilMat = new ShaderMaterial({
    vertexShader: VEIL_VERT,
    fragmentShader: VEIL_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
  });
  disposables.push(dustMat, veilMat);

  const depthGroups: Group[] = [];
  const BAND = 24;
  for (let top = 10; top > -122; top -= BAND) {
    const g = new Group();
    g.userData.center = top - BAND / 2;
    const count = isMobile ? 110 : 240;
    const pos: number[] = [];
    const seed: number[] = [];
    for (let i = 0; i < count; i += 1) {
      const layer = rand();
      const z = layer < 0.55 ? -10 - rand() * 7 : -20 - rand() * 16;
      const spreadX = 7 + Math.abs(z) * 0.62;
      pos.push((rand() - 0.5) * 2 * spreadX + 0.8, top - rand() * BAND, z);
      seed.push(rand(), rand(), layer < 0.55 ? 0.5 + rand() * 0.5 : rand() * 0.5, rand());
    }
    const dGeo = new BufferGeometry();
    dGeo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    dGeo.setAttribute('aSeed', new Float32BufferAttribute(seed, 4));
    const dust = new Points(dGeo, dustMat);
    dust.frustumCulled = false;
    g.add(dust);

    // Soft volumetric veils, billboarded in view space.
    const veils = isMobile ? 2 : 4;
    const vPos: number[] = [];
    const vCorner: number[] = [];
    const vSize: number[] = [];
    const vSeed: number[] = [];
    const vIdx: number[] = [];
    for (let i = 0; i < veils; i += 1) {
      const cx = (rand() - 0.5) * 22;
      const cy = top - rand() * BAND;
      const cz = -24 - rand() * 14;
      const size = 9 + rand() * 9;
      const sd = rand();
      const base = vPos.length / 3;
      for (const [ux, uy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        vPos.push(cx, cy, cz);
        vCorner.push(ux, uy);
        vSize.push(size);
        vSeed.push(sd);
      }
      vIdx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    const vGeo = new BufferGeometry();
    vGeo.setAttribute('position', new Float32BufferAttribute(vPos, 3));
    vGeo.setAttribute('aCorner', new Float32BufferAttribute(vCorner, 2));
    vGeo.setAttribute('aSize', new Float32BufferAttribute(vSize, 1));
    vGeo.setAttribute('aSeed', new Float32BufferAttribute(vSeed, 1));
    vGeo.setIndex(vIdx);
    const veil = new Mesh(vGeo, veilMat);
    veil.frustumCulled = false;
    veil.renderOrder = -5;
    g.add(veil);
    disposables.push(dGeo, vGeo);
    depthGroups.push(g);
    root.add(g);
  }

  let mobileLayout = isMobile;

  return {
    root,
    parts: { stream: streamGroups, tree, depth: depthGroups },
    layout({ frame, knotX, mobile }) {
      mobileLayout = mobile;
      streamMat.uniforms.uFrame.value = frame;
      beadMat.uniforms.uFrame.value = frame;
      tree.position.x = knotX;
      tree.scale.setScalar(mobile ? 0.6 : 1);
      // Mobile keeps the crown inside the narrow frustum and a touch further back.
      tree.position.z = mobile ? TREE_Z - 1.2 : TREE_Z;
    },
    update(time, cameraY, pixels, ptrX) {
      const spin = time * 0.42;
      streamMat.uniforms.uTime.value = time;
      streamMat.uniforms.uSpin.value = spin;
      beadMat.uniforms.uTime.value = time;
      beadMat.uniforms.uSpin.value = spin;
      beadMat.uniforms.uPixels.value = pixels;
      for (const g of streamGroups) {
        g.visible = cameraY < g.userData.y0 + 16 && cameraY > g.userData.y1 - 16;
      }
      tree.visible = cameraY < -48 && cameraY > -92;
      if (tree.visible) {
        treeMat.uniforms.uTime.value = time;
        leafMat.uniforms.uTime.value = time;
        leafMat.uniforms.uPixels.value = pixels;
        tree.rotation.y = Math.sin(time * 0.09) * 0.05 + (ptrX - 0.5) * (mobileLayout ? 0.04 : 0.1);
      }
      dustMat.uniforms.uTime.value = time;
      dustMat.uniforms.uPixels.value = pixels;
      veilMat.uniforms.uTime.value = time;
      for (const g of depthGroups) g.visible = Math.abs(cameraY - g.userData.center) < 32;
    },
  };
}
