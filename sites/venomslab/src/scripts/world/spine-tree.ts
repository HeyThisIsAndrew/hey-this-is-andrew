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
    vec3 bio = vec3(0.2706, 0.8392, 0.6275);
    vec3 cyan = vec3(0.2078, 0.851, 0.9098);
    vec3 uv = vec3(0.5451, 0.3608, 0.9647);
    float run = fract(vUv.x * uRepeat - uTime * uSpeed + vSeed * 7.13);
    float pulse = smoothstep(0.0, 0.025, run) * (1.0 - smoothstep(0.025, 0.14, run));
    float tip = 1.0 - smoothstep(0.82, 1.0, vUv.x);
    vec3 orchid = vec3(0.8353, 0.2941, 0.9216);
    vec3 coral = vec3(1.0, 0.3294, 0.4392);
    // Dim violet axon with travelling action potentials in cyan, orchid and coral.
    vec3 col = uv * 0.13 + emerald * 0.05 + bio * 0.03;
    float pick = fract(vSeed * 13.7);
    vec3 pc = pick < 0.45 ? cyan : pick < 0.75 ? orchid : pick < 0.9 ? uv : coral;
    col += pc * pulse * 1.7;
    gl_FragColor = vec4(col * tip * uGain * (1.0 - fogFactor()), 1.0);
  }
