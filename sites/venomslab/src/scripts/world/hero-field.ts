// ════════════════════════════════════════════════════════════════════════
// HERO PARTICLE FIELD (Fix Pass v2 §4). From the first frame:
//  - a dense multicolour field (emerald, cyan, ultraviolet, orchid, coral,
//    antique gold), densest round the V and its strands, drifting, twinkling,
//    with pointer parallax and a soft pull toward the pointer;
//  - the V halo: motes orbiting just outside the ring.
// The V itself is kept clear (particles ring the logo, never cover it), and
// scrolling down scatters the whole field outward.
// Custom ShaderMaterials only; additive, no depth write; culled by camera Y.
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
  Vector2,
  type Camera,
} from 'three';
import { PALETTE } from './sculptures.ts';

type Disposables = { dispose: () => void }[];

const COLORS = [
  PALETTE.biolum,
  PALETTE.cyan,
  PALETTE.ultraviolet,
  PALETTE.orchid,
  PALETTE.coral,
  PALETTE.gold,
  PALETTE.cyan,
  PALETTE.biolum,
];

const FIELD_VERT = /* glsl */ `
  attribute vec3 aColor;
  attribute vec4 aSeed; // x,y,z: random, w: layer depth (0 near .. 1 far)
  uniform float uTime, uPixels, uFade;
  uniform float uClear;     // radius kept clear round the V seal
  uniform float uScatter;   // 0 at rest, 1 fully scattered by the scroll
  uniform vec2 uPointer;    // -1..1
  uniform vec3 uAttract;    // world point the field leans toward
  uniform float uAttractAmt;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    float t = uTime;
    // Slow curl-like drift.
    p.x += 0.14 * sin(t * (0.16 + aSeed.x * 0.2) + aSeed.y * 6.28 + p.y * 0.8);
    p.y += 0.18 * sin(t * (0.12 + aSeed.y * 0.18) + aSeed.z * 6.28);
    p.z += 0.12 * cos(t * (0.14 + aSeed.z * 0.2) + aSeed.x * 6.28 + p.x * 0.6);
    // Pointer parallax by layer depth.
    p.xy += uPointer * (0.05 + 0.32 * aSeed.w);
    // Keep the logo clear: everything inside the seal is pushed out to a
    // ring around it (continuous, so the cloud still hugs the rim).
    vec2 q = p.xy;
    float r = length(q) + 1e-4;
    float edge = uClear / 0.6;
    if (r < edge) p.xy = q / r * (uClear + 0.4 * r);
    // Scroll scatter: the field bursts outward from the seal and swirls.
    float sc = uScatter * uScatter * (3.0 - 2.0 * uScatter);
    vec3 outDir = normalize(vec3(p.xy, p.z * 0.6 + 0.25));
    p += outDir * sc * (1.4 + 4.2 * aSeed.x);
    float sw = sc * (0.6 + aSeed.y) * 1.4;
    p.xy = mat2(cos(sw), -sin(sw), sin(sw), cos(sw)) * p.xy;
    p.y += sc * (aSeed.z - 0.6) * 2.0;
    // Soft attraction toward the pointer.
    vec3 toA = uAttract - p;
    float dA = length(toA);
    p += toA * uAttractAmt * 0.28 * exp(-dA * dA * 0.9);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float depth = max(0.2, -mv.z);
    gl_Position = projectionMatrix * mv;
    float size = 0.012 + 0.05 * aSeed.x * aSeed.x;
    gl_PointSize = clamp(uPixels * size / depth, 1.5, 34.0);
    float twinkle = 0.45 + 0.55 * pow(0.5 + 0.5 * sin(t * (0.8 + aSeed.y * 2.2) + aSeed.z * 40.0), 3.0);
    vColor = aColor;
    vAlpha = twinkle * uFade * (1.0 - smoothstep(9.0, 18.0, depth)) * smoothstep(0.25, 0.9, depth);
  }
`;

const FIELD_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    float core = exp(-d * d * 60.0);
    float glow = exp(-d * d * 12.0) * 0.45;
    float a = (core + glow) * vAlpha;
    if (a < 0.004) discard;
    gl_FragColor = vec4(vColor * a, 1.0);
  }
