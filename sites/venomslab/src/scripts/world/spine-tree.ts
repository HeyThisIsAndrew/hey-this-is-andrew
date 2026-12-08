// ════════════════════════════════════════════════════════════════════════
// STATE 05 · THE ANATOMICAL STRUCTURE → STATE 06 · THE BOTANICAL STRUCTURE
//
// Doc 2 §4: the State 04 helix condenses into a human spinal column
// (molecular rungs → vertebrae, filaments → nerve pathways, fluorescent
// pulses travelling through it). Lower down the column becomes a great tree:
// the last vertebrae disappear into a full canopy, the cord continues as a
// thick bark trunk, nerve pathways become branch veins and leaf veins,
// fluorescent particles run up the trunk into the crown, and the roots
// reach down through the water surface where they turn into coral.
//
// Rules: custom ShaderMaterials only (no lights), every resource is pushed to
// `disposables`, and both halves are culled by camera Y.
// ════════════════════════════════════════════════════════════════════════

import {
  BufferAttribute,
  AdditiveBlending,
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  NormalBlending,
  PlaneGeometry,
  Points,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  LatheGeometry,
  Vector2,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FOG_DENSITY, GLSL_FOG, GLSL_SNOISE, PALETTE, studioChrome, taperedTube } from './sculptures.ts';

type Disposables = { dispose: () => void }[];

/** World axis shared with the L-01 DNA navigation helix. */
export const AXIS_Z = -1.65;
/** The L-01 helix ends here (rig at y -29, helix height 14). */
export const DNA_END_Y = -36;
export const SPINE_TOP_Y = -37.6;
export const SPINE_BOTTOM_Y = -57.2;
/** Trunk base / root flare. */
export const TREE_BASE_Y = -72.5;
/** Canopy centre. */
export const CANOPY_Y = -60.2;
/** Water surface the roots pierce (matches botanical-oceanic WATER_Y). */
export const WATER_LINE_Y = -79.6;

const TRUNK_Z = -1.9;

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

/** Add a constant per-vertex float attribute so merged tubes keep their identity. */
function tag(geo: BufferGeometry, name: string, value: number): BufferGeometry {
  const n = geo.attributes.position.count;
  geo.setAttribute(name, new Float32BufferAttribute(new Float32Array(n).fill(value), 1));
  return geo;
}

// ── Shaders ──────────────────────────────────────────────────────────────

/** Nerve pathways, the spinal cord and the DNA→spine transition strands. */
const NERVE_VERT = /* glsl */ `
  attribute float aSeed;
  varying vec2 vUv;
  varying float vSeed;
  varying float vFogDepth;
  void main() {
    vUv = uv;
    vSeed = aSeed;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;
const NERVE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uGain;
  uniform float uRepeat;
  uniform float uSpeed;
  varying vec2 vUv;
  varying float vSeed;
  ${GLSL_FOG}
  void main() {
    vec3 emerald = vec3(0.0, 0.5608, 0.3961);
    vec3 bio = vec3(0.0, 0.851, 0.5647);
    vec3 cyan = vec3(0.0, 0.9608, 1.0);
    vec3 lime = vec3(0.7686, 1.0, 0.2118);
    vec3 uv = vec3(0.5922, 0.2784, 1.0);
    vec3 orchid = vec3(0.9529, 0.302, 1.0);
    vec3 ivory = vec3(0.898, 0.882, 0.839);
    float run = fract(vUv.x * uRepeat - uTime * uSpeed + vSeed * 7.13);
    float pulse = smoothstep(0.0, 0.03, run) * (1.0 - smoothstep(0.03, 0.18, run));
    float tip = 1.0 - smoothstep(0.84, 1.0, vUv.x);
    // Illuminated axons: visible resting synaptic filament + electric multi-hue action potentials.
    vec3 col = mix(uv, bio, fract(vSeed * 3.1)) * 0.28 + emerald * 0.10;
    float pick = fract(vSeed * 13.7);
    vec3 pc = pick < 0.32 ? cyan : pick < 0.58 ? lime : pick < 0.80 ? uv : orchid;
    col += pc * pulse * 2.1 + ivory * pow(pulse, 2.2) * 0.55;
    gl_FragColor = vec4(col * tip * uGain * (1.0 - fogFactor()), 1.0);
  }
`;


// ── Bone (State 05) ──────────────────────────────────────────────────────
// Venom's direction: translucent, neon, glowing. Each vertebra is a shell of
// luminous glass (additive, so it never sorts or occludes): fresnel neon edges,
// a faint trabecular lattice inside, and a light pulse travelling down the
// column. A glowing marrow core of the same bone shows through the shell, and
// the discs are lit cartilage. The cord and nerves stay visible through it all.
const BONE_VERT = /* glsl */ `
  varying vec3 vN, vEye, vLocal;
  varying float vFogDepth, vWorldY;
  void main() {
    vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vec4 mv = viewMatrix * world;
    vLocal = position;
    vWorldY = world.y;
    vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
    vEye = -mv.xyz;
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;
const BONE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uDisc;
  uniform float uMarrow;
  uniform float uGain;
  uniform float uKickY;
  uniform float uKickAmp;
  varying vec3 vN, vEye, vLocal;
  varying float vWorldY;
  ${GLSL_SNOISE}
  ${GLSL_FOG}
  float studioBand(float x, float w) { return exp(-x * x / (w * w)); }
  void main() {
    vec3 carbon = vec3(0.0314, 0.0431, 0.0353);
    vec3 ivory = vec3(0.898, 0.882, 0.839);
    vec3 cyan = vec3(0.0, 0.9608, 1.0);
    vec3 lime = vec3(0.7686, 1.0, 0.2118);
    vec3 blue = vec3(0.2549, 0.4118, 1.0);
    vec3 uvc = vec3(0.5922, 0.2784, 1.0);
    vec3 orchid = vec3(0.9529, 0.302, 1.0);
    vec3 oxblood = vec3(0.3961, 0.1686, 0.2078);
    vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
    vec3 V = normalize(vEye);
    float facing = abs(dot(N, V));
    float fres = pow(1.0 - facing, 2.3);
    float drift = 0.5 + 0.5 * sin(vWorldY * 0.55 - uTime * 0.7);
    vec3 hue = mix(cyan, uvc, drift);
    float run = fract(vWorldY * 0.06 + uTime * 0.22);
    float pulse = exp(-pow(run - 0.5, 2.0) * 140.0);
    float kick = exp(-pow(vWorldY - uKickY, 2.0) * 0.8) * uKickAmp;
    vec3 col;
    float alpha = 1.0;
    if (uMarrow > 0.5) {
      // Neural marrow filaments & canal glow
      float n = snoise(vLocal * 5.0 + vec3(0.0, uTime * 0.35, uTime * 0.12));
      float n2 = snoise(vLocal * 13.0 - vec3(uTime * 0.2, 0.0, 0.0));
      float veins = smoothstep(0.35, 0.95, n) + 0.5 * smoothstep(0.6, 1.0, n2);
      vec3 m = mix(uvc, orchid, smoothstep(-0.4, 0.8, n2));
      col = m * (0.08 + veins * 0.38) * (0.35 + 0.65 * facing);
      col += mix(cyan, lime, drift) * pulse * 0.45;
      col += mix(cyan, orchid, 0.35) * kick * 0.8;
    } else if (uDisc > 0.5) {
      // Translucent bio-polymer intervertebral cushions with metallic endplate edges
      float ang = atan(vLocal.z, vLocal.x);
      float lam = 0.5 + 0.5 * sin(ang * 46.0 + vLocal.y * 160.0) * sin(ang * 46.0 - vLocal.y * 160.0);
      float breathe = 0.75 + 0.25 * sin(uTime * 1.4 + vWorldY * 0.9);
      col = mix(carbon, mix(cyan, uvc, drift), 0.28 + 0.32 * fres) * (0.35 + 0.25 * lam) * breathe;
      col += mix(lime, orchid, drift) * fres * 0.65 + ivory * pow(fres, 4.0) * 0.38;
      col += cyan * pulse * 0.48 + mix(cyan, orchid, 0.4) * kick * (0.4 + fres);
      alpha = clamp(0.76 + 0.22 * fres, 0.0, 1.0);
    } else {
      // Sculptural chrome biological machine: studio chrome reflections + subtle trabecular bio-etching
      vec3 R = reflect(-V, N);
      float sweep = 0.32 * sin(uTime * 0.55 + vWorldY * 0.45);
      float a = dot(R, normalize(vec3(0.66, 0.72, 0.22))) + sweep + vLocal.x * 0.45;
      float b = dot(R, normalize(vec3(-0.42, 0.82, -0.35))) - sweep + vLocal.y * 0.35;
      float lattice = smoothstep(0.76, 0.98, 1.0 - abs(snoise(vLocal * 15.0)));
      // Liquid obsidian titanium base + sharp specular chrome studio strips
      col = carbon * 1.15 + mix(blue, uvc, drift) * (0.14 * studioBand(a, 0.34) + 0.16 * fres);
      col += ivory * (0.88 * studioBand(a - 0.10, 0.055) + 0.52 * studioBand(b + 0.38, 0.095));
      col += mix(cyan, ivory, 0.45) * 0.48 * studioBand(b - 0.22, 0.14);
      // Machine joint seam + warm oxblood biometric anchor stripe on lower pedicle collar
      float ridge = smoothstep(0.18, 0.42, abs(vLocal.z));
      col += oxblood * ridge * studioBand(vLocal.y + 0.08, 0.08) * 0.58;
      col += mix(cyan, uvc, 0.5) * lattice * (0.10 + 0.18 * (1.0 - facing));
      col += mix(hue, orchid, smoothstep(0.35, 1.0, fres) * 0.5) * fres * 0.72;
      col += mix(cyan, lime, drift) * pulse * (0.35 + fres * 0.55);
      col += mix(cyan, orchid, 0.35) * kick * (0.45 + fres * 0.95);
      col *= uGain;
      col = col / (1.0 + col * 0.45);
    }
    col *= 1.0 - fogFactor();
    gl_FragColor = vec4(col, alpha);
  }
`;

