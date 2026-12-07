// ─────────────────────────────────────────────────────────────────────────────
// CREATURE KIT (v4 Phases 4–5)
//
// Builds the TEMP procedural creatures (husky, shark, axolotl, whale, fish,
// astronaut, cow, UFO) out of primitives, as faceted crystal bodies with a
// fine glowing wireframe on every facet edge. One shader serves all of them:
// per-face markings, a rim light, swimming motion and emissive details.
//
// These are stand-ins until real rigged models are supplied; every creature
// built with the kit is named `*-temp-procedural` in the scene graph.
// ─────────────────────────────────────────────────────────────────────────────
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  DoubleSide,
  Euler,
  IcosahedronGeometry,
  Matrix4,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three';

export type V3 = [number, number, number];
export type MarkFn = (p: Vector3, n: Vector3) => number;
type Mark = number | MarkFn;

const _a = new Vector3();
const _b = new Vector3();
const _c = new Vector3();
const _n = new Vector3();
const _e1 = new Vector3();
const _e2 = new Vector3();
const _cen = new Vector3();

/** Collects triangles (non-indexed) with per-face markings and barycentrics. */
export class CreatureBuilder {
  private pos: number[] = [];
  private mark: number[] = [];
  private part: number[] = [];
  private bary: number[] = [];

  tri(a: Vector3, b: Vector3, c: Vector3, mark: Mark, part: number) {
    _e1.subVectors(b, a);
    _e2.subVectors(c, a);
    _n.crossVectors(_e1, _e2).normalize();
    _cen.copy(a).add(b).add(c).multiplyScalar(1 / 3);
    const m = typeof mark === 'number' ? mark : mark(_cen, _n);
    this.pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    this.bary.push(1, 0, 0, 0, 1, 0, 0, 0, 1);
    this.mark.push(m, m, m);
    this.part.push(part, part, part);
  }

  ellipsoid(c: V3, r: V3, mark: Mark, opts: { rot?: V3; detail?: number; part?: number } = {}) {
    const g = new IcosahedronGeometry(1, opts.detail ?? 2);
    const p = g.getAttribute('position');
    const rot = opts.rot ?? [0, 0, 0];
    const m = new Matrix4().compose(new Vector3(...c), new Quaternion().setFromEuler(new Euler(rot[0], rot[1], rot[2])), new Vector3(...r));
    for (let i = 0; i < p.count; i += 3) {
      _a.fromBufferAttribute(p, i).applyMatrix4(m);
      _b.fromBufferAttribute(p, i + 1).applyMatrix4(m);
      _c.fromBufferAttribute(p, i + 2).applyMatrix4(m);
      this.tri(_a, _b, _c, mark, opts.part ?? 0);
    }
    g.dispose();
    return this;
  }

  /**
   * A tube along a smooth path, with an elliptical cross-section
   * [vertical, lateral] that may vary along it. Ends are capped.
   */
  tube(path: V3[], radius: (t: number) => [number, number], mark: Mark, opts: { segs?: number; radial?: number; part?: number; up?: V3 } = {}) {
    const curve = new CatmullRomCurve3(path.map((p) => new Vector3(...p)));
    const segs = opts.segs ?? 16;
    const radial = opts.radial ?? 10;
    const upRef = new Vector3(...(opts.up ?? [0, 1, 0]));
    const rings: Vector3[][] = [];
    const centres: Vector3[] = [];
    for (let i = 0; i <= segs; i += 1) {
      const t = i / segs;
      const c = curve.getPointAt(t);
      const T = curve.getTangentAt(t);
      const ref = Math.abs(T.dot(upRef)) > 0.95 ? new Vector3(1, 0, 0) : upRef;
      const side = new Vector3().crossVectors(T, ref).normalize();
      const up = new Vector3().crossVectors(side, T).normalize();
      const [ry, rz] = radius(t);
      const ring: Vector3[] = [];
      for (let j = 0; j < radial; j += 1) {
        const a = (j / radial) * Math.PI * 2;
        ring.push(c.clone().addScaledVector(side, Math.cos(a) * rz).addScaledVector(up, Math.sin(a) * ry));
      }
      rings.push(ring);
      centres.push(c);
    }
    const part = opts.part ?? 0;
    for (let i = 0; i < segs; i += 1) {
      for (let j = 0; j < radial; j += 1) {
        const j2 = (j + 1) % radial;
        this.tri(rings[i][j], rings[i + 1][j], rings[i][j2], mark, part);
        this.tri(rings[i][j2], rings[i + 1][j], rings[i + 1][j2], mark, part);
      }
    }
    for (let j = 0; j < radial; j += 1) {
      const j2 = (j + 1) % radial;
      this.tri(centres[0], rings[0][j], rings[0][j2], mark, part);
      this.tri(centres[segs], rings[segs][j2], rings[segs][j], mark, part);
    }
    return this;
  }

