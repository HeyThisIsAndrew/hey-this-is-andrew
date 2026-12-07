// ════════════════════════════════════════════════════════════════════════
// STATE 06 → 07 · THE WATER CROSSING
//
// The camera passes through the surface at WATER_Y. This module owns the
// moment itself: a burst of real-looking bubbles when the camera goes under,
// splash droplets when it breaks back out, marine snow drifting below the
// surface, and the screen-space water line the post pass uses for the
// meniscus, refraction wobble and underwater tint.
//
// Rules: custom ShaderMaterials only, every resource in `disposables`,
// palette colours only, nothing flashes full-screen.
// ════════════════════════════════════════════════════════════════════════

import {
  BufferAttribute,
  AdditiveBlending,
  NormalBlending,
  DoubleSide,
  Mesh,
  RingGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  MathUtils,
  PerspectiveCamera,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three';
import { GLSL_BUBBLE_SPRITE, WATER_Y } from './botanical-oceanic.ts';

type Disposables = { dispose: () => void }[];

const RING_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec2 vLocal;
  void main() {
    vUv = uv;
    vLocal = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const RING_FRAG = /* glsl */ `
  // Impact shockwave on the surface: an expanding foam ring with a cyan core.
  uniform float uRadius, uAlpha, uTime;
  varying vec2 vLocal;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    float r = length(vLocal);
    float a = atan(vLocal.y, vLocal.x);
    float w = 0.16 + 0.1 * uRadius / 6.0;
    float front = exp(-pow((r - uRadius) / w, 2.0));
    float trail = exp(-pow((r - uRadius * 0.72) / (w * 1.8), 2.0)) * 0.35;
    float foam = 0.55 + 0.45 * hash(floor(vec2(a * 40.0, r * 18.0)) + floor(uTime * 6.0));
    vec3 ivory = vec3(0.898, 0.882, 0.839);
    vec3 cyan = vec3(0.0, 0.9608, 1.0);
    vec3 col = mix(cyan, ivory, foam * 0.6) * (front * foam + trail);
    gl_FragColor = vec4(col * uAlpha * 0.55, 1.0);
  }
`;

const BURST_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute float aSeed;
  uniform float uPixels;
  varying float vAlpha;
  varying float vSeed;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vAlpha = aAlpha;
    vSeed = aSeed;
    gl_PointSize = clamp(uPixels * aSize / max(0.4, -mv.z), 1.0, 140.0);
    gl_Position = projectionMatrix * mv;
  }
`;
const BURST_FRAG = /* glsl */ `
  varying float vAlpha;
  varying float vSeed;
  uniform float uTime;
  ${GLSL_BUBBLE_SPRITE}
  void main() {
    float a;
    vec3 col = bubbleSprite(gl_PointCoord, vSeed, uTime, a);
    if (a * vAlpha < 0.004) discard;
    gl_FragColor = vec4(col * vAlpha * 1.7, a * vAlpha);
  }
`;

const DROP_FRAG = /* glsl */ `
  varying float vAlpha;
  varying float vSeed;
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p * vec2(1.0, 0.7));
    float a = smoothstep(0.5, 0.1, d);
    vec3 col = mix(vec3(0.0, 0.9608, 1.0), vec3(0.898, 0.882, 0.839), smoothstep(0.25, 0.0, length(p - vec2(-0.1, 0.12))));
    gl_FragColor = vec4(col * a * vAlpha, 1.0);
  }
`;

const SNOW_VERT = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uTime;
  uniform float uPixels;
  uniform float uCamY;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    // Marine snow sinks slowly and drifts in the current.
    float H = 22.0;
    float y = mod(p.y - uTime * (0.08 + 0.12 * aSeed.x), H);
    p.y = ${WATER_Y.toFixed(2)} - 0.3 - y;
    p.x += sin(uTime * 0.3 + aSeed.y * 6.28) * 0.3;
    p.z += cos(uTime * 0.25 + aSeed.z * 6.28) * 0.25;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float dist = max(0.5, -mv.z);
    vAlpha = (0.25 + 0.5 * aSeed.w) * smoothstep(0.0, 1.5, y) * smoothstep(1.2, 3.0, dist) * (1.0 - smoothstep(14.0, 26.0, dist));
    gl_PointSize = clamp(uPixels * (0.004 + 0.008 * aSeed.w) / dist, 1.0, 5.0);
    gl_Position = projectionMatrix * mv;
  }
`;
const SNOW_FRAG = /* glsl */ `
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(mix(vec3(0.898, 0.882, 0.839), vec3(0.0, 0.9608, 1.0), 0.35) * a * vAlpha, 1.0);
  }
`;

