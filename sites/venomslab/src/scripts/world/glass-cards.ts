// ════════════════════════════════════════════════════════════════════════
// 3D GLASS CARDS. Doc 2 §5: "navigation surfaces should exist physically
// within the 3D scene rather than appearing as flat UI cards".
//
// Every homepage card (Experiments, Lab Notes, Venom Theories, Specimens) is
// a curved smoked-emerald glass panel arranged helically around the world
// axis (or around the organism in the ocean). The panels orbit as the
// visitor scrolls. A selected panel turns toward the camera, comes forward,
// turns optically clear and resolves its preview. Its content (artwork,
// codes, status, CTA) is drawn once into a CanvasTexture.
//
// Rules: custom ShaderMaterials only (no lights); every resource goes into
// `disposables`; rings are culled by camera Y.
// ════════════════════════════════════════════════════════════════════════

import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  LinearFilter,
  MathUtils,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
  Vector4,
  type Camera,
} from 'three';
import { FOG_DENSITY, GLSL_FOG } from './sculptures.ts';

type Disposables = { dispose: () => void }[];

export type CardKind = 'experiment' | 'note' | 'theory' | 'specimen';

export interface CardSpec {
  id: string;
  kind: CardKind;
  code: string;
  title: string;
  href: string;
  cta: string;
  status?: string;
  body?: string;
  signature?: string;
  /** Ids of related records (theories: their experiments and notes). */
  related?: string[];
  fields?: [string, string][];
  src?: string;
  temp?: boolean;
}

export interface RingOptions {
  /** Axis the ring orbits (world). x is the desktop position; mobileX is used on phones. */
  axis: { x: number; mobileX: number; z: number };
  radius: number;
  mobileRadius: number;
  yTop: number;
  yStep: number;
  angle0: number;
  angleStep: number;
  width: number;
  height: number;
  /** Scroll morph at which the ring faces the camera squarely. */
  morphAnchor: number;
  /** Camera-Y window in which the ring is drawn. */
  visibleFrom: number;
  visibleTo: number;
}

export interface GlassCard {
  spec: CardSpec;
  mesh: Mesh;
  mat: ShaderMaterial;
  ring: Ring;
  index: number;
  hover: number;
  hoverTarget: number;
  focus: number;
  focusTarget: number;
  focusPos: Vector3;
  focusQuat: Quaternion;
  ringPos: Vector3;
  ringQuat: Quaternion;
  prevPos: Vector3;
  motion: number;
  halo: Mesh | null;
  slabMat: ShaderMaterial;
}

interface Ring {
  opts: RingOptions;
  group: Group;
  cards: GlassCard[];
  leaders: LineSegments;
  leaderPos: Float32BufferAttribute;
}

export interface GlassCardSystem {
  root: Group;
  meshes: Mesh[];
  cards: GlassCard[];
  addRing(specs: CardSpec[], opts: RingOptions): void;
  cardForMesh(mesh: Mesh | null | undefined): GlassCard | null;
  cardById(id: string): GlassCard | null;
  setHover(card: GlassCard | null): void;
  /** Pose the card for focus: it moves to `pos` and turns toward `cameraPos`. */
  focus(card: GlassCard, pos: Vector3, cameraPos: Vector3): void;
  clearFocus(): void;
  /** 1 dissolves every card into the particle field; 0 reforms them. */
  setDissolve(v: number): void;
  readonly focused: GlassCard | null;
  /** Where the card sits on its ring right now (world). */
  ringPosition(card: GlassCard, out: Vector3): Vector3;
  layout(opts: { mobile: boolean; frame: number }): void;
  update(dt: number, time: number, morph: number, camera: Camera, ptrX: number): void;
}

// ── Shaders ──────────────────────────────────────────────────────────────