  /** A flat fin or membrane: a fan from the first point. */
  fin(points: V3[], mark: Mark, part = 1) {
    const p0 = new Vector3(...points[0]);
    for (let i = 1; i < points.length - 1; i += 1) {
      this.tri(p0, new Vector3(...points[i]), new Vector3(...points[i + 1]), mark, part);
    }
    return this;
  }

  /** A cone from a base centre to a tip (ears, horns, nose cones). */
  cone(base: V3, tip: V3, r: number, mark: Mark, opts: { radial?: number; part?: number } = {}) {
    const b = new Vector3(...base);
    const t = new Vector3(...tip);
    const axis = new Vector3().subVectors(t, b).normalize();
    const ref = Math.abs(axis.y) > 0.95 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
    const s = new Vector3().crossVectors(axis, ref).normalize();
    const u = new Vector3().crossVectors(s, axis).normalize();
    const radial = opts.radial ?? 6;
    const ring: Vector3[] = [];
    for (let j = 0; j < radial; j += 1) {
      const a = (j / radial) * Math.PI * 2;
      ring.push(b.clone().addScaledVector(s, Math.cos(a) * r).addScaledVector(u, Math.sin(a) * r));
    }
    for (let j = 0; j < radial; j += 1) {
      const j2 = (j + 1) % radial;
      this.tri(ring[j], t, ring[j2], mark, opts.part ?? 0);
      this.tri(b, ring[j2], ring[j], mark, opts.part ?? 0);
    }
    return this;
  }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('aBary', new BufferAttribute(new Float32Array(this.bary), 3));
    g.setAttribute('aMark', new BufferAttribute(new Float32Array(this.mark), 1));
    g.setAttribute('aPart', new BufferAttribute(new Float32Array(this.part), 1));
    g.computeBoundingSphere();
    return g;
  }
}

