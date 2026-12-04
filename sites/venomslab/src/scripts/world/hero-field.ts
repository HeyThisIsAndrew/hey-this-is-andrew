// ════════════════════════════════════════════════════════════════════════
// HERO PARTICLE FIELD (Fix Pass v2 §4). From the first frame:
//  - a dense multicolour field (emerald, cyan, ultraviolet, orchid, coral,
//    antique gold), densest round the V and its strands, drifting, twinkling,
//    with pointer parallax and a soft pull toward the pointer;
//  - the V halo: motes orbiting the ring, points running along the V's
//    edges, and one white point held inside the V.
// Custom ShaderMaterials only; additive, no depth write; culled by camera Y.
// ════════════════════════════════════════════════════════════════════════

import {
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

// The V outline (matches entrance.ts letter shape), seal-local.
const V_PATH: [number, number][] = [
  [-0.268, 0.239], [-0.163, 0.239], [0, -0.123], [0.165, 0.239],
  [0.265, 0.239], [0.04, -0.258], [-0.04, -0.258],
];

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
  const RUN = isMobile ? 36 : 64;
  const HN = ORBIT + RUN + 1;
  const hPos = new Float32Array(HN * 3);
  const hCol = new Float32Array(HN * 3);
  const hSeed = new Float32Array(HN * 4);
  const orbitParams: { a: number; r: number; speed: number; tilt: number }[] = [];
  for (let i = 0; i < ORBIT; i += 1) {
    orbitParams.push({ a: Math.random() * Math.PI * 2, r: 0.56 + gauss() * 0.035, speed: 0.25 + Math.random() * 0.35, tilt: gauss() * 0.05 });
    const c = [PALETTE.biolum, PALETTE.cyan, PALETTE.ultraviolet, PALETTE.gold][i % 4];
    hCol.set(c, i * 3);
  }
  const runParams: { t: number; speed: number }[] = [];
  for (let i = 0; i < RUN; i += 1) {
    runParams.push({ t: Math.random(), speed: 0.05 + Math.random() * 0.06 });
    hCol.set(i % 3 === 0 ? PALETTE.cyan : PALETTE.biolum, (ORBIT + i) * 3);
  }
  hCol.set(PALETTE.ivory.map((v) => v * 1.4), (HN - 1) * 3);
  for (let i = 0; i < HN; i += 1) {
    hSeed[i * 4] = i === HN - 1 ? 1.4 : 0.35 + Math.random() * 0.5;
    hSeed[i * 4 + 1] = Math.random();
    hSeed[i * 4 + 2] = Math.random();
    hSeed[i * 4 + 3] = 0;
  }
  const hGeo = new BufferGeometry();
  const hPosAttr = new Float32BufferAttribute(hPos, 3);
  hGeo.setAttribute('position', hPosAttr);
  hGeo.setAttribute('aColor', new Float32BufferAttribute(hCol, 3));
  hGeo.setAttribute('aSeed', new Float32BufferAttribute(hSeed, 4));
  const hMat = fMat.clone();
  hMat.uniforms.uAttractAmt = { value: 0 };
  const haloPts = new Points(hGeo, hMat);
  haloPts.frustumCulled = false;
  halo.add(haloPts);
  disposables.push(hGeo, hMat);

  // Precompute V outline lengths for the edge runners.
  const segLen: number[] = [];
  let total = 0;
  for (let i = 0; i < V_PATH.length; i += 1) {
    const [ax, ay] = V_PATH[i];
    const [bx, by] = V_PATH[(i + 1) % V_PATH.length];
    const l = Math.hypot(bx - ax, by - ay);
    segLen.push(l);
    total += l;
  }
  const along = (t: number, out: [number, number]) => {
    let d = (t - Math.floor(t)) * total;
    for (let i = 0; i < V_PATH.length; i += 1) {
      if (d <= segLen[i]) {
        const k = d / segLen[i];
        const [ax, ay] = V_PATH[i];
        const [bx, by] = V_PATH[(i + 1) % V_PATH.length];
        out[0] = ax + (bx - ax) * k;
        out[1] = ay + (by - ay) * k;
        return out;
      }
      d -= segLen[i];
    }
    out[0] = V_PATH[0][0];
    out[1] = V_PATH[0][1];
    return out;
  };
  const tmp2: [number, number] = [0, 0];
  const attract = new Vector3();

  return {
    root,
    halo,
    update(dt, time, morph, camera, ptrX, ptrY, interact, pixels) {
      const camY = camera.position.y;
      const fade = 1 - MathUtils.smoothstep(morph, 0.32, 0.62);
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
      for (let i = 0; i < RUN; i += 1) {
        const rp = runParams[i];
        along(rp.t + time * rp.speed, tmp2);
        const j = ORBIT + i;
        hPos[j * 3] = tmp2[0];
        hPos[j * 3 + 1] = tmp2[1];
        hPos[j * 3 + 2] = 0.05;
      }
      // The white point inside the V.
      hPos[(HN - 1) * 3] = 0;
      hPos[(HN - 1) * 3 + 1] = 0.09 + Math.sin(time * 0.9) * 0.012;
      hPos[(HN - 1) * 3 + 2] = 0.04;
      hPosAttr.needsUpdate = true;
    },
  };
}