// Bioluminescent anemones at the root tendril tips: translucent glowing bulbs
// with soft tentacles that sway in the current (no spikes, no hooks).
const ANEMONE_VERT = /* glsl */ `
  attribute float aSeed;
  attribute float aKind;
  attribute vec3 aAnchor;
  uniform float uTime;
  varying vec3 vN, vEye;
  varying vec2 vUv;
  varying float vSeed, vKind;
  varying float vFogDepth;
  void main() {
    vec3 p = position;
    // Tentacles sway more toward their tips; the whole anemone drifts gently.
    float along = aKind < 0.5 ? uv.x : 0.0;
    float t = uTime * (0.9 + aSeed * 0.6) + aSeed * 30.0;
    vec3 rel = p - aAnchor;
    p.x += sin(t + rel.y * 4.0) * 0.12 * along * along + sin(uTime * 0.6 + aSeed * 9.0) * 0.05;
    p.z += cos(t * 0.8 + rel.x * 4.0) * 0.1 * along * along;
    p.y += sin(t * 0.7) * 0.04 * along;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vN = normalize(normalMatrix * normal);
    vEye = -mv.xyz;
    vUv = uv;
    vSeed = aSeed;
    vKind = aKind;
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;
const ANEMONE_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec3 vN, vEye;
  varying vec2 vUv;
  varying float vSeed, vKind;
  ${GLSL_FOG}
  void main() {
    vec3 coral = vec3(0.9529, 0.302, 1.0);
    vec3 orchid = vec3(0.9529, 0.302, 1.0);
    vec3 cyan = vec3(0.0, 0.9608, 1.0);
    vec3 uvc = vec3(0.5922, 0.2784, 1.0);
    vec3 ox = vec3(0.396, 0.169, 0.208);
    vec3 N = normalize(vN);
    vec3 V = normalize(vEye);
    float fres = pow(1.0 - abs(dot(N, V)), 2.0);
    vec3 body = mix(coral, orchid, vSeed);
    float pulse = 0.7 + 0.3 * sin(uTime * 1.6 + vSeed * 20.0);
    vec3 col;
    if (vKind > 0.5) {
      // Bulb: deep translucent core, glowing heart, bright neon rim.
      col = ox * 0.35 + body * (0.18 + fres * 0.9) * pulse;
      col += mix(cyan, uvc, vSeed) * pow(1.0 - fres, 6.0) * 0.35 * pulse;
    } else {
      // Tentacle: darker root, glowing toward the tip, cyan sparks at the end.
      float tip = smoothstep(0.4, 1.0, vUv.x);
      col = mix(ox * 0.6, body, 0.3 + 0.7 * tip) * (0.25 + fres * 0.7);
      col += cyan * smoothstep(0.85, 1.0, vUv.x) * 0.9 * pulse;
    }
    col *= 1.0 - fogFactor();
    gl_FragColor = vec4(col, 1.0);
  }
`;

/** Tube with a custom radius profile and a flattened cross-section. */
function organicTube(points: Vector3[], segments: number, radial: number, radius: (u: number) => number, flat = 1): BufferGeometry {
  const g = taperedTube(points, segments, radial, 1, 1, 0);
  // taperedTube with r0=r1=1 gives a unit tube; rescale each ring around its centre.
  const pos = g.attributes.position as Float32BufferAttribute;
  const ring = radial + 1;
  for (let i = 0; i <= segments; i += 1) {
    let cx = 0, cy = 0, cz = 0;
    for (let j = 0; j < radial; j += 1) {
      const k = i * ring + j;
      cx += pos.getX(k); cy += pos.getY(k); cz += pos.getZ(k);
    }
    cx /= radial; cy /= radial; cz /= radial;
    const r = radius(i / segments);
    for (let j = 0; j <= radial; j += 1) {
      const k = i * ring + j;
      const dx = (pos.getX(k) - cx) * r * flat;
      const dy = (pos.getY(k) - cy) * r;
      const dz = (pos.getZ(k) - cz) * r;
      pos.setXYZ(k, cx + dx, cy + dy, cz + dz);
    }
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

/** Rounded process profile: thick root, tapering shaft, blunt rounded tip. */
const processRadius = (r0: number, r1: number) => (u: number) => {
  const shaft = MathUtils.lerp(r0, r1, Math.pow(u, 0.9));
  const tip = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (u - 0.82) / 0.18), 2)));
  return Math.max(0.002, shaft * (u > 0.82 ? Math.max(tip, 0.05) : 1));
};

function noise3(x: number, y: number, z: number) {
  return (
    Math.sin(x * 1.7 + Math.sin(y * 2.3) * 1.3) * Math.cos(z * 1.9 + Math.sin(x * 1.1)) * 0.6 +
    Math.sin(y * 3.7 + z * 2.9 + Math.cos(x * 3.1)) * 0.4
  );
}

/** A lumbar-style vertebra: anterior (body) toward -Z, posterior (spinous) toward +Z. */
function buildVertebra(): BufferGeometry {
  // Vertebral body: concave waist, rolled endplate rims, kidney footprint.
  const R = 0.34, H = 0.4;
  const prof: Vector2[] = [new Vector2(0.0001, -H / 2 + 0.015)];
  const N = 22;
  for (let i = 0; i <= N; i += 1) {
    const t = i / N;
    const y = -H / 2 + t * H;
    const waist = 1 - 0.13 * Math.sin(t * Math.PI);
    const roll = 1 - 0.07 * (Math.pow(Math.max(0, (Math.abs(t - 0.5) - 0.42) / 0.08), 2));
    prof.push(new Vector2(R * waist * roll, y));
  }
  prof.push(new Vector2(0.0001, H / 2 - 0.015));
  const body = new LatheGeometry(prof, 44);
  {
    const p = body.attributes.position as Float32BufferAttribute;
    for (let i = 0; i < p.count; i += 1) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      x *= 1.24;
      z *= z > 0 ? 0.58 : 0.92; // flattened posterior wall, round anterior
      // Shallow concave endplates.
      const rr = Math.hypot(x / 1.24, z) / R;
      if (Math.abs(y) > H / 2 - 0.03) y -= Math.sign(y) * 0.025 * (1 - rr * rr);
      p.setXYZ(i, x, y, z - 0.4);
    }
    body.computeVertexNormals();
  }
  const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
  const parts: BufferGeometry[] = [body];
  for (const s of [-1, 1]) {
    // Pedicle → lamina: the neural arch around the cord.
    parts.push(organicTube([v(s * 0.15, 0.02, -0.26), v(s * 0.18, 0.02, -0.1), v(s * 0.17, 0.0, 0.04), v(s * 0.09, -0.02, 0.16), v(0, -0.03, 0.2)], 22, 14, (u) => 0.07 - 0.015 * Math.sin(u * Math.PI), 1));
    // Transverse process.
    parts.push(organicTube([v(s * 0.17, 0.04, -0.06), v(s * 0.36, 0.07, -0.02), v(s * 0.54, 0.06, 0.06), v(s * 0.64, 0.03, 0.12)], 18, 12, processRadius(0.065, 0.034), 1));
    // Superior articular process (mammillary bump at the root).
    parts.push(organicTube([v(s * 0.16, 0.02, 0.02), v(s * 0.19, 0.12, 0.05), v(s * 0.2, 0.22, 0.08)], 12, 12, processRadius(0.058, 0.036), 1));
    // Inferior articular process.
    parts.push(organicTube([v(s * 0.08, -0.02, 0.15), v(s * 0.1, -0.13, 0.18), v(s * 0.11, -0.24, 0.2)], 12, 12, processRadius(0.05, 0.032), 1));
  }
  // Spinous process: a tall, laterally thin blade angled down and back.
  parts.push(organicTube([v(0, -0.01, 0.17), v(0, -0.06, 0.34), v(0, -0.14, 0.5), v(0, -0.21, 0.62)], 22, 16, processRadius(0.11, 0.07), 0.42));
  for (const g of parts) {
    if (g.attributes.uv) g.deleteAttribute('uv');
    if (!g.attributes.normal) g.computeVertexNormals();
  }
  const merged = mergeGeometries(parts.map((g) => (g.index ? g : g)), false)!;
  for (const g of parts) g.dispose();
  // Organic irregularity: small low-frequency displacement along the normal.
  const p = merged.attributes.position as Float32BufferAttribute;
  const n = merged.attributes.normal as Float32BufferAttribute;
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const d = noise3(x * 9, y * 9, z * 9) * 0.012;
    p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d);
  }
  merged.computeVertexNormals();
  return merged;
}

