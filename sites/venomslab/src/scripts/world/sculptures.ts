import {
  AdditiveBlending,
  BufferGeometry,
  ConeGeometry,
  DoubleSide,
  Float32BufferAttribute,
  FrontSide,
  Group,
  InstancedMesh,
  MathUtils,
  Matrix3,
  Matrix4,
  Mesh,
  Points,
  Quaternion,
  RingGeometry,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  TorusKnotGeometry,
  Vector3,
} from 'three';

// Hero sculptures for floors L-02..L-05. Every surface is a hand-written
// studio shader in the same family as the L-00 seal (`polishedMetal()` in
// entrance.ts): reflections come from analytic softbox strips, never from
// scene lights, so these floors cost no extra lights and look identical on
// SwiftShader, mobile GPUs and desktop.

type Disposables = { dispose: () => void }[];
type RGB = [number, number, number];

const v3 = (c: RGB) => new Vector3(c[0], c[1], c[2]);

// Brand palette (linear-ish values used straight in shaders).
export const PALETTE = {
  carbon: [0.0314, 0.0431, 0.0353] as RGB, // #080B09
  blackEmerald: [0.0275, 0.1098, 0.0824] as RGB, // #071C15
  impEmerald: [0.0275, 0.3608, 0.2588] as RGB, // #075C42
  venomEmerald: [0.0, 0.5608, 0.3961] as RGB, // #008F65
  biolum: [0.0, 0.851, 0.5647] as RGB, // #00D990
  cyan: [0.0, 0.9608, 1.0] as RGB, // #00F5FF (shader-only token)
  ultraviolet: [0.5922, 0.2784, 1.0] as RGB, // #9747FF (shader-only token)
  orchid: [0.9529, 0.302, 1.0] as RGB, // #F34DFF Electric Orchid (shader-only token)
  /** Coral is retired (not in the Dec 4 palette): alias of Electric Orchid. */
  coral: [0.9529, 0.302, 1.0] as RGB, // #F34DFF
  lime: [0.7686, 1.0, 0.2118] as RGB, // #C4FF36 Electric Lime
  acid: [0.5137, 1.0, 0.0] as RGB, // #83FF00 Acid Green
  teal: [0.0, 1.0, 0.8118] as RGB, // #00FFCF Bioluminescent Teal
  blue: [0.2549, 0.4118, 1.0] as RGB, // #4169FF Electric Blue
  oxblood: [0.3961, 0.1686, 0.2078] as RGB, // #652B35
  gold: [0.702, 0.6039, 0.4392] as RGB, // #B39A70 Antique Gold (discoveries, coordinates, seals)
  ivory: [0.898, 0.8824, 0.8392] as RGB, // #E5E1D6 Laboratory Ivory
  paper: [0.8039, 0.7843, 0.7216] as RGB, // #CDC8B8 Archival Paper
  pearl: [0.898, 0.8824, 0.8392] as RGB, // alias of Laboratory Ivory (specular highlights)
};

export const FOG_DENSITY = 0.028;

export const GLSL_FOG = /* glsl */ `
  uniform float uFogDensity;
  varying float vFogDepth;
  float fogFactor() {
    float d = uFogDensity * vFogDepth;
    return 1.0 - exp(-d * d);
  }
  vec3 applyFog(vec3 c) { return mix(c, vec3(0.0314, 0.0431, 0.0353), fogFactor()); }
`;

// Ashima / Stefan Gustavson 3D simplex noise (MIT).
export const GLSL_SNOISE = /* glsl */ `
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(
      i.z + vec4(0.0, i1.z, i2.z, 1.0))
      + i.y + vec4(0.0, i1.y, i2.y, 1.0))
      + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }
`;

const GLSL_STRIP = /* glsl */ `
  float strip(float x, float w) { return exp(-x * x / (w * w)); }
  // Softbox highlight: peaks when the reflection points straight at the light.
  float spot(vec3 R, vec3 L, float w) { float d = 1.0 - clamp(dot(R, normalize(L)), -1.0, 1.0); return exp(-d * d / (w * w)); }
`;

// Cheap animated caustic network (two warped sine lattices).
const GLSL_CAUSTIC = /* glsl */ `
  float caustic(vec2 p, float t) {
    vec2 q = p;
    float c = 0.0;
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      q += vec2(sin(q.y * 1.7 + t * (0.6 + 0.1 * fi)), cos(q.x * 1.5 - t * (0.5 + 0.13 * fi))) * 0.42;
      c += abs(sin(q.x * 2.1 + q.y * 1.3));
    }
    c /= 3.0;
    return pow(1.0 - c, 5.0);
  }
`;

