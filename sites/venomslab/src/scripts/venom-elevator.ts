import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineLoop,
  LineSegments,
  MathUtils,
  Mesh,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderer,
} from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { createPageScope } from '@andrew/ui/scripts/page-scope.ts';

gsap.registerPlugin(ScrollTrigger);

// ── Morphing Parametric Surface Sampler (6 Venom Organism States) ──────────
function sampleOrganismState(stateIdx: number, u: number, v: number): [number, number, number] {
  if (stateIdx === 0) {
    // 0: Suspended Bio-Fluid Sphere (02 - Unidentified Organism)
    const theta = u * 0.5;
    const phi = v;
    const nx = Math.sin(theta) * Math.cos(phi);
    const ny = Math.cos(theta);
    const nz = Math.sin(theta) * Math.sin(phi);
    const lobe = 1.24 + 0.18 * Math.sin(3 * u + 2 * v) + 0.11 * Math.cos(4 * v - 2 * u);
    return [nx * lobe, ny * lobe, nz * lobe];
  }

  if (stateIdx === 1) {
    // 1: Bio-Fluid Trefoil + DNA Loop (IMG_0702 / IMG_1284)
    const lobeR = 1.06 + 0.36 * Math.cos(3 * (u - Math.PI * 0.5));
    const cx = lobeR * Math.cos(u);
    const cy = lobeR * Math.sin(u) * 0.96 + 0.04;
    const cz = 0.16 * Math.sin(3 * u);

    const du = 0.01;
    const lobeR2 = 1.06 + 0.36 * Math.cos(3 * (u + du - Math.PI * 0.5));
    const tx = lobeR2 * Math.cos(u + du) - cx;
    const ty = lobeR2 * Math.sin(u + du) * 0.96 + 0.04 - cy;
    const tz = 0.16 * Math.sin(3 * (u + du)) - cz;
    const tLen = Math.hypot(tx, ty, tz) || 1;
    const T = [tx / tLen, ty / tLen, tz / tLen];
    // Binormal with Z reference
    let bx = -T[1];
    let by = T[0];
    let bz = 0;
    const bLen = Math.hypot(bx, by, bz) || 1;
    bx /= bLen;
    by /= bLen;
    const nrm = [
      T[1] * bz - T[2] * by,
      T[2] * bx - T[0] * bz,
      T[0] * by - T[1] * bx,
    ];
    const rTube = 0.25 + 0.05 * Math.cos(3 * u);
    const cv = Math.cos(v);
    const sv = Math.sin(v);
    return [
      cx + rTube * (cv * bx + sv * nrm[0]),
      cy + rTube * (cv * by + sv * nrm[1]),
      cz + rTube * (cv * bz + sv * nrm[2]),
    ];
  }

  if (stateIdx === 2) {
    // 2: 04 — Artificial Cell (translucent undulating membrane)
    const theta = u * 0.5;
    const phi = v;
    const nx = Math.sin(theta) * Math.cos(phi);
    const ny = Math.cos(theta);
    const nz = Math.sin(theta) * Math.sin(phi);
    const mem = 1.46 + 0.075 * Math.sin(5 * u) * Math.cos(4 * v);
    return [nx * mem, ny * mem, nz * mem];
  }

  if (stateIdx === 3) {
    // 3: 01 — Trefoil Knot / 03 — Möbius Strip
    const scale = 0.44;
    const cx = scale * (Math.sin(u) + 2 * Math.sin(2 * u));
    const cy = scale * (Math.cos(u) - 2 * Math.cos(2 * u));
    const cz = scale * (-Math.sin(3 * u));
    const du = 0.01;
    const tx = scale * (Math.sin(u + du) + 2 * Math.sin(2 * (u + du))) - cx;
    const ty = scale * (Math.cos(u + du) - 2 * Math.cos(2 * (u + du))) - cy;
    const tz = scale * (-Math.sin(3 * (u + du))) - cz;
    const tLen = Math.hypot(tx, ty, tz) || 1;
    const T = [tx / tLen, ty / tLen, tz / tLen];
    let bx = T[1];
    let by = -T[0];
    const bLen = Math.hypot(bx, by) || 1;
    bx /= bLen;
    by /= bLen;
    const nrm = [T[1] * 0 - T[2] * by, T[2] * bx - T[0] * 0, T[0] * by - T[1] * bx];
    const rTube = 0.25;
    const cv = Math.cos(v);
    const sv = Math.sin(v);
    return [
      cx + rTube * (cv * bx + sv * nrm[0]),
      cy + rTube * (cv * by + sv * nrm[1]),
      cz + rTube * (cv * 0 + sv * nrm[2]),
    ];
  }

  if (stateIdx === 4) {
    // 4: 05 — Mutating V (organic biological sculpted letter V)
    const s = Math.cos(u);
    const spineY = -0.96 + 2.02 * Math.pow(Math.abs(s), 1.28) + 0.1 * Math.sin(u);
    const cx = 0.94 * s;
    const cy = spineY;
    const cz = 0.12 * Math.sin(u);
    const sinU = Math.sin(u);
    const bulb = 0.14 + 0.16 * (sinU * sinU) + 0.05 * Math.pow(Math.abs(s), 2);
    return [
      cx + Math.cos(v) * bulb * 0.72,
      cy + Math.sin(v) * bulb * 0.48,
      cz + Math.sin(v) * bulb * 0.85,
    ];
  }

  // 5: 06 — The Singularity (twisting emerald liquid vortex portal)
  const majorR = 1.18 + 0.08 * Math.sin(4 * u);
  const minorR = 0.34 + 0.09 * Math.sin(5 * u + 3 * v);
  const twist = v + u * 2.0;
  return [
    (majorR + minorR * Math.cos(twist)) * Math.cos(u),
    (majorR + minorR * Math.cos(twist)) * Math.sin(u),
    minorR * Math.sin(twist),
  ];
}