/** Intervertebral disc: a bulging barrel matching the body's kidney footprint. */
function buildDisc(): BufferGeometry {
  const R = 0.33, H = 0.13;
  const prof: Vector2[] = [new Vector2(0.0001, -H / 2)];
  for (let i = 0; i <= 10; i += 1) {
    const t = i / 10;
    prof.push(new Vector2(R * (1 + 0.07 * Math.sin(t * Math.PI)), -H / 2 + t * H));
  }
  prof.push(new Vector2(0.0001, H / 2));
  const g = new LatheGeometry(prof, 40);
  const p = g.attributes.position as Float32BufferAttribute;
  for (let i = 0; i < p.count; i += 1) {
    const z = p.getZ(i);
    p.setXYZ(i, p.getX(i) * 1.24, p.getY(i), (z > 0 ? z * 0.58 : z * 0.92) - 0.4);
  }
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g;
}

/** Bark for the trunk, branches and roots (roots turn to coral underwater). */
const BARK_VERT = /* glsl */ `
  attribute float aSeed;
  attribute float aLevel;
  uniform float uTime;
  uniform float uWaterY;
  varying vec2 vUv;
  varying vec3 vN, vEye;
  varying float vSeed, vLevel, vWorldY;
  varying float vFogDepth;
  void main() {
    vUv = uv;
    vSeed = aSeed;
    vLevel = aLevel;
    vec4 world = modelMatrix * vec4(position, 1.0);
    // Below the water line the roots and tendrils sway in the current.
    float sub = clamp((uWaterY - world.y) / 4.0, 0.0, 1.0);
    sub *= sub;
    world.x += sin(uTime * 0.7 + world.y * 1.2 + aSeed * 6.28) * 0.16 * sub;
    world.z += cos(uTime * 0.55 + world.y * 0.9 + aSeed * 4.0) * 0.12 * sub;
    vWorldY = world.y;
    vec4 mv = viewMatrix * world;
    vN = normalize(normalMatrix * normal);
    vEye = -mv.xyz;
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;
const BARK_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uWaterY;
  uniform float uFuseY, uFuseTop, uRing;
  varying vec2 vUv;
  varying vec3 vN, vEye;
  varying float vSeed, vLevel, vWorldY;
  ${GLSL_FOG}
  float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
  }
  vec3 ivory3() { return vec3(0.898, 0.882, 0.839); }
  void main() {
    vec3 carbon = vec3(0.0314, 0.0431, 0.0353);
    vec3 blackEm = vec3(0.0275, 0.1098, 0.0824);
    vec3 imperial = vec3(0.0275, 0.3608, 0.2588);
    vec3 emerald = vec3(0.0, 0.5608, 0.3961);
    vec3 bio = vec3(0.0, 0.851, 0.5647);
    vec3 cyan = vec3(0.0, 0.9608, 1.0);
    vec3 uv = vec3(0.5922, 0.2784, 1.0);
    vec3 coral = vec3(0.9529, 0.302, 1.0);
    vec3 orchid = vec3(0.9529, 0.302, 1.0);

    vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
    vec3 V = normalize(vEye);
    vec3 L = normalize(vec3(-0.45, 0.75, 0.5));
    float diff = 0.3 + 0.7 * max(dot(N, L), 0.0);
    float fres = pow(1.0 - abs(dot(N, V)), 2.6);

    // Vertical bark furrows (around = vUv.y, along = vUv.x).
    float scale = 4.0 + vLevel * 2.0;
    // Fewer furrows round thin roots so they never alias into stripes.
    float around = 22.0 / (1.0 + vLevel * 1.6);
    float furrow = vn(vec2(vUv.y * around, vUv.x * scale * 6.0 + vSeed * 9.0));
    float ridge = smoothstep(0.35, 0.75, furrow);
    // Roots and branches: softer, finer bark so they never read as blotches.
    ridge = mix(ridge, 0.5 + 0.3 * (ridge - 0.5), smoothstep(0.8, 1.5, vLevel));
    vec3 col = mix(carbon, blackEm * 1.6, ridge) * diff;

    // Neural pathways become living veins under the bark.
    float vein = smoothstep(0.93, 1.0, sin(vUv.y * 6.2832 * floor(5.0 / (1.0 + vLevel * 0.8) + 0.5) + vUv.x * 18.0 + vSeed * 6.0 + vn(vUv * vec2(8.0, 3.0)) * 3.0));
    float run = fract(vUv.x * 2.2 - uTime * 0.32 + vSeed * 3.7);
    float energy = smoothstep(0.0, 0.05, run) * (1.0 - smoothstep(0.05, 0.3, run));
    col += mix(imperial, emerald, ridge) * vein * 0.55;
    col += mix(cyan, uv, step(0.7, fract(vSeed * 5.3))) * vein * energy * 1.8;
    col += mix(bio, uv, 0.35) * fres * 0.32;

    // Spine fusion: at the top of the trunk the bark turns to glassy bone.
    // Vertebral rings continue down into the wood and fade into furrows.
    if (vLevel < 0.25) {
      float fuse = smoothstep(uFuseY - 6.5, uFuseY + 0.6, vWorldY);
      fuse = fuse * fuse * (3.0 - 2.0 * fuse);
      float ringPh = fract((vWorldY - uFuseY) / uRing + 0.5);
      float ring = smoothstep(0.42, 0.5, ringPh) * (1.0 - smoothstep(0.5, 0.6, ringPh));
      float disc = 1.0 - smoothstep(0.06, 0.16, min(ringPh, 1.0 - ringPh));
      float grain = 0.55 + 0.45 * vn(vec2(vUv.y * 14.0, vWorldY * 3.0));
      vec3 bone = mix(cyan, bio, 0.45) * (0.08 + 0.55 * fres) + (cyan * disc * 0.16 + ivory3() * ring * 0.05) * grain * fuse;
      bone += mix(cyan, uv, 0.5 + 0.5 * sin(vUv.y * 6.2832 + uTime * 0.6)) * vein * 0.9;
      col = mix(col, col * 0.6 + bone, fuse * 0.8);
    }

    // Below the water line the roots become coral formations.
    float coralMix = smoothstep(uWaterY + 0.5, uWaterY - 3.0, vWorldY);
    vec3 coralCol = mix(coral * 0.32, orchid * 0.4, smoothstep(0.4, 1.0, vUv.x)) * diff;
    coralCol += coral * pow(fres, 1.4) * 0.9 + orchid * vein * 0.7;
    coralCol += cyan * vein * energy * 1.2;
    col = mix(col, coralCol, coralMix);

    gl_FragColor = vec4(applyFog(col), 1.0);
  }
`;