// Liquid morph: the whole form slowly warps, bulges flow along the tube
// (uv.x) like peristalsis, and a noise swell ripples the skin. Normals are
// tilted by the swell's gradient so the chrome reflections flow with it.
const STUDIO_VERT = /* glsl */ `
  varying vec3 vN, vEye, vLocal;
  varying vec2 vUv;
  varying float vFogDepth;
  uniform float uTime, uLiquid, uLiquidFreq, uFlow, uWarp;
  ${GLSL_SNOISE}
  void main() {
    vec3 p = position;
    vec3 nrm = normal;
    if (uLiquid > 0.0) {
      float t = uTime;
      float F = uLiquidFreq;
      vec3 q = position * F + vec3(0.0, t * 0.32, t * 0.21);
      float nz = snoise(q);
      float e = 0.12;
      vec3 g = vec3(snoise(q + vec3(e, 0.0, 0.0)), snoise(q + vec3(0.0, e, 0.0)), snoise(q + vec3(0.0, 0.0, e))) - nz;
      g *= F / e;
      float wave = uFlow > 0.0 ? sin(uv.x * 6.2832 * uFlow - t * 1.5) : 0.0;
      float wave2 = uFlow > 0.0 ? sin(uv.x * 6.2832 * (uFlow * 0.5 + 1.0) + t * 0.9) : 0.0;
      float h = uLiquid * (0.75 * wave + 0.35 * wave2 + 0.3 * nz);
      p += nrm * h;
      nrm = normalize(nrm - (g - dot(g, nrm) * nrm) * uLiquid * 0.18);
      // Slow whole-form warp, so the object itself keeps changing shape.
      p += uWarp * vec3(
        sin(position.y * 1.15 + t * 0.52),
        sin(position.z * 1.3 + t * 0.44 + 1.7),
        sin(position.x * 1.2 + t * 0.61 + 3.1));
    }
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vLocal = p;
    vUv = uv;
    vN = normalMatrix * nrm;
    vEye = -mv.xyz;
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const STUDIO_INSTANCED_VERT = /* glsl */ `
  varying vec3 vN, vEye, vLocal;
  varying vec2 vUv;
  varying float vFogDepth;
  void main() {
    vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    vLocal = position;
    vUv = uv;
    vN = normalMatrix * mat3(instanceMatrix) * normal;
    vEye = -mv.xyz;
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const STUDIO_FRAG = /* glsl */ `
  varying vec3 vN, vEye, vLocal;
  varying vec2 vUv;
  uniform float uTime, uOpacity, uLocalScale, uRimPower, uPulse, uPulseFreq, uSheen;
  uniform vec3 uBase, uBand, uHot, uWarm, uRim;
  ${GLSL_FOG}
  ${GLSL_STRIP}
  void main() {
    vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
    vec3 V = normalize(vEye);
    float nv = abs(dot(N, V));
    float edge = pow(1.0 - nv, uRimPower);
    vec3 R = reflect(-V, N);
    vec3 L = vLocal * uLocalScale;
    float sweep = 0.35 * sin(uTime * 0.62 + L.y * 0.65);
    float a = dot(R, normalize(vec3(0.68, 0.72, 0.15))) + sweep + L.x * 0.48;
    float b = dot(R, normalize(vec3(-0.4, 0.85, -0.24))) - sweep + L.y * 0.32;
    vec3 c = uBase + uBand * (0.16 * strip(a, 0.32) + 0.22 * edge);
    c += uHot * uSheen * (0.78 * strip(a - 0.12, 0.048) + 0.44 * strip(b + 0.42, 0.085));
    c += uWarm * (0.52 * strip(b - 0.24, 0.14) + 0.14 * edge);
    c += uBand * 0.55 * strip(a + 0.29, 0.13);
    c += uRim * edge * (0.55 + 0.45 * edge);
    // A slow pulse of inner light travels along the length of tube-like forms.
    float pulse = uPulse * pow(0.5 + 0.5 * sin(vUv.x * 6.2831853 * uPulseFreq - uTime * 0.9), 10.0);
    c += uRim * pulse * (0.35 + 0.9 * (1.0 - nv));
    c += 0.008 * sin(L.y * 730.0 + L.x * 85.0);
    float f = fogFactor();
    gl_FragColor = vec4(mix(c, vec3(0.0314, 0.0431, 0.0353), f), uOpacity * (1.0 - 0.6 * f * step(uOpacity, 0.999)));
  }
`;

export interface StudioOptions {
  base: RGB;
  band: RGB;
  hot: RGB;
  warm: RGB;
  rim: RGB;
  rimPower?: number;
  localScale?: number;
  opacity?: number;
  pulse?: number;
  pulseFreq?: number;
  sheen?: number;
  instanced?: boolean;
  /** Liquid morph amplitude (object units); 0 keeps the form rigid. */
  liquid?: number;
  liquidFreq?: number;
  /** Peristaltic bulges per uv.x cycle (tubes and bands). */
  flow?: number;
  /** Whole-form warp amplitude. */
  warp?: number;
}

/** Generalised `polishedMetal()`: tinted studio-strip chrome with an optional inner pulse. */
export function studioChrome(o: StudioOptions): ShaderMaterial {
  const opacity = o.opacity ?? 1;
  return new ShaderMaterial({
    side: DoubleSide,
    transparent: opacity < 1,
    depthWrite: opacity >= 1,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: opacity },
      uLocalScale: { value: o.localScale ?? 1 },
      uRimPower: { value: o.rimPower ?? 2.4 },
      uPulse: { value: o.pulse ?? 0 },
      uPulseFreq: { value: o.pulseFreq ?? 1 },
      uSheen: { value: o.sheen ?? 1 },
      uLiquid: { value: o.liquid ?? 0 },
      uLiquidFreq: { value: o.liquidFreq ?? 1.6 },
      uFlow: { value: o.flow ?? 0 },
      uWarp: { value: o.warp ?? 0 },
      uBase: { value: v3(o.base) },
      uBand: { value: v3(o.band) },
      uHot: { value: v3(o.hot) },
      uWarm: { value: v3(o.warm) },
      uRim: { value: v3(o.rim) },
      uFogDensity: { value: FOG_DENSITY },
    },
    vertexShader: o.instanced ? STUDIO_INSTANCED_VERT : STUDIO_VERT,
    fragmentShader: STUDIO_FRAG,
  });
}

const tick = (mats: ShaderMaterial[], t: number) => {
  for (const m of mats) m.uniforms.uTime.value = t;
};

export interface Sculpture {
  root: Group;
  update: (time: number, ptrX: number, ptrY: number) => void;
}

// ════════════════════════════════════════════════════════════════════════
// L-02 · ARTIFICIAL CELL — bioluminescent membrane, dark cytoplasm,
// luminous nucleus and orbiting chrome organelles.
// ════════════════════════════════════════════════════════════════════════

