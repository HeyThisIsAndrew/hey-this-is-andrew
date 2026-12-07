import {
  NormalBlending,
  AdditiveBlending,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  MathUtils,
  Mesh,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from 'three';

// Venom's fluorescent deep-sea accents (shader-only; Doc 2 palette).
const ORCHID: [number, number, number] = [0.9529, 0.302, 1.0]; // #F34DFF Electric Orchid
const CORAL: [number, number, number] = [0.9529, 0.302, 1.0]; // #F34DFF Cellular Coral
const CYAN: [number, number, number] = [0.0, 0.9608, 1.0]; // #00F5FF Fluorescent Cyan

/** A bubble as the eye sees it: clear centre, refracted rim, specular glints. */
export const GLSL_BUBBLE_SPRITE = /* glsl */ `
  // A sphere imposter: per-pixel normal of a real 3D bubble, so it shades
  // like one from any angle. Thin-film iridescence by view angle, a bright
  // environment from the surface above, a dark abyss below, a specular key
  // and fill, the focused caustic on the far side and a gentle wobble.
  // Returns premultiplied colour; a is coverage for normal blending.
  vec3 bubbleSprite(vec2 pc, float seed, float t, out float a) {
    vec3 cyan = vec3(0.0, 0.9608, 1.0);
    vec3 ivory = vec3(0.898, 0.882, 0.839);
    vec3 uvc = vec3(0.5922, 0.2784, 1.0);
    vec3 orchid = vec3(0.9529, 0.302, 1.0);
    vec3 bio = vec3(0.0, 0.851, 0.5647);
    vec3 abyss = vec3(0.0275, 0.1098, 0.0824);
    vec2 p = (pc - 0.5) * 2.0;
    p.y = -p.y;
    // Wobble: an oscillating squash along a slowly turning axis.
    float ang = seed * 6.2832 + t * 0.6;
    float cs = cos(ang), sn = sin(ang);
    vec2 q = vec2(cs * p.x + sn * p.y, -sn * p.x + cs * p.y);
    float w = 0.06 * sin(t * (5.0 + seed * 4.0) + seed * 31.0);
    q *= vec2(1.0 + w, 1.0 - w) * 1.1;
    p = vec2(cs * q.x - sn * q.y, sn * q.x + cs * q.y);
    float r2 = dot(p, p);
    if (r2 >= 1.0) { a = 0.0; return vec3(0.0); }
    float r = sqrt(r2);
    vec3 N = vec3(p, sqrt(1.0 - r2));
    float ndv = N.z;
    vec3 R = 2.0 * ndv * N - vec3(0.0, 0.0, 1.0);
    float fres = 0.03 + 0.97 * pow(1.0 - ndv, 3.2);
    // Environment: the lit surface above, the abyss below.
    float sky = smoothstep(-0.25, 0.85, R.y);
    vec3 env = mix(abyss + cyan * 0.12, mix(cyan, ivory, 0.6) * 1.2, sky);
    // Thin-film interference shifts with angle and time, kept on palette.
    float film = ndv * 2.6 + seed * 3.0 + t * 0.15;
    vec3 band = 0.5 + 0.5 * cos(6.2832 * (film + vec3(0.0, 0.33, 0.67)));
    vec3 irid = (cyan * band.x + uvc * band.y + orchid * band.z * 0.6 + bio * 0.25) / (band.x + band.y + band.z * 0.6 + 0.25);
    vec3 col = env * fres * 0.8 + irid * fres * 0.75;
    // Specular key (upper left) and a soft fill (lower right).
    vec3 L1 = normalize(vec3(-0.45, 0.62, 0.64));
    vec3 L2 = normalize(vec3(0.55, -0.4, 0.73));
    float s1 = pow(max(dot(R, L1), 0.0), 120.0) * 2.6;
    float s2 = pow(max(dot(R, L2), 0.0), 26.0) * 0.35;
    col += ivory * s1 + cyan * s2;
    // Light focused through the sphere lands on the far side.
    float caus = smoothstep(0.42, 0.0, length(p - vec2(0.3, -0.36))) * (0.18 + 0.1 * sin(t * 2.0 + seed * 9.0));
    col += mix(cyan, ivory, 0.4) * caus;
    // Dark refracted interior ring just inside the rim (total internal reflection).
    float tir = smoothstep(0.7, 0.9, r) * (1.0 - smoothstep(0.9, 0.985, r));
    float aa = 1.0 - smoothstep(0.965, 1.0, r);
    a = clamp(0.1 + fres * 0.85 + tir * 0.22 + s1 + caus * 0.5, 0.0, 1.0) * aa;
    return col * aa;
  }
`;

const FOG_DENSITY = 0.028;

const FOG = /* glsl */ `
  uniform float uFogDensity;
  varying float vFogDepth;
  float fogFactor() { float d = uFogDensity * vFogDepth; return 1.0 - exp(-d * d); }
`;

// ── State 06: botanical veins framing the L-03 knot ─────────────────────────
const WATER_SURFACE_VERT = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vNormalDir;
  varying vec3 vViewVec;
  varying float vFogDepth;
  float h(vec2 p) {
    return sin(p.x * 0.55 + uTime * 0.9) * cos(p.y * 0.42 - uTime * 0.7) * 0.2
      + sin(dot(p, vec2(0.8, 0.6)) * 1.1 - uTime * 1.3) * 0.09
      + sin(dot(p, vec2(-0.5, 0.86)) * 1.9 + uTime * 1.9) * 0.045
      + sin(dot(p, vec2(0.97, -0.24)) * 3.3 - uTime * 2.6) * 0.018;
  }
  void main() {
    vUv = uv;
    vec3 pos = position;
    pos.z += h(pos.xy);
    float e = 0.05;
    vec3 n = normalize(vec3(-(h(pos.xy + vec2(e, 0.0)) - h(pos.xy - vec2(e, 0.0))) / (2.0 * e),
                            -(h(pos.xy + vec2(0.0, e)) - h(pos.xy - vec2(0.0, e))) / (2.0 * e), 1.0));
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    vNormalDir = normalize(normalMatrix * n);
    vViewVec = -mv.xyz;
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const WATER_SURFACE_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vNormalDir;
  varying vec3 vViewVec;
  ${FOG}
  // Fine ripples (fragment-rate) layered on the vertex swell.
  vec2 ripple(vec2 p, float t) {
    vec2 g = vec2(0.0);
    g += vec2(0.8, 0.6) * cos(dot(p, vec2(0.8, 0.6)) * 3.0 - t * 1.6) * 0.05;
    g += vec2(-0.6, 0.8) * cos(dot(p, vec2(-0.6, 0.8)) * 4.6 + t * 2.0) * 0.035;
    g += vec2(0.2, -0.98) * cos(dot(p, vec2(0.2, -0.98)) * 7.4 - t * 2.6) * 0.022;
    g += vec2(-0.93, -0.37) * cos(dot(p, vec2(-0.93, -0.37)) * 11.0 + t * 3.3) * 0.012;
    return g;
  }
  float caustic(vec2 p, float t) {
    vec2 q = p;
    float c = 0.0;
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      q += vec2(sin(q.y * 1.7 + t * (0.6 + 0.1 * fi)), cos(q.x * 1.5 - t * (0.5 + 0.13 * fi))) * 0.42;
      c += abs(sin(q.x * 2.1 + q.y * 1.3));
    }
    c /= 3.0;
    return pow(1.0 - c, 4.0);
  }
  void main() {
    vec2 centered = (vUv - 0.5) * 2.0;
    float radial = 1.0 - smoothstep(0.55, 1.0, length(centered));
    if (radial < 0.005) discard;
    vec3 cyan = vec3(0.0, 0.9608, 1.0);
    vec3 uvc = vec3(0.5922, 0.2784, 1.0);
    vec3 ivory = vec3(0.898, 0.882, 0.839);
    vec3 deep = vec3(0.0275, 0.1098, 0.0824);
    vec3 carbon = vec3(0.0314, 0.0431, 0.0353);
    vec2 wp = vUv * 48.0;
    vec2 g = ripple(wp, uTime);
    // Fine ripples fade with distance so they never alias into blocks.
    float near = 1.0 - smoothstep(5.0, 16.0, length(vViewVec));
    vec3 N = normalize(normalize(vNormalDir) + vec3(g.x, 0.0, g.y) * 0.9 * near);
    vec3 V = normalize(vViewVec);
    float col_a;
    vec3 col;
    if (gl_FrontFacing) {
      // From above: Schlick fresnel between the deep body and a reflected
      // night sky (ultraviolet → cyan haze), with moving sun glints.
      float cosT = clamp(dot(N, V), 0.0, 1.0);
      float F = 0.02 + 0.98 * pow(1.0 - cosT, 5.0);
      vec3 R = reflect(-V, N);
      vec3 sky = mix(uvc * 0.35, cyan * 0.55, smoothstep(-0.1, 0.5, R.y)) + ivory * 0.05;
      float c = caustic(wp * 0.3, uTime * 0.8);
      vec3 body = deep * 0.7 + cyan * c * 0.08 + uvc * 0.03;
      col = mix(body, sky, F);
      vec3 sun = normalize(vec3(-0.35, 0.55, -0.75));
      // Broad, soft glints: sharp ones alias on the ripples and bloom into blocks.
      float glint = pow(max(dot(R, sun), 0.0), 48.0);
      // Broad sun path plus tight glints riding the ripples.
      float path = pow(max(dot(R, sun), 0.0), 18.0);
      col += ivory * (glint * 0.22 + path * 0.06);
      col = min(col, vec3(0.75));
      col += cyan * pow(1.0 - cosT, 3.0) * 0.12;
      col_a = 0.62 + F * 0.3;
    } else {
      // From below: Snell's window overhead (refracted sky, bright ring at
      // the critical angle) and total internal reflection everywhere else.
      vec3 Nd = -N;
      float cosI = clamp(dot(Nd, V), 0.0, 1.0);
      float inWindow = smoothstep(0.62, 0.7, cosI);
      float c = caustic(wp * 0.35, uTime * 0.9);
      float c2 = caustic(wp * 0.55 + 3.1, -uTime * 0.7);
      vec3 window = mix(cyan * 0.7, ivory * 0.85, smoothstep(0.75, 1.0, cosI)) * (0.55 + c * 0.6);
      float ring = exp(-pow((cosI - 0.665) * 40.0, 2.0));
      vec3 tir = carbon * 0.6 + deep * 0.8 + cyan * (c * 0.32 + c2 * 0.18) + uvc * 0.06 * c2;
      col = mix(tir, window, inWindow) + mix(cyan, ivory, 0.5) * ring * 0.6;
      col_a = mix(0.78, 0.92, inWindow);
    }
    float alpha = radial * col_a * (1.0 - 0.5 * fogFactor());
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
  }
`;

const LIGHT_SHAFT_VERT = /* glsl */ `
  varying vec2 vUv;
  varying float vFogDepth;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const LIGHT_SHAFT_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform float uGain;
  varying vec2 vUv;
  ${FOG}
  void main() {
    float x = vUv.x + 0.04 * sin(vUv.y * 4.0 + uTime * 0.5 + uSeed * 6.0);
    float horiz = pow(clamp(1.0 - abs(x * 2.0 - 1.0), 0.0, 1.0), 1.8);
    float vert = smoothstep(0.0, 0.35, vUv.y) * pow(vUv.y, 0.7);
    // Moving caustic striations: the sheets are cut by the ripples overhead.
    float s = sin(x * 31.0 + uTime * 1.3 + sin(vUv.y * 3.0 + uTime) * 1.5 + uSeed * 20.0);
    float s2 = sin(x * 13.0 - uTime * 0.8 + uSeed * 9.0);
    float striation = 0.45 + 0.35 * s * s + 0.2 * s2;
    float flicker = 0.75 + 0.25 * sin(uTime * 0.9 + uSeed * 12.0);
    vec3 col = mix(vec3(0.0, 0.851, 0.5647), vec3(0.0, 0.9608, 1.0), vUv.y);
    float a = horiz * vert * striation * flicker * uGain * (1.0 - fogFactor());
    gl_FragColor = vec4(col * a, 1.0);
  }
`;

const JELLY_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  uniform float uNebula;
  varying vec3 vNormalDir;
  varying vec3 vViewVec;
  varying vec3 vObj;
  varying float vFogDepth;
  varying float vNebula;
  void main() {
    vec3 pos = position;
    float pulse = sin(uTime * 1.6 + uPhase);
    float skirt = smoothstep(0.3, -0.1, pos.y);
    pos.xz *= 1.0 + skirt * pulse * 0.16 + uNebula * (1.8 + 0.9 * sin(uPhase + pos.x * 4.0));
    pos.y = pos.y * (1.0 - pulse * 0.06 - uNebula * 0.55) + sin(pos.x * 3.0 + uTime) * 0.45 * uNebula;
    vObj = position;
    vNebula = uNebula;
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    vNormalDir = normalize(normalMatrix * normal);
    vViewVec = -mv.xyz;
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const JELLY_FRAG = /* glsl */ `
  varying vec3 vNormalDir;
  varying vec3 vViewVec;
  varying vec3 vObj;
  varying float vNebula;
  uniform vec3 uTint;
  uniform vec3 uRim;
  uniform float uTime;
  uniform float uPhase;
  ${FOG}
  void main() {
    float nv = clamp(abs(dot(normalize(vNormalDir), normalize(vViewVec))), 0.0, 1.0);
    float fres = pow(1.0 - nv, mix(3.0, 1.35, vNebula));
    vec3 biolum = vec3(0.0, 0.851, 0.5647);
    vec3 uvViolet = vec3(0.5922, 0.2784, 1.0);
    float ribs = pow(abs(sin(atan(vObj.z, vObj.x) * 8.0)), 24.0);
    float gonad = smoothstep(0.1, 0.0, abs(length(vObj.xz) - 0.16)) * smoothstep(0.05, 0.3, vObj.y);
    float throb = 0.82 + 0.18 * sin(uTime * 1.7 + uPhase);
    vec3 col = mix(uTint, uvViolet, vNebula * 0.65) * (0.16 + 0.84 * fres) * 1.05 * throb;
    col += uRim * pow(fres, 2.2) * (0.55 + 0.45 * vNebula);
    col += mix(biolum, uRim, 0.4) * ribs * 0.22 * (0.3 + fres);
    col += uRim * gonad * 0.5 * throb;
    float nebulaFade = 1.0 - smoothstep(0.65, 1.0, vNebula);
    float a = (1.0 - fogFactor()) * smoothstep(-0.32, 0.05, vObj.y + 0.3) * nebulaFade;
    gl_FragColor = vec4(col * a, 1.0);
  }
`;

const TENDRIL_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  varying float vAlong;
  varying float vFogDepth;
  void main() {
    vec3 p = position;
    float d = clamp(-p.y / 2.4, 0.0, 1.0);
    p.x += sin(-p.y * 2.6 + uTime * 1.6 + uPhase + p.z * 9.0) * 0.12 * d;
    p.z += cos(-p.y * 2.1 + uTime * 1.2 + uPhase) * 0.08 * d;
    vAlong = d;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const TENDRIL_FRAG = /* glsl */ `
  varying float vAlong;
  uniform vec3 uTint;
  uniform vec3 uRim;
  ${FOG}
  void main() {
    vec3 c = mix(uTint, uRim, vAlong * 0.7);
    gl_FragColor = vec4(c * 0.5 * (1.0 - vAlong) * (1.0 - fogFactor()), 1.0);
  }
`;

const BUBBLE_VERT = /* glsl */ `
attribute vec3 aSeed;
uniform float uTime;
uniform float uHeight;
varying float vAlpha;
varying float vSeed;

void main() {
  vec3 pos = position;
  float cycle = fract(aSeed.x + uTime * (0.045 + aSeed.y * 0.04));
  pos.y = -uHeight + cycle * uHeight;
  // Bubbles spiral as they rise (bigger ones zig-zag wider), and the whole
  // column sways with the current.
  float ph = uTime * (2.2 + aSeed.y * 2.6) + aSeed.x * 40.0;
  float rad = 0.08 + 0.28 * aSeed.z;
  pos.x += sin(ph) * rad + sin(uTime * 0.35 + aSeed.x * 12.0) * 0.45;
  pos.z += cos(ph) * rad * 0.8 + cos(uTime * 0.28 + aSeed.z * 10.0) * 0.35;
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp((60.0 + aSeed.z * aSeed.z * 220.0) / max(1.0, -mv.z), 3.0, 72.0);
  vSeed = aSeed.x;
  vAlpha = smoothstep(0.0, 0.14, cycle) * smoothstep(1.0, 0.82, cycle) * (0.35 + aSeed.y * 0.45);
}
`;

const BUBBLE_FRAG = /* glsl */ `
precision highp float;
varying float vAlpha;
varying float vSeed;
uniform float uTime;
${GLSL_BUBBLE_SPRITE}
void main() {
  float a;
  vec3 col = bubbleSprite(gl_PointCoord, vSeed, uTime, a);
  if (a * vAlpha < 0.004) discard;
  gl_FragColor = vec4(col * vAlpha * 1.3, a * vAlpha);
}
`;

export interface BotanicalOceanicController {
  oceanicGroup: Group;
  /** Anchor the layers to the hero sculptures for the current viewport. */
  layout: (opts: { knotX: number; organismX: number; mobile: boolean }) => void;
  update: (elapsed: number, cameraY: number, ptrX: number, ptrY: number, morph?: number) => void;
}

export const KNOT_Y = -68;
export const WATER_Y = -79.6;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

export function createBotanicalOceanicLayers(options: {
  isMobile: boolean;
  disposables: { dispose: () => void }[];
}): BotanicalOceanicController {
  const { isMobile, disposables } = options;
  const rand = rng(77123);

  // ── 2. State 07: oceanic caustic water surface & abyss ──────────────────
  const oceanicGroup = new Group();
  oceanicGroup.position.set(1.5, WATER_Y, -1.2);
  oceanicGroup.visible = false;

  const waterGeo = new PlaneGeometry(48, 48, isMobile ? 28 : 56, isMobile ? 28 : 56);
  const waterMat = new ShaderMaterial({
    vertexShader: WATER_SURFACE_VERT,
    fragmentShader: WATER_SURFACE_FRAG,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uFogDensity: { value: FOG_DENSITY * 0.55 },
    },
  });
  const waterSurface = new Mesh(waterGeo, waterMat);
  waterSurface.rotation.x = -Math.PI / 2;
  oceanicGroup.add(waterSurface);
  disposables.push(waterGeo, waterMat);

  // Volumetric caustic light sheets falling from the surface through the chamber.
  const shaftMats: ShaderMaterial[] = [];
  const shaftGeo = new PlaneGeometry(1, 17, 1, 1);
  disposables.push(shaftGeo);
  const shaftSpecs = isMobile
    ? [
        { x: -1.8, z: -3.2, w: 1.6, rz: 0.12, ry: 0.3, seed: 0.1, gain: 0.2 },
        { x: 0.2, z: -4.4, w: 2.6, rz: -0.06, ry: -0.2, seed: 0.47, gain: 0.24 },
        { x: 1.9, z: -2.6, w: 1.4, rz: -0.15, ry: -0.35, seed: 0.83, gain: 0.18 },
      ]
    : [
        { x: -4.6, z: -3.8, w: 2.4, rz: 0.16, ry: 0.35, seed: 0.1, gain: 0.14 },
        { x: -1.8, z: -5.2, w: 3.4, rz: 0.08, ry: 0.15, seed: 0.33, gain: 0.18 },
        { x: 0.4, z: -3.4, w: 2.2, rz: -0.05, ry: -0.1, seed: 0.58, gain: 0.26 },
        { x: 2.6, z: -4.6, w: 3.0, rz: -0.12, ry: -0.3, seed: 0.71, gain: 0.22 },
        { x: 4.8, z: -6.2, w: 2.6, rz: -0.2, ry: -0.42, seed: 0.92, gain: 0.16 },
      ];
  for (const s of shaftSpecs) {
    const mat = new ShaderMaterial({
      vertexShader: LIGHT_SHAFT_VERT,
      fragmentShader: LIGHT_SHAFT_FRAG,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uSeed: { value: s.seed },
        uGain: { value: s.gain },
        uFogDensity: { value: FOG_DENSITY * 0.6 },
      },
    });
    const shaft = new Mesh(shaftGeo, mat);
    shaft.scale.x = s.w;
    shaft.position.set(s.x, -8.3, s.z);
    shaft.rotation.set(0, s.ry, s.rz);
    oceanicGroup.add(shaft);
    shaftMats.push(mat);
    disposables.push(mat);
  }

  // Ascending bubbles & marine particles
  const bubbleCount = isMobile ? 90 : 210;
  const bubbleHeight = 17;
  const bPos = new Float32Array(bubbleCount * 3);
  const bSeed = new Float32Array(bubbleCount * 3);
  for (let i = 0; i < bubbleCount; i += 1) {
    const ang = rand() * Math.PI * 2;
    const rad = 1.6 + rand() * (isMobile ? 3.2 : 5.4);
    bPos[i * 3] = Math.cos(ang) * rad;
    bPos[i * 3 + 1] = -rand() * bubbleHeight;
    bPos[i * 3 + 2] = Math.sin(ang) * rad - 1.4;
    bSeed[i * 3] = rand();
    bSeed[i * 3 + 1] = rand();
    bSeed[i * 3 + 2] = rand();
  }
  const bubbleGeo = new BufferGeometry();
  bubbleGeo.setAttribute('position', new Float32BufferAttribute(bPos, 3));
  bubbleGeo.setAttribute('aSeed', new Float32BufferAttribute(bSeed, 3));
  const bubbleMat = new ShaderMaterial({
    vertexShader: BUBBLE_VERT,
    fragmentShader: BUBBLE_FRAG,
    transparent: true,
    depthWrite: false,
    // Premultiplied normal blending: the bubble body slightly occludes what
    // is behind it, as a real refracting sphere does, instead of only adding light.
    blending: NormalBlending,
    premultipliedAlpha: true,
    uniforms: {
      uTime: { value: 0 },
      uHeight: { value: bubbleHeight },
    },
  });
  const bubblePoints = new Points(bubbleGeo, bubbleMat);
  bubblePoints.frustumCulled = false;
  oceanicGroup.add(bubblePoints);
  disposables.push(bubbleGeo, bubbleMat);

  // Ethereal jellyfish drifting deep in the fog.
  const jellyGeo = new SphereGeometry(0.4, isMobile ? 18 : 28, isMobile ? 10 : 16, 0, Math.PI * 2, 0, Math.PI * 0.55);
  disposables.push(jellyGeo);
  const jellies: { group: Group; mats: ShaderMaterial[]; baseX: number; baseY: number; phase: number }[] = [];
  const jellySpecs = isMobile
    ? [
        { x: -1.4, y: -6.6, z: -4.2, scale: 0.85, phase: 0.4, tint: ORCHID, rim: CORAL },
        { x: 1.6, y: -10.6, z: -5.6, scale: 0.7, phase: 2.6, tint: CORAL, rim: ORCHID },
      ]
    : [
        { x: 3.6, y: -6.4, z: -4.8, scale: 1.0, phase: 0.4, tint: ORCHID, rim: CORAL },
        { x: 5.4, y: -10.2, z: -7.6, scale: 0.8, phase: 2.6, tint: CORAL, rim: ORCHID },
        { x: -1.4, y: -12.6, z: -9.5, scale: 0.9, phase: 4.1, tint: CYAN, rim: ORCHID },
        { x: 2.2, y: -14.2, z: -8.4, scale: 0.6, phase: 5.3, tint: ORCHID, rim: CYAN },
      ];
  const tendrilCount = isMobile ? 5 : 8;
  for (const js of jellySpecs) {
    const jGroup = new Group();
    jGroup.position.set(js.x, js.y, js.z);
    jGroup.scale.setScalar(js.scale);
    const bellMat = new ShaderMaterial({
      vertexShader: JELLY_VERT,
      fragmentShader: JELLY_FRAG,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPhase: { value: js.phase },
        uNebula: { value: 0 },
        uTint: { value: new Color(...js.tint) },
        uRim: { value: new Color(...js.rim) },
        uFogDensity: { value: FOG_DENSITY },
      },
    });
    const tendrilMat = new ShaderMaterial({
      vertexShader: TENDRIL_VERT,
      fragmentShader: TENDRIL_FRAG,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPhase: { value: js.phase },
        uNebula: { value: 0 },
        uTint: { value: new Color(...js.tint) },
        uRim: { value: new Color(...js.rim) },
        uFogDensity: { value: FOG_DENSITY },
      },
    });
    jGroup.add(new Mesh(jellyGeo, bellMat));
    for (let t = 0; t < tendrilCount; t += 1) {
      const a = (t / tendrilCount) * Math.PI * 2;
      const rr = 0.22 + 0.08 * Math.sin(t * 3.1);
      const len = 1.6 + rand() * 0.9;
      const tCurve = new CatmullRomCurve3([
        new Vector3(Math.cos(a) * rr, 0.02, Math.sin(a) * rr),
        new Vector3(Math.cos(a) * rr * 0.8, -len * 0.4, Math.sin(a) * rr * 0.8),
        new Vector3(Math.cos(a) * rr * 0.55, -len, Math.sin(a) * rr * 0.55),
      ]);
      const tGeo = new TubeGeometry(tCurve, 24, 0.0045, 4, false);
      jGroup.add(new Mesh(tGeo, tendrilMat));
      disposables.push(tGeo);
    }
    oceanicGroup.add(jGroup);
    jellies.push({ group: jGroup, mats: [bellMat, tendrilMat], baseX: js.x, baseY: js.y, phase: js.phase });
    disposables.push(bellMat, tendrilMat);
  }

  const layout = ({ knotX, organismX, mobile }: { knotX: number; organismX: number; mobile: boolean }) => {
    void knotX;
    void mobile;
    oceanicGroup.position.x = organismX;
  };

  const update = (elapsed: number, cameraY: number, ptrX: number, ptrY: number, morph = 3.5) => {
    const oceanVisible = cameraY < -64 && cameraY > -106;
    oceanicGroup.visible = oceanVisible;
    if (oceanVisible) {
      const nebMorph = MathUtils.smoothstep(morph, 4.15, 4.65);
      waterMat.uniforms.uTime.value = elapsed;
      bubbleMat.uniforms.uTime.value = elapsed;
      for (const sm of shaftMats) {
        sm.uniforms.uTime.value = elapsed;
      }
      for (const j of jellies) {
        for (const m of j.mats) {
          m.uniforms.uTime.value = elapsed;
          if (m.uniforms.uNebula) m.uniforms.uNebula.value = nebMorph;
        }
        j.group.position.y = j.baseY + Math.sin(elapsed * 0.5 + j.phase) * 0.45 - nebMorph * 7.5;
        j.group.position.x = j.baseX * (1 + nebMorph * 0.9) + Math.cos(elapsed * 0.3 + j.phase) * 0.25 + (ptrX - 0.5) * 0.2;
        j.group.position.z = -5.5 - nebMorph * 12.0;
        j.group.rotation.z = Math.sin(elapsed * 0.4 + j.phase) * 0.12 + MathUtils.clamp((ptrY - 0.5) * 0.12, -0.12, 0.12);
      }
    }
  };

  return { oceanicGroup, layout, update };
}