function buildMorphingGeometry(segsU: number, segsV: number): BufferGeometry {
  const cols = segsU + 1;
  const rows = segsV + 1;
  const vertCount = cols * rows;

  const statePositions = Array.from({ length: 6 }, () => new Float32Array(vertCount * 3));
  const stateNormals = Array.from({ length: 6 }, () => new Float32Array(vertCount * 3));
  const uvs = new Float32Array(vertCount * 2);

  const eps = 0.015;
  for (let s = 0; s < 6; s += 1) {
    const posArr = statePositions[s];
    const normArr = stateNormals[s];
    for (let iu = 0; iu < cols; iu += 1) {
      const uFrac = iu / segsU;
      const u = uFrac * Math.PI * 2;
      for (let iv = 0; iv < rows; iv += 1) {
        const vFrac = iv / segsV;
        const v = vFrac * Math.PI * 2;
        const idx = iu * rows + iv;

        if (s === 0) {
          uvs[idx * 2] = uFrac;
          uvs[idx * 2 + 1] = vFrac;
        }

        const [px, py, pz] = sampleOrganismState(s, u, v);
        posArr[idx * 3] = px;
        posArr[idx * 3 + 1] = py;
        posArr[idx * 3 + 2] = pz;

        const [ux, uy, uz] = sampleOrganismState(s, u + eps, v);
        const [vx, vy, vz] = sampleOrganismState(s, u, v + eps);
        const du = [ux - px, uy - py, uz - pz];
        const dv = [vx - px, vy - py, vz - pz];
        let nx = du[1] * dv[2] - du[2] * dv[1];
        let ny = du[2] * dv[0] - du[0] * dv[2];
        let nz = du[0] * dv[1] - du[1] * dv[0];
        const nLen = Math.hypot(nx, ny, nz) || 1;
        nx /= nLen;
        ny /= nLen;
        nz /= nLen;
        // Outward heuristic from center for closed convex/toroidal forms
        if (nx * px + ny * py + nz * pz < 0 && (s === 0 || s === 2)) {
          nx = -nx;
          ny = -ny;
          nz = -nz;
        }
        normArr[idx * 3] = nx;
        normArr[idx * 3 + 1] = ny;
        normArr[idx * 3 + 2] = nz;
      }
    }
  }

  const indices: number[] = [];
  for (let iu = 0; iu < segsU; iu += 1) {
    for (let iv = 0; iv < segsV; iv += 1) {
      const a = iu * rows + iv;
      const b = (iu + 1) * rows + iv;
      const c = (iu + 1) * rows + (iv + 1);
      const d = iu * rows + (iv + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new Float32BufferAttribute(statePositions[0], 3));
  geo.setAttribute('normal', new Float32BufferAttribute(stateNormals[0], 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  for (let s = 1; s < 6; s += 1) {
    geo.setAttribute(`aPos${s}`, new Float32BufferAttribute(statePositions[s], 3));
    geo.setAttribute(`aNorm${s}`, new Float32BufferAttribute(stateNormals[s], 3));
  }
  return geo;
}

function buildDnaHelixGroup(): { group: Group; matStrands: LineBasicMaterial; matRungs: LineBasicMaterial } {
  const group = new Group();
  const strandA: number[] = [];
  const strandB: number[] = [];
  const rungs: number[] = [];
  const steps = 168;

  for (let i = 0; i < steps; i += 1) {
    const u = (i / steps) * Math.PI * 2;
    const lobeR = 1.06 + 0.36 * Math.cos(3 * (u - Math.PI * 0.5));
    const cx = lobeR * Math.cos(u);
    const cy = lobeR * Math.sin(u) * 0.96 + 0.04;
    const cz = 0.16 * Math.sin(3 * u);

    const du = 0.01;
    const lobeR2 = 1.06 + 0.36 * Math.cos(3 * (u + du - Math.PI * 0.5));
    const tx = lobeR2 * Math.cos(u + du) - cx;
    const ty = lobeR2 * Math.sin(u + du) * 0.96 + 0.04 - cy;
    const tz = 0.16 * Math.sin(3 * (u + du)) - cz;
    const tLen = Math.hypot(tx, ty, tz) || 1;
    const T = [tx / tLen, ty / tLen, tz / tLen];
    let bx = -T[1];
    let by = T[0];
    const bLen = Math.hypot(bx, by) || 1;
    bx /= bLen;
    by /= bLen;
    const nrm = [T[1] * 0 - T[2] * by, T[2] * bx - T[0] * 0, T[0] * by - T[1] * bx];

    const twist = u * 15.0;
    const r = 0.13;
    const ax = cx + r * (Math.cos(twist) * bx + Math.sin(twist) * nrm[0]);
    const ay = cy + r * (Math.cos(twist) * by + Math.sin(twist) * nrm[1]);
    const az = cz + r * (Math.sin(twist) * nrm[2]);

    const ox = cx - r * (Math.cos(twist) * bx + Math.sin(twist) * nrm[0]);
    const oy = cy - r * (Math.cos(twist) * by + Math.sin(twist) * nrm[1]);
    const oz = cz - r * (Math.sin(twist) * nrm[2]);

    strandA.push(ax, ay, az);
    strandB.push(ox, oy, oz);
    if (i % 4 === 0) {
      rungs.push(ax, ay, az, ox, oy, oz);
    }
  }

  const matStrands = new LineBasicMaterial({
    color: 0x45d6a0,
    transparent: true,
    opacity: 0,
  });
  const matRungs = new LineBasicMaterial({
    color: 0x008f65,
    transparent: true,
    opacity: 0,
  });

  const geoA = new BufferGeometry();
  geoA.setAttribute('position', new Float32BufferAttribute(strandA, 3));
  const geoB = new BufferGeometry();
  geoB.setAttribute('position', new Float32BufferAttribute(strandB, 3));
  const geoR = new BufferGeometry();
  geoR.setAttribute('position', new Float32BufferAttribute(rungs, 3));

  group.add(new LineLoop(geoA, matStrands));
  group.add(new LineLoop(geoB, matStrands));
  group.add(new LineSegments(geoR, matRungs));

  return { group, matStrands, matRungs };
}

// ── Custom Shaders (Venom's Exact 9-Hex Symbolic Palette) ───────────────────
const ORGANISM_VERT = `
attribute vec3 aPos1;
attribute vec3 aPos2;
attribute vec3 aPos3;
attribute vec3 aPos4;
attribute vec3 aPos5;
attribute vec3 aNorm1;
attribute vec3 aNorm2;
attribute vec3 aNorm3;
attribute vec3 aNorm4;
attribute vec3 aNorm5;

uniform float uMorph;
uniform float uTime;
uniform float uVelocity;
uniform vec2 uPointer;
uniform float uInteract;

varying vec3 vNormal;
varying vec3 vViewPos;
varying vec3 vLocalPos;
varying float vMorph;
varying float vGlitchWave;

vec3 pickPos(int idx) {
  if (idx <= 0) return position;
  if (idx == 1) return aPos1;
  if (idx == 2) return aPos2;
  if (idx == 3) return aPos3;
  if (idx == 4) return aPos4;
  return aPos5;
}

vec3 pickNorm(int idx) {
  if (idx <= 0) return normal;
  if (idx == 1) return aNorm1;
  if (idx == 2) return aNorm2;
  if (idx == 3) return aNorm3;
  if (idx == 4) return aNorm4;
  return aNorm5;
}

void main() {
  float m = clamp(uMorph, 0.0, 5.0);
  int i0 = int(floor(m));
  int i1 = i0 < 5 ? i0 + 1 : 5;
  float f = smoothstep(0.0, 1.0, fract(m));

  vec3 pos = mix(pickPos(i0), pickPos(i1), f);
  vec3 nrm = normalize(mix(pickNorm(i0), pickNorm(i1), f));

  // Organic breathing membrane + visitor interference
  float wave = sin(pos.x * 3.1 + uTime * 1.45) * cos(pos.y * 2.8 - uTime * 1.15);
  float ptrPush = (pos.x * (uPointer.x - 0.5) - pos.y * (uPointer.y - 0.5)) * 0.32 * uInteract;
  float pulse = wave * (0.045 + min(abs(uVelocity), 1.4) * 0.025) + ptrPush;
  pos += nrm * pulse;

  vLocalPos = pos;
  vMorph = m;
  vGlitchWave = wave;

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  vNormal = normalize(normalMatrix * nrm);
  vViewPos = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

const ORGANISM_FRAG = `
precision highp float;
varying vec3 vNormal;
varying vec3 vViewPos;
varying vec3 vLocalPos;
varying float vMorph;
varying float vGlitchWave;

uniform float uTime;
uniform float uVelocity;
uniform vec2 uPointer;
uniform float uInteract;
uniform float uGlitch;

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vViewPos);
  float ndv = abs(dot(N, V));
  float fres = pow(1.0 - clamp(ndv, 0.0, 1.0), 2.25);

  vec3 carbon = vec3(0.0353, 0.0549, 0.0471);         // #090E0C
  vec3 blackEmerald = vec3(0.0275, 0.1098, 0.0824);   // #071C15
  vec3 impEmerald = vec3(0.0275, 0.3608, 0.2588);     // #075C42
  vec3 emerald = vec3(0.0, 0.5608, 0.3961);           // #008F65
  vec3 biolum = vec3(0.2706, 0.8392, 0.6275);         // #45D6A0
  vec3 oxblood = vec3(0.3961, 0.1686, 0.2078);        // #652B35
  vec3 gold = vec3(0.7020, 0.6039, 0.4392);           // #B39A70

  float sCell = smoothstep(1.3, 2.0, vMorph) * (1.0 - smoothstep(2.2, 2.9, vMorph));
  float sOxblood = smoothstep(2.3, 3.0, vMorph) * (1.0 - smoothstep(3.2, 3.9, vMorph));
  float sGold = smoothstep(3.3, 4.0, vMorph) * (1.0 - smoothstep(4.2, 4.9, vMorph));
  float sSingularity = smoothstep(4.2, 5.0, vMorph);

  // Glossy black-emerald bio-fluid body + subtle specular sheen
  vec3 L = normalize(vec3(0.45 + (uPointer.x - 0.5) * 0.6 * uInteract, 0.62 - (uPointer.y - 0.5) * 0.5 * uInteract, 0.85));
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 34.0);
  float sheenBand = smoothstep(-0.35, 0.85, sin(vLocalPos.y * 4.5 - uTime * 1.4 + vGlitchWave * 2.0));

  vec3 col = mix(carbon, blackEmerald, 0.72 + 0.28 * sheenBand);
  col = mix(col, impEmerald, fres * 0.78);
  col += emerald * fres * 0.55;
  col += biolum * (spec * 0.65 + pow(fres, 3.4) * 0.45);

  // Electrical current filaments during L-02 Artificial Cell state
  float current = smoothstep(0.92, 0.995, sin(vLocalPos.x * 11.0 + vLocalPos.z * 9.0 + uTime * 3.8));
  col += biolum * current * sCell * 0.62;

  // Symbolic Oxblood anomaly pulse on L-03 Venom Theories
  col = mix(col, oxblood * 1.35, fres * sOxblood * 0.72);
  // Symbolic Antique Gold rim highlights on L-04 Mutating V & L-05 Singularity
  col += gold * (fres * 0.75 + spec * 0.4) * (sGold * 0.85 + sSingularity * 0.35);

  if (uGlitch > 0.001) {
    col += oxblood * uGlitch * 0.55;
  }

  float alpha = mix(0.93, 0.54, sCell);
  gl_FragColor = vec4(col, alpha);
}
`;

const WIRE_FRAG = `
precision highp float;
varying float vMorph;
uniform float uGlitch;

void main() {
  vec3 emerald = vec3(0.0, 0.5608, 0.3961);
  vec3 oxblood = vec3(0.3961, 0.1686, 0.2078);
  vec3 gold = vec3(0.7020, 0.6039, 0.4392);
  float sKnot = smoothstep(2.3, 3.0, vMorph) * (1.0 - smoothstep(3.3, 3.9, vMorph));
  float sV = smoothstep(3.4, 4.0, vMorph) * (1.0 - smoothstep(4.3, 4.9, vMorph));
  vec3 col = mix(emerald, gold, sV * 0.65);
  col = mix(col, oxblood, sKnot * 0.35 + uGlitch * 0.45);
  float alpha = 0.18 + 0.32 * sKnot + 0.14 * sV;
  gl_FragColor = vec4(col, alpha);
}
`;

interface FloorKeyframe {
  camX: number;
  camY: number;
  camZ: number;
  orgX: number;
  orgY: number;
  orgZ: number;
  scale: number;
  rotYBias: number;
}

const KEYFRAMES: FloorKeyframe[] = [
  // L-00: Surface Entry (Bio-Fluid Sphere centered inside reticle)
  { camX: 0, camY: 0, camZ: 5.25, orgX: 0, orgY: 0.18, orgZ: 0, scale: 1.0, rotYBias: 0 },
  // L-01: Bio-Fluid Trefoil + Illuminated DNA behind Asymmetric Experiments
  { camX: 0.18, camY: -0.05, camZ: 4.95, orgX: 0.45, orgY: 0.05, orgZ: 0.08, scale: 1.08, rotYBias: 0.45 },
  // L-02: Artificial Cell floating behind Archival Paper Lab Notes
  { camX: -0.15, camY: 0.06, camZ: 5.15, orgX: -0.35, orgY: 0.02, orgZ: 0.0, scale: 1.04, rotYBias: 1.15 },
  // L-03: Trefoil Knot / Möbius Strip + Oxblood anomaly rim
  { camX: 0.12, camY: 0.0, camZ: 5.35, orgX: 0.42, orgY: 0.0, orgZ: -0.15, scale: 1.06, rotYBias: 2.0 },
  // L-04: Mutating V (sculptural brand V with Antique Gold rim)
  { camX: 0, camY: 0.08, camZ: 5.1, orgX: 0, orgY: 0.1, orgZ: 0.05, scale: 1.02, rotYBias: 0.0 },
  // L-05: The Singularity portal pulling particles inward
  { camX: 0, camY: -0.12, camZ: 5.5, orgX: 0, orgY: -0.25, orgZ: -0.2, scale: 1.12, rotYBias: 3.1 },
];

const FLOOR_META = [
  { code: 'L-00', depthNum: 0 },
  { code: 'L-01', depthNum: -100 },
  { code: 'L-02', depthNum: -200 },
  { code: 'L-03', depthNum: -300 },
  { code: 'L-04', depthNum: -400 },
  { code: 'L-05', depthNum: -500 },
];

function lerpKeyframes(pos: number): FloorKeyframe {
  const clamped = MathUtils.clamp(pos, 0, KEYFRAMES.length - 1);
  const i0 = Math.floor(clamped);
  const i1 = Math.min(KEYFRAMES.length - 1, i0 + 1);
  const t = MathUtils.smoothstep(clamped - i0, 0, 1);
  const a = KEYFRAMES[i0];
  const b = KEYFRAMES[i1];
  return {
    camX: MathUtils.lerp(a.camX, b.camX, t),
    camY: MathUtils.lerp(a.camY, b.camY, t),
    camZ: MathUtils.lerp(a.camZ, b.camZ, t),
    orgX: MathUtils.lerp(a.orgX, b.orgX, t),
    orgY: MathUtils.lerp(a.orgY, b.orgY, t),
    orgZ: MathUtils.lerp(a.orgZ, b.orgZ, t),
    scale: MathUtils.lerp(a.scale, b.scale, t),
    rotYBias: MathUtils.lerp(a.rotYBias, b.rotYBias, t),
  };
}

let activeElevatorRoot: HTMLElement | null = null;
let activeAbort: AbortController | null = null;

function initVenomElevator(): void {
  const shaft = document.getElementById('venom-elevator-shaft');
  if (!shaft) return;
  if (activeElevatorRoot === shaft && shaft.dataset.elevatorWired === '1') return;

  activeAbort?.abort();
  shaft.dataset.elevatorWired = '1';
  activeElevatorRoot = shaft;
  const localAbort = new AbortController();
  activeAbort = localAbort;
  const scope = createPageScope(shaft);
  scope.cleanup(() => {
    if (!localAbort.signal.aborted) localAbort.abort();
    delete shaft.dataset.elevatorWired;
    document.documentElement.classList.remove('lenis-smooth');
    if (activeElevatorRoot === shaft) {
      activeElevatorRoot = null;
      activeAbort = null;
    }
  });

  const stage = document.getElementById('venom-elevator-stage');
  const canvas = stage?.querySelector<HTMLCanvasElement>('[data-stage-canvas]') ?? null;
  const reticleEl = stage?.querySelector<HTMLElement>('[data-stage-reticle]') ?? null;
  const glitchOverlay = stage?.querySelector<HTMLElement>('[data-stage-glitch]') ?? null;

  const hud = document.getElementById('venom-elevator-hud');
  const hudCode = hud?.querySelector<HTMLElement>('[data-hud-code]') ?? null;
  const hudDepth = hud?.querySelector<HTMLElement>('[data-hud-depth]') ?? null;
  const hudTicks = hud?.querySelector<HTMLElement>('[data-hud-ticks]') ?? null;
  const hudIndicator = hud?.querySelector<HTMLElement>('[data-hud-indicator]') ?? null;
  const hudShaftTrack = hud?.querySelector<HTMLElement>('.v-hud-shaft') ?? null;
  const hudMobileReadout = hud?.querySelector<HTMLElement>('[data-hud-mobile-readout]') ?? null;
  const hudMobileBar = hud?.querySelector<HTMLElement>('[data-hud-mobile-bar]') ?? null;
  const pillToggle = hud?.querySelector<HTMLButtonElement>('[data-hud-pill-toggle]') ?? null;
  const mobilePanel = document.getElementById('v-hud-mobile-panel');
  const stopButtons = Array.from(document.querySelectorAll<HTMLElement>('[data-floor-jump]'));
  const coordX = document.querySelector<HTMLElement>('[data-coord-x]');
  const coordY = document.querySelector<HTMLElement>('[data-coord-y]');
  const coordZ = document.querySelector<HTMLElement>('[data-coord-z]');
  const waveEl = document.querySelector<SVGPathElement>('[data-wave-path]');
  const floorEls = Array.from(shaft.querySelectorAll<HTMLElement>('[data-floor-index]'));

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let isMotionPaused = document.documentElement.dataset.venomMotionPaused === '1';
  let activeFloor = 0;
  let lastGlitchAt = -1000;
  let scrollProgress = 0;
  let glitchStrength = 0;

  const getHeaderHeight = () =>
    Math.round(document.getElementById('site-header')?.getBoundingClientRect().height || 0);

  const computeDomFloorIndex = () => {
    const threshold = getHeaderHeight() + window.innerHeight * 0.36;
    let current = 0;
    for (const el of floorEls) {
      const idx = Number(el.dataset.floorIndex || 0);
      if (el.getBoundingClientRect().top <= threshold) {
        current = idx;
      }
    }
    return current;
  };

  const setActiveFloorUi = (nextFloor: number, pulse = false) => {
    const clamped = Math.max(0, Math.min(FLOOR_META.length - 1, nextFloor));
    const changed = clamped !== activeFloor;
    activeFloor = clamped;

    const buttons = hud?.querySelectorAll<HTMLElement>('[data-floor-index]') ?? [];
    for (const btn of buttons) {
      const idx = Number(btn.dataset.floorIndex);
      const active = idx === clamped;
      btn.classList.toggle('is-active', active);
      if (active) btn.setAttribute('aria-current', 'location');
      else btn.removeAttribute('aria-current');
    }

    if (hudCode) hudCode.textContent = FLOOR_META[clamped].code;

    if (changed && pulse && !motionQuery.matches && !isMotionPaused) {
      const now = performance.now();
      if (now - lastGlitchAt >= 400) {
        lastGlitchAt = now;
        glitchStrength = 1;
        glitchOverlay?.classList.add('is-pulsing');
        hudCode?.classList.add('is-pulsing');
        scope.timeout(() => {
          glitchOverlay?.classList.remove('is-pulsing');
          hudCode?.classList.remove('is-pulsing');
        }, 120);
      }
    }
  };

  const updateHudFromProgress = (progress: number, allowPulse = true) => {
    const p = MathUtils.clamp(progress, 0, 1);
    scrollProgress = p;
    const depthMeters = Math.round(p * -500);
    const depthStr = depthMeters === 0 ? '000m' : `${depthMeters}m`;
    const floorIdx = floorEls.length ? computeDomFloorIndex() : Math.min(5, Math.floor(p * 5.45 + 0.12));

    setActiveFloorUi(floorIdx, allowPulse);

    if (hudDepth) hudDepth.textContent = depthStr;
    if (hudMobileReadout) hudMobileReadout.textContent = `${FLOOR_META[floorIdx].code} · ${depthStr}`;
    if (hudMobileBar) hudMobileBar.style.transform = `scaleX(${Math.max(0.08, p).toFixed(3)})`;
    if (hudTicks) {
      hudTicks.style.transform = `translate3d(0, ${(p * -42).toFixed(1)}px, 0)`;
    }
    if (hudIndicator && hudShaftTrack) {
      const travel = Math.max(0, hudShaftTrack.clientHeight - 16);
      hudIndicator.style.transform = `translate3d(0, ${(p * travel).toFixed(1)}px, 0)`;
    }
  };

  const setMobilePanelOpen = (open: boolean) => {
    if (!mobilePanel || !pillToggle) return;
    mobilePanel.hidden = !open;
    pillToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  };

  if (pillToggle && mobilePanel) {
    scope.on(pillToggle, 'click', () => {
      setMobilePanelOpen(mobilePanel.hidden);
    });
    scope.on(window, 'keydown', (e) => {
      if (e.key === 'Escape' && !mobilePanel.hidden) {
        setMobilePanelOpen(false);
        pillToggle.focus();
      }
    });
    scope.on(document, 'click', (e) => {
      if (!mobilePanel.hidden && hud && !hud.contains(e.target as Node)) {
        setMobilePanelOpen(false);
      }
    });
  }

  let lenis: Lenis | null = null;

  for (const btn of stopButtons) {
    scope.on(btn, 'click', () => {
      const targetId = btn.dataset.floorJump;
      if (!targetId) return;
      const target = document.getElementById(targetId);
      if (!target) return;
      setMobilePanelOpen(false);
      const offset = targetId === 'floor-00' ? -getHeaderHeight() - 120 : -getHeaderHeight() - 4;
      if (lenis && !motionQuery.matches && !isMotionPaused) {
        lenis.scrollTo(target, { duration: 1.05, offset });
      } else {
        target.scrollIntoView({
          behavior: motionQuery.matches ? 'auto' : 'smooth',
          block: 'start',
        });
      }
    });
  }

  const syncFallbackScroll = () => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const p = MathUtils.clamp(window.scrollY / maxScroll, 0, 1);
    updateHudFromProgress(p, !motionQuery.matches);
  };

  if (motionQuery.matches) {
    updateHudFromProgress(0, false);
    scope.on(window, 'scroll', syncFallbackScroll, { passive: true });
    if ('IntersectionObserver' in window && floorEls.length) {
      const io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              const idx = Number((entry.target as HTMLElement).dataset.floorIndex || 0);
              setActiveFloorUi(idx, false);
            }
          }
        },
        { threshold: 0.4 },
      );
      for (const el of floorEls) io.observe(el);
      scope.cleanup(() => io.disconnect());
    }
    return;
  }

  // ── 1. Desktop Smooth Scroll (Lenis on fine pointers only) ───────────────
  const isFinePointer = window.matchMedia('(pointer: fine)').matches;
  if (isFinePointer) {
    try {
      lenis = new Lenis({
        duration: 1.12,
        smoothWheel: true,
        wheelMultiplier: 0.95,
      });
      document.documentElement.classList.add('lenis-smooth');
      lenis.on('scroll', ScrollTrigger.update);
    } catch {
      lenis = null;
    }
  }

  // ── 2. Three.js Persistent 6-State Bio-Fluid Organism & Spores ───────────
  const isMobile = window.innerWidth < 768;
  let renderer: WebGLRenderer | null = null;
  let scene: Scene | null = null;
  let camera: PerspectiveCamera | null = null;
  let organismGroup: Group | null = null;
  let organismMat: ShaderMaterial | null = null;
  let wireMat: ShaderMaterial | null = null;
  let dnaData: { group: Group; matStrands: LineBasicMaterial; matRungs: LineBasicMaterial } | null = null;
  let cellGroup: Group | null = null;
  let cellMatA: ShaderMaterial | null = null;
  const sporePlanes: { points: Points; speed: number; baseY: Float32Array; mat: PointsMaterial }[] = [];
  const disposables: { dispose: () => void }[] = [];

  if (canvas) {
    try {
      renderer = new WebGLRenderer({
        canvas,
        alpha: true,
        antialias: !isMobile,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.75 : 2));
      renderer.setClearColor(0x090e0c, 1);

      scene = new Scene();
      camera = new PerspectiveCamera(46, Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight), 0.1, 40);
      camera.position.set(0, 0, 5.25);

      const ptrVec = new Vector2(0.5, 0.5);

      // Layer 0: 3 Depth Planes of Bioluminescent Micro-Particles / Spores
      const planeConfigs = [
        { z: -4.5, count: isMobile ? 38 : 75, color: 0x008f65, size: 0.042, opacity: 0.45, speed: 0.25 },
        { z: -1.6, count: isMobile ? 42 : 85, color: 0x45d6a0, size: 0.036, opacity: 0.62, speed: 0.55 },
        { z: 1.4, count: isMobile ? 28 : 55, color: 0xb39a70, size: 0.03, opacity: 0.48, speed: 0.9 },
      ];

      for (const cfg of planeConfigs) {
        const arr = new Float32Array(cfg.count * 3);
        const baseY = new Float32Array(cfg.count);
        for (let i = 0; i < cfg.count; i += 1) {
          arr[i * 3] = (((i * 73) % 100) / 100 - 0.5) * 9.5;
          const y = (((i * 41) % 100) / 100 - 0.5) * 8.0;
          arr[i * 3 + 1] = y;
          baseY[i] = y;
          arr[i * 3 + 2] = cfg.z + (((i * 19) % 100) / 100 - 0.5) * 0.8;
        }
        const pGeo = new BufferGeometry();
        pGeo.setAttribute('position', new Float32BufferAttribute(arr, 3));
        disposables.push(pGeo);
        const pMat = new PointsMaterial({
          color: cfg.color,
          size: cfg.size,
          transparent: true,
          opacity: cfg.opacity,
          depthWrite: false,
          blending: AdditiveBlending,
        });
        disposables.push(pMat);
        const points = new Points(pGeo, pMat);
        scene.add(points);
        sporePlanes.push({ points, speed: cfg.speed, baseY, mat: pMat });
      }

      // Layer 2: Morphing 6-State Bio-Fluid Organism
      organismGroup = new Group();
      const segsU = isMobile ? 44 : 68;
      const segsV = isMobile ? 22 : 34;
      const morphGeo = buildMorphingGeometry(segsU, segsV);
      disposables.push(morphGeo);

      organismMat = new ShaderMaterial({
        vertexShader: ORGANISM_VERT,
        fragmentShader: ORGANISM_FRAG,
        transparent: true,
        uniforms: {
          uMorph: { value: 0 },
          uTime: { value: 0 },
          uVelocity: { value: 0 },
          uPointer: { value: ptrVec },
          uInteract: { value: 0.25 },
          uGlitch: { value: 0 },
        },
      });
      disposables.push(organismMat);
      organismGroup.add(new Mesh(morphGeo, organismMat));

      // Morphing Emerald / Gold Wireframe Reticle Cage over Organism
      wireMat = new ShaderMaterial({
        vertexShader: ORGANISM_VERT,
        fragmentShader: WIRE_FRAG,
        wireframe: true,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uMorph: { value: 0 },
          uTime: { value: 0 },
          uVelocity: { value: 0 },
          uPointer: { value: ptrVec },
          uInteract: { value: 0.25 },
          uGlitch: { value: 0 },
        },
      });
      disposables.push(wireMat);
      const wireMesh = new Mesh(morphGeo, wireMat);
      wireMesh.scale.setScalar(1.018);
      organismGroup.add(wireMesh);

      // State 1 Accessory: Real 3D Double-Helix DNA inside Trefoil
      dnaData = buildDnaHelixGroup();
      disposables.push(dnaData.matStrands, dnaData.matRungs);
      dnaData.group.children.forEach((c) => {
        if ('geometry' in c && c.geometry) disposables.push(c.geometry as BufferGeometry);
      });
      organismGroup.add(dnaData.group);

      // State 2 Accessory: Artificial Cell Organelles (pulsing dividing nuclei)
      cellGroup = new Group();
      const orgGeo = buildMorphingGeometry(16, 10);
      disposables.push(orgGeo);
      cellMatA = new ShaderMaterial({
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vViewPos;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vNormal = normalize(normalMatrix * normal);
            vViewPos = -mv.xyz;
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          precision highp float;
          varying vec3 vNormal;
          varying vec3 vViewPos;
          uniform float uOpacity;
          void main() {
            vec3 N = normalize(vNormal);
            vec3 V = normalize(vViewPos);
            float fres = pow(1.0 - max(dot(N, V), 0.0), 1.8);
            vec3 col = mix(vec3(0.0275, 0.3608, 0.2588), vec3(0.2706, 0.8392, 0.6275), fres);
            gl_FragColor = vec4(col, uOpacity);
          }
        `,
        transparent: true,
        depthWrite: false,
        uniforms: { uOpacity: { value: 0 } },
      });
      disposables.push(cellMatA);
      const nuc1 = new Mesh(orgGeo, cellMatA);
      nuc1.scale.setScalar(0.32);
      nuc1.position.set(-0.28, 0.14, 0.08);
      const nuc2 = new Mesh(orgGeo, cellMatA);
      nuc2.scale.setScalar(0.24);
      nuc2.position.set(0.34, -0.18, -0.05);
      cellGroup.add(nuc1, nuc2);
      organismGroup.add(cellGroup);

      scene.add(organismGroup);

      const resizeStage = () => {
        if (!renderer || !camera) return;
        const w = Math.max(1, window.innerWidth);
        const h = Math.max(1, window.innerHeight);
        const pr = Math.min(window.devicePixelRatio || 1, w < 768 ? 1.75 : 2);
        renderer.setPixelRatio(pr);
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };

      resizeStage();
      renderer.render(scene, camera);
      canvas.classList.add('is-ready');

      scope.on(window, 'resize', resizeStage, { passive: true });
      canvas.addEventListener(
        'webglcontextlost',
        (e) => {
          e.preventDefault();
          canvas.classList.remove('is-ready');
        },
        { signal: scope.signal },
      );
    } catch {
      renderer = null;
    }
  }

  // ── 3. Pointer / Touch Interference + Live X_/Y_/Z_ Coordinates ──────────
  let targetPtrX = 0.731;
  let targetPtrY = 0.482;
  let smoothPtrX = 0.731;
  let smoothPtrY = 0.482;
  let targetInteract = 0.28;
  let smoothInteract = 0.28;
  let smoothVelocity = 0;
  let lastScrollY = window.scrollY;
  let elapsed = 0;

  const updateTelemetryCoords = (px: number, py: number, pScroll: number) => {
    const zVal = MathUtils.clamp(0.908 - pScroll * 0.42 + (px - 0.5) * 0.12, 0.1, 0.999);
    if (coordX) coordX.textContent = px.toFixed(3);
    if (coordY) coordY.textContent = py.toFixed(3);
    if (coordZ) coordZ.textContent = zVal.toFixed(3);
  };

  const onPointerMove = (e: PointerEvent) => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    targetPtrX = MathUtils.clamp(e.clientX / w, 0, 1);
    targetPtrY = MathUtils.clamp(e.clientY / h, 0, 1);
    targetInteract = 1;
    updateTelemetryCoords(targetPtrX, targetPtrY, scrollProgress);
  };
  scope.on(window, 'pointermove', onPointerMove, { passive: true });
  scope.on(window, 'pointerdown', onPointerMove, { passive: true });
  scope.on(window, 'pointerleave', () => { targetInteract = 0.28; }, { passive: true });

  // ── 4. 5-Layer GSAP ScrollTrigger Choreography ───────────────────────────
  const ctx = gsap.context(() => {
    ScrollTrigger.create({
      trigger: document.documentElement,
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      onUpdate: (self) => {
        updateHudFromProgress(self.progress, true);
        updateTelemetryCoords(targetPtrX, targetPtrY, self.progress);
      },
    });

    // Layer 1: Microscope Optical Reticle counter-rotation (-45deg -> +90deg)
    if (reticleEl) {
      gsap.fromTo(
        reticleEl,
        { rotation: -45, scale: 0.96 },
        {
          rotation: 90,
          scale: 1.08,
          ease: 'none',
          scrollTrigger: {
            trigger: document.documentElement,
            start: 'top top',
            end: 'bottom bottom',
            scrub: true,
          },
        },
      );
    }

    // Hero Headline Separation (#floor-00 -> #floor-01)
    const floor00 = document.getElementById('floor-00');
    const heroLines = gsap.utils.toArray<HTMLElement>('[data-hero-line]');
    if (floor00 && heroLines.length) {
      heroLines.forEach((line, i) => {
        gsap.to(line, {
          yPercent: -20 - i * 14,
          opacity: 0.3,
          ease: 'none',
          scrollTrigger: {
            trigger: floor00,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      });
    }

    // Layers 3 & 4: Staggered Parallax & Tactile Archival Paper Counter-Drift
    const mm = gsap.matchMedia();
    mm.add('(min-width: 768px)', () => {
      gsap.utils.toArray<HTMLElement>('[data-parallax-slow]').forEach((el) => {
        gsap.fromTo(el, { yPercent: -5 }, {
          yPercent: 5,
          ease: 'none',
          scrollTrigger: { trigger: el.closest('[data-floor-index]') || el, start: 'top bottom', end: 'bottom top', scrub: true },
        });
      });
      gsap.utils.toArray<HTMLElement>('[data-parallax-mid]').forEach((el) => {
        gsap.fromTo(el, { yPercent: 9 }, {
          yPercent: -9,
          ease: 'none',
          scrollTrigger: { trigger: el.closest('[data-floor-index]') || el, start: 'top bottom', end: 'bottom top', scrub: true },
        });
      });
      gsap.utils.toArray<HTMLElement>('[data-parallax-fast]').forEach((el) => {
        gsap.fromTo(el, { yPercent: 16 }, {
          yPercent: -16,
          ease: 'none',
          scrollTrigger: { trigger: el.closest('[data-floor-index]') || el, start: 'top bottom', end: 'bottom top', scrub: true },
        });
      });
      gsap.utils.toArray<HTMLElement>('[data-parallax-paper]').forEach((el) => {
        gsap.fromTo(el, { yPercent: 12, rotationX: 4, rotationY: -3 }, {
          yPercent: -14,
          rotationX: -3,
          rotationY: 3,
          ease: 'none',
          scrollTrigger: { trigger: el.closest('[data-floor-index]') || el, start: 'top bottom', end: 'bottom top', scrub: true },
        });
      });
    });

    mm.add('(max-width: 767.98px)', () => {
      gsap.utils.toArray<HTMLElement>('[data-parallax-slow]').forEach((el) => {
        gsap.fromTo(el, { yPercent: -3 }, {
          yPercent: 3,
          ease: 'none',
          scrollTrigger: { trigger: el.closest('[data-floor-index]') || el, start: 'top bottom', end: 'bottom top', scrub: true },
        });
      });
      gsap.utils.toArray<HTMLElement>('[data-parallax-mid]').forEach((el) => {
        gsap.fromTo(el, { yPercent: 5 }, {
          yPercent: -5,
          ease: 'none',
          scrollTrigger: { trigger: el.closest('[data-floor-index]') || el, start: 'top bottom', end: 'bottom top', scrub: true },
        });
      });
      gsap.utils.toArray<HTMLElement>('[data-parallax-fast], [data-parallax-paper]').forEach((el) => {
        gsap.fromTo(el, { yPercent: 8 }, {
          yPercent: -8,
          ease: 'none',
          scrollTrigger: { trigger: el.closest('[data-floor-index]') || el, start: 'top bottom', end: 'bottom top', scrub: true },
        });
      });
    });

    // Floor -04 Specimens Horizontal / Diagonal Scrubbed Drift (Desktop >= 900px)
    mm.add('(min-width: 900px)', () => {
      const floor04 = document.getElementById('floor-04');
      const viewport = floor04?.querySelector<HTMLElement>('[data-specimens-viewport]');
      const track = floor04?.querySelector<HTMLElement>('[data-specimens-track]');
      if (floor04 && viewport && track) {
        const getDistance = () => Math.max(0, track.scrollWidth - viewport.clientWidth);
        if (getDistance() > 24) {
          gsap.to(track, {
            x: () => -getDistance(),
            ease: 'none',
            scrollTrigger: {
              trigger: floor04,
              start: 'top 65%',
              end: 'bottom 35%',
              scrub: true,
              invalidateOnRefresh: true,
            },
          });
        }
        gsap.utils.toArray<HTMLElement>('[data-spec-drift]', track).forEach((item, idx) => {
          const dir = idx % 2 === 0 ? -16 : 16;
          gsap.fromTo(item, { y: -dir }, {
            y: dir,
            ease: 'none',
            scrollTrigger: {
              trigger: floor04,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true,
            },
          });
        });
      }
    });
  }, shaft);

  syncFallbackScroll();
  scope.timeout(() => ScrollTrigger.refresh(), 120);

  // ── 5. Master Frame Loop ─────────────────────────────────────────────────
  const onTick = (time: number, deltaMs: number) => {
    const paused = document.hidden || isMotionPaused || motionQuery.matches;
    if (lenis) {
      if (paused) lenis.stop();
      else {
        lenis.start();
        lenis.raf(time * 1000);
      }
    }

    if (paused) return;

    const dt = Math.min(0.05, Math.max(0.001, deltaMs * 0.001));
    elapsed += dt;

    const dy = window.scrollY - lastScrollY;
    lastScrollY = window.scrollY;
    const targetVel = MathUtils.clamp(dy / Math.max(dt * 1200, 1), -2.2, 2.2);
    const damp = 1 - Math.exp(-6.5 * dt);

    smoothVelocity += (targetVel - smoothVelocity) * damp;
    smoothPtrX += (targetPtrX - smoothPtrX) * damp;
    smoothPtrY += (targetPtrY - smoothPtrY) * damp;
    smoothInteract += (targetInteract - smoothInteract) * damp;
    if (glitchStrength > 0) {
      glitchStrength = Math.max(0, glitchStrength - dt * 7.5);
    }

    // Subtle oscilloscope waveform animation on Floor 00
    if (waveEl) {
      const amp = 6 + Math.min(6, Math.abs(smoothVelocity) * 4 + smoothInteract * 3);
      const ph = elapsed * 2.2;
      const pts: string[] = [];
      for (let x = 0; x <= 120; x += 12) {
        const y = 16 + Math.sin(x * 0.14 + ph) * amp * Math.cos(x * 0.05 - ph * 0.4);
        pts.push(`${x === 0 ? 'M' : 'L'}${x} ${y.toFixed(1)}`);
      }
      waveEl.setAttribute('d', pts.join(' '));
    }

    if (renderer && scene && camera && organismGroup && organismMat && wireMat) {
      const morphPos = scrollProgress * 5.0;
      const kf = lerpKeyframes(morphPos);
      const portraitPullback = camera.aspect < 0.85 ? (0.85 - camera.aspect) * 4.2 : 0;

      camera.position.set(
        kf.camX + (smoothPtrX - 0.5) * 0.22 * smoothInteract,
        kf.camY - (smoothPtrY - 0.5) * 0.16 * smoothInteract,
        kf.camZ + portraitPullback,
      );
      camera.lookAt(0, kf.orgY * 0.35, 0);

      // Slow steady rotation, softening during State 4 (Mutating V) so the V reads unmistakably
      const vWeight = Math.max(0, 1 - Math.abs(morphPos - 4.0) * 1.35);
      const rotSpin = elapsed * 0.16 * (1 - vWeight * 0.85) + kf.rotYBias;
      const ptrYaw = (smoothPtrX - 0.5) * 0.42 * smoothInteract;
      const ptrPitch = (smoothPtrY - 0.5) * 0.28 * smoothInteract;

      organismGroup.position.set(kf.orgX, kf.orgY, kf.orgZ);
      organismGroup.scale.setScalar(kf.scale);
      organismGroup.rotation.set(Math.sin(elapsed * 0.2) * 0.12 * (1 - vWeight * 0.7) + ptrPitch, rotSpin + ptrYaw, 0);

      organismMat.uniforms.uMorph.value = morphPos;
      organismMat.uniforms.uTime.value = elapsed;
      organismMat.uniforms.uVelocity.value = smoothVelocity;
      organismMat.uniforms.uPointer.value.set(smoothPtrX, smoothPtrY);
      organismMat.uniforms.uInteract.value = smoothInteract;
      organismMat.uniforms.uGlitch.value = glitchStrength;

      wireMat.uniforms.uMorph.value = morphPos;
      wireMat.uniforms.uTime.value = elapsed;
      wireMat.uniforms.uVelocity.value = smoothVelocity;
      wireMat.uniforms.uPointer.value.set(smoothPtrX, smoothPtrY);
      wireMat.uniforms.uInteract.value = smoothInteract;
      wireMat.uniforms.uGlitch.value = glitchStrength;

      if (dnaData) {
        const dnaVis = Math.max(0, 1 - Math.abs(morphPos - 1.0) * 1.35);
        dnaData.matStrands.opacity = dnaVis * 0.88;
        dnaData.matRungs.opacity = dnaVis * 0.52;
        dnaData.group.visible = dnaVis > 0.02;
      }

      if (cellGroup && cellMatA) {
        const cellVis = Math.max(0, 1 - Math.abs(morphPos - 2.0) * 1.35);
        cellMatA.uniforms.uOpacity.value = cellVis * 0.85;
        cellGroup.visible = cellVis > 0.02;
        if (cellGroup.visible) {
          cellGroup.rotation.z = elapsed * 0.28;
        }
      }

      // Layer 0 Spores: drift upward on scroll + spiral inward at Singularity (L-05)
      const singularityPull = MathUtils.smoothstep(morphPos, 4.1, 5.0);
      for (const plane of sporePlanes) {
        const posAttr = plane.points.geometry.getAttribute('position') as Float32BufferAttribute;
        for (let i = 0; i < posAttr.count; i += 1) {
          const base = plane.baseY[i];
          const wrappedY = ((base + scrollProgress * plane.speed * 5.2 + 4.0) % 8.0) - 4.0;
          posAttr.setY(i, wrappedY);
        }
        posAttr.needsUpdate = true;
        plane.points.rotation.z = singularityPull * elapsed * 0.35;
        plane.points.scale.setScalar(1 - singularityPull * 0.45);
      }

      renderer.render(scene, camera);
    }
  };

  gsap.ticker.add(onTick);
  gsap.ticker.lagSmoothing(0);

  const syncPauseState = () => {
    isMotionPaused = document.documentElement.dataset.venomMotionPaused === '1';
  };
  window.addEventListener('venom:motion-pause-change', syncPauseState, { signal: scope.signal });
  scope.on(document, 'visibilitychange', syncPauseState);
  scope.on(motionQuery, 'change', () => {
    if (motionQuery.matches && canvas) {
      canvas.classList.remove('is-ready');
      glitchOverlay?.classList.remove('is-pulsing');
    }
  });

  scope.cleanup(() => {
    gsap.ticker.remove(onTick);
    ctx.revert();
    lenis?.destroy();
    lenis = null;
    for (const d of disposables) {
      try {
        d.dispose();
      } catch {}
    }
    try {
      renderer?.dispose();
    } catch {}
    renderer = null;
  });
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  document.addEventListener('astro:page-load', initVenomElevator);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initVenomElevator, { once: true });
  } else {
    initVenomElevator();
  }
}