/** Instanced leaves: shaped in the fragment shader, veins carry pulses. */
const LEAF_VERT = /* glsl */ `
  attribute vec3 aTint;
  attribute float aSeed;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vTint, vN, vEye;
  varying float vSeed, vNear;
  varying float vFogDepth;
  void main() {
    vUv = uv;
    vTint = aTint;
    vSeed = aSeed;
    vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
    float sway = sin(uTime * 0.9 + world.x * 0.7 + aSeed * 6.0) * 0.05 * (uv.y + 0.2);
    world.x += sway;
    world.z += sway * 0.6;
    vec4 mv = viewMatrix * world;
    vN = normalize(normalMatrix * mat3(instanceMatrix) * vec3(0.0, 0.0, 1.0));
    vEye = -mv.xyz;
    vFogDepth = -mv.z;
    vNear = smoothstep(0.9, 2.6, -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;
const LEAF_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vTint, vN, vEye;
  varying float vSeed, vNear;
  ${GLSL_FOG}
  void main() {
    // Leaf outline: pointed at both ends, widest a third of the way up.
    float y = vUv.y;
    float halfW = 0.46 * pow(sin(3.14159 * pow(y, 0.8)), 0.9);
    float dx = abs(vUv.x - 0.5);
    if (dx > halfW || vNear < 0.02) discard;
    // Dither out leaves that brush the lens instead of blocking the shot.
    float dither = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
    if (dither > vNear) discard;

    vec3 bio = vec3(0.0, 0.851, 0.5647);
    vec3 cyan = vec3(0.0, 0.9608, 1.0);
    vec3 uv = vec3(0.5922, 0.2784, 1.0);
    vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
    vec3 V = normalize(vEye);
    vec3 L = normalize(vec3(-0.45, 0.75, 0.5));
    float lit = 0.42 + 0.58 * abs(dot(N, L));
    float back = pow(max(dot(-N, L), 0.0), 2.0);

    float midrib = 1.0 - smoothstep(0.0, 0.028, dx);
    float side = smoothstep(0.9, 1.0, sin((y * 9.0 - dx * 14.0) * 3.14159)) * step(0.06, dx) * (1.0 - dx / max(halfW, 0.001));
    float vein = max(midrib, side * 0.8);
    float run = fract(y * 1.2 - uTime * 0.7 + vSeed * 5.0);
    float pulse = smoothstep(0.0, 0.08, run) * (1.0 - smoothstep(0.08, 0.35, run));

    vec3 col = vTint * lit * (0.75 + 0.25 * y);
    col += vTint * back * 0.55;
    col += bio * vein * 0.32;
    col += mix(cyan, uv, step(0.75, fract(vSeed * 3.1))) * vein * pulse * 1.1;
    col += mix(bio, uv, 0.4) * pow(1.0 - abs(dot(N, V)), 3.0) * 0.18;
    gl_FragColor = vec4(applyFog(col), 1.0);
  }
`;

/** Point sprites for blooms, fruiting bodies, canopy light and energy motes. */
const GLOW_VERT = /* glsl */ `
  attribute vec3 aColor;
  attribute vec2 aInfo; // x: size (world units), y: kind (0 glow, 1 bloom, 2 nucleus)
  uniform float uTime;
  uniform float uPixels;
  varying vec3 vColor;
  varying float vKind, vTw;
  varying float vFogDepth;
  void main() {
    vColor = aColor;
    vKind = aInfo.y;
    vec3 p = position;
    float ph = position.x * 3.1 + position.z * 2.3;
    if (aInfo.y < 0.5) p += vec3(sin(uTime * 0.6 + ph), sin(uTime * 0.45 + ph * 1.3) * 0.6, cos(uTime * 0.5 + ph)) * 0.18;
    vTw = 0.65 + 0.35 * sin(uTime * 2.2 + ph * 4.0);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vFogDepth = -mv.z;
    gl_PointSize = clamp(aInfo.x * uPixels * 1.2 / max(-mv.z, 0.5), 1.0, 96.0);
    gl_Position = projectionMatrix * mv;
  }
`;
const GLOW_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vKind, vTw;
  ${GLSL_FOG}
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r = length(c) * 2.0;
    float a;
    vec3 col = vColor;
    if (vKind > 1.5) {
      // Fruiting body: coral nucleus inside a faint membrane.
      a = smoothstep(1.0, 0.55, r) * 0.35 + smoothstep(0.5, 0.15, r);
      col = mix(vColor, vec3(0.898, 0.8824, 0.8392), smoothstep(0.25, 0.0, r) * 0.35);
    } else if (vKind > 0.5) {
      // Bloom: five orchid petals around a coral heart.
      float th = atan(c.y, c.x);
      float petal = 0.55 + 0.4 * pow(abs(cos(th * 2.5)), 0.7);
      a = smoothstep(petal, petal - 0.22, r);
      col = mix(vColor, vec3(0.9529, 0.302, 1.0), smoothstep(0.32, 0.05, r));
      a *= 0.95;
    } else {
      a = pow(max(0.0, 1.0 - r), 2.2) * vTw;
    }
    if (a < 0.01) discard;
    gl_FragColor = vec4(col * a * (1.0 - fogFactor()), 1.0);
  }