const MEMBRANE_VERT = /* glsl */ `
  varying vec3 vN, vEye, vObj;
  varying float vFogDepth;
  uniform float uTime;
  void main() {
    vObj = position;
    // Living membrane: slow lobes and a fast shimmer, like a drop of liquid.
    float lobe = sin(uTime * 0.7 + position.y * 2.2) * sin(uTime * 0.53 + position.x * 1.9 + 1.3);
    vec3 p = position * (1.0 + 0.045 * lobe + 0.014 * sin(uTime * 1.3 + position.y * 3.0 + position.z * 2.0));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vN = normalMatrix * normal;
    vEye = -mv.xyz;
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const MEMBRANE_FRAG = /* glsl */ `
  varying vec3 vN, vEye, vObj;
  uniform float uTime;
  ${GLSL_FOG}
  ${GLSL_STRIP}
  ${GLSL_SNOISE}
  vec3 hash3(vec3 p) {
    p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
    return fract(sin(p) * 43758.5453123);
  }
  vec2 worley(vec3 p) {
    vec3 n = floor(p);
    vec3 f = fract(p);
    float f1 = 8.0, f2 = 8.0;
    for (int k = -1; k <= 1; k++)
    for (int j = -1; j <= 1; j++)
    for (int i = -1; i <= 1; i++) {
      vec3 g = vec3(float(i), float(j), float(k));
      vec3 o = hash3(n + g);
      o = 0.5 + 0.42 * sin(uTime * 0.35 + 6.2831 * o);
      float d = length(g + o - f);
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) { f2 = d; }
    }
    return vec2(f1, f2);
  }
  void main() {
    vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
    vec3 V = normalize(vEye);
    float nv = abs(dot(N, V));
    float fres = pow(1.0 - nv, 2.4);
    vec3 q = vObj * 2.1;
    q += 0.22 * vec3(snoise(vObj * 1.3 + uTime * 0.11), snoise(vObj * 1.3 + 7.1 - uTime * 0.09), snoise(vObj * 1.3 + 3.7));
    vec2 w = worley(q);
    float wall = 1.0 - smoothstep(0.015, 0.11, w.y - w.x);
    float pore = smoothstep(0.32, 0.0, w.x);
    vec3 biolum = vec3(0.0, 0.851, 0.5647);
    vec3 cyan = vec3(0.0, 0.9608, 1.0);
    vec3 pearl = vec3(0.898, 0.8824, 0.8392);
    vec3 col = vec3(0.0275, 0.1098, 0.0824) * 0.18;
    col += mix(biolum, cyan, smoothstep(0.35, 1.0, fres)) * fres * 0.95;
    col += biolum * wall * (0.05 + 0.6 * fres);
    col += cyan * pore * 0.05 * (0.4 + fres);
    col += pearl * pow(1.0 - nv, 7.0) * 0.55;
    vec3 R = reflect(-V, N);
    col += pearl * spot(R, vec3(0.52, 0.78, 0.35), 0.018) * 0.6 * (gl_FrontFacing ? 1.0 : 0.0);
    col += cyan * spot(R, vec3(-0.7, 0.2, 0.5), 0.05) * 0.18;
    col *= gl_FrontFacing ? 1.0 : 0.38;
    gl_FragColor = vec4(col * (1.0 - fogFactor()), 1.0);
  }
`;

const CYTOPLASM_FRAG = /* glsl */ `
  varying vec3 vN, vEye, vObj;
  ${GLSL_FOG}
  void main() {
    vec3 V = normalize(vEye);
    float nv = abs(dot(normalize(vN), V));
    // Thicker in the middle: a dark refractive core that makes the glow read as volume.
    gl_FragColor = vec4(vec3(0.016, 0.05, 0.038), (0.18 + 0.42 * nv * nv) * (1.0 - fogFactor()));
  }
`;

const GLOW_FRAG = /* glsl */ `
  varying vec3 vN, vEye, vObj;
  uniform vec3 uColor;
  uniform float uPower, uGain;
  ${GLSL_FOG}
  void main() {
    float nv = abs(dot(normalize(vN), normalize(vEye)));
    gl_FragColor = vec4(uColor * pow(nv, uPower) * uGain * (1.0 - fogFactor()), 1.0);
  }
`;

const NUCLEUS_FRAG = /* glsl */ `
  varying vec3 vN, vEye, vObj;
  uniform float uTime;
  ${GLSL_FOG}
  ${GLSL_SNOISE}
  void main() {
    vec3 N = normalize(vN);
    float nv = abs(dot(N, normalize(vEye)));
    float n = snoise(vObj * 5.0 + uTime * 0.25) * 0.5 + 0.5;
    vec3 deep = vec3(0.0, 0.32, 0.22);
    vec3 col = mix(deep, vec3(0.0, 0.851, 0.5647) * 1.25, pow(nv, 1.6) * (0.65 + 0.35 * n));
    col += vec3(0.92, 1.0, 0.94) * pow(nv, 9.0) * 0.9;
    col += vec3(0.0, 0.9608, 1.0) * pow(1.0 - nv, 3.0) * 0.55;
    gl_FragColor = vec4(applyFog(col), 1.0);
  }
`;

const GRANULE_VERT = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uTime, uPixels, uRadius;
  varying float vAlpha;
  varying float vTint;
  void main() {
    float a = aSeed.x * 6.2831 + uTime * (0.08 + 0.14 * aSeed.y);
    float b = aSeed.y * 3.1416 + sin(uTime * 0.3 + aSeed.z * 9.0) * 0.35;
    float r = uRadius * (0.35 + 0.6 * aSeed.z);
    vec3 p = vec3(cos(a) * sin(b), cos(b), sin(a) * sin(b)) * r;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(uPixels * (0.006 + 0.012 * aSeed.w) / max(0.1, -mv.z), 1.0, 9.0);
    vAlpha = 0.35 + 0.65 * aSeed.w;
    vTint = aSeed.z;
  }
`;

const GRANULE_FRAG = /* glsl */ `
  varying float vAlpha;
  varying float vTint;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float core = smoothstep(0.5, 0.0, d);
    vec3 c = mix(vec3(0.0, 0.851, 0.5647), vec3(0.85, 0.75, 0.52), step(0.86, vTint));
    gl_FragColor = vec4(c * core * core * vAlpha, 1.0);
  }
`;