`;

export interface HeroField {
  root: Group;
  /** Halo motes, edge runners and the core point; attach to the rotating seal. */
  halo: Group;
  update(dt: number, time: number, morph: number, camera: Camera, ptrX: number, ptrY: number, interact: number, pixels: number): void;
}

export function createHeroField(isMobile: boolean, disposables: Disposables): HeroField {
  const root = new Group();
  root.name = 'hero-field';
  const halo = new Group();
  halo.name = 'v-halo';

  // ── Field ───────────────────────────────────────────────────────────────
  const N = isMobile ? 1500 : 4200;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const seed = new Float32Array(N * 4);
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
  for (let i = 0; i < N; i += 1) {
    const r = Math.random();
    let x: number;
    let y: number;
    let z: number;
    if (r < 0.42) {
      // Dense cloud hugging the V.
      const rad = 0.35 + Math.pow(Math.random(), 1.6) * 1.6;
      const a = Math.random() * Math.PI * 2;
      x = Math.cos(a) * rad;
      y = Math.sin(a) * rad * 0.9;
      z = gauss() * 0.7;
    } else if (r < 0.72) {
      // Two luminous strands spiralling down from the V into the axis.
      const s = Math.random();
      const strand = Math.random() < 0.5 ? 0 : Math.PI;
      const a = s * 9.0 + strand;
      const rad = 0.55 + s * 0.9;
      x = Math.cos(a) * rad + gauss() * 0.08;
      y = 0.2 - s * 6.0 + gauss() * 0.08;
      z = Math.sin(a) * rad * 0.8 - 0.4 + gauss() * 0.08;
    } else {
      // Wide depth field.
      x = gauss() * 5.5;
      y = 1.5 - Math.random() * 7.5;
      z = -0.5 - Math.random() * 7.0 + 2.5;
    }
    pos[i * 3] = x;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = z;
    const c = COLORS[Math.floor(Math.random() * COLORS.length)];
    col[i * 3] = c[0];
    col[i * 3 + 1] = c[1];
    col[i * 3 + 2] = c[2];
    seed[i * 4] = Math.random();
    seed[i * 4 + 1] = Math.random();
    seed[i * 4 + 2] = Math.random();
    seed[i * 4 + 3] = MathUtils.clamp((2 - z) / 8, 0, 1);
  }
  const fGeo = new BufferGeometry();
  fGeo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  fGeo.setAttribute('aColor', new Float32BufferAttribute(col, 3));
  fGeo.setAttribute('aSeed', new Float32BufferAttribute(seed, 4));
  const fMat = new ShaderMaterial({
    vertexShader: FIELD_VERT,
    fragmentShader: FIELD_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixels: { value: 900 },
      uFade: { value: 1 },
      uClear: { value: 0.8 },
      uScatter: { value: 0 },
      uPointer: { value: new Vector2() },
      uAttract: { value: new Vector3() },
      uAttractAmt: { value: 0 },
    },
  });
  const field = new Points(fGeo, fMat);
  field.frustumCulled = false;
  root.add(field);
  disposables.push(fGeo, fMat);

  // ── V halo (seal-local) ─────────────────────────────────────────────────
  const ORBIT = isMobile ? 90 : 180;
  // Orbit motes ring the seal outside its rim; nothing sits on the V itself.
  const HN = ORBIT;
  const hPos = new Float32Array(HN * 3);
  const hCol = new Float32Array(HN * 3);
  const hSeed = new Float32Array(HN * 4);
  const orbitParams: { a: number; r: number; speed: number; tilt: number }[] = [];
  for (let i = 0; i < ORBIT; i += 1) {
    orbitParams.push({ a: Math.random() * Math.PI * 2, r: 0.74 + Math.abs(gauss()) * 0.12, speed: 0.25 + Math.random() * 0.35, tilt: gauss() * 0.05 });
    const c = [PALETTE.biolum, PALETTE.cyan, PALETTE.ultraviolet, PALETTE.gold][i % 4];
    hCol.set(c, i * 3);
  }
  for (let i = 0; i < HN; i += 1) {
    hSeed[i * 4] = 0.35 + Math.random() * 0.5;
    hSeed[i * 4 + 1] = Math.random();
    hSeed[i * 4 + 2] = Math.random();
    hSeed[i * 4 + 3] = 0;
  }
  const hGeo = new BufferGeometry();
  const hPosAttr = new BufferAttribute(hPos, 3);
  hGeo.setAttribute('position', hPosAttr);
  hGeo.setAttribute('aColor', new Float32BufferAttribute(hCol, 3));
  hGeo.setAttribute('aSeed', new Float32BufferAttribute(hSeed, 4));
  const hMat = fMat.clone();
  hMat.uniforms.uAttractAmt = { value: 0 };
  const haloPts = new Points(hGeo, hMat);
  haloPts.frustumCulled = false;
  halo.add(haloPts);
  disposables.push(hGeo, hMat);

  const attract = new Vector3();

  return {
    root,
    halo,
    update(dt, time, morph, camera, ptrX, ptrY, interact, pixels) {
      const camY = camera.position.y;
      const fade = 1 - MathUtils.smoothstep(morph, 0.42, 0.75);
      const scatter = MathUtils.smoothstep(morph, 0.02, 0.5);
      const sealScale = halo.parent ? halo.parent.scale.x : 1;
      fMat.uniforms.uScatter.value = scatter;
      fMat.uniforms.uClear.value = 0.8 * sealScale;
      hMat.uniforms.uScatter.value = scatter;
      // The halo lives in seal space: its clear radius is the seal's own.
      hMat.uniforms.uClear.value = 0.66;
      root.visible = camY > -9 && fade > 0.001;
      halo.visible = fade > 0.001;
      if (!root.visible) return;
      fMat.uniforms.uTime.value = time;
      fMat.uniforms.uPixels.value = pixels;
      fMat.uniforms.uFade.value = fade;
      const px = (ptrX - 0.5) * 2 * interact;
      const py = (ptrY - 0.5) * 2 * interact;
      fMat.uniforms.uPointer.value.set(px, -py);
      // Pointer in world, on the plane through the V.
      attract.set(px, -py, 0.5).unproject(camera).sub(camera.position).normalize();
      const k = attract.z !== 0 ? (0 - camera.position.z) / attract.z : 0;
      attract.multiplyScalar(k).add(camera.position);
      fMat.uniforms.uAttract.value.copy(attract);
      fMat.uniforms.uAttractAmt.value = interact;

      hMat.uniforms.uTime.value = time;
      hMat.uniforms.uPixels.value = pixels * 1.25;
      hMat.uniforms.uFade.value = fade;
      for (let i = 0; i < ORBIT; i += 1) {
        const o = orbitParams[i];
        const a = o.a + time * o.speed;
        hPos[i * 3] = Math.cos(a) * o.r;
        hPos[i * 3 + 1] = Math.sin(a) * o.r;
        hPos[i * 3 + 2] = Math.sin(a * 2 + o.tilt * 20) * 0.05 + o.tilt;
      }
      hPosAttr.needsUpdate = true;
    },
  };
}