`;

// ── Public API ───────────────────────────────────────────────────────────

export interface SpineTree {
  root: Group;
  spine: Group;
  tree: Group;
  layout(opts: { mobile: boolean }): void;
  /** axisSpin: the L-01 helix rotation, so the transition strands stay attached. */
  update(time: number, cameraY: number, pixels: number, axisSpin: number): void;
  /** Send a pulse down the spine (DNA module hover). */
  kick(time: number, targetY?: number): void;
}

export function createSpineTree(isMobile: boolean, disposables: Disposables): SpineTree {
  const root = new Group();
  root.name = 'spine-tree';
  const rand = mulberry(0x5b1e);

  // ══ STATE 05 · SPINE ═══════════════════════════════════════════════════
  const spine = new Group();
  spine.name = 'state-05-spine';
  root.add(spine);

  const nerveMat = new ShaderMaterial({
    vertexShader: NERVE_VERT,
    fragmentShader: NERVE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uGain: { value: 1 },
      uRepeat: { value: 1.6 },
      uSpeed: { value: 0.55 },
      uFogDensity: { value: FOG_DENSITY },
    },
  });
  const cordMat = nerveMat.clone();
  cordMat.uniforms.uRepeat.value = 7;
  cordMat.uniforms.uSpeed.value = 0.4;
  cordMat.uniforms.uGain.value = 1.5;
  disposables.push(nerveMat, cordMat);

  const spineZ = (y: number) => AXIS_Z + 0.22 * Math.sin(((y - DNA_END_Y) / 22) * Math.PI);

  // 1. DNA → spine: the L-01 helix keeps turning while it tightens onto the cord.
  const transition = new Group();
  transition.position.set(0, 0, AXIS_Z);
  spine.add(transition);
  {
    const helixRadius = 0.52;
    const turnsPerUnit = 0.25; // the L-01 helix: 3.5 turns over 14 units
    const span = 6.4;
    const steps = 90;
    const strands: Vector3[][] = [[], []];
    const rungs: Matrix4[] = [];
    const up = new Vector3(0, 1, 0);
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const y = DNA_END_Y - t * span;
      const theta = Math.PI * 7 + t * span * turnsPerUnit * Math.PI * 2;
      const r = 0.07 + (helixRadius - 0.07) * (1 - MathUtils.smoothstep(t, 0.05, 0.85));
      const a = new Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r);
      const b = new Vector3(-a.x, y, -a.z);
      strands[0].push(a);
      strands[1].push(b);
      if (i % 4 === 0 && t < 0.7) {
        const mid = a.clone().add(b).multiplyScalar(0.5);
        const dir = b.clone().sub(a);
        rungs.push(new Matrix4().compose(mid, new Quaternion().setFromUnitVectors(up, dir.clone().normalize()), new Vector3(1, dir.length(), 1)));
      }
    }
    for (const [k, pts] of strands.entries()) {
      const g = tag(taperedTube(pts, 120, 6, 0.032, 0.02), 'aSeed', 0.2 + k * 0.4);
      transition.add(new Mesh(g, cordMat));
      disposables.push(g);
    }
    const rungGeo = new CylinderGeometry(0.014, 0.014, 1, 6, 1);
    tag(rungGeo, 'aSeed', 0.5);
    const rungInst = new InstancedMesh(rungGeo, studioChrome({
      base: [0.01, 0.05, 0.04],
      band: PALETTE.venomEmerald,
      hot: PALETTE.biolum,
      warm: PALETTE.cyan,
      rim: PALETTE.biolum,
      instanced: true,
    }), rungs.length);
    rungs.forEach((m, i) => rungInst.setMatrixAt(i, m));
    rungInst.instanceMatrix.needsUpdate = true;
    transition.add(rungInst);
    disposables.push(rungGeo, rungInst.material as ShaderMaterial);
  }

  // 2. Spinal cord: a glowing nerve running the full column into the trunk.
  {
    const pts: Vector3[] = [];
    for (let i = 0; i <= 24; i += 1) {
      const y = MathUtils.lerp(DNA_END_Y - 1.2, SPINE_BOTTOM_Y - 2.5, i / 24);
      pts.push(new Vector3(0, y, spineZ(y)));
    }
    const g = tag(taperedTube(pts, 160, 8, 0.07, 0.085), 'aSeed', 0.31);
    spine.add(new Mesh(g, cordMat));
    disposables.push(g);
  }

  // 3. Vertebrae: sculptural chrome biological machine (depth-writing chrome shell + translucent discs + illuminated marrow)
  const boneUniforms = () => ({ uTime: { value: 0 }, uDisc: { value: 0 }, uMarrow: { value: 0 }, uGain: { value: isMobile ? 0.82 : 1.0 }, uKickY: { value: 0 }, uKickAmp: { value: 0 }, uFogDensity: { value: FOG_DENSITY } });
  const vertebraMat = new ShaderMaterial({
    vertexShader: BONE_VERT,
    fragmentShader: BONE_FRAG,
    uniforms: boneUniforms(),
    transparent: false,
    depthWrite: true,
    blending: NormalBlending,
    side: DoubleSide,
  });
  const discMat = new ShaderMaterial({
    vertexShader: BONE_VERT,
    fragmentShader: BONE_FRAG,
    uniforms: boneUniforms(),
    transparent: true,
    depthWrite: true,
    blending: NormalBlending,
    side: DoubleSide,
  });
  discMat.uniforms.uDisc.value = 1;
  const marrowMat = new ShaderMaterial({
    vertexShader: BONE_VERT,
    fragmentShader: BONE_FRAG,
    uniforms: boneUniforms(),
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: 0, // FrontSide
  });
  marrowMat.uniforms.uMarrow.value = 1;
  disposables.push(vertebraMat, discMat, marrowMat);
  const vertebraGeo = buildVertebra();
  const discGeo = buildDisc();
  disposables.push(vertebraGeo, discGeo);
  // Three-quarter view: the column is turned so the bodies, arches and
  // spinous processes read in profile instead of stacking end-on.
  const VIEW_YAW = 1.05;

  const VERT_COUNT = 18;
  const spacing = (SPINE_TOP_Y - SPINE_BOTTOM_Y) / (VERT_COUNT - 1);
  const vertebrae = new InstancedMesh(vertebraGeo, vertebraMat, VERT_COUNT);
  const discs = new InstancedMesh(discGeo, discMat, VERT_COUNT - 1);
  // The marrow core: the same bone, smaller, glowing through the glass shell.
  const marrow = new InstancedMesh(vertebraGeo, marrowMat, VERT_COUNT);
  const marrowScale = new Matrix4().makeScale(0.8, 0.86, 0.8);
  marrowScale.premultiply(new Matrix4().makeTranslation(0, 0, -0.03));
  const nerveGeos: BufferGeometry[] = [];
  /** World centre and scale of each vertebral body (the body sits off the cord axis). */
  const bodies: { c: Vector3; size: number }[] = [];
  for (let k = 0; k < VERT_COUNT; k += 1) {
    const y = SPINE_TOP_Y - k * spacing;
    // Molecules condense into bone: the first vertebrae grow in from the rungs.
    const grow = MathUtils.smoothstep(k, -0.5, 4.5);
    // The lumbar column is larger, as in a real spine.
    const size = 1.55 * (0.92 + 0.34 * (k / (VERT_COUNT - 1))) * (0.12 + 0.88 * grow);
    const dz = (spineZ(y - 0.2) - spineZ(y + 0.2)) / 0.4;
    const q = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.atan(dz) * 0.8 + (1 - grow) * 1.2);
    const twist = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), VIEW_YAW + (1 - grow) * 2.4);
    q.multiply(twist);
    const vm = new Matrix4().compose(new Vector3(0, y, spineZ(y)), q, new Vector3(size, size * 1.12, size));
    vertebrae.setMatrixAt(k, vm);
    bodies.push({ c: new Vector3(0, 0, -0.4).applyMatrix4(vm), size });
    marrow.setMatrixAt(k, vm.clone().multiply(marrowScale));
    if (k < VERT_COUNT - 1) {
      // The disc fills the gap between neighbouring endplates, as in a real column.
      const bodyH = 0.4 * size * 1.12;
      const discH = MathUtils.clamp(spacing - bodyH * 0.98, 0.05, 0.24 * size);
      const yd = y - spacing * 0.5;
      discs.setMatrixAt(k, new Matrix4().compose(new Vector3(0, yd, spineZ(yd)), q, new Vector3(size, discH / 0.13, size)));
    }

    // Nerve pathways leave between the vertebrae on both sides.
    if (k < 2 || (isMobile && k % 2 === 1)) continue;
    for (const s of [-1, 1]) {
      const z0 = spineZ(y);
      const reach = (isMobile ? 0.78 : 1.05) * (1.7 + rand() * 1.2 + (k / VERT_COUNT) * 0.85);
      const p0 = new Vector3(s * 0.20, y - 0.22, z0 + 0.06);
      const p1 = new Vector3(s * 0.65, y - 0.45, z0 + 0.16);
      const p2 = new Vector3(s * (0.65 + reach * 0.45), y - 0.85 - rand() * 0.3, z0 + (rand() - 0.5) * 0.95);
      const p3 = new Vector3(s * (0.65 + reach), y - 1.45 - rand() * 0.8, z0 + (rand() - 0.5) * 1.8);
      const seed = rand();
      nerveGeos.push(tag(taperedTube([p0, p1, p2, p3], 36, 5, 0.028, 0.006), 'aSeed', seed));
      // Finer secondary & dorsal branching nerves
      const q2 = p2.clone().lerp(p3, 0.35);
      const b1 = q2.clone().add(new Vector3(s * (0.32 + rand() * 0.42), 0.25 + rand() * 0.42, (rand() - 0.5) * 0.85));
      const b2 = b1.clone().add(new Vector3(s * (0.32 + rand() * 0.52), 0.1 + rand() * 0.32, (rand() - 0.5) * 0.85));
      nerveGeos.push(tag(taperedTube([q2, b1, b2], 18, 4, 0.015, 0.004), 'aSeed', fract(seed + 0.37)));
    }
  }
  vertebrae.instanceMatrix.needsUpdate = true;
  discs.instanceMatrix.needsUpdate = true;
  marrow.instanceMatrix.needsUpdate = true;
  vertebrae.renderOrder = 0;
  discs.renderOrder = 1;
  marrow.renderOrder = 2;
  spine.add(vertebrae, discs, marrow);
  {
    for (const g of nerveGeos) g.deleteAttribute('normal');
    const merged = mergeGeometries(nerveGeos, false)!;
    for (const g of nerveGeos) g.dispose();
    const nerves = new Mesh(merged, nerveMat);
    nerves.frustumCulled = false;
    nerves.renderOrder = 2;
    spine.add(nerves);
    disposables.push(merged);
  }

  // Molecular particles from DNA visibly assembling into upper vertebrae & nerve roots
  const motesMat = new ShaderMaterial({
    vertexShader: GLOW_VERT,
    fragmentShader: GLOW_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPixels: { value: 900 }, uFogDensity: { value: FOG_DENSITY } },
  });
  disposables.push(motesMat);
  {
    const moteCount = isMobile ? 160 : 320;
    const mPos = new Float32Array(moteCount * 3);
    const mCol = new Float32Array(moteCount * 3);
    const mInfo = new Float32Array(moteCount * 2);
    for (let i = 0; i < moteCount; i += 1) {
      const t = rand();
      const y = MathUtils.lerp(DNA_END_Y + 0.4, SPINE_TOP_Y - 12.0, Math.pow(t, 1.35));
      const ang = rand() * Math.PI * 2;
      const rad = MathUtils.lerp(0.55, 0.16, Math.min(1, t * 1.4)) + rand() * 0.24;
      mPos.set([Math.cos(ang) * rad, y, spineZ(y) + Math.sin(ang) * rad], i * 3);
      const pick = rand();
      const c = pick < 0.34 ? PALETTE.cyan : pick < 0.62 ? PALETTE.lime : pick < 0.84 ? PALETTE.ultraviolet : PALETTE.orchid;
      mCol.set(c, i * 3);
      mInfo.set([0.045 + rand() * 0.04, 0], i * 2);
    }
    const mGeo = new BufferGeometry();
    mGeo.setAttribute('position', new Float32BufferAttribute(mPos, 3));
    mGeo.setAttribute('aColor', new Float32BufferAttribute(mCol, 3));
    mGeo.setAttribute('aInfo', new Float32BufferAttribute(mInfo, 2));
    const motes = new Points(mGeo, motesMat);
    motes.frustumCulled = false;
    spine.add(motes);
    disposables.push(mGeo);
  }

  // ══ STATE 06 · TREE ════════════════════════════════════════════════════
  const tree = new Group();
  tree.name = 'state-06-tree';
  root.add(tree);

  const anemoneMat = new ShaderMaterial({
    vertexShader: ANEMONE_VERT,
    fragmentShader: ANEMONE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uFogDensity: { value: FOG_DENSITY } },
  });
  disposables.push(anemoneMat);
  const barkMat = new ShaderMaterial({
    vertexShader: BARK_VERT,
    fragmentShader: BARK_FRAG,
    side: DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uWaterY: { value: WATER_LINE_Y },
      uFogDensity: { value: FOG_DENSITY },
      uFuseY: { value: 0 },
      uFuseTop: { value: 0 },
      uRing: { value: 1 },
    },
  });
  disposables.push(barkMat);

  const barkGeos: BufferGeometry[] = [];
  const addBark = (pts: Vector3[], segs: number, radial: number, r0: number, r1: number, level: number, profile?: (u: number) => number) => {
    const g = taperedTube(pts, segs, radial, r0, r1, level < 1 ? 0.03 : 0.035, profile);
    tag(g, 'aSeed', rand());
    tag(g, 'aLevel', level);
    barkGeos.push(g);
  };

  // Polylines used by the energy particles (root/trunk → limb tip).
  const energyPaths: Vector3[][] = [];
  const clusters: { c: Vector3; r: number }[] = [];

  // Trunk: thick at the flare, still substantial where it meets the column.
  // The trunk rises along the vertebral bodies and swallows the last two, so
  // the bone column visibly grows out of (and into) the bark.
  const lastBody = bodies[bodies.length - 1];
  const fuseTopY = SPINE_BOTTOM_Y + spacing * 2.6;
  const trunkPts: Vector3[] = [];
  for (let i = 0; i <= 10; i += 1) {
    const t = i / 10;
    const y = MathUtils.lerp(TREE_BASE_Y, fuseTopY, t);
    const base = new Vector3(0.18 * Math.sin(t * 4.2), y, TRUNK_Z + 0.12 * Math.cos(t * 3.1));
    const toBody = MathUtils.smoothstep(t, 0.35, 0.92);
    base.x = MathUtils.lerp(base.x, lastBody.c.x, toBody);
    base.z = MathUtils.lerp(base.z, lastBody.c.z, toBody);
    trunkPts.push(base);
  }
  const TRUNK_R0 = 1.15;
  const TRUNK_R1 = 0.34 * 1.24 * lastBody.size * 0.98;
  // Trunk profile: a rounded root flare at the base (no cut end) and a
  // gentle waist at the top where the bark closes round the last vertebra.
  const trunkProfile = (u: number) => {
    const flare = 1 + 0.75 * Math.pow(Math.max(0, 1 - u / 0.16), 2);
    // Rounded root bulb: the base closes like a hemisphere, no lip or cut edge.
    const close = Math.sqrt(MathUtils.smoothstep(u, 0, 0.1));
    // The top tapers away inside the glass vertebrae like marrow: no cut edge.
    const top = 1 - 0.88 * Math.pow(MathUtils.smoothstep(u, 0.8, 1), 0.85);
    return flare * close * top;
  };
  addBark(trunkPts, isMobile ? 80 : 130, isMobile ? 14 : 22, TRUNK_R0, TRUNK_R1, 0, trunkProfile);
  barkMat.uniforms.uFuseY.value = SPINE_BOTTOM_Y;
  barkMat.uniforms.uFuseTop.value = fuseTopY;
  barkMat.uniforms.uRing.value = spacing;
  // Nerve roots: from the lowest vertebrae, glowing nerves spiral down and
  // sink into the bark, so the column is visibly rooted in the trunk.
  {
    const trunkR = (y: number) => MathUtils.lerp(TRUNK_R0, TRUNK_R1, Math.pow(MathUtils.clamp((y - TREE_BASE_Y) / (fuseTopY - TREE_BASE_Y), 0, 1), 0.8));
    const centreAt = (y: number) => {
      const t = MathUtils.clamp((y - TREE_BASE_Y) / (fuseTopY - TREE_BASE_Y), 0, 1) * (trunkPts.length - 1);
      const i = Math.min(Math.floor(t), trunkPts.length - 2);
      return trunkPts[i].clone().lerp(trunkPts[i + 1], t - i);
    };
    const rootGeos: BufferGeometry[] = [];
    const count = isMobile ? 6 : 10;
    for (let n = 0; n < count; n += 1) {
      const b = bodies[bodies.length - 1 - (n % 3)];
      const a0 = (n / count) * Math.PI * 2 + rand() * 0.5;
      const turn = (rand() > 0.5 ? 1 : -1) * (0.9 + rand() * 0.8);
      const drop = 4.5 + rand() * 4.5;
      const pts: Vector3[] = [];
      for (let j = 0; j <= 7; j += 1) {
        const u = j / 7;
        const y = b.c.y - 0.1 - u * drop;
        const c = centreAt(y);
        const a = a0 + turn * u * 2.2;
        // Starts proud of the bone, ends flush with (then under) the bark.
        const r = trunkR(y) * (1.08 - 0.14 * u) + (1 - u) * 0.18;
        pts.push(new Vector3(c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r));
      }
      rootGeos.push(tag(taperedTube(pts, 48, 5, 0.05, 0.012), 'aSeed', rand()));
    }
    for (const g of rootGeos) g.deleteAttribute('normal');
    const merged = mergeGeometries(rootGeos, false)!;
    for (const g of rootGeos) g.dispose();
    const roots = new Mesh(merged, nerveMat);
    roots.frustumCulled = false;
    tree.add(roots);
    disposables.push(merged);
  }
  // Buttress roots: short, thick, all the way round, growing out of the
  // flare's surface and curving down so the base reads as one organic form.
  const flareR = (y: number) => {
    const u = MathUtils.clamp((y - TREE_BASE_Y) / (fuseTopY - TREE_BASE_Y), 0, 1);
    return MathUtils.lerp(TRUNK_R0, TRUNK_R1, Math.pow(u, 0.8)) * trunkProfile(u);
  };
  const buttress = isMobile ? 6 : 9;
  for (let i = 0; i < buttress; i += 1) {
    const a = (i / buttress) * Math.PI * 2 + rand() * 0.5;
    const d = new Vector3(Math.cos(a), 0, Math.sin(a));
    const base = trunkPts[0];
    const y0 = TREE_BASE_Y + 1.4 + rand() * 0.8;
    const out = 0.9 + rand() * 0.7;
    addBark([
      base.clone().setY(y0).addScaledVector(d, flareR(y0) * 0.7),
      base.clone().setY(y0 - 0.7).addScaledVector(d, flareR(y0 - 0.7) * 0.95 + 0.15),
      base.clone().setY(TREE_BASE_Y - 0.3).addScaledVector(d, flareR(TREE_BASE_Y) + out * 0.5),
      base.clone().setY(TREE_BASE_Y - 1.3 - rand() * 0.6).addScaledVector(d, flareR(TREE_BASE_Y) + out),
    ], 24, 10, 0.34, 0.06, 1.2);
  }

  const trunkAt = (y: number) => {
    const t = MathUtils.clamp((y - TREE_BASE_Y) / (fuseTopY - TREE_BASE_Y), 0, 1);
    const f = t * 8;
    const i = Math.min(7, Math.floor(f));
    return trunkPts[i].clone().lerp(trunkPts[i + 1], f - i);
  };

  // Limbs → branches → twigs; tips seed the leaf clusters.
  const limbCount = isMobile ? 6 : 8;
  const spread = isMobile ? 0.72 : 1;
  for (let i = 0; i < limbCount; i += 1) {
    const phi = (i / limbCount) * Math.PI * 2 + (rand() - 0.5) * 0.5;
    const dir = new Vector3(Math.cos(phi), 0, Math.sin(phi) * 0.8);
    const y0 = MathUtils.lerp(-64.2, -58.6, rand());
    const start = trunkAt(y0);
    const len = (3.0 + rand() * 1.5) * spread;
    const limb = [
      start,
      start.clone().addScaledVector(dir, len * 0.3).add(new Vector3(0, 0.9, 0)),
      start.clone().addScaledVector(dir, len * 0.62).add(new Vector3(0, 1.6, 0)),
      start.clone().addScaledVector(dir, len).add(new Vector3(0, 1.9 + rand() * 0.6, 0)),
    ];
    addBark(limb, 40, 10, 0.3, 0.07, 1);
    energyPaths.push([...trunkPts.filter((p) => p.y < y0), ...limb]);
    clusters.push({ c: limb[3], r: 1.4 + rand() * 0.5 });

    for (const at of [0.45, 0.7, 0.88]) {
      const o = limb[1].clone().lerp(limb[3], at);
      const side = new Vector3(-dir.z, 0, dir.x).multiplyScalar(rand() > 0.5 ? 1 : -1);
      const bd = dir.clone().multiplyScalar(0.6).addScaledVector(side, 0.8).normalize();
      const bl = (1.2 + rand() * 1.0) * spread;
      const br = [
        o,
        o.clone().addScaledVector(bd, bl * 0.5).add(new Vector3(0, 0.5 + rand() * 0.3, 0)),
        o.clone().addScaledVector(bd, bl).add(new Vector3(0, 0.6 + rand() * 0.6, 0)),
      ];
      addBark(br, 18, 6, 0.1, 0.025, 2);
      clusters.push({ c: br[2], r: 1.0 + rand() * 0.5 });
      // Twigs
      for (let k = 0; k < 2; k += 1) {
        const td = bd.clone().add(new Vector3((rand() - 0.5) * 1.2, 0.6, (rand() - 0.5) * 1.2)).normalize();
        const tw = [br[1], br[1].clone().addScaledVector(td, 0.5), br[1].clone().addScaledVector(td, 0.9 + rand() * 0.4)];
        addBark(tw, 8, 4, 0.04, 0.01, 3);
        clusters.push({ c: tw[2], r: 0.75 + rand() * 0.35 });
      }
    }
  }
  // Crown cap over the top of the trunk where the spine enters.
  clusters.push({ c: trunkAt(SPINE_BOTTOM_Y - 0.6).add(new Vector3(0, 0.4, 0)), r: 1.6 });

  // Anemones: merged bulbs + tentacles, one draw call.
  const anemoneGeos: BufferGeometry[] = [];
  const anemoneAt = (at: Vector3, seed: number) => {
    const r = 0.12 + seed * 0.07;
    const tagAll = (g: BufferGeometry, kind: number) => {
      tag(g, 'aSeed', seed);
      tag(g, 'aKind', kind);
      const n = g.attributes.position.count;
      const anchor = new Float32Array(n * 3);
      for (let i = 0; i < n; i += 1) anchor.set([at.x, at.y, at.z], i * 3);
      g.setAttribute('aAnchor', new Float32BufferAttribute(anchor, 3));
      anemoneGeos.push(g);
    };
    const bulb = new SphereGeometry(r, 18, 14);
    bulb.scale(1, 0.82, 1);
    bulb.translate(at.x, at.y, at.z);
    tagAll(bulb, 1);
    const count = isMobile ? 7 : 10;
    for (let k = 0; k < count; k += 1) {
      const a = (k / count) * Math.PI * 2 + seed * 3;
      const out = new Vector3(Math.cos(a), 0, Math.sin(a));
      const len = 0.45 + ((k * 37 + seed * 100) % 10) / 10 * 0.35;
      const p0 = at.clone().addScaledVector(out, r * 0.7).add(new Vector3(0, r * 0.3, 0));
      const p1 = p0.clone().addScaledVector(out, len * 0.45).add(new Vector3(0, len * 0.35, 0));
      const p2 = p0.clone().addScaledVector(out, len * 0.75).add(new Vector3(0, len * 0.55, 0));
      const p3 = p0.clone().addScaledVector(out, len).add(new Vector3(0, len * 0.5, 0));
      tagAll(organicTube([p0, p1, p2, p3], 14, 6, (u) => 0.026 * (1 - 0.5 * u) * Math.sqrt(Math.max(0.05, 1 - Math.pow(Math.max(0, (u - 0.85) / 0.15), 2))), 1), 0);
    }
  };

  // Roots descend through the water line and become coral.
  const rootCount = isMobile ? 6 : 9;
  for (let i = 0; i < rootCount; i += 1) {
    // Roots fan out to the sides and back so none of them cross the copy.
    const a = Math.PI * (1.0 + (i / (rootCount - 1)) * 1.0) + (rand() - 0.5) * 0.2;
    const d = new Vector3(Math.cos(a), 0, Math.sin(a) * 0.9 - 0.25).normalize();
    // Each root grows out of the flare's surface, runs outward, then bends
    // down in a loose S, wandering a little as real roots do.
    const yStart = TREE_BASE_Y + 0.6 + rand() * 0.6;
    const base = trunkPts[0].clone().setY(yStart).addScaledVector(d, flareR(yStart) * 0.8);
    const reach = (2.4 + rand() * 2.4) * spread;
    const depth = 8.6 + rand() * 3.4;
    const side = new Vector3(-d.z, 0, d.x);
    const wob = (rand() - 0.5) * 0.9;
    const pts: Vector3[] = [base];
    const K = 6;
    for (let k = 1; k <= K; k += 1) {
      const u = k / K;
      const outU = 1 - Math.pow(1 - u, 2.2); // outward first, then down
      const downU = Math.pow(u, 1.35);
      pts.push(base.clone()
        .addScaledVector(d, reach * outU)
        .addScaledVector(side, Math.sin(u * Math.PI * 1.3) * wob)
        .add(new Vector3(0, -depth * downU, 0)));
    }
    addBark(pts, 64, 10, 0.36, 0.08, 1.5, (u) => 1 + 0.5 * Math.pow(Math.max(0, 1 - u / 0.12), 2));
    // A side root peeling off mid-way.
    {
      const m = pts[2].clone();
      const sd = side.clone().multiplyScalar(rand() > 0.5 ? 1 : -1);
      const L = 1.6 + rand() * 1.4;
      addBark([
        m,
        m.clone().addScaledVector(sd, L * 0.35).addScaledVector(d, L * 0.2).add(new Vector3(0, -L * 0.35, 0)),
        m.clone().addScaledVector(sd, L * 0.6).addScaledVector(d, L * 0.35).add(new Vector3(0, -L * 0.9, 0)),
        m.clone().addScaledVector(sd, L * 0.7).addScaledVector(d, L * 0.4).add(new Vector3(0, -L * 1.6, 0)),
      ], 30, 7, 0.12, 0.035, 2.0);
    }
    const tip = pts[K];
    // The root splits into soft drooping tendrils, each ending in a glowing
    // anemone. Gentle S-curves, rounded ends: no spikes, no hooks.
    const tendrils = isMobile ? 2 : 3;
    for (let c = 0; c < tendrils; c += 1) {
      const ang = Math.atan2(d.z, d.x) + (c - (tendrils - 1) / 2) * 0.9 + (rand() - 0.5) * 0.4;
      const dir = new Vector3(Math.cos(ang), 0, Math.sin(ang));
      const side = new Vector3(-dir.z, 0, dir.x).multiplyScalar((rand() - 0.5) * 0.5);
      const L = 1.3 + rand() * 1.1;
      const t1 = tip.clone().addScaledVector(dir, L * 0.3).add(new Vector3(0, -L * 0.3, 0)).add(side);
      const t2 = tip.clone().addScaledVector(dir, L * 0.45).add(new Vector3(0, -L * 0.7, 0)).sub(side);
      const t3 = tip.clone().addScaledVector(dir, L * 0.62).add(new Vector3(0, -L, 0));
      addBark([tip.clone(), t1, t2, t3], 22, 7, 0.085, 0.045, 2.5);
      anemoneAt(t3, rand());
    }
  }

  {
    for (const g of anemoneGeos) if (g.attributes.uv === undefined) g.setAttribute('uv', new Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    const mergedA = mergeGeometries(anemoneGeos, false)!;
    for (const g of anemoneGeos) g.dispose();
    const anemones = new Mesh(mergedA, anemoneMat);
    anemones.frustumCulled = false;
    tree.add(anemones);
    disposables.push(mergedA);
  }
  {
    const merged = mergeGeometries(barkGeos, false)!;
    for (const g of barkGeos) g.dispose();
    const bark = new Mesh(merged, barkMat);
    bark.frustumCulled = false;
    tree.add(bark);
    disposables.push(merged);
  }

  // Canopy: instanced leaves in Venom's emerald range with fluorescent veins.
  const leafCount = isMobile ? 1500 : 3800;
  const leafGeo = new PlaneGeometry(0.55, 1, 1, 1);
  leafGeo.translate(0, 0.5, 0);
  const leafMat = new ShaderMaterial({
    vertexShader: LEAF_VERT,
    fragmentShader: LEAF_FRAG,
    side: DoubleSide,
    uniforms: { uTime: { value: 0 }, uFogDensity: { value: FOG_DENSITY } },
  });
  disposables.push(leafGeo, leafMat);
  const leaves = new InstancedMesh(leafGeo, leafMat, leafCount);
  const tints = new Float32Array(leafCount * 3);
  const seeds = new Float32Array(leafCount);
  const leafPalette: [number, [number, number, number]][] = [
    // A living, many-hued canopy: emerald still leads, but Ultraviolet,
    // Orchid, Cyan and Coral foliage give the crown its colour.
    [0.22, PALETTE.venomEmerald],
    [0.1, PALETTE.impEmerald],
    [0.12, PALETTE.biolum],
    [0.14, PALETTE.cyan],
    [0.18, PALETTE.ultraviolet],
    [0.16, PALETTE.orchid],
    [0.08, PALETTE.coral],
  ];
  const pickTint = () => {
    let r = rand();
    for (const [w, c] of leafPalette) {
      if (r < w) return c;
      r -= w;
    }
    return PALETTE.venomEmerald;
  };
  const tmpQ = new Quaternion();
  const tmpE = new Vector3();
  const mtx = new Matrix4();
  const totalR = clusters.reduce((s, c) => s + c.r * c.r, 0);
  let li = 0;
  for (const cl of clusters) {
    const n = Math.round((leafCount * cl.r * cl.r) / totalR);
    for (let k = 0; k < n && li < leafCount; k += 1, li += 1) {
      // Uniform-ish fill of an ellipsoid, denser toward the shell.
      const u = Math.pow(rand(), 0.45);
      const th = rand() * Math.PI * 2;
      const ph = Math.acos(2 * rand() - 1);
      const off = new Vector3(Math.sin(ph) * Math.cos(th), Math.cos(ph) * 0.7, Math.sin(ph) * Math.sin(th)).multiplyScalar(cl.r * u);
      const pos = cl.c.clone().add(off);
      tmpE.set((rand() - 0.5) * 3, rand() * Math.PI * 2, (rand() - 0.5) * 3);
      tmpQ.setFromAxisAngle(new Vector3(0, 1, 0), tmpE.y)
        .multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), tmpE.x))
        .multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), tmpE.z));
      const s = 0.22 + rand() * 0.2;
      mtx.compose(pos, tmpQ, new Vector3(s, s, s));
      leaves.setMatrixAt(li, mtx);
      const c = pickTint();
      const shade = 0.55 + rand() * 0.5;
      tints.set([c[0] * shade, c[1] * shade, c[2] * shade], li * 3);
      seeds[li] = rand();
    }
  }
  leaves.count = li;
  leaves.instanceMatrix.needsUpdate = true;
  leafGeo.setAttribute('aTint', new InstancedBufferAttribute(tints, 3));
  leafGeo.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 1));
  leaves.frustumCulled = false;
  tree.add(leaves);

  // Blooms, coral fruiting bodies and canopy light.
  const glowMat = new ShaderMaterial({
    vertexShader: GLOW_VERT,
    fragmentShader: GLOW_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPixels: { value: 900 }, uFogDensity: { value: FOG_DENSITY } },
  });
  disposables.push(glowMat);
  {
    const pos: number[] = [];
    const col: number[] = [];
    const info: number[] = [];
    const onShell = (cl: { c: Vector3; r: number }, f: number) => {
      const th = rand() * Math.PI * 2;
      const ph = Math.acos(2 * rand() - 1);
      return cl.c.clone().add(new Vector3(Math.sin(ph) * Math.cos(th), Math.cos(ph) * 0.7, Math.sin(ph) * Math.sin(th)).multiplyScalar(cl.r * f));
    };
    const blooms = isMobile ? 70 : 170;
    const nuclei = isMobile ? 60 : 140;
    const motes = isMobile ? 160 : 380;
    for (let i = 0; i < blooms; i += 1) {
      const p = onShell(clusters[Math.floor(rand() * clusters.length)], 0.85 + rand() * 0.2);
      pos.push(p.x, p.y, p.z);
      col.push(...(rand() > 0.25 ? PALETTE.orchid : PALETTE.ultraviolet));
      info.push(0.15 + rand() * 0.13, 1);
    }
    for (let i = 0; i < nuclei; i += 1) {
      const p = onShell(clusters[Math.floor(rand() * clusters.length)], 0.5 + rand() * 0.4);
      pos.push(p.x, p.y, p.z);
      col.push(...PALETTE.coral);
      info.push(0.12 + rand() * 0.1, 2);
    }
    for (let i = 0; i < motes; i += 1) {
      const p = onShell(clusters[Math.floor(rand() * clusters.length)], rand() * 1.3);
      pos.push(p.x, p.y, p.z);
      const r = rand();
      col.push(...(r < 0.5 ? PALETTE.cyan : r < 0.8 ? PALETTE.biolum : PALETTE.ultraviolet));
      info.push(0.1 + rand() * 0.12, 0);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('aColor', new Float32BufferAttribute(col, 3));
    g.setAttribute('aInfo', new Float32BufferAttribute(info, 2));
    const pts = new Points(g, glowMat);
    pts.frustumCulled = false;
    tree.add(pts);
    disposables.push(g);
  }

  // Fluorescent energy travelling up the trunk and out along every limb.
  const energyCount = isMobile ? 110 : 280;
  const ePos = new Float32Array(energyCount * 3);
  const eCol = new Float32Array(energyCount * 3);
  const eInfo = new Float32Array(energyCount * 2);
  const eMeta: { path: number; offset: number; speed: number; jitter: Vector3 }[] = [];
  const pathLens = energyPaths.map((p) => {
    const acc = [0];
    for (let i = 1; i < p.length; i += 1) acc.push(acc[i - 1] + p[i].distanceTo(p[i - 1]));
    return acc;
  });
  for (let i = 0; i < energyCount; i += 1) {
    eMeta.push({
      path: Math.floor(rand() * energyPaths.length),
      offset: rand(),
      speed: 0.05 + rand() * 0.06,
      jitter: new Vector3((rand() - 0.5) * 0.4, 0, (rand() - 0.5) * 0.4),
    });
    const c = rand() < 0.65 ? PALETTE.cyan : rand() < 0.5 ? PALETTE.biolum : PALETTE.ultraviolet;
    eCol.set(c, i * 3);
    eInfo.set([0.07 + rand() * 0.06, 0], i * 2);
  }
  const eGeo = new BufferGeometry();
  eGeo.setAttribute('position', new BufferAttribute(ePos, 3));
  eGeo.setAttribute('aColor', new Float32BufferAttribute(eCol, 3));
  eGeo.setAttribute('aInfo', new Float32BufferAttribute(eInfo, 2));
  const energy = new Points(eGeo, glowMat);
  energy.frustumCulled = false;
  tree.add(energy);
  disposables.push(eGeo);
  const tmp = new Vector3();
  const placeEnergy = (time: number) => {
    for (let i = 0; i < energyCount; i += 1) {
      const m = eMeta[i];
      const path = energyPaths[m.path];
      const acc = pathLens[m.path];
      const total = acc[acc.length - 1];
      const d = ((time * m.speed + m.offset) % 1) * total;
      let s = 1;
      while (s < acc.length - 1 && acc[s] < d) s += 1;
      const f = (d - acc[s - 1]) / Math.max(1e-4, acc[s] - acc[s - 1]);
      tmp.copy(path[s - 1]).lerp(path[s], MathUtils.clamp(f, 0, 1)).add(m.jitter);
      ePos[i * 3] = tmp.x;
      ePos[i * 3 + 1] = tmp.y;
      ePos[i * 3 + 2] = tmp.z;
    }
    eGeo.attributes.position.needsUpdate = true;
  };
  placeEnergy(0);

  let kickStart = -100;
  let kickTo = -72;
  const boneMats = [vertebraMat, discMat, marrowMat];
  const animated = [nerveMat, cordMat, vertebraMat, discMat, marrowMat, motesMat, anemoneMat, barkMat, leafMat, glowMat];

  return {
    root,
    spine,
    tree,
    layout({ mobile }) {
      tree.scale.setScalar(1);
      spine.scale.setScalar(1);
      // Phones keep the crown inside the narrow frustum.
      void mobile;
    },
    kick(time, targetY) {
      kickStart = time;
      kickTo = targetY ?? -72;
    },
    update(time, cameraY, pixels, axisSpin) {
      const kt = time - kickStart;
      // The pulse runs down the spine to the module that called it, flares
      // there as it crosses into the arm, then fades.
      const travel = MathUtils.clamp(kt / 0.55, 0, 1);
      const eased = travel * travel * (3 - 2 * travel);
      const kAmp = kt >= 0 && kt < 1.6 ? (kt < 0.55 ? 0.85 : 1 - (kt - 0.55) / 1.05) : 0;
      for (const m of boneMats) {
        m.uniforms.uKickY.value = MathUtils.lerp(kickTo + 7, kickTo, eased);
        m.uniforms.uKickAmp.value = kAmp;
      }
      spine.visible = cameraY < -24 && cameraY > -68;
      tree.visible = cameraY < -46 && cameraY > -97;
      if (spine.visible || tree.visible) {
        for (const m of animated) m.uniforms.uTime.value = time;
      }
      if (spine.visible) {
        transition.rotation.y = axisSpin;
        motesMat.uniforms.uPixels.value = pixels;
      }
      if (tree.visible) {
        glowMat.uniforms.uPixels.value = pixels;
        placeEnergy(time);
      }
    },
  };
}

function fract(x: number) {
  return x - Math.floor(x);
}