function seededRandom(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

const SURFACE_VERT = /* glsl */ `
  varying vec3 vN, vEye, vObj;
  varying float vFogDepth;
  void main() {
    vObj = position;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalMatrix * normal;
    vEye = -mv.xyz;
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

export function createArtificialCell(isMobile: boolean, disposables: Disposables): Sculpture {
  const root = new Group();
  const radius = 1.52;
  const segW = isMobile ? 48 : 72;
  const segH = isMobile ? 36 : 54;

  const cytoGeo = new SphereGeometry(radius * 0.965, segW, segH);
  const cytoMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: FrontSide,
    uniforms: { uFogDensity: { value: FOG_DENSITY } },
    vertexShader: SURFACE_VERT,
    fragmentShader: CYTOPLASM_FRAG,
  });
  const cyto = new Mesh(cytoGeo, cytoMat);
  cyto.renderOrder = 1;

  const nucleusGeo = new SphereGeometry(0.34, 40, 30);
  const nucleusMat = new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uFogDensity: { value: FOG_DENSITY } },
    vertexShader: SURFACE_VERT,
    fragmentShader: NUCLEUS_FRAG,
  });
  const nucleus = new Mesh(nucleusGeo, nucleusMat);
  nucleus.position.set(-0.12, 0.1, 0.12);

  const haloGeo = new SphereGeometry(0.78, 32, 24);
  const haloMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uColor: { value: v3(PALETTE.biolum) },
      uPower: { value: 3.2 },
      uGain: { value: 0.42 },
      uFogDensity: { value: FOG_DENSITY },
    },
    vertexShader: SURFACE_VERT,
    fragmentShader: GLOW_FRAG,
  });
  const halo = new Mesh(haloGeo, haloMat);
  halo.position.copy(nucleus.position);
  halo.renderOrder = 2;

  // Orbiting chrome organelles (instanced) + two hairline endoplasmic rings.
  const organelleMat = studioChrome({
    base: [0.01, 0.035, 0.028],
    band: PALETTE.venomEmerald,
    hot: PALETTE.coral,
    warm: PALETTE.orchid,
    rim: PALETTE.biolum,
    rimPower: 2.0,
    localScale: 4,
    instanced: true,
  });
  const organelleGeo = new SphereGeometry(1, 20, 16);
  const ORGANELLES = 11;
  const organelles = new InstancedMesh(organelleGeo, organelleMat, ORGANELLES);
  const rand = seededRandom(4021);
  const orbitSpecs = Array.from({ length: ORGANELLES }, () => ({
    r: 0.62 + rand() * 0.55,
    speed: (0.12 + rand() * 0.22) * (rand() > 0.5 ? 1 : -1),
    phase: rand() * Math.PI * 2,
    tiltX: (rand() - 0.5) * 1.6,
    tiltZ: (rand() - 0.5) * 1.6,
    size: 0.045 + rand() * 0.075,
    stretch: 1 + rand() * 0.9,
  }));

  const ringMat = studioChrome({
    base: [0.02, 0.05, 0.04],
    band: PALETTE.biolum,
    hot: PALETTE.pearl,
    warm: PALETTE.cyan,
    rim: PALETTE.biolum,
    opacity: 0.85,
    localScale: 2,
  });
  const ringGeo = new TorusGeometry(0.72, 0.006, 8, 160);
  const ringA = new Mesh(ringGeo, ringMat);
  ringA.rotation.set(1.15, 0.3, 0.2);
  const ringB = new Mesh(ringGeo, ringMat);
  ringB.scale.setScalar(1.28);
  ringB.rotation.set(-0.7, 0.6, -0.4);

  const membraneGeo = new SphereGeometry(radius, segW, segH);
  const membraneMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uFogDensity: { value: FOG_DENSITY } },
    vertexShader: MEMBRANE_VERT,
    fragmentShader: MEMBRANE_FRAG,
  });
  const membrane = new Mesh(membraneGeo, membraneMat);
  membrane.renderOrder = 3;

  const granuleCount = isMobile ? 90 : 180;
  const seeds = new Float32Array(granuleCount * 4);
  for (let i = 0; i < seeds.length; i += 1) seeds[i] = rand();
  const granuleGeo = new BufferGeometry();
  granuleGeo.setAttribute('position', new Float32BufferAttribute(new Float32Array(granuleCount * 3), 3));
  granuleGeo.setAttribute('aSeed', new Float32BufferAttribute(seeds, 4));
  const granuleMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPixels: { value: 900 }, uRadius: { value: radius * 0.9 } },
    vertexShader: GRANULE_VERT,
    fragmentShader: GRANULE_FRAG,
  });
  const granules = new Points(granuleGeo, granuleMat);
  granules.frustumCulled = false;

  const interior = new Group();
  interior.add(nucleus, halo, organelles, ringA, ringB, granules);
  root.add(cyto, interior, membrane);

  disposables.push(
    cytoGeo, cytoMat, nucleusGeo, nucleusMat, haloGeo, haloMat, organelleGeo, organelleMat,
    ringGeo, ringMat, membraneGeo, membraneMat, granuleGeo, granuleMat,
  );

  const m = new Matrix4();
  const q = new Quaternion();
  const pos = new Vector3();
  const scl = new Vector3();
  const tilt = new Quaternion();
  const axisX = new Vector3(1, 0, 0);
  const axisZ = new Vector3(0, 0, 1);
  const tmpQ = new Quaternion();
  const animated = [membraneMat, nucleusMat, organelleMat, ringMat];

  const update = (time: number, ptrX: number, ptrY: number) => {
    tick(animated, time);
    granuleMat.uniforms.uTime.value = time;
    for (let i = 0; i < ORGANELLES; i += 1) {
      const s = orbitSpecs[i];
      const a = s.phase + time * s.speed;
      pos.set(Math.cos(a) * s.r, 0, Math.sin(a) * s.r);
      tilt.setFromAxisAngle(axisX, s.tiltX).multiply(tmpQ.setFromAxisAngle(axisZ, s.tiltZ));
      pos.applyQuaternion(tilt);
      q.setFromAxisAngle(axisZ, a * 0.7);
      scl.set(s.size * s.stretch, s.size, s.size);
      m.compose(pos, q, scl);
      organelles.setMatrixAt(i, m);
    }
    organelles.instanceMatrix.needsUpdate = true;
    interior.rotation.y = time * 0.06 + (ptrX - 0.5) * 0.25;
    interior.rotation.x = Math.sin(time * 0.21) * 0.1 + (ptrY - 0.5) * 0.15;
    ringA.rotation.z = time * 0.15;
    ringB.rotation.z = -time * 0.11;
    membrane.rotation.y = time * 0.025;
  };

  return { root, update };
}

export function setPointPixels(root: Group, pixels: number) {
  root.traverse((obj) => {
    const mat = (obj as Points).material as ShaderMaterial | undefined;
    if ((obj as Points).isPoints && mat?.uniforms?.uPixels) mat.uniforms.uPixels.value = pixels;
  });
}

// ════════════════════════════════════════════════════════════════════════
// L-03 · TREFOIL KNOT & MÖBIUS STRIP — liquid obsidian with an Oxblood
// subsurface pulse and a thin ivory-chrome Möbius band.
// ════════════════════════════════════════════════════════════════════════

function mobiusGeometry(radius: number, width: number, segments: number): BufferGeometry {
  const verts: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const across = 4;
  for (let i = 0; i <= segments; i += 1) {
    const u = (i / segments) * Math.PI * 2;
    for (let j = 0; j <= across; j += 1) {
      const v = (j / across - 0.5) * width;
      const half = u / 2;
      verts.push(
        (radius + v * Math.cos(half)) * Math.cos(u),
        v * Math.sin(half),
        (radius + v * Math.cos(half)) * Math.sin(u),
      );
      uvs.push(i / segments, j / across);
    }
  }
  for (let i = 0; i < segments; i += 1) {
    for (let j = 0; j < across; j += 1) {
      const a = i * (across + 1) + j;
      const b = a + across + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export function createTrefoil(isMobile: boolean, disposables: Disposables): Sculpture {
  const root = new Group();
  const R = 1.18;
  // Liquid oxblood chrome: opaque, ivory studio highlights, antique-gold
  // warmth. The tube flows and swells, and the whole knot slowly re-forms.
  const knotGeo = new TorusKnotGeometry(R, 0.29, isMobile ? 260 : 420, isMobile ? 24 : 40, 2, 3);
  const knotMat = studioChrome({
    base: [0.012, 0.016, 0.015],
    band: [0.3, 0.1, 0.13],
    hot: PALETTE.ivory,
    warm: PALETTE.gold,
    rim: [0.42, 0.12, 0.17],
    rimPower: 2.1,
    localScale: 0.55,
    pulse: 1.1,
    pulseFreq: 2,
    liquid: 0.07,
    liquidFreq: 0.8,
    flow: 6,
    warp: 0.18,
  });
  const knot = new Mesh(knotGeo, knotMat);

  // The antique-gold band that frames it, also gently liquid.
  const bandGeo = mobiusGeometry(2.05, 0.15, isMobile ? 220 : 360);
  const bandMat = studioChrome({
    base: [0.03, 0.025, 0.018],
    band: [0.45, 0.36, 0.24],
    hot: PALETTE.ivory,
    warm: PALETTE.gold,
    rim: [0.6, 0.5, 0.33],
    rimPower: 2.2,
    localScale: 0.6,
    pulse: 0.6,
    pulseFreq: 1,
    liquid: 0.03,
    flow: 3,
    warp: 0.05,
  });
  const band = new Mesh(bandGeo, bandMat);
  band.rotation.set(1.02, 0.28, 0.24);
  const orbitGeo = new TorusGeometry(2.42, 0.004, 6, 220);
  const orbitMat = studioChrome({
    base: [0.05, 0.03, 0.03],
    band: PALETTE.oxblood,
    hot: PALETTE.gold,
    warm: PALETTE.gold,
    rim: PALETTE.gold,
    opacity: 0.55,
  });
  const orbit = new Mesh(orbitGeo, orbitMat);
  orbit.rotation.set(-0.7, 0.4, 0.2);

  root.add(knot, band, orbit);
  disposables.push(knotGeo, knotMat, bandGeo, bandMat, orbitGeo, orbitMat);
  const animated = [knotMat, bandMat, orbitMat];

  return {
    root,
    update(time, ptrX, ptrY) {
      tick(animated, time);
      knot.rotation.y = time * 0.16 + (ptrX - 0.5) * 0.35;
      knot.rotation.x = Math.sin(time * 0.23) * 0.16 + (ptrY - 0.5) * 0.2;
      // Breathing: the knot stretches and settles like a held drop.
      const b = Math.sin(time * 0.7);
      knot.scale.set(1 + 0.05 * b, 1 - 0.04 * b, 1 + 0.03 * Math.sin(time * 0.53));
      band.rotation.y = 0.28 + time * 0.07;
      band.rotation.z = 0.24 + Math.sin(time * 0.19) * 0.1;
      orbit.rotation.z = 0.2 - time * 0.04;
    },
  };
}

// ════════════════════════════════════════════════════════════════════════
// STATE 08 · THE MÖBIUS STRUCTURE — ivory chrome band with an oxblood edge
// and a faint ultraviolet hairline orbit for scale.
// ════════════════════════════════════════════════════════════════════════

export function createMobius(isMobile: boolean, disposables: Disposables): Sculpture {
  const root = new Group();
  const mobiusGeo = mobiusGeometry(2.05, 0.62, isMobile ? 220 : 360);
  const mobiusMat = studioChrome({
    base: [0.03, 0.025, 0.018],
    band: [0.4, 0.392, 0.373], // Laboratory Ivory chrome
    hot: PALETTE.ivory,
    warm: PALETTE.ultraviolet,
    rim: [0.55, 0.24, 0.29], // Oxblood iridescent edge
    rimPower: 2.2,
    localScale: 0.6,
    pulse: 0.6,
    pulseFreq: 1,
    liquid: 0.05,
    liquidFreq: 0.8,
    flow: 3,
    warp: 0.16,
  });
  const mobius = new Mesh(mobiusGeo, mobiusMat);
  mobius.rotation.set(0.62, 0.28, 0.24);

  const orbitGeo = new TorusGeometry(2.62, 0.006, 6, 220);
  const orbitMat = studioChrome({
    base: [0.05, 0.03, 0.03],
    band: PALETTE.oxblood,
    hot: PALETTE.ivory,
    warm: PALETTE.ultraviolet,
    rim: PALETTE.ultraviolet,
    opacity: 0.55,
  });
  const orbit = new Mesh(orbitGeo, orbitMat);
  orbit.rotation.set(-0.72, -0.42, 0.38);

  root.add(mobius, orbit);
  disposables.push(mobiusGeo, mobiusMat, orbitGeo, orbitMat);
  const animated = [mobiusMat, orbitMat];
  return {
    root,
    update(time, ptrX, ptrY) {
      tick(animated, time);
      mobius.rotation.y = 0.28 + time * 0.12 + (ptrX - 0.5) * 0.3;
      mobius.rotation.x = 0.62 + Math.sin(time * 0.2) * 0.12 + (ptrY - 0.5) * 0.15;
      orbit.rotation.z = 0.38 - time * 0.05;
    },
  };
}

// ════════════════════════════════════════════════════════════════════════
// L-04 · LIQUID ORGANISM — GPU-displaced black-emerald ferrofluid.
// ════════════════════════════════════════════════════════════════════════

// Shared liquid height field: evaluated per-vertex for the silhouette and per-fragment
// for the shading normal, so razor-sharp softbox highlights never reveal the tessellation.
const FERRO_FIELD = /* glsl */ `
  float field(vec3 d, out float ridge) {
    float t = uTime;
    float n1 = snoise(d * 0.95 + vec3(0.0, t * 0.22, t * 0.15));
    float rn = snoise(d * 1.7 + vec3(t * 0.26, -t * 0.18, 0.0) + n1 * 0.35);
    // Soft |x|: keeps the crest rounded so vertex normals stay continuous.
    float r = (1.0 - sqrt(rn * rn + 0.012)) / 0.8905;
    r = r * r * r;
    ridge = r;
    float sn = snoise(d * 2.2 - vec3(0.0, t * 0.3, 0.0));
    float spikes = pow(0.5 * (sn + sqrt(sn * sn + 0.02)), 3.0);
    return 0.13 * n1 + 0.07 * r + 0.035 * spikes + dot(d.xy, uPush);
  }
  vec3 displaced(vec3 d, float radius, out float ridge) {
    return d * radius * (1.0 + field(d, ridge));
  }
`;

const FERRO_VERT = /* glsl */ `
  uniform float uTime;
  uniform vec2 uPush;
  varying vec3 vEye, vWorld, vDir;
  varying float vFogDepth;
  ${GLSL_SNOISE}
  ${FERRO_FIELD}
  void main() {
    float radius = length(position);
    vec3 d = normalize(position);
    float ridge;
    vec3 p0 = displaced(d, radius, ridge);
    vDir = d;
    vec4 world = modelMatrix * vec4(p0, 1.0);
    vWorld = world.xyz;
    vec4 mv = viewMatrix * world;
    vEye = -mv.xyz;
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const FERRO_FRAG = /* glsl */ `
  varying vec3 vEye, vWorld, vDir;
  uniform float uTime;
  uniform vec2 uPush;
  uniform mat3 uModelRot;
  ${GLSL_SNOISE}
  ${FERRO_FIELD}
  ${GLSL_FOG}
  ${GLSL_STRIP}
  ${GLSL_CAUSTIC}
  vec3 surf(vec3 d, out float ridge) {
    return d * (1.0 + field(d, ridge));
  }
  void main() {
    // Per-fragment analytic-ish normal from the shared field (finite differences on the sphere).
    vec3 d = normalize(vDir);
    vec3 helper = abs(d.y) > 0.95 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
    vec3 t1 = normalize(cross(d, helper));
    vec3 t2 = cross(d, t1);
    const float e = 0.008;
    float vRidge, r1, r2;
    vec3 p0 = surf(d, vRidge);
    vec3 p1 = surf(normalize(d + t1 * e), r1);
    vec3 p2 = surf(normalize(d + t2 * e), r2);
    vec3 nObj = normalize(cross(p1 - p0, p2 - p0));
    if (dot(nObj, d) < 0.0) nObj = -nObj;
    vec3 vWorldN = normalize(uModelRot * nObj);
    vec3 N = normalize(mat3(viewMatrix) * vWorldN);
    vec3 V = normalize(vEye);
    float nv = clamp(dot(N, V), 0.0, 1.0);
    float fres = pow(1.0 - nv, 3.0);
    vec3 R = reflect(-V, N);
    vec3 pearl = vec3(0.898, 0.8824, 0.8392);
    vec3 jade = vec3(0.09, 0.73, 0.46);
    vec3 biolum = vec3(0.0, 0.851, 0.5647);
    vec3 cyan = vec3(0.0, 0.9608, 1.0);
    vec3 uv = vec3(0.5922, 0.2784, 1.0);
    // Obsidian base with very sharp studio softboxes: this is what sells "wet".
    vec3 col = vec3(0.012, 0.024, 0.02);
    col += pearl * spot(R, vec3(0.55, 0.75, 0.38), 0.05) * 0.95;
    col += pearl * smoothstep(0.9, 0.97, R.y) * 0.22;
    col += jade * spot(R, vec3(-0.85, 0.25, 0.45), 0.14) * 0.4;
    col += vec3(0.75, 0.64, 0.46) * spot(R, vec3(0.2, -0.55, 0.8), 0.06) * 0.18;
    // Electric bioluminescent ridges along the crests of the liquid.
    float ridge = pow(vRidge, 5.0);
    col += biolum * ridge * (0.22 + 0.78 * fres) * 0.95;
    col += cyan * pow(vRidge, 11.0) * 0.55;
    // Ultraviolet grazing rim and an emerald depth tint.
    col += uv * fres * 0.22;
    col += vec3(0.0, 0.5608, 0.3961) * pow(1.0 - nv, 1.6) * 0.12;
    // Caustic light from the water surface overhead.
    float c = caustic(vWorld.xz * 1.35 + vec2(0.0, uTime * 0.15), uTime * 0.7);
    col += cyan * c * max(vWorldN.y, 0.0) * 0.32;
    gl_FragColor = vec4(applyFog(col), 1.0);
  }
`;

export function createLiquidOrganism(isMobile: boolean, disposables: Disposables) {
  const geo = new SphereGeometry(1.12, isMobile ? 96 : 176, isMobile ? 72 : 132);
  const mat = new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPush: { value: new Float32Array([0, 0]) },
      uModelRot: { value: new Matrix3() },
      uFogDensity: { value: FOG_DENSITY },
    },
    vertexShader: FERRO_VERT,
    fragmentShader: FERRO_FRAG,
  });
  const mesh = new Mesh(geo, mat);
  // World rotation for the fragment-space normal; matrixWorld is current by render time.
  mesh.onBeforeRender = () => {
    (mat.uniforms.uModelRot.value as Matrix3).setFromMatrix4(mesh.matrixWorld);
  };
  const root = new Group();
  root.add(mesh);
  disposables.push(geo, mat);
  return {
    root,
    material: mat,
    update(time: number, ptrX: number, ptrY: number) {
      mat.uniforms.uTime.value = time * 0.9;
      const push = mat.uniforms.uPush.value as Float32Array;
      push[0] = (ptrX - 0.5) * 0.22;
      push[1] = -(ptrY - 0.5) * 0.18;
      mesh.rotation.y = time * 0.08;
    },
  } satisfies Sculpture & { material: ShaderMaterial };
}