`;


// ── Bone (State 05) ──────────────────────────────────────────────────────
// The shell and marrow share a column-space coordinate so the light
// travels through the joints instead of restarting at each vertebra.
const BONE_VERT = /* glsl */ `
  varying vec3 vN, vEye, vLocal;
  varying float vHeight, vFogDepth;
  void main() {
    vec4 column = instanceMatrix * vec4(position, 1.0);
    vec4 mv = modelViewMatrix * column;
    vHeight = column.y;
    vLocal = position;
    mat3 basis = mat3(instanceMatrix);
    vec3 scaleSq = vec3(dot(basis[0],basis[0]), dot(basis[1],basis[1]), dot(basis[2],basis[2]));
    vN = normalize(normalMatrix * basis * (normal / scaleSq));
    vEye = -mv.xyz;
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;
const BONE_LIGHT = /* glsl */ `
  uniform float uTime;
  varying vec3 vN, vEye, vLocal;
  varying float vHeight;
  ${GLSL_SNOISE}
  ${GLSL_FOG}
  const vec3 cyan = vec3(0.2078, 0.8510, 0.9098);
  const vec3 violet = vec3(0.5451, 0.3608, 0.9647);
  const vec3 orchid = vec3(0.8353, 0.2941, 0.9216);
  float pulse() { return pow(0.5 + 0.5 * cos(vHeight * 1.12 + uTime * 0.87), 4.0); }
`;
const BONE_FRAG = /* glsl */ `
  ${BONE_LIGHT}
  uniform float uDisc;
  void main() {
    vec3 V = normalize(vEye);
    vec3 N = normalize(vN);
    float grain = snoise(vLocal * 29.0);
    float edge = 1.0 - clamp(abs(dot(N,V)) + 0.035 * grain, 0.0, 1.0);
    float rim = pow(edge, 1.65);
    float key = clamp(0.5 + dot(N, normalize(vec3(-0.7, 0.6, 0.35))) * 0.5, 0.0, 1.0);
    float wave = pulse();
    vec3 hue = mix(mix(violet, orchid, 0.32 + 0.28 * wave), cyan, smoothstep(0.2, 0.85, key + wave * 0.23));
    float fibres = 0.5 + 0.5 * sin(44.0 * atan(vLocal.z, vLocal.x) + 140.0 * vLocal.y);
    hue = mix(hue, mix(orchid, cyan, 0.25 + 0.5 * wave + 0.18 * fibres), uDisc);
    float glint = pow(max(dot(reflect(-V, N), normalize(vec3(-0.48,0.68,0.55))), 0.0), 38.0);
    vec3 col = hue * (0.22 + key * 0.29 + rim * 1.38 + wave * 0.18 + grain * 0.05);
    col += uDisc * hue * (0.36 + 0.22 * fibres) + vec3(0.898,0.882,0.839) * glint * 0.54;
    float alpha = clamp(0.17 + 0.12 * key + rim * 0.78 + uDisc * 0.18 + glint * 0.22, 0.16, 0.94);
    gl_FragColor = vec4(applyFog(col), alpha);
  }
`;

const MARROW_FRAG = /* glsl */ `
  ${BONE_LIGHT}
  void main() {
    vec3 p = vec3(vLocal.x, vHeight + uTime * 0.29, vLocal.z);
    float flow = snoise(p * vec3(3.4, 1.45, 3.4));
    float vein = 1.0 - smoothstep(0.02, 0.24, abs(flow + 0.26 * snoise(p * 7.0 - uTime * 0.17)));
    float wave = pulse();
    vec3 hue = mix(violet, orchid, smoothstep(-0.55, 0.65, flow));
    hue = mix(hue, cyan, vein * (0.43 + 0.55 * wave));
    float body = 0.48 + 0.52 * abs(dot(normalize(vN), normalize(vEye)));
    float energy = (0.16 + vein * 0.46 + wave * (0.16 + 0.28 * vein)) * body;
    gl_FragColor = vec4(hue, energy * (1.0 - fogFactor()));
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
  uniform float uTime, uWaterY;
  attribute float aSeed;
  attribute float aLevel;
  varying vec2 vUv;
  varying vec3 vN, vEye;
  varying float vSeed, vLevel, vWorldY;
  varying float vFogDepth;
  void main() {
    vUv = uv;
    vSeed = aSeed;
    vLevel = aLevel;
    vec4 world = modelMatrix * vec4(position, 1.0);
    // One continuous current deforms both filaments and bulbs. Evaluating
    // it in world space keeps their attachments together as they sway.
    float submerged = smoothstep(0.0,3.2,uWaterY-world.y);
    float phase = uTime*0.67 + world.y*0.92 + world.x*0.47;
    world.xz += submerged*vec2(0.17*sin(phase)+0.06*sin(phase*1.8+world.z),0.11*cos(phase*0.8));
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
  void main() {
    vec3 carbon = vec3(0.0353, 0.0549, 0.0471);
    vec3 blackEm = vec3(0.0275, 0.1098, 0.0824);
    vec3 imperial = vec3(0.0275, 0.3608, 0.2588);
    vec3 emerald = vec3(0.0, 0.5608, 0.3961);
    vec3 bio = vec3(0.2706, 0.8392, 0.6275);
    vec3 cyan = vec3(0.2078, 0.851, 0.9098);
    vec3 uv = vec3(0.5451, 0.3608, 0.9647);
    vec3 coral = vec3(1.0, 0.3294, 0.4392);
    vec3 orchid = vec3(0.8353, 0.2941, 0.9216);

    vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
    vec3 V = normalize(vEye);
    vec3 L = normalize(vec3(-0.45, 0.75, 0.5));
    float diff = 0.3 + 0.7 * max(dot(N, L), 0.0);
    float fres = pow(1.0 - abs(dot(N, V)), 2.6);

    // Vertical bark furrows (around = vUv.y, along = vUv.x).
    float scale = 4.0 + vLevel * 2.0;
    float furrow = vn(vec2(vUv.y * 22.0, vUv.x * scale * 6.0 + vSeed * 9.0));
    float ridge = smoothstep(0.35, 0.75, furrow);
    vec3 col = mix(carbon, blackEm * 1.6, ridge) * diff;

    // Neural pathways become living veins under the bark.
    float vein = smoothstep(0.93, 1.0, sin(vUv.y * 6.2832 * 5.0 + vUv.x * 18.0 + vSeed * 6.0 + vn(vUv * vec2(8.0, 3.0)) * 3.0));
    float run = fract(vUv.x * 2.2 - uTime * 0.32 + vSeed * 3.7);
    float energy = smoothstep(0.0, 0.05, run) * (1.0 - smoothstep(0.05, 0.3, run));
    col += mix(imperial, emerald, ridge) * vein * 0.55;
    col += mix(cyan, uv, step(0.7, fract(vSeed * 5.3))) * vein * energy * 1.8;
    col += mix(bio, uv, 0.35) * fres * 0.32;

    float submerged = smoothstep(0.0,1.65,uWaterY-vWorldY);
    if (submerged > 0.0) {
      vec3 oxblood = vec3(0.3961,0.1686,0.2078);
      float breath = 0.5+0.5*sin(uTime*0.94+vWorldY*1.6+vSeed*3.0);
      vec3 hue = mix(uv,orchid,smoothstep(0.15,0.8,vSeed));
      vec3 tissue = oxblood*diff*(0.26+0.45*ridge);
      tissue += hue*(0.14+0.54*fres+0.32*vein*energy);
      tissue += cyan*vein*energy*0.36;
      if (vLevel > 3.5) {
        // Rounded polyps have luminous centres and a cooler glassy rim.
        vec3 core = mix(coral,orchid,smoothstep(0.12,0.62,vSeed));
        core = mix(core,cyan,smoothstep(0.72,0.94,vSeed));
        tissue = core*(0.48+0.42*breath+0.28*diff)+cyan*fres*0.46;
      } else if (vLevel > 2.4) {
        tissue += mix(hue,cyan,0.26)*smoothstep(0.1,1.0,vUv.x)*(0.23+0.28*breath);
      }
      col = mix(col,tissue,submerged);
    }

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

    vec3 bio = vec3(0.2706, 0.8392, 0.6275);
    vec3 cyan = vec3(0.2078, 0.851, 0.9098);
    vec3 uv = vec3(0.5451, 0.3608, 0.9647);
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
      col = mix(vColor, vec3(1.0, 0.3294, 0.4392), smoothstep(0.32, 0.05, r));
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

  // 3. Vertebrae: one merged bone shape, instanced down the column.
  const boneUniforms = () => ({ uTime: { value: 0 }, uDisc: { value: 0 }, uFogDensity: { value: FOG_DENSITY } });
  const vertebraMat = new ShaderMaterial({ vertexShader: BONE_VERT, fragmentShader: BONE_FRAG, transparent: true, depthWrite: false, uniforms: boneUniforms() });
  const discMat = new ShaderMaterial({ vertexShader: BONE_VERT, fragmentShader: BONE_FRAG, transparent: true, depthWrite: false, uniforms: boneUniforms() });
  discMat.uniforms.uDisc.value = 1;
  const marrowMat = new ShaderMaterial({
    vertexShader: BONE_VERT, fragmentShader: MARROW_FRAG, uniforms: boneUniforms(),
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  });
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
  const marrow = new InstancedMesh(vertebraGeo, marrowMat, VERT_COUNT);
  marrow.name = 'spinal-marrow';
  vertebrae.name = 'glass-vertebrae';
  discs.name = 'glass-discs';
  const coreScale = new Matrix4().makeScale(0.82, 0.82, 0.82);
  const nerveGeos: BufferGeometry[] = [];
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
    const pose = new Matrix4().compose(new Vector3(0, y, spineZ(y)), q, new Vector3(size, size * 1.12, size));
    vertebrae.setMatrixAt(k, pose);
    marrow.setMatrixAt(k, pose.multiply(coreScale));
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
      const reach = (isMobile ? 0.75 : 1) * (1.6 + rand() * 1.2 + (k / VERT_COUNT) * 0.8);
      const p0 = new Vector3(s * 0.22, y - 0.25, z0 + 0.05);
      const p1 = new Vector3(s * 0.62, y - 0.48, z0 + 0.12);
      const p2 = new Vector3(s * (0.62 + reach * 0.45), y - 0.9 - rand() * 0.3, z0 + (rand() - 0.5) * 0.9);
      const p3 = new Vector3(s * (0.62 + reach), y - 1.5 - rand() * 0.8, z0 + (rand() - 0.5) * 1.8);
      const seed = rand();
      nerveGeos.push(tag(taperedTube([p0, p1, p2, p3], 36, 5, 0.022, 0.004), 'aSeed', seed));
      // A finer branch peeling off the main nerve.
      const q2 = p2.clone().lerp(p3, 0.35);
      const b1 = q2.clone().add(new Vector3(s * (0.3 + rand() * 0.4), 0.25 + rand() * 0.4, (rand() - 0.5) * 0.8));
      const b2 = b1.clone().add(new Vector3(s * (0.3 + rand() * 0.5), 0.1 + rand() * 0.3, (rand() - 0.5) * 0.8));
      nerveGeos.push(tag(taperedTube([q2, b1, b2], 18, 4, 0.01, 0.003), 'aSeed', fract(seed + 0.37)));
    }
  }
  vertebrae.instanceMatrix.needsUpdate = true;
  discs.instanceMatrix.needsUpdate = true;
  marrow.instanceMatrix.needsUpdate = true;
  spine.add(marrow);
  disposables.push(marrow);
  // Composite cord, nerves and marrow first. Select just the nearest shell
  // surface so overlapping arches don't accumulate into an opaque mass.
  const depthMat = new ShaderMaterial({
    vertexShader: BONE_VERT, fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }',
    transparent: true, colorWrite: false, depthWrite: true,
  });
  disposables.push(depthMat);
  for (const shell of [vertebrae, discs]) {
    const depth = new InstancedMesh(shell.geometry, depthMat, shell.count);
    depth.instanceMatrix = shell.instanceMatrix;
    depth.renderOrder = 1;
    shell.renderOrder = 2;
    spine.add(depth, shell);
    disposables.push(depth, shell);
  }
  {
    for (const g of nerveGeos) g.deleteAttribute('normal');
    const merged = mergeGeometries(nerveGeos, false)!;
    for (const g of nerveGeos) g.dispose();
    const nerves = new Mesh(merged, nerveMat);
    nerves.frustumCulled = false;
    spine.add(nerves);
    disposables.push(merged);
  }

  // ══ STATE 06 · TREE ════════════════════════════════════════════════════
  const tree = new Group();
  tree.name = 'state-06-tree';
  root.add(tree);

  const barkMat = new ShaderMaterial({
    vertexShader: BARK_VERT,
    fragmentShader: BARK_FRAG,
    side: DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uWaterY: { value: WATER_LINE_Y },
      uFogDensity: { value: FOG_DENSITY },
    },
  });
  disposables.push(barkMat);

  const barkGeos: BufferGeometry[] = [];
  const addBark = (pts: Vector3[], segs: number, radial: number, r0: number, r1: number, level: number) => {
    const g = taperedTube(pts, segs, radial, r0, r1, level < 1 ? 0.03 : 0.1);
    tag(g, 'aSeed', rand());
    tag(g, 'aLevel', level);
    barkGeos.push(g);
  };

  // Polylines used by the energy particles (root/trunk → limb tip).
  const energyPaths: Vector3[][] = [];
  const clusters: { c: Vector3; r: number }[] = [];

  // Trunk: thick at the flare, still substantial where it meets the column.
  const trunkPts: Vector3[] = [];
  for (let i = 0; i <= 8; i += 1) {
    const t = i / 8;
    const y = MathUtils.lerp(TREE_BASE_Y, SPINE_BOTTOM_Y - 0.6, t);
    trunkPts.push(new Vector3(0.18 * Math.sin(t * 4.2), y, MathUtils.lerp(TRUNK_Z, spineZ(SPINE_BOTTOM_Y), t) + 0.12 * Math.cos(t * 3.1)));
  }
  addBark(trunkPts, isMobile ? 70 : 110, isMobile ? 14 : 22, 1.15, 0.42, 0);
  // Buttress flare: a few short thick wedges at the base.
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 + rand() * 0.4;
    const d = new Vector3(Math.cos(a), 0, Math.sin(a));
    const base = trunkPts[0];
    addBark([
      base.clone().add(new Vector3(0, 2.2, 0)).addScaledVector(d, 0.3),
      base.clone().add(new Vector3(0, 0.8, 0)).addScaledVector(d, 0.75),
      base.clone().add(new Vector3(0, -0.4, 0)).addScaledVector(d, 1.35),
    ], 16, 8, 0.32, 0.12, 0.5);
  }

  const trunkAt = (y: number) => {
    const t = MathUtils.clamp((y - TREE_BASE_Y) / (SPINE_BOTTOM_Y - 0.6 - TREE_BASE_Y), 0, 1);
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

  // Suspended anemones. Each root follows a loose S into a hanging rosette.
  // Merge the rounded caps with the tubes so the whole colony costs one draw.
  const polyp = (center: Vector3, radius: number, seed: number) => {
    const bulb = new SphereGeometry(radius, isMobile ? 8 : 12, isMobile ? 6 : 9);
    bulb.scale(1,1.18,1).translate(center.x,center.y,center.z);
    tag(bulb,'aSeed',seed);
    tag(bulb,'aLevel',4);
    barkGeos.push(bulb);
  };
  const rootCount = isMobile ? 6 : 9;
  for (let i = 0; i < rootCount; i++) {
    const across = i/(rootCount-1)*2-1;
    const phase = rand()*Math.PI*2;
    const base = trunkPts[0].clone().add(new Vector3(across*0.65,0,-0.32));
    const depth = 8.7 + (i%3)*1.27 + rand()*0.85;
    const reach = across*4.85*spread;
    const back = 0.6+rand()*3.1;
    const path = Array.from({length: 10}, (_, k) => {
      const t = k/9;
      const bend = t*(0.44+0.24*Math.sin(phase));
      return base.clone().add(new Vector3(
        reach*Math.sin(t*1.62)+bend*Math.sin(phase+7.3*t),
        -depth*t, -back*t+bend*Math.cos(phase+6*t),
      ));
    });
    addBark(path, 54, 9, 0.23, 0.055, 1.5);
    const tip = path[path.length-1];
    const size = 0.76+rand()*0.39;
    polyp(tip,0.10*size,rand());
    const count = isMobile ? 13 : 21;
    for (let j = 0; j < count; j++) {
      // Golden-angle spacing avoids straight spokes and repetitive tiers.
      const angle = phase+j*2.399963;
      const radial = Math.sqrt((j+0.5)/count);
      const span = (0.12+0.73*radial)*size;
      const length = (1.24-0.62*radial+rand()*0.32)*size;
      const filament = Array.from({length: 6}, (_, k) => {
        const t = k/5;
        const a = angle+0.77*t+0.22*Math.sin(phase+4*t);
        const r = span*Math.sin(1.44*t);
        return tip.clone().add(new Vector3(r*Math.cos(a)+0.18*t*t, -length*t, r*Math.sin(a)));
      });
      const seed = rand();
      const tube = taperedTube(filament, isMobile ? 12 : 18, 6, 0.043*size, 0.019*size, 0);
      tag(tube,'aSeed',seed);
      tag(tube,'aLevel',3);
      barkGeos.push(tube);
      polyp(filament[5],size*(0.045+0.044*rand()),seed);
    }
  }

  {
    const merged = mergeGeometries(barkGeos, false)!;
    for (const g of barkGeos) g.dispose();
    const bark = new Mesh(merged, barkMat);
    bark.name = 'tree-and-anemones';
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
  eGeo.setAttribute('position', new Float32BufferAttribute(ePos, 3));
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

  const animated = [nerveMat, cordMat, vertebraMat, discMat, marrowMat, barkMat, leafMat, glowMat];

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
    update(time, cameraY, pixels, axisSpin) {
      spine.visible = cameraY < -24 && cameraY > -68;
      tree.visible = cameraY < -46 && cameraY > -97;
      if (spine.visible || tree.visible) {
        for (const m of animated) m.uniforms.uTime.value = time;
      }
      if (spine.visible) transition.rotation.y = axisSpin;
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