// ── Shared creature shader ───────────────────────────────────────────────────
// Markings: aMark 0 = dark, 1 = light, ≥2 = emissive (eyes, photophores).
// Swimming: a travelling wave along local x, strongest at the tail.
export const CREATURE_VERT = /* glsl */ `
  attribute vec3 aBary;
  attribute float aMark;
  attribute float aPart;
  uniform float uTime, uSwimAmp, uSwimFreq, uSwimK, uHeadX, uTailX, uFlap, uPhase;
  uniform vec2 uSwimAxis;
  varying vec3 vWorld, vBary, vLocal;
  varying float vMark;
  void main() {
    vec3 p = position;
    float w = clamp((uHeadX - p.x) / max(uHeadX - uTailX, 1e-3), 0.0, 1.0);
    float s = sin(uTime * uSwimFreq - p.x * uSwimK + uPhase) * uSwimAmp * w * w;
    p.z += s * uSwimAxis.x;
    p.y += s * uSwimAxis.y;
    // Fins and limbs (part 1) flap with their distance from the body axis.
    if (aPart > 0.5 && aPart < 1.5) {
      p.y += sin(uTime * uSwimFreq * 0.6 + uPhase + 1.3) * uFlap * abs(position.z);
    }
    vLocal = position;
    vBary = aBary;
    vMark = aMark;
    vec4 w4 = modelMatrix * vec4(p, 1.0);
    vWorld = w4.xyz;
    gl_Position = projectionMatrix * viewMatrix * w4;
  }
`;
export const CREATURE_FRAG = /* glsl */ `
  uniform float uTime, uFade, uWire, uGlowAmt;
  uniform vec3 uDark, uLightCol, uRim, uGlow, uLightDir;
  varying vec3 vWorld, vBary, vLocal;
  varying float vMark;
  void main() {
    vec3 N = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
    vec3 V = normalize(cameraPosition - vWorld);
    if (dot(N, V) < 0.0) N = -N;
    float ndv = max(dot(N, V), 0.0);
    vec3 L = normalize(uLightDir);
    float diff = max(dot(N, L), 0.0);
    float m = clamp(vMark, 0.0, 1.0);
    vec3 base = mix(uDark, uLightCol, m);
    vec3 col = base * (0.1 + 0.8 * diff);
    col += uRim * pow(1.0 - ndv, 2.5) * 0.7;
    vec3 R = reflect(-V, N);
    col += vec3(0.898, 0.8824, 0.8392) * pow(max(dot(R, L), 0.0), 28.0) * 0.45;
    // A fine glowing line on every facet edge.
    float e = min(min(vBary.x, vBary.y), vBary.z);
    float wire = 1.0 - smoothstep(0.0, fwidth(e) * 1.4, e);
    col += uRim * wire * uWire;
    if (vMark > 1.5) {
      col = uGlow * uGlowAmt * (1.1 + 0.35 * sin(uTime * 2.2 + vLocal.x * 9.0));
    }
    gl_FragColor = vec4(col, uFade);
  }
`;

export interface CreatureLook {
  dark: V3;
  light: V3;
  rim: V3;
  glow?: V3;
  wire?: number;
  swim?: { amp: number; freq: number; k: number; headX: number; tailX: number; axis?: [number, number]; flap?: number };
}

export function creatureMaterial(look: CreatureLook): ShaderMaterial {
  const sw = look.swim ?? { amp: 0, freq: 0, k: 0, headX: 1, tailX: 0 };
  return new ShaderMaterial({
    vertexShader: CREATURE_VERT,
    fragmentShader: CREATURE_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uFade: { value: 1 },
      uWire: { value: look.wire ?? 0.35 },
      uGlowAmt: { value: 1 },
      uPhase: { value: 0 },
      uDark: { value: new Vector3(...look.dark) },
      uLightCol: { value: new Vector3(...look.light) },
      uRim: { value: new Vector3(...look.rim) },
      uGlow: { value: new Vector3(...(look.glow ?? [0, 0.9608, 1])) },
      uLightDir: { value: new Vector3(0.3, 1, 0.4) },
      uSwimAmp: { value: sw.amp },
      uSwimFreq: { value: sw.freq },
      uSwimK: { value: sw.k },
      uHeadX: { value: sw.headX },
      uTailX: { value: sw.tailX },
      uSwimAxis: { value: { x: sw.axis?.[0] ?? 1, y: sw.axis?.[1] ?? 0 } },
      uFlap: { value: sw.flap ?? 0 },
    },
    side: DoubleSide,
    transparent: true,
  });
}

// Palette shortcuts (Dec 4 palette plus the retained neutrals), linear-ish.
export const C = {
  obsidian: [0.0314, 0.0431, 0.0353] as V3,
  emerald: [0.0, 0.851, 0.5647] as V3,
  cyan: [0.0, 0.9608, 1.0] as V3,
  teal: [0.0, 1.0, 0.8118] as V3,
  blue: [0.2549, 0.4118, 1.0] as V3,
  ultraviolet: [0.5922, 0.2784, 1.0] as V3,
  orchid: [0.9529, 0.302, 1.0] as V3,
  lime: [0.7686, 1.0, 0.2118] as V3,
  ivory: [0.898, 0.8824, 0.8392] as V3,
  gold: [0.702, 0.6039, 0.4392] as V3,
  oxblood: [0.3961, 0.1686, 0.2078] as V3,
  scale(c: V3, k: number): V3 {
    return [c[0] * k, c[1] * k, c[2] * k];
  },
  mix(a: V3, b: V3, t: number): V3 {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  },
};