// ════════════════════════════════════════════════════════════════════════
// L-05 · THE SINGULARITY — event horizon, swirling liquid accretion vortex,
// chrome lip, in-falling bokeh and a volumetric light cone.
// ════════════════════════════════════════════════════════════════════════

const HORIZON_FRAG = /* glsl */ `
  varying vec3 vN, vEye, vObj;
  uniform float uTime;
  ${GLSL_FOG}
  void main() {
    float nv = abs(dot(normalize(vN), normalize(vEye)));
    float rim = 1.0 - nv;
    vec3 col = vec3(0.004, 0.008, 0.007);
    col += vec3(0.0, 0.851, 0.5647) * pow(rim, 4.5) * 1.6;
    col += vec3(0.95, 0.88, 0.7) * pow(rim, 14.0) * 1.8;
    col *= 0.92 + 0.08 * sin(uTime * 2.0);
    gl_FragColor = vec4(applyFog(col), 1.0);
  }
`;

const DISC_VERT = /* glsl */ `
  varying vec2 vP;
  varying float vFogDepth;
  void main() {
    vP = position.xy;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const DISC_FRAG = /* glsl */ `
  varying vec2 vP;
  uniform float uTime, uInner, uOuter, uGain;
  ${GLSL_FOG}
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  void main() {
    float r = length(vP);
    float a = atan(vP.y, vP.x);
    float rn = clamp((r - uInner) / (uOuter - uInner), 0.0, 1.0);
    float lr = log(max(r, 0.001));
    float t = uTime;
    // Logarithmic spiral coordinates: matter winds faster as it nears the core.
    float s1 = a * 3.0 + lr * 7.5 + t * 1.25;
    float s2 = a * 7.0 + lr * 15.0 + t * 2.1;
    float arms = pow(0.5 + 0.5 * sin(s1), 5.0);
    float fine = pow(0.5 + 0.5 * sin(s2 + 1.7 * vnoise(vec2(a * 2.0, lr * 4.0 + t * 0.3))), 3.0);
    float lanes = vnoise(vec2(s1 * 0.6, rn * 9.0 - t * 0.8));
    float fall = pow(1.0 - rn, 1.8) * smoothstep(0.0, 0.06, rn) * smoothstep(1.0, 0.72, rn);
    vec3 emerald = vec3(0.0, 0.5608, 0.3961);
    vec3 biolum = vec3(0.0, 0.851, 0.5647);
    vec3 pearl = vec3(0.898, 0.8824, 0.8392);
    vec3 uv = vec3(0.5922, 0.2784, 1.0); // Ultraviolet
    vec3 col = mix(emerald * 0.5, biolum, arms) * (0.35 + 0.65 * fine) * (0.55 + 0.45 * lanes);
    col += pearl * pow(1.0 - rn, 9.0) * 1.4 * (0.6 + 0.4 * fine);
    col += uv * pow(1.0 - rn, 4.0) * arms * 0.35;
    col *= fall * uGain;
    gl_FragColor = vec4(col * (1.0 - fogFactor()), 1.0);
  }
