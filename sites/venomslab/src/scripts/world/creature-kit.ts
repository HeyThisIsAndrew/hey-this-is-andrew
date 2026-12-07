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
    const posArr = new Float32Array(this.pos);
    g.setAttribute('position', new BufferAttribute(posArr, 3));
    g.setAttribute('aBary', new BufferAttribute(new Float32Array(this.bary), 3));
    g.setAttribute('aMark', new BufferAttribute(new Float32Array(this.mark), 1));
    g.setAttribute('aPart', new BufferAttribute(new Float32Array(this.part), 1));

    // Accumulate smooth vertex normals per quantized spatial position across unshared triangles.
    const smooth = new Map<string, [number, number, number]>();
    const vCount = posArr.length / 3;
    const faceN = new Float32Array(posArr.length);
    for (let i = 0; i < vCount; i += 3) {
      const i0 = i * 3;
      const i1 = i0 + 3;
      const i2 = i0 + 6;
      const ax = posArr[i0], ay = posArr[i0 + 1], az = posArr[i0 + 2];
      const e1x = posArr[i1] - ax, e1y = posArr[i1 + 1] - ay, e1z = posArr[i1 + 2] - az;
      const e2x = posArr[i2] - ax, e2y = posArr[i2 + 1] - ay, e2z = posArr[i2 + 2] - az;
      const nx = e1y * e2z - e1z * e2y;
      const ny = e1z * e2x - e1x * e2z;
      const nz = e1x * e2y - e1y * e2x;
      for (const k of [i0, i1, i2]) {
        faceN[k] = nx;
        faceN[k + 1] = ny;
        faceN[k + 2] = nz;
        const key = `${Math.round(posArr[k] * 2000)}:${Math.round(posArr[k + 1] * 2000)}:${Math.round(posArr[k + 2] * 2000)}`;
        const acc = smooth.get(key);
        if (acc) {
          acc[0] += nx;
          acc[1] += ny;
          acc[2] += nz;
        } else {
          smooth.set(key, [nx, ny, nz]);
        }
      }
    }
    const nrm = new Float32Array(posArr.length);
    for (let i = 0; i < vCount; i += 1) {
      const k = i * 3;
      const key = `${Math.round(posArr[k] * 2000)}:${Math.round(posArr[k + 1] * 2000)}:${Math.round(posArr[k + 2] * 2000)}`;
      const acc = smooth.get(key) ?? [faceN[k], faceN[k + 1], faceN[k + 2]];
      const len = Math.hypot(acc[0], acc[1], acc[2]) || 1;
      nrm[k] = acc[0] / len;
      nrm[k + 1] = acc[1] / len;
      nrm[k + 2] = acc[2] / len;
    }
    g.setAttribute('normal', new BufferAttribute(nrm, 3));
    g.computeBoundingSphere();
    return g;
  }
}

// ── Shared creature shader ───────────────────────────────────────────────────
// Markings: aMark 0 = dark, 1 = light, ≥2 = emissive (eyes, gills, photophores).
// Smooth interpolated vertex normals give sculptural translucent surfaces without faceted noise.
export const CREATURE_VERT = /* glsl */ `
  attribute vec3 aBary;
  attribute float aMark;
  attribute float aPart;
  uniform float uTime, uSwimAmp, uSwimFreq, uSwimK, uHeadX, uTailX, uFlap, uPhase;
  uniform vec2 uSwimAxis;
  varying vec3 vWorld, vBary, vLocal, vN;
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
    vN = normalize(normalMatrix * normal);
    vec4 w4 = modelMatrix * vec4(p, 1.0);
    vWorld = w4.xyz;
    gl_Position = projectionMatrix * viewMatrix * w4;
  }
`;
export const CREATURE_FRAG = /* glsl */ `
  uniform float uTime, uFade, uWire, uGlowAmt;
  uniform vec3 uDark, uLightCol, uRim, uGlow, uLightDir;
  varying vec3 vWorld, vBary, vLocal, vN;
  varying float vMark;
  void main() {
    vec3 N = normalize(vN);
    vec3 V = normalize(cameraPosition - vWorld);
    if (!gl_FrontFacing) N = -N;
    float ndv = max(dot(N, V), 0.0);
    float fres = pow(1.0 - ndv, 2.4);
    vec3 L = normalize(uLightDir);
    float diff = max(dot(N, L), 0.0);
    float wrapDiff = max(0.0, (dot(N, L) + 0.35) / 1.35);
    float m = clamp(vMark, 0.0, 1.0);
    vec3 base = mix(uDark, uLightCol, m);
    vec3 col = base * (0.08 + 0.58 * diff + 0.24 * wrapDiff);
    // Translucent subsurface scatter + crisp studio Fresnel rim
    col += uRim * fres * 0.85;
    vec3 R = reflect(-V, N);
    col += vec3(0.898, 0.8824, 0.8392) * pow(max(dot(R, L), 0.0), 42.0) * 0.58;
    // Optional hairline structural wireframe (0 disables polygon facets completely)
    if (uWire > 0.001) {
      float e = min(min(vBary.x, vBary.y), vBary.z);
      float wire = 1.0 - smoothstep(0.0, fwidth(e) * 1.2, e);
      col += uRim * wire * uWire;
    }
    if (vMark > 1.5) {
      float pulse = 0.85 + 0.35 * sin(uTime * 2.4 + vLocal.x * 11.0 + vLocal.z * 7.0);
      col = uGlow * uGlowAmt * pulse + uRim * fres * 0.4;
    }
    float alpha = clamp(mix(0.68 + 0.28 * fres, 1.0, step(1.5, vMark)), 0.0, 1.0) * uFade;
    gl_FragColor = vec4(col, alpha);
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
      uWire: { value: look.wire ?? 0.0 },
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
