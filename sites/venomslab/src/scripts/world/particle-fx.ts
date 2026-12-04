// ════════════════════════════════════════════════════════════════════════
// PARTICLE FX POOL (Fix Pass v2 §4 "everywhere").
// One pooled Points system for the transient particle work:
//  - every morph sheds particles that drift out, then condense back;
//  - moving hologram cards trail particles;
//  - view changes dissolve cards into particles and reform them;
//  - a dense, slowly circulating cloud at the base of the spine.
// Custom ShaderMaterial, additive, palette colours only.
// ════════════════════════════════════════════════════════════════════════

import {
  BufferAttribute,
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  MathUtils,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three';
import { PALETTE } from './sculptures.ts';

type Disposables = { dispose: () => void }[];
type RGB = readonly [number, number, number] | number[];

const VERT = /* glsl */ `
  attribute vec3 aColor;
  attribute float aAlpha;
  attribute float aSize;
  uniform float uPixels;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(uPixels * aSize / max(0.3, -mv.z), 1.5, 96.0);
    vColor = aColor;
    vAlpha = aAlpha * (1.0 - smoothstep(14.0, 26.0, -mv.z));
  }
`;
const FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  // Neon mote: a hot, nearly white core inside a saturated translucent
  // glow, with a faint rim so each particle reads as a little lit sphere.
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = dot(c, c);
    if (d > 0.25) discard;
    float core = exp(-d * 90.0);
    float glow = exp(-d * 11.0) * 0.55;
    float rim = smoothstep(0.17, 0.22, d) * (1.0 - smoothstep(0.22, 0.25, d)) * 0.35;
    vec3 neon = vColor * (glow + rim) * 1.35 + mix(vColor, vec3(1.0), 0.6) * core;
    gl_FragColor = vec4(neon * vAlpha, 1.0);
  }