`;

const INFALL_VERT = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uTime, uInner, uOuter, uPixels;
  varying float vAlpha, vHeat;
  void main() {
    float life = fract(aSeed.z + uTime * (0.035 + 0.05 * aSeed.x));
    float r = mix(uOuter * 1.55, uInner * 0.9, pow(life, 1.35));
    float a = aSeed.y * 6.2831853 + uTime * 0.12 + 2.6 * log(uOuter * 1.55 / r);
    float h = (aSeed.w - 0.5) * 0.5 * (r - uInner * 0.8) * (1.0 - life);
    vec3 p = vec3(cos(a) * r, h, sin(a) * r);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(uPixels * (0.006 + 0.014 * aSeed.w) / max(0.1, -mv.z), 1.0, 14.0);
    vAlpha = smoothstep(0.0, 0.18, life) * (1.0 - smoothstep(0.88, 1.0, life));
    vHeat = life;
  }
`;

const INFALL_FRAG = /* glsl */ `
  varying float vAlpha, vHeat;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float core = smoothstep(0.5, 0.0, d);
    vec3 c = mix(vec3(0.0, 0.851, 0.5647), vec3(0.898, 0.8824, 0.8392), smoothstep(0.55, 1.0, vHeat));
    gl_FragColor = vec4(c * core * core * vAlpha * 0.9, 1.0);
  }
`;