const CARD_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vN, vEye;
  varying float vFogDepth;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vEye = -mv.xyz;
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const CARD_FRAG = /* glsl */ `
  // v2 §2 HOLOGRAM: projected light, not glass. The world shows through; fine
  // scanlines, a faint grid, emerald/cyan edge glow with ultraviolet on the
  // far edge, slow shimmer (< 3 Hz), RGB split + ghosting only while moving.
  uniform sampler2D uMap, uDesc;
  uniform float uTime, uHover, uFocus, uSeed, uPaper, uMotion, uLines, uDissolve, uDim;
  uniform vec4 uImg;
  varying vec2 vUv;
  varying vec3 vN, vEye;
  ${GLSL_FOG}
  float sdRound(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
  }
  float hash(float n) { return fract(sin(n) * 43758.5453); }
  void main() {
    vec2 c = vUv - 0.5;
    float d = sdRound(c, vec2(0.5), 0.045);
    if (d > 0.0) discard;
    // Dissolve into particles: cells drop out, their edges burn cyan.
    float cell = hash(dot(floor(vUv * vec2(40.0, 54.0)), vec2(1.0, 57.0)) + uSeed * 7.0);
    if (cell < uDissolve * 1.05 - 0.02) discard;
    float burn = smoothstep(0.08, 0.0, cell - uDissolve) * step(0.001, uDissolve);
    vec3 blackEm = vec3(0.0275, 0.1098, 0.0824);
    vec3 bio = vec3(0.0, 0.851, 0.5647);
    vec3 cyan = vec3(0.0, 0.9608, 1.0);
    vec3 uvc = vec3(0.5922, 0.2784, 1.0);

    vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
    vec3 V = normalize(vEye);
    float fres = pow(1.0 - abs(dot(N, V)), 2.0);
    float settle = 1.0 - uFocus;

    // Shimmer: a slow breath (~0.4 Hz) plus a rare dip stepped at 2.5 Hz.
    float tick = floor(uTime * 2.5);
    float dip = step(0.93, hash(tick + uSeed * 91.0)) * 0.22 * settle;
    float flick = (0.94 + 0.06 * sin(uTime * 2.6 + uSeed * 9.0)) * (1.0 - dip);

    // Motion: RGB split, stretch and a duplicated ghost; settles clean.
    float m = clamp(uMotion, 0.0, 1.0) * settle;
    float glitch = step(0.96, hash(tick * 1.7 + uSeed * 13.0)) * 0.004 * settle;
    float split = m * 0.014 + glitch;
    vec2 uv = vUv;
    uv.x = gl_FrontFacing ? uv.x : 1.0 - uv.x; // reverse side shows the projection mirrored
    vec2 suv = vec2(uv.x, mix(uv.y, 0.5 + (uv.y - 0.5) * (1.0 - 0.035 * m), m));
    vec4 tc = texture2D(uMap, suv);
    float r = texture2D(uMap, suv + vec2(split, 0.0)).r;
    float b = texture2D(uMap, suv - vec2(split, 0.0)).b;
    vec4 ghost = texture2D(uMap, suv + vec2(0.0, 0.018 * m + glitch * 3.0));
    vec3 content = vec3(r, tc.g, b);
    float ca = max(tc.a, ghost.a * m * 0.55);
    content = mix(content, ghost.rgb * vec3(0.7, 1.0, 1.1), ghost.a * m * 0.45 * (1.0 - tc.a));

    // Hover: the image dims to dark translucent violet; the description resolves.
    float inImg = step(uImg.x, uv.x) * step(uv.x, uImg.z) * step(uImg.y, uv.y) * step(uv.y, uImg.w);
    float hv = uHover * inImg * (gl_FrontFacing ? 1.0 : 0.0) * settle;
    content = mix(content, content * 0.22 + uvc * 0.16, hv * 0.9);
    ca = mix(ca, max(ca * 0.55, 0.5), hv);
    vec4 desc = texture2D(uDesc, uv);
    content = mix(content, desc.rgb, desc.a * hv);
    ca = max(ca, desc.a * hv);

    // Projection body: barely-there tint, denser when focused for reading;
    // archival paper notes get a richer smoked-carbon translucent glass backing.
    float body = mix(mix(0.2, 0.66, uFocus) + 0.06 * uHover, mix(0.46, 0.78, uFocus) + 0.08 * uHover, uPaper);
    vec3 col = mix(blackEm * 0.6, cyan * 0.08 + blackEm * 0.5, vUv.y);
    vec3 noteGlass = mix(vec3(0.031, 0.043, 0.035), blackEm * 0.7, vUv.y);
    col = mix(col, noteGlass, uPaper * 0.85);
    float contentA = gl_FrontFacing ? mix(mix(0.86, 1.0, uFocus), 1.0, uPaper * 0.5) : 0.22;
    col = mix(col, content * mix(1.08, 1.0, uFocus), clamp(ca * contentA, 0.0, 1.0));
    float alpha = max(body, ca * contentA);

    // Fine scanlines; more contrast while moving, nearly gone when focused.
    float sl = 0.5 + 0.5 * sin(vUv.y * uLines * 6.2832 - uTime * 1.6);
    float slAmt = mix(0.16, 0.42, m) * mix(1.0, 0.25, uFocus);
    col *= 1.0 - slAmt * sl;
    // Rolling scan band (~0.18 Hz).
    float band = smoothstep(0.08, 0.0, abs(fract(vUv.y - uTime * 0.18 + uSeed) - 0.5) - 0.42);
    col += cyan * band * 0.05 * settle;
    // Very subtle grid.
    vec2 g = abs(fract(vUv * vec2(12.0, 16.0)) - 0.5);
    float grid = (1.0 - smoothstep(0.0, 0.025, min(g.x, g.y))) * 0.035 * settle;
    col += bio * grid;
    alpha = max(alpha, grid * 1.6);

    // Edge glow: emerald/cyan primary, ultraviolet on the far edge; soft bloom falloff.
    float rim = smoothstep(-0.032, -0.004, d);
    float halo = smoothstep(-0.11, 0.0, d) * 0.35;
    float far = smoothstep(0.35, 1.0, gl_FrontFacing ? vUv.x : 1.0 - vUv.x);
    vec3 edgeCol = mix(mix(bio, cyan, vUv.y), uvc, far * 0.85);
    float edgeGain = (0.75 + 0.6 * uHover + 0.25 * uFocus) * flick;
    col += edgeCol * (rim * 0.9 + halo * 0.5) * edgeGain;
    alpha = max(alpha, rim * 0.85 + halo * 0.25);
    col += mix(bio, uvc, fres) * fres * 0.22 * settle;

    col *= flick;
    col += cyan * burn * 1.2;
    alpha = max(alpha, burn);
    alpha *= mix(0.92 + 0.08 * flick, 1.0, uFocus) * uDim;
    gl_FragColor = vec4(applyFog(col), alpha);
  }
`;