export interface WaterPostState {
  /** 1 when the camera is at the surface (meniscus visible), 0 away from it. */
  near: number;
  /** 0 above water, 1 fully submerged. */
  under: number;
  /** Screen-space v (0 bottom, 1 top) of the water line. */
  line: number;
  /** Caustic flash after an impact (0..1, decays). */
  flash: number;
  /** 0 at the surface, 1 deep below it (drives colour absorption). */
  depth: number;
  /** Droplets left on the lens after breaking out (0..1, decays). */
  drops: number;
  /** Venom bloom shockwave across the screen: 0..1 progress, -1 idle. */
  shock: number;
  /** Screen-space centre of the shockwave (0..1). */
  shockX: number;
  shockY: number;
}

export type WaterEmitter = (origin: Vector3, opts: { count: number; radius?: number; speed?: number; life?: number; size?: number; colors?: (readonly [number, number, number] | number[])[]; drift?: Vector3; gravity?: number; aim?: Vector3 }) => void;

export interface WaterCrossing {
  root: Group;
  update(dt: number, time: number, camera: PerspectiveCamera, pixels: number): WaterPostState;
  /** Particle FX hook: motes released with the entry bubble stream. */
  setEmitter(fn: WaterEmitter | null): void;
}

export function createWaterCrossing(isMobile: boolean, disposables: Disposables): WaterCrossing {
  const root = new Group();
  root.name = 'water-crossing';

  // ── Bubble burst (CPU-simulated, pooled) ───────────────────────────────
  const N = isMobile ? 220 : 520;
  const bPos = new Float32Array(N * 3).fill(0);
  const bSize = new Float32Array(N);
  const bAlpha = new Float32Array(N);
  const bSeed = new Float32Array(N);
  const bVel = new Float32Array(N * 3);
  const bPhase = new Float32Array(N);
  const bLife = new Float32Array(N);
  const bMax = new Float32Array(N);
  for (let i = 0; i < N; i += 1) {
    bSeed[i] = Math.random();
    bPos[i * 3 + 1] = -9999;
  }
  const bGeo = new BufferGeometry();
  bGeo.setAttribute('position', new BufferAttribute(bPos, 3));
  bGeo.setAttribute('aSize', new BufferAttribute(bSize, 1));
  bGeo.setAttribute('aAlpha', new BufferAttribute(bAlpha, 1));
  bGeo.setAttribute('aSeed', new BufferAttribute(bSeed, 1));
  const bMat = new ShaderMaterial({
    vertexShader: BURST_VERT,
    fragmentShader: BURST_FRAG,
    transparent: true,
    depthWrite: false,
    blending: NormalBlending,
    premultipliedAlpha: true,
    uniforms: { uPixels: { value: 900 }, uTime: { value: 0 } },
  });
  const burst = new Points(bGeo, bMat);
  burst.frustumCulled = false;
  burst.renderOrder = 6;
  root.add(burst);
  disposables.push(bGeo, bMat);

  // ── Splash droplets (when breaking back out) ───────────────────────────
  const D = isMobile ? 40 : 90;
  const dPos = new Float32Array(D * 3);
  const dSize = new Float32Array(D);
  const dAlpha = new Float32Array(D);
  const dSeed = new Float32Array(D);
  const dVel = new Float32Array(D * 3);
  const dLife = new Float32Array(D);
  for (let i = 0; i < D; i += 1) dPos[i * 3 + 1] = -9999;
  const dGeo = new BufferGeometry();
  dGeo.setAttribute('position', new BufferAttribute(dPos, 3));
  dGeo.setAttribute('aSize', new BufferAttribute(dSize, 1));
  dGeo.setAttribute('aAlpha', new BufferAttribute(dAlpha, 1));
  dGeo.setAttribute('aSeed', new BufferAttribute(dSeed, 1));
  const dMat = new ShaderMaterial({
    vertexShader: BURST_VERT,
    fragmentShader: DROP_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uPixels: { value: 900 } },
  });
  const drops = new Points(dGeo, dMat);
  drops.frustumCulled = false;
  root.add(drops);
  disposables.push(dGeo, dMat);

  // ── Marine snow under the surface ──────────────────────────────────────
  const S = isMobile ? 380 : 900;
  const sPos = new Float32Array(S * 3);
  const sSeed = new Float32Array(S * 4);
  for (let i = 0; i < S; i += 1) {
    const z = 4 - Math.random() * 18;
    const spread = isMobile ? 3 + (8 - z) * 0.35 : 7 + (8 - z) * 0.6;
    sPos.set([(Math.random() - 0.5) * 2 * spread + 1, Math.random() * 22, z], i * 3);
    sSeed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
  }
  const sGeo = new BufferGeometry();
  sGeo.setAttribute('position', new Float32BufferAttribute(sPos, 3));
  sGeo.setAttribute('aSeed', new Float32BufferAttribute(sSeed, 4));
  const sMat = new ShaderMaterial({
    vertexShader: SNOW_VERT,
    fragmentShader: SNOW_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPixels: { value: 900 }, uCamY: { value: 0 } },
  });
  const snow = new Points(sGeo, sMat);
  snow.frustumCulled = false;
  root.add(snow);
  disposables.push(sGeo, sMat);

  const spawnBubbles = (cam: Vector3, count: number, strength: number) => {
    let made = 0;
    for (let i = 0; i < N && made < count; i += 1) {
      if (bLife[i] > 0) continue;
      made += 1;
      const z = cam.z - 1.2 - Math.pow(Math.random(), 0.7) * 7;
      const spread = 0.6 + (cam.z - z) * 0.45;
      bPos[i * 3] = cam.x + (Math.random() - 0.5) * 2 * spread;
      bPos[i * 3 + 1] = Math.min(WATER_Y - 0.15, cam.y - 0.4 - Math.random() * 3.2);
      bPos[i * 3 + 2] = z;
      bVel[i * 3] = (Math.random() - 0.5) * 0.5;
      bVel[i * 3 + 1] = (0.7 + Math.random() * 1.9) * strength;
      bVel[i * 3 + 2] = (Math.random() - 0.5) * 0.3;
      const big = Math.random();
      bSize[i] = 0.03 + big * big * 0.17;
      bPhase[i] = Math.random() * Math.PI * 2;
      bMax[i] = 1.8 + Math.random() * 2.4;
      bLife[i] = bMax[i];
    }
  };
  // Entry stream: bubbles released from just below the bottom edge of the
  // frame, rising up through the picture as the camera goes under.
  const ndc = new Vector3();
  const spawnFromBottom = (camera: PerspectiveCamera, count: number) => {
    let made = 0;
    for (let i = 0; i < N && made < count; i += 1) {
      if (bLife[i] > 0) continue;
      made += 1;
      const d = 1.2 + Math.pow(Math.random(), 1.4) * 6.0;
      ndc.set(Math.random() * 2.2 - 1.1, -1.12 - Math.random() * 0.15, 0.5).unproject(camera).sub(camera.position).normalize();
      const x = camera.position.x + ndc.x * d;
      const y = Math.min(WATER_Y - 0.2, camera.position.y + ndc.y * d);
      const z = camera.position.z + ndc.z * d;
      bPos[i * 3] = x;
      bPos[i * 3 + 1] = y;
      bPos[i * 3 + 2] = z;
      bVel[i * 3] = (Math.random() - 0.5) * 0.35;
      bVel[i * 3 + 1] = 1.1 + Math.random() * 1.9;
      bVel[i * 3 + 2] = (Math.random() - 0.5) * 0.25;
      const big = Math.random();
      bSize[i] = 0.028 + big * big * big * 0.22;
      bPhase[i] = Math.random() * Math.PI * 2;
      bMax[i] = 2.2 + Math.random() * 2.4;
      bLife[i] = bMax[i];
      if (emitter && Math.random() < 0.35) {
        moteAt.set(x, y, z);
        emitter(moteAt, { count: 8, radius: 0.3, speed: 0.4, life: 2.4, size: 0.07, colors: MOTE_COLORS, drift: moteDrift });
      }
    }
  };
  let emitter: WaterEmitter | null = null;
  // Entry blast: a thick multicolour burst thrown across the whole frame
  // the moment the camera breaks the surface.
  const BLAST_COLORS = [
    [0.0, 0.851, 0.5647], [0.0, 0.9608, 1.0], [0.5922, 0.2784, 1.0],
    [0.9529, 0.302, 1.0], [0.9529, 0.302, 1.0], [0.702, 0.6039, 0.4392], [0.898, 0.882, 0.839],
  ];
  const blastAt = new Vector3();
  const blastDrift = new Vector3(0, 0.6, 0);
  const aimV = new Vector3();
  // VENOM BLOOM, part 1 (just above the surface): a neon crown erupts from
  // the impact point, arcs up and falls back, and a ring races outward.
  const crown = (camera: PerspectiveCamera) => {
    if (!emitter) return;
    const cx = camera.position.x, cz = camera.position.z - 3.2;
    const spokes = isMobile ? 18 : 30;
    for (let k = 0; k < spokes; k += 1) {
      const a = (k / spokes) * Math.PI * 2 + Math.random() * 0.2;
      const r = 0.5 + Math.random() * 0.9;
      blastAt.set(cx + Math.cos(a) * r, WATER_Y + 0.05, cz + Math.sin(a) * r);
      aimV.set(Math.cos(a) * 0.55, 1.7 + Math.random() * 0.8, Math.sin(a) * 0.55);
      emitter(blastAt, { count: isMobile ? 26 : 34, radius: 0.12, speed: 4.4 + Math.random() * 2.2, life: 1.9, size: 0.11, colors: BLAST_COLORS, gravity: 6.5, aim: aimV });
    }
    // Central column.
    blastAt.set(cx, WATER_Y + 0.05, cz);
    aimV.set(0, 3.2, 0);
    emitter(blastAt, { count: isMobile ? 120 : 260, radius: 0.25, speed: 6.5, life: 1.6, size: 0.1, colors: BLAST_COLORS, gravity: 7.5, aim: aimV });
    ring.position.x = cx;
    ring.position.z = cz;
    ringAge = 0;
  };
  // VENOM BLOOM, part 2 (breaking through): a dense neon burst blooms from
  // the impact and flies straight past the lens, colour fills the frame,
  // and a shockwave ring ripples across the screen.
  const blast = (camera: PerspectiveCamera) => {
    shockAge = 0;
    shockAt.set(camera.position.x, WATER_Y - 0.4, camera.position.z - 3.2).project(camera);
    state.shockX = 0.5 + 0.5 * MathUtils.clamp(shockAt.x, -1, 1);
    state.shockY = 0.5 + 0.5 * MathUtils.clamp(shockAt.y, -1, 1);
    if (!emitter) return;
    const bursts = isMobile ? 9 : 16;
    for (let b = 0; b < bursts; b += 1) {
      const d = 2.0 + Math.random() * 5.0;
      ndc.set(Math.random() * 2 - 1, Math.random() * 1.8 - 0.9, 0.5).unproject(camera).sub(camera.position).normalize();
      blastAt.copy(camera.position).addScaledVector(ndc, d);
      blastAt.y = Math.min(blastAt.y, WATER_Y - 0.1);
      emitter(blastAt, { count: isMobile ? 120 : 170, radius: 0.6, speed: 2.8, life: 2.8, size: 0.1, colors: BLAST_COLORS, drift: blastDrift });
    }
    // The bloom: from the impact, aimed at the camera so it streams past the lens.
    blastAt.set(camera.position.x, WATER_Y - 0.3, camera.position.z - 3.2);
    aimV.set(0, -0.2, 1.6);
    emitter(blastAt, { count: isMobile ? 240 : 480, radius: 0.4, speed: 5.0, life: 2.0, size: 0.1, colors: BLAST_COLORS, aim: aimV });
    emitter(blastAt, { count: isMobile ? 160 : 360, radius: 0.5, speed: 3.6, life: 2.6, size: 0.08, colors: BLAST_COLORS, drift: blastDrift });
  };
  const moteAt = new Vector3();
  const moteDrift = new Vector3(0, 0.9, 0);
  const MOTE_COLORS = [[0.0, 0.9608, 1.0], [0.898, 0.882, 0.839], [0.0, 0.851, 0.5647], [0.5922, 0.2784, 1.0]];
  let streamAcc = 0;
  const spawnDrops = (cam: Vector3) => {
    for (let i = 0; i < D; i += 1) {
      const z = cam.z - 1.5 - Math.random() * 5;
      dPos[i * 3] = cam.x + (Math.random() - 0.5) * (2 + (cam.z - z) * 0.9);
      dPos[i * 3 + 1] = WATER_Y + 0.05;
      dPos[i * 3 + 2] = z;
      dVel[i * 3] = (Math.random() - 0.5) * 0.8;
      dVel[i * 3 + 1] = 1.2 + Math.random() * 2.6;
      dVel[i * 3 + 2] = (Math.random() - 0.5) * 0.6;
      dSize[i] = 0.006 + Math.random() * 0.012;
      dSeed[i] = Math.random();
      dLife[i] = 1;
    }
  };

  // Surface shockwave ring.
  const ringGeo = new RingGeometry(0.01, 8, 96, 1);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new ShaderMaterial({
    vertexShader: RING_VERT,
    fragmentShader: RING_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    uniforms: { uRadius: { value: 0 }, uAlpha: { value: 0 }, uTime: { value: 0 } },
  });
  // RingGeometry is built in XY; after rotateX the local XY in the shader is (x, -z).
  const ring = new Mesh(ringGeo, ringMat);
  ring.position.y = WATER_Y + 0.02;
  ring.visible = false;
  root.add(ring);
  disposables.push(ringGeo, ringMat);
  let ringAge = -1;
  let flash = 0;
  const impact = (cam: Vector3) => {
    ring.position.x = cam.x;
    ring.position.z = cam.z - 2.6;
    ringAge = 0;
    flash = 1;
  };
  const spawnFoam = (cam: Vector3) => {
    // Foam spray: low, radial droplets thrown outward from the impact point.
    let made = 0;
    for (let i = 0; i < D && made < D; i += 1) {
      if (dLife[i] > 0) continue;
      made += 1;
      const a = Math.random() * Math.PI * 2;
      const sp = 0.8 + Math.random() * 2.2;
      dPos[i * 3] = cam.x + Math.cos(a) * 0.3;
      dPos[i * 3 + 1] = WATER_Y + 0.03;
      dPos[i * 3 + 2] = cam.z - 2.6 + Math.sin(a) * 0.3;
      dVel[i * 3] = Math.cos(a) * sp;
      dVel[i * 3 + 1] = 0.6 + Math.random() * 1.4;
      dVel[i * 3 + 2] = Math.sin(a) * sp;
      dSize[i] = 0.005 + Math.random() * 0.01;
      dSeed[i] = Math.random();
      dLife[i] = 1;
    }
  };

  let prevY: number | null = null;
  const tmp = new Vector3();
  const state: WaterPostState = { near: 0, under: 0, line: 0.5, flash: 0, depth: 0, drops: 0, shock: -1, shockX: 0.5, shockY: 0.5 };
  let shockAge = -1;
  const shockAt = new Vector3();
  let lensDrops = 0;

  return {
    root,
    update(dt, time, camera, pixels) {
      const camY = camera.position.y;
      const active = camY < WATER_Y + 9 && camY > WATER_Y - 30;
      root.visible = active;
      if (prevY !== null && active) {
        if (prevY >= WATER_Y + 1.8 && camY < WATER_Y + 1.8) crown(camera);
        if (prevY >= WATER_Y && camY < WATER_Y) {
          spawnFoam(camera.position);
          spawnBubbles(camera.position, isMobile ? 120 : 280, 1);
          impact(camera.position);
          blast(camera);
        }
        if (prevY < WATER_Y && camY >= WATER_Y) {
          spawnDrops(camera.position);
          lensDrops = 1;
          spawnBubbles(camera.position, isMobile ? 40 : 90, 0.7);
          impact(camera.position);
        }
      }
      prevY = camY;

      // Entry stream: strongest right after the plunge, fading with depth.
      const depthBelow = WATER_Y - camY;
      if (active && depthBelow > -0.6 && depthBelow < 9) {
        const k = depthBelow < 0 ? 0.5 : 1 - MathUtils.smoothstep(depthBelow, 1.5, 9);
        streamAcc += dt * (isMobile ? 45 : 110) * k;
        const n = Math.floor(streamAcc);
        if (n > 0) {
          streamAcc -= n;
          spawnFromBottom(camera, n);
        }
      } else streamAcc = 0;

      // Bubbles rise in a spiral (wide zig-zag for big ones), wobble and pop at the surface.
      let anyB = false;
      for (let i = 0; i < N; i += 1) {
        if (bLife[i] <= 0) continue;
        anyB = true;
        bLife[i] -= dt;
        const k = i * 3;
        bPhase[i] += dt * (5.5 - bSize[i] * 14);
        const swirl = 0.25 + bSize[i] * 5;
        bPos[k] += (bVel[k] + Math.cos(bPhase[i]) * swirl) * dt;
        bPos[k + 1] += bVel[k + 1] * dt;
        bPos[k + 2] += (bVel[k + 2] + Math.sin(bPhase[i]) * swirl * 0.8) * dt;
        bVel[k + 1] = Math.min(bVel[k + 1] + dt * 0.6, 3.2);
        const age = 1 - bLife[i] / bMax[i];
        bAlpha[i] = MathUtils.smoothstep(age, 0, 0.08) * (1 - MathUtils.smoothstep(age, 0.7, 1));
        if (bPos[k + 1] > WATER_Y - 0.05 || bLife[i] <= 0) {
          bLife[i] = 0;
          bAlpha[i] = 0;
          bPos[k + 1] = -9999;
        }
      }
      if (anyB) {
        bGeo.attributes.position.needsUpdate = true;
        bGeo.attributes.aAlpha.needsUpdate = true;
        bGeo.attributes.aSize.needsUpdate = true;
      }
      let anyD = false;
      for (let i = 0; i < D; i += 1) {
        if (dLife[i] <= 0) continue;
        anyD = true;
        const k = i * 3;
        dVel[k + 1] -= 7.5 * dt;
        dPos[k] += dVel[k] * dt;
        dPos[k + 1] += dVel[k + 1] * dt;
        dPos[k + 2] += dVel[k + 2] * dt;
        dAlpha[i] = 0.9;
        if (dPos[k + 1] < WATER_Y) {
          dLife[i] = 0;
          dAlpha[i] = 0;
          dPos[k + 1] = -9999;
        }
      }
      if (anyD) {
        dGeo.attributes.position.needsUpdate = true;
        dGeo.attributes.aAlpha.needsUpdate = true;
        dGeo.attributes.aSize.needsUpdate = true;
        dGeo.attributes.aSeed.needsUpdate = true;
      }
      bMat.uniforms.uPixels.value = pixels;
      bMat.uniforms.uTime.value = time;
      dMat.uniforms.uPixels.value = pixels;
      sMat.uniforms.uPixels.value = pixels;
      sMat.uniforms.uTime.value = time;
      sMat.uniforms.uCamY.value = camY;

      if (ringAge >= 0) {
        ringAge += dt;
        const k = ringAge / 1.8;
        ring.visible = k < 1;
        ringMat.uniforms.uRadius.value = 0.2 + 6.5 * (1 - Math.pow(1 - Math.min(k, 1), 2.2));
        ringMat.uniforms.uAlpha.value = 1 - MathUtils.smoothstep(k, 0.35, 1);
        ringMat.uniforms.uTime.value = time;
        if (k >= 1) ringAge = -1;
      }
      flash = Math.max(0, flash - dt * 1.4);
      state.flash = flash;
      lensDrops = Math.max(0, lensDrops - dt * 0.28);
      state.drops = lensDrops;
      if (shockAge >= 0) {
        shockAge += dt;
        state.shock = shockAge / 1.5;
        if (state.shock >= 1) { shockAge = -1; state.shock = -1; }
      }
      // v4: past the deep sea the world opens into space; the water look fades.
      const space = 1 - MathUtils.smoothstep(camY, -99, -93);
      state.depth = MathUtils.clamp((WATER_Y - camY) / 18, 0, 1) * (1 - space);

      // Screen-space water line for the post pass.
      const dy = camY - WATER_Y;
      state.near = 1 - MathUtils.smoothstep(Math.abs(dy), 0.15, 1.6);
      state.under = MathUtils.smoothstep(-dy, -0.05, 0.35) * (1 - space);
      tmp.set(camera.position.x, WATER_Y, camera.position.z - 8).project(camera);
      state.line = MathUtils.clamp(0.5 + 0.5 * tmp.y, -0.5, 1.5);
      return state;
    },
    setEmitter(fn) {
      emitter = fn;
    },
  };
}