const BEAM_VERT = /* glsl */ `
  varying vec3 vN, vEye;
  varying vec2 vUv;
  varying float vFogDepth;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalMatrix * normal;
    vEye = -mv.xyz;
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const BEAM_FRAG = /* glsl */ `
  varying vec3 vN, vEye;
  varying vec2 vUv;
  uniform float uTime, uGain;
  uniform vec3 uColor;
  ${GLSL_FOG}
  void main() {
    float nv = abs(dot(normalize(vN), normalize(vEye)));
    float soft = pow(nv, 2.2);
    float along = smoothstep(0.0, 0.35, vUv.y) * pow(vUv.y, 0.6);
    float streak = 0.7 + 0.3 * sin(vUv.x * 62.83 + uTime * 0.6) * sin(vUv.x * 25.13 - uTime * 0.4 + vUv.y * 3.0);
    float dust = 0.85 + 0.15 * sin(vUv.y * 40.0 - uTime * 2.0 + vUv.x * 30.0);
    gl_FragColor = vec4(uColor * soft * along * streak * dust * uGain * (1.0 - fogFactor()), 1.0);
  }
`;

export function createSingularity(isMobile: boolean, disposables: Disposables) {
  const root = new Group();
  const inner = 0.52;
  const outer = 2.45;

  const core = new Group();
  core.rotation.set(0.42, 0, 0.1);

  const horizonGeo = new SphereGeometry(inner * 0.94, 48, 36);
  const horizonMat = new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uFogDensity: { value: FOG_DENSITY } },
    vertexShader: SURFACE_VERT,
    fragmentShader: HORIZON_FRAG,
  });
  const horizon = new Mesh(horizonGeo, horizonMat);

  const discGeo = new RingGeometry(inner * 0.98, outer, isMobile ? 96 : 160, 12);
  const discMatA = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uInner: { value: inner },
      uOuter: { value: outer },
      uGain: { value: 0.95 },
      uFogDensity: { value: FOG_DENSITY },
    },
    vertexShader: DISC_VERT,
    fragmentShader: DISC_FRAG,
  });
  const discA = new Mesh(discGeo, discMatA);
  discA.rotation.x = -Math.PI / 2;
  const discMatB = discMatA.clone();
  discMatB.uniforms.uGain.value = 0.45;
  const discB = new Mesh(discGeo, discMatB);
  discB.rotation.x = -Math.PI / 2;
  discB.position.y = 0.05;
  discB.scale.setScalar(0.82);

  // Liquid-chrome lip spinning around the horizon.
  const lipGeo = new TorusGeometry(inner * 1.14, 0.055, 24, isMobile ? 120 : 200);
  const lipMat = studioChrome({
    base: [0.008, 0.02, 0.016],
    band: PALETTE.venomEmerald,
    hot: PALETTE.pearl,
    warm: PALETTE.cyan,
    rim: PALETTE.biolum,
    rimPower: 2.0,
    localScale: 2.2,
    pulse: 1.2,
    pulseFreq: 3,
    liquid: 0.04,
    flow: 5,
    warp: 0.05,
  });
  const lip = new Mesh(lipGeo, lipMat);
  lip.rotation.x = Math.PI / 2;

  // Outer swirling chrome bands (thin torus shells, slowly precessing).
  const bandGeo = new TorusGeometry(outer * 0.62, 0.012, 8, 220);
  const bandMat = studioChrome({
    base: [0.01, 0.03, 0.024],
    band: PALETTE.biolum,
    hot: PALETTE.pearl,
    warm: PALETTE.ultraviolet,
    rim: PALETTE.biolum,
    opacity: 0.8,
    localScale: 1,
    pulse: 1,
    pulseFreq: 2,
  });
  const bandA = new Mesh(bandGeo, bandMat);
  bandA.rotation.x = Math.PI / 2;
  const bandB = new Mesh(bandGeo, bandMat);
  bandB.rotation.x = Math.PI / 2;
  bandB.scale.setScalar(1.32);

  const infallCount = isMobile ? 260 : 620;
  const rand = seededRandom(9133);
  const seeds = new Float32Array(infallCount * 4);
  for (let i = 0; i < seeds.length; i += 1) seeds[i] = rand();
  const infallGeo = new BufferGeometry();
  infallGeo.setAttribute('position', new Float32BufferAttribute(new Float32Array(infallCount * 3), 3));
  infallGeo.setAttribute('aSeed', new Float32BufferAttribute(seeds, 4));
  const infallMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uInner: { value: inner },
      uOuter: { value: outer },
      uPixels: { value: 900 },
    },
    vertexShader: INFALL_VERT,
    fragmentShader: INFALL_FRAG,
  });
  const infall = new Points(infallGeo, infallMat);
  infall.frustumCulled = false;

  core.add(horizon, discA, discB, lip, bandA, bandB, infall);

  // Volumetric cone pouring down from the chamber ceiling into the vortex.
  const beamGeo = new ConeGeometry(2.1, 7.5, 64, 1, true);
  const beamMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uGain: { value: 0.16 },
      uColor: { value: v3(PALETTE.biolum) },
      uFogDensity: { value: FOG_DENSITY },
    },
    vertexShader: BEAM_VERT,
    fragmentShader: BEAM_FRAG,
  });
  const beam = new Mesh(beamGeo, beamMat);
  beam.position.y = 3.6;

  root.add(beam, core);
  disposables.push(
    horizonGeo, horizonMat, discGeo, discMatA, discMatB, lipGeo, lipMat,
    bandGeo, bandMat, infallGeo, infallMat, beamGeo, beamMat,
  );

  const animated = [horizonMat, discMatA, lipMat, bandMat, beamMat];
  return {
    root,
    core,
    update(time: number, ptrX: number, ptrY: number) {
      tick(animated, time);
      discMatB.uniforms.uTime.value = time * 1.35 + 4.0;
      infallMat.uniforms.uTime.value = time;
      lip.rotation.z = time * 0.9;
      bandA.rotation.y = Math.sin(time * 0.3) * 0.18;
      bandA.rotation.z = time * 0.35;
      bandB.rotation.y = -Math.sin(time * 0.24) * 0.14;
      bandB.rotation.z = -time * 0.22;
      core.rotation.x = 0.42 + (ptrY - 0.5) * 0.12;
      core.rotation.z = 0.1 + (ptrX - 0.5) * 0.12;
      core.position.y = Math.sin(time * 0.8) * 0.06;
    },
  } satisfies Sculpture & { core: Group };
}

// Tapered organic filament: thick at the root, hair-thin at the tip.
export function taperedTube(
  points: Vector3[],
  segments: number,
  radial: number,
  r0: number,
  r1: number,
  bump = 0.18,
  /** Optional radius multiplier along the tube (u = 0 start, 1 end). */
  profile?: (u: number) => number,
): BufferGeometry {
  const verts: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  // Uniform Catmull-Rom through the control points.
  const sample = (u: number) => {
    const n = points.length - 1;
    const f = MathUtils.clamp(u, 0, 1) * n;
    const i = Math.min(n - 1, Math.floor(f));
    const t = f - i;
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(n, i + 2)];
    const t2 = t * t;
    const t3 = t2 * t;
    const c = (a: number, b: number, cc: number, d: number) =>
      0.5 * (2 * b + (-a + cc) * t + (2 * a - 5 * b + 4 * cc - d) * t2 + (-a + 3 * b - 3 * cc + d) * t3);
    return new Vector3(c(p0.x, p1.x, p2.x, p3.x), c(p0.y, p1.y, p2.y, p3.y), c(p0.z, p1.z, p2.z, p3.z));
  };
  let prevNormal = new Vector3(0, 0, 1);
  for (let i = 0; i <= segments; i += 1) {
    const u = i / segments;
    const p = sample(u);
    const tan = sample(Math.min(1, u + 0.002)).sub(sample(Math.max(0, u - 0.002))).normalize();
    let normal = prevNormal.clone().sub(tan.clone().multiplyScalar(prevNormal.dot(tan)));
    if (normal.lengthSq() < 1e-6) normal = new Vector3(1, 0, 0).cross(tan);
    normal.normalize();
    prevNormal = normal;
    const binormal = new Vector3().crossVectors(tan, normal).normalize();
    const radius = MathUtils.lerp(r0, r1, Math.pow(u, 0.8)) * (1 + bump * Math.sin(u * 40)) * (profile ? profile(u) : 1);
    for (let j = 0; j <= radial; j += 1) {
      const ang = (j / radial) * Math.PI * 2;
      const nx = Math.cos(ang);
      const ny = Math.sin(ang);
      verts.push(
        p.x + (normal.x * nx + binormal.x * ny) * radius,
        p.y + (normal.y * nx + binormal.y * ny) * radius,
        p.z + (normal.z * nx + binormal.z * ny) * radius,
      );
      uvs.push(u, j / radial);
    }
  }
  for (let i = 0; i < segments; i += 1) {
    for (let j = 0; j < radial; j += 1) {
      const a = i * (radial + 1) + j;
      const b = a + radial + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