// The hologram slab: the projection has volume. Glowing edge walls give the
// card a real thickness, a back layer and a mid layer of light sit behind
// the face, so turning cards read as a projected block, not a sheet.
const SLAB_VERT = /* glsl */ `
  attribute float aPart;
  attribute float aDepth;
  varying vec2 vUv;
  varying vec3 vN, vEye;
  varying float vFogDepth, vPart, vDepth;
  void main() {
    vUv = uv;
    vPart = aPart;
    vDepth = aDepth;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vEye = -mv.xyz;
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;
const SLAB_FRAG = /* glsl */ `
  uniform float uTime, uHover, uFocus, uSeed, uDissolve, uMotion, uDim;
  varying vec2 vUv;
  varying vec3 vN, vEye;
  varying float vPart, vDepth;
  ${GLSL_FOG}
  float sdRound(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
  }
  float hash(float n) { return fract(sin(n) * 43758.5453); }
  void main() {
    float cell = hash(dot(floor(vUv * vec2(40.0, 54.0)), vec2(1.0, 57.0)) + uSeed * 7.0 + vPart);
    if (cell < uDissolve * 1.05 - 0.02) discard;
    vec3 blackEm = vec3(0.0275, 0.1098, 0.0824);
    vec3 bio = vec3(0.0, 0.851, 0.5647);
    vec3 cyan = vec3(0.0, 0.9608, 1.0);
    vec3 uvc = vec3(0.5922, 0.2784, 1.0);
    vec3 N = normalize(vN);
    vec3 V = normalize(vEye);
    float ndv = abs(dot(N, V));
    float fres = pow(1.0 - ndv, 1.6);
    float settle = 1.0 - uFocus;
    float flick = 0.93 + 0.07 * sin(uTime * 2.3 + uSeed * 11.0);
    float far = smoothstep(0.35, 1.0, vUv.x);
    vec3 edgeCol = mix(mix(bio, cyan, vUv.y), uvc, far * 0.85);
    vec3 col;
    float alpha;
    if (vPart < 0.5) {
      // Edge wall: bright front and back lips, a lit body between them,
      // scan ticks running through the thickness.
      float lip = exp(-pow(vDepth * 9.0, 2.0)) + exp(-pow((1.0 - vDepth) * 9.0, 2.0)) * 0.8;
      float ticks = 0.5 + 0.5 * sin(vUv.x * 260.0 + vUv.y * 260.0 - uTime * 2.0);
      float lum = 0.36 + 0.55 * lip + 0.12 * ticks + 0.35 * fres;
      col = edgeCol * lum * (0.8 + 0.5 * uHover) * flick;
      alpha = clamp(0.42 + 0.45 * lip + 0.2 * fres, 0.0, 0.95);
    } else {
      vec2 c = vUv - 0.5;
      float d = sdRound(c, vec2(0.5), 0.045);
      if (d > 0.0) discard;
      float rim = smoothstep(-0.03, -0.004, d);
      bool back = vPart > 1.5;
      // Back layer: denser tinted body; mid layer: a parallax grid of light.
      vec2 g = abs(fract((vUv + vec2(uSeed * 0.3, 0.0)) * vec2(10.0, 13.0)) - 0.5);
      float grid = 1.0 - smoothstep(0.0, 0.03, min(g.x, g.y));
      float sl = 0.5 + 0.5 * sin(vUv.y * 160.0 + uTime * 1.1);
      vec3 body = mix(blackEm * 0.9, blackEm * 0.6 + cyan * 0.1, vUv.y);
      if (back) {
        col = body * (0.9 + 0.1 * sl) + edgeCol * rim * 0.7 + mix(bio, uvc, fres) * fres * 0.15;
        alpha = 0.26 + 0.08 * uHover + rim * 0.5 + 0.12 * uFocus;
      } else {
        col = cyan * grid * 0.4 * settle + edgeCol * rim * 0.45 + body * 0.4;
        alpha = 0.06 + grid * 0.22 * settle + rim * 0.3;
      }
      col *= flick;
    }
    gl_FragColor = vec4(applyFog(col), alpha * (1.0 - 0.15 * clamp(uMotion, 0.0, 1.0)) * uDim);
  }
`;

/** Edge walls + back and mid layers for a curved card of the given size. */
function slabGeometry(width: number, height: number, arcRadius: number, thick: number): BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const nrm: number[] = [];
  const part: number[] = [];
  const depth: number[] = [];
  const idx: number[] = [];
  const place = (u: number, v: number, dz: number, out: number[], nOut: number[]) => {
    const x = (u - 0.5) * width;
    const a = x / arcRadius;
    const nx = Math.sin(a), nz = Math.cos(a);
    out.push(Math.sin(a) * arcRadius - nx * dz, (v - 0.5) * height, Math.cos(a) * arcRadius - arcRadius - nz * dz);
    nOut.push(nx, 0, nz);
  };
  // Perimeter of the rounded rectangle in uv space (matches the face SDF).
  const rr = 0.045;
  const perim: [number, number, number, number][] = []; // u, v, outward nu, nv
  const corners: [number, number, number][] = [[1 - rr, 1 - rr, 0], [rr, 1 - rr, Math.PI / 2], [rr, rr, Math.PI], [1 - rr, rr, Math.PI * 1.5]];
  const SIDE = 14, ARC = 6;
  corners.forEach(([cu, cv, a0], ci) => {
    for (let k = 0; k <= ARC; k += 1) {
      const a = a0 + (k / ARC) * (Math.PI / 2);
      perim.push([cu + Math.cos(a) * rr, cv + Math.sin(a) * rr, Math.cos(a), Math.sin(a)]);
    }
    const [nu0, nv0] = [corners[(ci + 1) % 4][0], corners[(ci + 1) % 4][1]];
    const a1 = a0 + Math.PI / 2;
    const su = cu + Math.cos(a1) * rr, sv = cv + Math.sin(a1) * rr;
    const eu = nu0 + Math.cos(a1) * rr, ev = nv0 + Math.sin(a1) * rr;
    for (let k = 1; k < SIDE; k += 1) {
      const t = k / SIDE;
      perim.push([su + (eu - su) * t, sv + (ev - sv) * t, Math.cos(a1), Math.sin(a1)]);
    }
  });
  const base = 0;
  for (let i = 0; i < perim.length; i += 1) {
    const [u, v, nu, nv] = perim[i];
    for (const dz of [0, 1]) {
      const p: number[] = [];
      const n: number[] = [];
      place(u, v, dz * thick, p, n);
      pos.push(...p);
      // Wall normal: outward in the card plane.
      const a = ((u - 0.5) * width) / arcRadius;
      nrm.push(nu * Math.cos(a), nv, -nu * Math.sin(a));
      uvs.push(u, v);
      part.push(0);
      depth.push(dz);
    }
  }
  const P = perim.length;
  for (let i = 0; i < P; i += 1) {
    const a = base + i * 2, b = base + ((i + 1) % P) * 2;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  // Back (part 2) and mid (part 1) layers.
  const GX = 20, GY = 4;
  for (const [pp, dz] of [[2, 1], [1, 0.5]] as const) {
    const start = pos.length / 3;
    for (let j = 0; j <= GY; j += 1) {
      for (let i = 0; i <= GX; i += 1) {
        const u = i / GX, v = j / GY;
        place(u, v, dz * thick, pos, nrm);
        uvs.push(u, v);
        part.push(pp);
        depth.push(dz);
      }
    }
    for (let j = 0; j < GY; j += 1) {
      for (let i = 0; i < GX; i += 1) {
        const a = start + j * (GX + 1) + i;
        idx.push(a, a + 1, a + GX + 1, a + 1, a + GX + 2, a + GX + 1);
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aPart', new Float32BufferAttribute(part, 1));
  geo.setAttribute('aDepth', new Float32BufferAttribute(depth, 1));
  geo.setIndex(idx);
  return geo;
}

const HALO_FRAG = /* glsl */ `
  // Specimens scatter their projection into the water: a soft caustic halo.
  uniform float uTime, uSeed, uOpacity;
  varying vec2 vUv;
  void main() {
    vec2 c = vUv - 0.5;
    float r = length(c * vec2(1.0, 1.25));
    float glow = exp(-r * r * 9.0);
    float ray = 0.5 + 0.5 * sin(atan(c.y, c.x) * 7.0 + uTime * 0.4 + uSeed * 6.0);
    vec3 cyan = vec3(0.0, 0.9608, 1.0);
    vec3 uvc = vec3(0.5922, 0.2784, 1.0);
    vec3 col = mix(cyan, uvc, smoothstep(0.1, 0.45, r)) * glow * (0.7 + 0.3 * ray);
    float pulse = 0.8 + 0.2 * sin(uTime * 1.1 + uSeed * 4.0);
    gl_FragColor = vec4(col * 0.42 * pulse * uOpacity, 1.0);
  }