`;

export interface EmitOptions {
  count: number;
  /** Spawn radius around the origin point. */
  radius?: number;
  /** Outward speed. */
  speed?: number;
  /** 0: drift away and fade. 1: drift out, then condense back to the origin. */
  condense?: number;
  life?: number;
  size?: number;
  colors?: RGB[];
  /** Extra velocity added to every particle. */
  drift?: Vector3;
  /** Downward acceleration (for splash crowns). */
  gravity?: number;
  /** Bias the burst toward this direction (unit vector), 0..1 strength via its length. */
  aim?: Vector3;
}

export interface ParticleFx {
  root: Group;
  emit(origin: Vector3, opts: EmitOptions): void;
  update(dt: number, time: number, camY: number, pixels: number): void;
}

const DEFAULT_COLORS: RGB[] = [PALETTE.biolum, PALETTE.cyan, PALETTE.ultraviolet, PALETTE.orchid, PALETTE.coral, PALETTE.gold];

export function createParticleFx(isMobile: boolean, disposables: Disposables): ParticleFx {
  const root = new Group();
  root.name = 'particle-fx';
  const N = isMobile ? 2800 : 7600;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const alpha = new Float32Array(N);
  const size = new Float32Array(N);
  const vel = new Float32Array(N * 3);
  const home = new Float32Array(N * 3);
  const life = new Float32Array(N);
  const maxLife = new Float32Array(N);
  const condense = new Float32Array(N);
  const baseSize = new Float32Array(N);
  const grav = new Float32Array(N);
  for (let i = 0; i < N; i += 1) pos[i * 3 + 1] = -9999;

  const geo = new BufferGeometry();
  const posAttr = new BufferAttribute(pos, 3);
  const colAttr = new BufferAttribute(col, 3);
  const alphaAttr = new BufferAttribute(alpha, 1);
  const sizeAttr = new BufferAttribute(size, 1);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('aColor', colAttr);
  geo.setAttribute('aAlpha', alphaAttr);
  geo.setAttribute('aSize', sizeAttr);
  const mat = new ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uPixels: { value: 900 } },
  });
  const points = new Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 5;
  root.add(points);
  disposables.push(geo, mat);

  let cursor = 0;
  const emit = (origin: Vector3, o: EmitOptions) => {
    const count = Math.round(o.count * (isMobile ? 0.45 : 1));
    const colors = o.colors ?? DEFAULT_COLORS;
    for (let n = 0; n < count; n += 1) {
      const i = cursor;
      cursor = (cursor + 1) % N;
      const r = (o.radius ?? 0.5) * Math.cbrt(Math.random());
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const dx = Math.sin(ph) * Math.cos(th);
      const dy = Math.cos(ph);
      const dz = Math.sin(ph) * Math.sin(th);
      pos[i * 3] = origin.x + dx * r;
      pos[i * 3 + 1] = origin.y + dy * r;
      pos[i * 3 + 2] = origin.z + dz * r;
      home[i * 3] = pos[i * 3];
      home[i * 3 + 1] = pos[i * 3 + 1];
      home[i * 3 + 2] = pos[i * 3 + 2];
      const sp = (o.speed ?? 0.8) * (0.4 + Math.random() * 0.9);
      let vx = dx, vy = dy, vz = dz;
      if (o.aim) {
        vx += o.aim.x; vy += o.aim.y; vz += o.aim.z;
        const l = Math.hypot(vx, vy, vz) || 1;
        vx /= l; vy /= l; vz /= l;
      }
      vel[i * 3] = vx * sp + (o.drift?.x ?? 0);
      vel[i * 3 + 1] = vy * sp + (o.drift?.y ?? 0);
      vel[i * 3 + 2] = vz * sp + (o.drift?.z ?? 0);
      grav[i] = o.gravity ?? 0;
      const c = colors[Math.floor(Math.random() * colors.length)];
      col[i * 3] = c[0];
      col[i * 3 + 1] = c[1];
      col[i * 3 + 2] = c[2];
      maxLife[i] = (o.life ?? 1.6) * (0.7 + Math.random() * 0.6);
      life[i] = maxLife[i];
      condense[i] = o.condense ?? 0;
      baseSize[i] = (o.size ?? 0.035) * (0.5 + Math.random());
    }
    colAttr.needsUpdate = true;
  };

  let active = false;
  return {
    root,
    emit(origin, opts) {
      emit(origin, opts);
      active = true;
    },
    update(dt, time, camY, pixels) {
      mat.uniforms.uPixels.value = pixels;
      if (!active) return;
      let any = false;
      const step = Math.min(dt, 0.05);
      for (let i = 0; i < N; i += 1) {
        if (life[i] <= 0) continue;
        any = true;
        life[i] -= step;
        const k = i * 3;
        const age = 1 - Math.max(0, life[i]) / maxLife[i];
        // Out, then (for condensing bursts) drawn back to where they came from.
        const pull = condense[i] * MathUtils.smoothstep(age, 0.35, 1) * 4.5;
        vel[k] += (home[k] - pos[k]) * pull * step;
        vel[k + 1] += (home[k + 1] - pos[k + 1]) * pull * step;
        vel[k + 2] += (home[k + 2] - pos[k + 2]) * pull * step;
        vel[k + 1] -= grav[i] * step;
        const damp = 1 - step * ((grav[i] > 0 ? 0.35 : 0.9) + condense[i] * 1.5);
        vel[k] *= damp;
        vel[k + 1] *= damp;
        vel[k + 2] *= damp;
        // A little curl so trails wander rather than fly straight.
        vel[k] += Math.sin(time * 1.3 + i) * 0.04 * step;
        vel[k + 2] += Math.cos(time * 1.1 + i * 0.7) * 0.04 * step;
        pos[k] += vel[k] * step;
        pos[k + 1] += vel[k + 1] * step;
        pos[k + 2] += vel[k + 2] * step;
        alpha[i] = MathUtils.smoothstep(age, 0, 0.12) * (1 - MathUtils.smoothstep(age, 0.65, 1)) * 0.9;
        size[i] = baseSize[i] * (1 - 0.4 * age);
        if (life[i] <= 0) {
          alpha[i] = 0;
          pos[k + 1] = -9999;
        }
      }
      posAttr.needsUpdate = true;
      alphaAttr.needsUpdate = true;
      sizeAttr.needsUpdate = true;
      active = any;
      root.visible = any && camY > -130;
    },
  };
}