`;

const HALO_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const THREAD_VERT = /* glsl */ `
  attribute float aT;
  varying float vT;
  void main() {
    vT = aT;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const THREAD_FRAG = /* glsl */ `
  // Theories: light threads to the experiments and notes they relate to.
  uniform float uTime, uOpacity;
  varying float vT;
  void main() {
    vec3 bio = vec3(0.0, 0.851, 0.5647);
    vec3 uvc = vec3(0.5922, 0.2784, 1.0);
    vec3 gold = vec3(0.702, 0.6039, 0.4392);
    float pulse = smoothstep(0.06, 0.0, abs(fract(vT * 3.0 - uTime * 0.35) - 0.5) - 0.44);
    float fade = (1.0 - smoothstep(0.35, 1.0, vT)) * smoothstep(0.0, 0.04, vT);
    vec3 col = mix(bio, uvc, vT) * 0.35 + gold * pulse * 0.9;
    gl_FragColor = vec4(col * fade * uOpacity, 1.0);
  }
`;

// ── Card artwork (CanvasTexture) ─────────────────────────────────────────

const CSS = (name: string, fallback: string) => {
  if (typeof document === 'undefined') return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
};

const INK = {
  carbon: '#080B09',
  blackEmerald: '#071C15',
  imperial: '#075C42',
  emerald: '#008F65',
  bio: '#00D990',
  ivory: '#E5E1D6',
  paper: '#CDC8B8',
  oxblood: '#652B35',
};

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > maxW && line) {
      lines.push(line);
      line = w;
      if (lines.length === maxLines) break;
    } else {
      line = next;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Draws the projected card; returns the artwork window in UV space (x0, y0, x1, y1). */
function drawCard(canvas: HTMLCanvasElement, spec: CardSpec, img: HTMLImageElement | null): [number, number, number, number] {
  const imgRect: [number, number, number, number] = [0, 0, 0, 0];
  const ctx = canvas.getContext('2d');
  if (!ctx) return imgRect;
  const W = canvas.width;
  const H = canvas.height;
  const mono = CSS('--venom-font-mono', 'ui-monospace, monospace');
  const serif = CSS('--venom-font-serif', 'Georgia, serif');
  const sans = CSS('--venom-font-sans', 'system-ui, sans-serif');
  const paper = spec.kind === 'note';
  const pad = Math.round(W * 0.075);
  ctx.clearRect(0, 0, W, H);

  // v2 §2: no opaque paper. A Lab Note's archival sheet exists only as
  // projected light: a faint outline, ruled lines and a torn top edge.
  if (paper) {
    ctx.save();
    ctx.strokeStyle = 'rgba(205, 200, 184, 0.42)';
    ctx.lineWidth = 2;
    roundRect(ctx, pad * 0.5, pad * 0.5, W - pad, H - pad, 14);
    ctx.fillStyle = 'rgba(8, 11, 9, 0.44)';
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(205, 200, 184, 0.14)';
    ctx.lineWidth = 1;
    for (let ly = H * 0.62; ly < H - pad; ly += W * 0.05) {
      ctx.beginPath();
      ctx.moveTo(pad, ly);
      ctx.lineTo(W - pad, ly);
      ctx.stroke();
    }
    ctx.restore();
  }
  const ink = INK.ivory;
  const accent = INK.bio;
  // Projected text carries a faint emission so it reads as light.
  ctx.shadowColor = 'rgba(0, 217, 144, 0.45)';
  ctx.shadowBlur = 6;

  // Corner registration marks (floating technical annotation).
  ctx.strokeStyle = 'rgba(0, 217, 144, 0.65)';
  ctx.lineWidth = 2;
  const m = pad * 0.75;
  for (const [x, y, sx, sy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(x, y + sy * 26);
    ctx.lineTo(x, y);
    ctx.lineTo(x + sx * 26, y);
    ctx.stroke();
  }

  let y = pad * 1.4;
  // Artwork window.
  if (spec.src) {
    const ih = Math.round(H * (paper ? 0.34 : spec.kind === 'theory' ? 0 : 0.5));
    if (ih > 0) {
      const iw = W - pad * 2;
      ctx.save();
      roundRect(ctx, pad, y, iw, ih, 10);
      ctx.clip();
      ctx.shadowBlur = 0;
      imgRect[0] = pad / W;
      imgRect[2] = (pad + iw) / W;
      imgRect[1] = 1 - (y + ih) / H;
      imgRect[3] = 1 - y / H;
      if (img && img.naturalWidth) {
        const s = Math.max(iw / img.naturalWidth, ih / img.naturalHeight);
        const dw = img.naturalWidth * s;
        const dh = img.naturalHeight * s;
        ctx.drawImage(img, pad + (iw - dw) / 2, y + (ih - dh) / 2, dw, dh);
      }
      ctx.restore();
      // Thin projected frame around the artwork window.
      ctx.strokeStyle = 'rgba(0, 245, 255, 0.4)';
      ctx.lineWidth = 1.5;
      roundRect(ctx, pad, y, iw, ih, 10);
      ctx.stroke();
      if (spec.temp) {
        ctx.font = `600 ${Math.round(W * 0.03)}px ${mono}`;
        const label = 'TEMP — PLACEHOLDER ART';
        const tw = ctx.measureText(label).width + 24;
        ctx.fillStyle = 'rgba(7, 28, 21, 0.88)';
        roundRect(ctx, pad + 12, y + 12, tw, Math.round(W * 0.055), 6);
        ctx.fill();
        ctx.strokeStyle = 'rgba(205, 200, 184, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = INK.paper;
        ctx.textBaseline = 'middle';
        ctx.fillText(label, pad + 24, y + 12 + Math.round(W * 0.0275));
      }
      y += ih + pad * 0.7;
    }
  }

  ctx.textBaseline = 'alphabetic';
  // Code line + status chip.
  ctx.font = `500 ${Math.round(W * 0.036)}px ${mono}`;
  ctx.fillStyle = accent;
  ctx.fillText(spec.code, pad, y + W * 0.036);
  if (spec.status) {
    const st = spec.status.toUpperCase();
    ctx.font = `600 ${Math.round(W * 0.03)}px ${mono}`;
    const sw = ctx.measureText(st).width + 26;
    const sx = W - pad - sw;
    ctx.fillStyle = INK.oxblood;
    roundRect(ctx, sx, y + 2, sw, Math.round(W * 0.052), 99);
    ctx.fill();
    ctx.fillStyle = INK.ivory;
    ctx.fillText(st, sx + 13, y + W * 0.038);
  }
  y += W * 0.1;

  // Title.
  ctx.fillStyle = ink;
  ctx.font = `${paper ? 'italic ' : ''}500 ${Math.round(W * 0.075)}px ${serif}`;
  for (const line of wrapText(ctx, spec.title, W - pad * 2, 2)) {
    ctx.fillText(line, pad, y + W * 0.06);
    y += W * 0.085;
  }
  y += W * 0.02;

  if (spec.body) {
    ctx.font = `400 ${Math.round(W * 0.036)}px ${sans}`;
    ctx.fillStyle = 'rgba(229, 225, 214, 0.86)';
    for (const line of wrapText(ctx, spec.body, W - pad * 2, 3)) {
      ctx.fillText(line, pad, y + W * 0.036);
      y += W * 0.05;
    }
    y += W * 0.02;
  }

  if (spec.fields?.length) {
    ctx.font = `400 ${Math.round(W * 0.034)}px ${mono}`;
    const symbols = ['Λ', '∂', 'Σ', 'Σ'];
    spec.fields.forEach(([k, v], i) => {
      ctx.fillStyle = INK.bio;
      ctx.fillText(symbols[i] ?? '·', pad, y + W * 0.034);
      ctx.fillStyle = 'rgba(229, 225, 214, 0.86)';
      ctx.fillText(`${k}: "${v}"`, pad + W * 0.06, y + W * 0.034);
      y += W * 0.056;
    });
    y += W * 0.02;
  }

  if (spec.signature) {
    ctx.strokeStyle = 'rgba(205, 200, 184, 0.35)';
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(W - pad, y);
    ctx.stroke();
    y += W * 0.06;
    ctx.font = `italic 400 ${Math.round(W * 0.044)}px ${serif}`;
    ctx.fillStyle = INK.paper;
    ctx.fillText(spec.signature, pad, y);
  }

  // CTA pinned to the bottom.
  ctx.font = `600 ${Math.round(W * 0.034)}px ${mono}`;
  ctx.fillStyle = INK.paper;
  ctx.fillText(`${spec.cta.toUpperCase()} →`, pad, H - pad * 1.1);
  return imgRect;
}

/** Hover layer: the description revealed over the dimmed artwork window. */
function drawDesc(canvas: HTMLCanvasElement, spec: CardSpec, rect: [number, number, number, number]) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  if (rect[2] <= rect[0]) return;
  const mono = CSS('--venom-font-mono', 'ui-monospace, monospace');
  const sans = CSS('--venom-font-sans', 'system-ui, sans-serif');
  const x0 = rect[0] * W + W * 0.05;
  const x1 = rect[2] * W - W * 0.05;
  let y = (1 - rect[3]) * H + W * 0.09;
  const yMax = (1 - rect[1]) * H - W * 0.05;
  ctx.shadowColor = 'rgba(151, 71, 255, 0.6)';
  ctx.shadowBlur = 8;
  ctx.font = `500 ${Math.round(W * 0.032)}px ${mono}`;
  ctx.fillStyle = INK.bio;
  ctx.fillText(`${spec.code} // ${(spec.status ?? 'RECORD').toUpperCase()}`, x0, y);
  y += W * 0.075;
  ctx.font = `400 ${Math.round(W * 0.042)}px ${sans}`;
  ctx.fillStyle = INK.ivory;
  const text = spec.body || spec.title;
  for (const line of wrapText(ctx, text, x1 - x0, 6)) {
    if (y > yMax - W * 0.06) break;
    ctx.fillText(line, x0, y);
    y += W * 0.058;
  }
  ctx.font = `600 ${Math.round(W * 0.032)}px ${mono}`;
  ctx.fillStyle = INK.paper;
  ctx.fillText('TAP TO FOCUS · AGAIN TO ENTER', x0, yMax);
}

function curvedPanel(width: number, height: number, arcRadius: number): BufferGeometry {
  const geo = new PlaneGeometry(width, height, 20, 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const a = x / arcRadius;
    pos.setXYZ(i, Math.sin(a) * arcRadius, pos.getY(i), Math.cos(a) * arcRadius - arcRadius);
  }
  geo.computeVertexNormals();
  return geo;
}

// ── System ───────────────────────────────────────────────────────────────

export function createGlassCards(isMobile: boolean, disposables: Disposables): GlassCardSystem {
  const root = new Group();
  root.name = 'glass-cards';
  const rings: Ring[] = [];
  const cards: GlassCard[] = [];
  const meshes: Mesh[] = [];
  const byMesh = new Map<Mesh, GlassCard>();
  let focused: GlassCard | null = null;
  let mobile = isMobile;
  let frozenMorph: number | null = null;

  const leaderMat = new LineBasicMaterial({ color: 0x00d990, transparent: true, opacity: 0.22, depthWrite: false });
  disposables.push(leaderMat);
  const haloGeo = new PlaneGeometry(1, 1);
  disposables.push(haloGeo);

  // Theory light threads (built once the rings exist).
  const threadMat = new ShaderMaterial({
    vertexShader: THREAD_VERT,
    fragmentShader: THREAD_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
  });
  disposables.push(threadMat);
  const THREAD_SEGS = 40;
  let threads: { line: LineSegments; pos: Float32BufferAttribute; pairs: [GlassCard, GlassCard][] } | null = null;
  const buildThreads = () => {
    const pairs: [GlassCard, GlassCard][] = [];
    for (const c of cards) {
      for (const id of c.spec.related ?? []) {
        const other = cards.find((o) => o.spec.id === id);
        if (other && other !== c) pairs.push([c, other]);
      }
    }
    if (!pairs.length) return;
    const geo = new BufferGeometry();
    const pos = new Float32BufferAttribute(new Float32Array(pairs.length * THREAD_SEGS * 6), 3);
    const t = new Float32Array(pairs.length * THREAD_SEGS * 2);
    for (let p = 0; p < pairs.length; p += 1) {
      for (let k = 0; k < THREAD_SEGS; k += 1) {
        t[(p * THREAD_SEGS + k) * 2] = k / THREAD_SEGS;
        t[(p * THREAD_SEGS + k) * 2 + 1] = (k + 1) / THREAD_SEGS;
      }
    }
    geo.setAttribute('position', pos);
    geo.setAttribute('aT', new Float32BufferAttribute(t, 1));
    disposables.push(geo);
    const line = new LineSegments(geo, threadMat);
    line.frustumCulled = false;
    line.renderOrder = 3;
    root.add(line);
    threads = { line, pos, pairs };
  };
  const threadA = new Vector3();
  const threadB = new Vector3();
  const threadMid = new Vector3();
  const threadP = new Vector3();

  const fontsReady: Promise<unknown> =
    typeof document !== 'undefined' && document.fonts?.ready ? document.fonts.ready : Promise.resolve();

  const addRing = (specs: CardSpec[], opts: RingOptions) => {
    const group = new Group();
    root.add(group);
    const leaderGeo = new BufferGeometry();
    const leaderPos = new Float32BufferAttribute(new Float32Array(specs.length * 6), 3);
    leaderGeo.setAttribute('position', leaderPos);
    const leaders = new LineSegments(leaderGeo, leaderMat);
    leaders.frustumCulled = false;
    group.add(leaders);
    disposables.push(leaderGeo);
    const ring: Ring = { opts, group, cards: [], leaders, leaderPos };
    rings.push(ring);

    const w = isMobile ? opts.width * 0.82 : opts.width;
    const h = isMobile ? opts.height * 0.82 : opts.height;
    const arcR = (isMobile ? opts.mobileRadius : opts.radius) + 0.2;
    const geo = curvedPanel(w, h, arcR);
    disposables.push(geo);
    const slabGeo = slabGeometry(w, h, arcR, w * 0.075);
    disposables.push(slabGeo);

    specs.forEach((spec, index) => {
      const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
      let tex: CanvasTexture | null = null;
      let descTex: CanvasTexture | null = null;
      const imgUv = new Vector4(0, 0, 0, 0);
      if (canvas) {
        canvas.width = 512;
        canvas.height = Math.round((512 * h) / w);
        tex = new CanvasTexture(canvas);
        tex.minFilter = LinearFilter;
        tex.generateMipmaps = false;
        disposables.push(tex);
        const descCanvas = document.createElement('canvas');
        descCanvas.width = canvas.width;
        descCanvas.height = canvas.height;
        descTex = new CanvasTexture(descCanvas);
        descTex.minFilter = LinearFilter;
        descTex.generateMipmaps = false;
        disposables.push(descTex);
        const paint = (img: HTMLImageElement | null) => {
          const r = drawCard(canvas, spec, img);
          imgUv.set(r[0], r[1], r[2], r[3]);
          drawDesc(descCanvas, spec, r);
          tex!.needsUpdate = true;
          descTex!.needsUpdate = true;
        };
        paint(null);
        fontsReady.then(() => paint(null));
        if (spec.src) {
          const img = new Image();
          img.decoding = 'async';
          img.onload = () => fontsReady.then(() => paint(img));
          img.src = spec.src;
        }
      }
      const mat = new ShaderMaterial({
        vertexShader: CARD_VERT,
        fragmentShader: CARD_FRAG,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        uniforms: {
          uMap: { value: tex },
          uDesc: { value: descTex },
          uImg: { value: imgUv },
          uTime: { value: 0 },
          uHover: { value: 0 },
          uFocus: { value: 0 },
          uMotion: { value: 0 },
          uDissolve: { value: 0 },
          uDim: { value: 1 },
          uLines: { value: isMobile ? 120 : 190 },
          uSeed: { value: (index * 0.137 + rings.length * 0.31) % 1 },
          uPaper: { value: spec.kind === 'note' ? 1 : 0 },
          uFogDensity: { value: FOG_DENSITY },
        },
      });
      disposables.push(mat);
      const mesh = new Mesh(geo, mat);
      mesh.userData.href = spec.href;
      mesh.userData.cardId = spec.id;
      mesh.renderOrder = 4;
      group.add(mesh);
      const slabMat = new ShaderMaterial({
        vertexShader: SLAB_VERT,
        fragmentShader: SLAB_FRAG,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uHover: { value: 0 },
          uFocus: { value: 0 },
          uMotion: { value: 0 },
          uDissolve: { value: 0 },
          uDim: { value: 1 },
          uSeed: { value: mat.uniforms.uSeed.value },
          uFogDensity: { value: FOG_DENSITY },
        },
      });
      disposables.push(slabMat);
      const slab = new Mesh(slabGeo, slabMat);
      slab.renderOrder = 3;
      mesh.add(slab);
      let halo: Mesh | null = null;
      if (spec.kind === 'specimen') {
        const haloMat = new ShaderMaterial({
          vertexShader: HALO_VERT,
          fragmentShader: HALO_FRAG,
          transparent: true,
          depthWrite: false,
          blending: AdditiveBlending,
          uniforms: { uTime: { value: 0 }, uSeed: { value: index * 0.29 }, uOpacity: { value: 1 } },
        });
        disposables.push(haloMat);
        halo = new Mesh(haloGeo, haloMat);
        halo.scale.set(w * 2.6, h * 2.2, 1);
        halo.position.z = -0.12;
        halo.renderOrder = 3;
        mesh.add(halo);
      }
      const card: GlassCard = {
        spec,
        mesh,
        mat,
        ring,
        index,
        hover: 0,
        hoverTarget: 0,
        focus: 0,
        focusTarget: 0,
        focusPos: new Vector3(),
        focusQuat: new Quaternion(),
        ringPos: new Vector3(),
        ringQuat: new Quaternion(),
        prevPos: new Vector3(Number.NaN, 0, 0),
        motion: 0,
        halo,
        slabMat,
      };
      ring.cards.push(card);
      cards.push(card);
      meshes.push(mesh);
      byMesh.set(mesh, card);
    });
  };

  const up = new Vector3(0, 1, 0);
  const tmpM = new Matrix4();
  const tmpV = new Vector3();
  const axisPos = new Vector3();

  const facing = new Vector3();
  const toCam = new Vector3();
  const ringPose = (card: GlassCard, morph: number, time: number, camPos: Vector3, outPos: Vector3, outQuat: Quaternion) => {
    const { opts } = card.ring;
    const r = mobile ? opts.mobileRadius : opts.radius;
    const ax = mobile ? opts.axis.mobileX : MathUtils.lerp(opts.axis.mobileX, opts.axis.x, frame);
    const m = frozenMorph ?? morph;
    // Rotates around the axis with scroll, plus a slow orbital drift.
    const a = opts.angle0 + card.index * opts.angleStep + (m - opts.morphAnchor) * 1.25 + time * 0.035;
    const y = opts.yTop - card.index * opts.yStep + Math.sin(time * 0.6 + card.index * 1.7) * 0.05;
    outPos.set(ax + Math.sin(a) * r, y, opts.axis.z + Math.cos(a) * r);
    axisPos.set(ax, y, opts.axis.z);
    // Facing: mostly toward the viewer, partly radial, so the panels read as
    // glass wrapped round the axis without ever turning into edge-on slivers.
    facing.copy(outPos).sub(axisPos).setY(0).normalize();
    toCam.copy(camPos).sub(outPos).setY(0).normalize();
    // v2 §2: 30–45° tilt off the viewer, so the orbit reads in depth.
    facing.lerp(toCam, 0.5).normalize();
    tmpM.lookAt(tmpV.copy(outPos).add(facing), outPos, up);
    outQuat.setFromRotationMatrix(tmpM);
    return outPos;
  };

  const smoothstep = (e0: number, e1: number, x: number) => {
    const t = MathUtils.clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  let frame = 1;
  let threadsTried = false;
  let dissolve = 0;
  let dissolveTarget = 0;
  const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

  return {
    root,
    meshes,
    cards,
    addRing,
    get focused() {
      return focused;
    },
    cardForMesh: (mesh) => (mesh ? byMesh.get(mesh) ?? null : null),
    cardById: (id) => cards.find((c) => c.spec.id === id) ?? null,
    setHover(card) {
      for (const c of cards) c.hoverTarget = c === card ? 1 : 0;
    },
    focus(card, pos, cameraPos) {
      if (focused && focused !== card) focused.focusTarget = 0;
      focused = card;
      card.focusTarget = 1;
      card.focusPos.copy(pos);
      // Matrix4.lookAt aligns +Z with (eye - target): the panel front faces the camera.
      tmpM.lookAt(cameraPos, pos, up);
      card.focusQuat.setFromRotationMatrix(tmpM);
    },
    setDissolve(v) {
      dissolveTarget = v;
    },
    clearFocus() {
      if (focused) focused.focusTarget = 0;
      focused = null;
      frozenMorph = null;
    },
    ringPosition(card, out) {
      return out.copy(card.ringPos);
    },
    layout(o) {
      mobile = o.mobile;
      frame = o.frame;
    },
    update(dt, time, morph, camera, ptrX) {
      const camY = camera.position.y;
      dissolve += (dissolveTarget - dissolve) * Math.min(1, dt * 2.6);
      if (!threadsTried) {
        threadsTried = true;
        buildThreads();
      }
      if (focused && frozenMorph === null) frozenMorph = morph;
      for (const ring of rings) {
        const visible = camY < ring.opts.visibleFrom && camY > ring.opts.visibleTo;
        ring.group.visible = visible || ring.cards.some((c) => c.focus > 0.001);
        if (!ring.group.visible) continue;
        const lp = ring.leaderPos;
        for (const c of ring.cards) {
          c.hover += (c.hoverTarget - c.hover) * Math.min(1, dt * 8);
          const k = c.focusTarget > c.focus ? 1.05 : 1.3;
          c.focus = MathUtils.clamp(c.focus + Math.sign(c.focusTarget - c.focus) * dt * k, 0, 1);
          ringPose(c, morph, time, camera.position, c.ringPos, c.ringQuat);
          // Hover pushes the panel slightly off the axis.
          c.ringPos.add(tmpV.copy(c.ringPos).sub(axisPos).setY(0).normalize().multiplyScalar(c.hover * 0.18));
          const f = ease(c.focus);
          c.mesh.position.copy(c.ringPos).lerp(c.focusPos, f);
          c.mesh.quaternion.copy(c.ringQuat).slerp(c.focusQuat, f);
          c.mesh.rotateY((ptrX - 0.5) * 0.08 * (1 - f));
          // Hover tilts the projection forward, toward the visitor.
          c.mesh.rotateX(-0.2 * c.hover * (1 - f));
          // Scale up as the orbit swings a card toward the camera.
          const dist = c.mesh.position.distanceTo(camera.position);
          const near = MathUtils.clamp((9 - dist) / 5, 0, 1);
          c.mesh.scale.setScalar(1 + 0.16 * near * (1 - f));
          // Motion drives the hologram's RGB split and ghosting.
          if (Number.isNaN(c.prevPos.x)) c.prevPos.copy(c.mesh.position);
          const speed = dt > 0 ? c.mesh.position.distanceTo(c.prevPos) / dt : 0;
          c.prevPos.copy(c.mesh.position);
          const targetMotion = MathUtils.clamp((speed - 0.15) * 0.55, 0, 1);
          c.motion += (targetMotion - c.motion) * Math.min(1, dt * (targetMotion > c.motion ? 10 : 3));
          c.mat.uniforms.uTime.value = time;
          c.mat.uniforms.uHover.value = c.hover;
          c.mat.uniforms.uFocus.value = f;
          c.mat.uniforms.uMotion.value = c.motion;
          c.mat.uniforms.uDissolve.value = dissolve;
          let dim = 1;
          if (c.spec.kind === 'specimen') {
            const inBand = smoothstep(3.55, 3.85, morph) * (1 - smoothstep(4.25, 4.55, morph));
            const active = Math.max(c.hover, f);
            dim = MathUtils.lerp(1, MathUtils.lerp(0.45, 1.0, active), inBand);
          }
          c.mat.uniforms.uDim.value = dim;
          const su = c.slabMat.uniforms;
          su.uTime.value = time;
          su.uHover.value = c.hover;
          su.uFocus.value = f;
          su.uMotion.value = c.motion;
          su.uDissolve.value = dissolve;
          su.uDim.value = dim;
          if (c.halo) {
            const hm = c.halo.material as ShaderMaterial;
            hm.uniforms.uTime.value = time;
            hm.uniforms.uOpacity.value = (1 - f * 0.7) * dim;
          }
          // Leader line from the axis to the panel.
          lp.setXYZ(c.index * 2, axisPos.x, c.ringPos.y, axisPos.z);
          lp.setXYZ(c.index * 2 + 1, c.mesh.position.x, c.mesh.position.y, c.mesh.position.z);
        }
        lp.needsUpdate = true;
        ring.leaders.visible = !focused;
      }
      // Theory threads: arcs from each theory to its related records.
      if (threads) {
        let show = 0;
        threadMat.uniforms.uTime.value = time;
        const arr = threads.pos.array as Float32Array;
        threads.pairs.forEach(([a, b], p) => {
          const on = a.ring.group.visible ? 1 : 0;
          show = Math.max(show, on);
          threadA.copy(a.mesh.position);
          threadB.copy(b.mesh.position);
          // Bow the thread out around the axis so threads never cross the cards.
          threadMid.copy(threadA).lerp(threadB, 0.5);
          threadMid.x += (p % 2 === 0 ? 1 : -1) * (1.4 + 0.4 * p);
          threadMid.z -= 1.2;
          for (let k = 0; k <= THREAD_SEGS; k += 1) {
            const t = k / THREAD_SEGS;
            const it = 1 - t;
            threadP.set(
              it * it * threadA.x + 2 * it * t * threadMid.x + t * t * threadB.x,
              it * it * threadA.y + 2 * it * t * threadMid.y + t * t * threadB.y,
              it * it * threadA.z + 2 * it * t * threadMid.z + t * t * threadB.z,
            );
            const base = (p * THREAD_SEGS) * 6;
            if (k < THREAD_SEGS) {
              arr[base + k * 6] = threadP.x;
              arr[base + k * 6 + 1] = threadP.y;
              arr[base + k * 6 + 2] = threadP.z;
            }
            if (k > 0) {
              arr[base + (k - 1) * 6 + 3] = threadP.x;
              arr[base + (k - 1) * 6 + 4] = threadP.y;
              arr[base + (k - 1) * 6 + 5] = threadP.z;
            }
          }
        });
        threads.pos.needsUpdate = true;
        const target = show * (focused ? 0.25 : 1);
        threadMat.uniforms.uOpacity.value += (target - threadMat.uniforms.uOpacity.value) * Math.min(1, dt * 3);
        threads.line.visible = threadMat.uniforms.uOpacity.value > 0.01;
      }
    },
  };
}
