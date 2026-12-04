import {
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
const ORCHID: [number, number, number] = [0.8353, 0.2941, 0.9216]; // #D54BEB Electric Orchid
const CORAL: [number, number, number] = [1.0, 0.3294, 0.4392]; // #FF5470 Cellular Coral
const CYAN: [number, number, number] = [0.2078, 0.851, 0.9098]; // #35D9E8 Fluorescent Cyan

const FOG_DENSITY = 0.028;

const FOG = /* glsl */ `
  uniform float uFogDensity;
  varying float vFogDepth;
  float fogFactor() { float d = uFogDensity * vFogDepth; return 1.0 - exp(-d * d); }
`;

// Height and analytic slope share the same wave phases. Broad swells move
// the mesh, finer capillary waves break up reflections without more vertices.
const WAVES = /* glsl */ `
  uniform float uTime;
  vec3 wave(vec2 p, vec2 k, float speed, float amplitude) {
    float t = dot(p,k) + speed*uTime;
    return amplitude * vec3(sin(t), k*cos(t));
  }
  vec3 swell(vec2 p) {
    return wave(p,vec2(0.73,0.28),1.04,0.115)
         + wave(p,vec2(-0.54,1.18),-1.29,0.074)
         + wave(p,vec2(1.63,-1.04),1.62,0.036);
  }
`;
const WATER_SURFACE_VERT = /* glsl */ `
  ${WAVES}
  varying vec2 vPlane;
  varying vec3 vEye;
  varying float vFogDepth;
  void main() {
    vPlane = position.xy;
    vec3 pos = position;
    pos.z += swell(vPlane).x;
    vec4 mv = modelViewMatrix * vec4(pos,1.0);
    vEye = -mv.xyz;
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;
const WATER_SURFACE_FRAG = /* glsl */ `
  ${WAVES}
  ${FOG}
  uniform mat3 normalMatrix;
  varying vec2 vPlane;
  varying vec3 vEye;
  void main() {
    vec3 w = swell(vPlane);
    vec2 p = vPlane + 0.42*w.yz;
    w += wave(p,vec2(3.2,4.9),-2.1,0.013) + wave(p,vec2(-7.1,3.1),2.7,0.008)
       + wave(p,vec2(12.0,-9.2),3.2,0.003);
    vec3 N = normalize(normalMatrix * vec3(-w.yz,1.0));
    vec3 V = normalize(vEye);
    float mu = clamp(abs(dot(N,V)),0.0,1.0);
    float fres = 0.02 + 0.98*pow(1.0-mu,5.0);
    // Water to air, n = 1.333. Soften the critical angle over rippled normals.
    float tir = gl_FrontFacing ? 0.0 : 1.0-smoothstep(0.63,0.69,mu);
    float reflection = mix(fres,1.0,tir);
    vec3 R = reflect(-V,N);
    float glint = pow(max(dot(R,normalize(vec3(-0.35,0.44,-0.83))),0.0),54.0);
    float caustic = pow(1.0-smoothstep(0.0,0.15,abs(w.y+0.63*w.z)),3.0);
    vec3 cyan = vec3(0.2078,0.851,0.9098);
    vec3 violet = vec3(0.5451,0.3608,0.9647);
    vec3 transmitted = vec3(0.0275,0.1098,0.0824) + cyan*(0.08+0.22*caustic);
    vec3 reflected = mix(violet,cyan,0.5+0.48*R.y)*(0.25+0.35*caustic+0.23*R.y);
    vec3 col = mix(transmitted,reflected,reflection) + cyan*glint*0.94;
    float contact = 1.0-smoothstep(0.0,1.5,length(vEye));
    col += cyan*contact*pow(1.0-mu,2.0)*0.62;
    float fade = (1.0-smoothstep(15.0,24.0,length(vPlane)))*(1.0-fogFactor());
    // The scene already drawn under the sheet supplies transmitted light.
    gl_FragColor = vec4(col,fade*clamp(0.17+0.51*reflection+0.32*glint+0.2*contact,0.0,0.87));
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
    float depth = 1.0-vUv.y;
    float lattice = pow(1.0-abs(sin(2.4*s+1.6*s2+vUv.y*7.0)), 6.0);
    striation += lattice * 0.7 * vUv.y;
    vec3 col = mix(vec3(0.5451,0.3608,0.9647), vec3(0.2078,0.851,0.9098), exp(-2.1*depth));
    float a = horiz * vert * striation * flicker * uGain * 1.36 * (1.0 - fogFactor());
    gl_FragColor = vec4(col * a, 1.0);
  }
`;

const JELLY_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  varying vec3 vNormalDir;
  varying vec3 vViewVec;
  varying vec3 vObj;
  varying float vFogDepth;
  void main() {
    vec3 pos = position;
    float pulse = sin(uTime * 1.6 + uPhase);
    float skirt = smoothstep(0.3, -0.1, pos.y);
    pos.xz *= 1.0 + skirt * pulse * 0.16;
    pos.y *= 1.0 - pulse * 0.06;
    vObj = position;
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
  uniform vec3 uTint;
  uniform vec3 uRim;
  uniform float uTime;
  uniform float uPhase;
  ${FOG}
  void main() {
    float nv = clamp(abs(dot(normalize(vNormalDir), normalize(vViewVec))), 0.0, 1.0);
    float fres = pow(1.0 - nv, 3.0);
    vec3 biolum = vec3(0.271, 0.839, 0.627);
    float ribs = pow(abs(sin(atan(vObj.z, vObj.x) * 8.0)), 24.0);
    float gonad = smoothstep(0.1, 0.0, abs(length(vObj.xz) - 0.16)) * smoothstep(0.05, 0.3, vObj.y);
    float throb = 0.82 + 0.18 * sin(uTime * 1.7 + uPhase);
    // Fluorescent bell: saturated body glow, hot rim, emerald ribs and a luminous core.
    vec3 col = uTint * (0.16 + 0.84 * fres) * 1.05 * throb;
    col += uRim * pow(fres, 2.2) * 0.55;
    col += mix(biolum, uRim, 0.4) * ribs * 0.22 * (0.3 + fres);
    col += uRim * gonad * 0.5 * throb;
    float a = (1.0 - fogFactor()) * smoothstep(-0.32, 0.05, vObj.y + 0.3);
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

// One point batch for rising air, plankton, entrained bubbles and spray.
// Point coordinates reconstruct a spherical normal for the lit meniscus.
const BUBBLE_VERT = /* glsl */ `
attribute vec3 aSeed;
attribute float aKind;
uniform float uTime, uPixels, uAge, uNear, uDirection;
varying float vAlpha, vSnow, vSize;
varying vec3 vTint;
void main() {
  vec3 pos = position;
  float size = pow(aSeed.z,3.0);
  float phase = aSeed.x*6.2832;
  float t = uTime*(0.55+aSeed.y);
  float diameter = 0.026+0.16*size;
  vSnow = 0.0;
  if (aKind < 1.5) {
    vSnow = step(0.5,aKind);
    float cycle = fract(aSeed.x + uTime*mix(0.032+size*0.056,0.009,vSnow));
    pos.y = -17.0*mix(1.0-cycle,cycle,vSnow);
    pos.x += 0.16*sin(t*1.8+phase)+0.12*cos(t+phase);
    pos.z += 0.15*cos(t*1.2+phase);
    diameter = mix(diameter,0.021+0.083*size,vSnow);
    vAlpha = smoothstep(0.0,0.045,cycle)*(1.0-smoothstep(0.96,1.0,cycle));
  } else {
    float age = max(0.0,uAge-aSeed.y*0.16);
    float life = age/(1.35+0.85*aSeed.z);
    float burst = smoothstep(0.0,0.13,age)*(1.0-smoothstep(0.37,1.0,life));
    float settle = 1.0-smoothstep(1.6,2.3,age);
    float spread = (1.0-exp(-1.8*age))*settle;
    pos.x += sin(phase)*spread*1.15 + 0.11*sin(t*3.0+phase);
    pos.z += spread*(0.4+1.7*aSeed.y);
    if (aKind < 2.5) {
      pos.y += -uDirection*spread*(0.5+1.4*aSeed.y) + age*settle*(0.52+size*0.9);
      diameter *= 1.42;
      vAlpha = max(0.26*uNear*(1.0-smoothstep(0.0,0.3,age)*settle),burst)
        * (1.0-smoothstep(-0.02,0.16,pos.y));
    } else {
      pos.y = age*(1.7+2.3*aSeed.z)-4.9*age*age;
      diameter *= 0.45;
      vAlpha = burst*smoothstep(-0.09,0.04,pos.y);
    }
  }
  vec4 mv = modelViewMatrix * vec4(pos,1.0);
  gl_Position = projectionMatrix * mv;
  vSize = clamp(diameter*uPixels*projectionMatrix[1][1]/max(0.2,-2.0*mv.z),2.0,92.0);
  gl_PointSize = vSize;
  vAlpha *= smoothstep(0.35,1.6,-mv.z)*(1.0-smoothstep(10.0,24.0,-mv.z));
  vec3 cyan = vec3(0.2078,0.851,0.9098);
  vec3 uv = vec3(0.5451,0.3608,0.9647);
  vec3 orchid = vec3(0.8353,0.2941,0.9216);
  vec3 coral = vec3(1.0,0.3294,0.4392);
  vTint = mix(cyan,uv,0.54*smoothstep(0.0,12.0,-pos.y));
  if (aSeed.y > 0.54) vTint = mix(uv,orchid,smoothstep(0.54,0.89,aSeed.y));
  if (aSeed.y > 0.94) vTint = coral;
  if (vAlpha < 0.002) gl_Position = vec4(2.0,2.0,2.0,1.0);
}
`;

const BUBBLE_FRAG = /* glsl */ `
varying float vAlpha, vSnow, vSize;
varying vec3 vTint;
void main() {
  vec2 p = gl_PointCoord*2.0-1.0;
  float r2 = dot(p,p);
  if (r2 > 1.0) discard;
  float aa = min(0.48,2.0/vSize);
  float mask = 1.0-smoothstep(1.0-aa,1.0,r2);
  if (vSnow > 0.5) {
    float mote = exp(-5.0*r2)+0.23*exp(-1.8*r2);
    gl_FragColor = vec4(vTint,mask*mote*vAlpha*0.87);
    return;
  }
  vec3 N = vec3(p,sqrt(max(0.0,1.0-r2)));
  float rim = pow(1.0-N.z,2.4) + 0.54*exp(-42.0*(N.z-0.38)*(N.z-0.38));
  vec3 ray = refract(vec3(0.0,0.0,-1.0),N,1.333);
  float arc = smoothstep(0.19,0.33,ray.y)*(1.0-smoothstep(0.34,0.48,ray.y));
  float spec = pow(max(0.0,dot(N,normalize(vec3(-0.38,-0.52,0.77)))),94.0);
  vec3 ivory = vec3(0.898,0.882,0.839);
  vec3 col = vTint*(0.065+rim*1.32+0.36*arc)+ivory*(spec+0.22*rim);
  col = mix(vTint*0.53,col,smoothstep(2.0,8.0,vSize));
  gl_FragColor = vec4(col,mask*vAlpha);
}
`;

export interface BotanicalOceanicController {
  oceanicGroup: Group;
  /** Anchor the layers to the hero sculptures for the current viewport. */
  layout: (opts: { knotX: number; organismX: number; mobile: boolean }) => void;
  update: (elapsed: number, cameraY: number, ptrX: number, ptrY: number, pixels?: number) => void;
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

  const waterGeo = new PlaneGeometry(48, 48, isMobile ? 64 : 104, isMobile ? 64 : 104);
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

  // Keep the particle distribution independent of the jellyfish animation.
  const particleRand = rng(9176);
  const counts = isMobile ? [145, 540, 150, 35] : [320, 1350, 330, 72];
  const positions: number[] = [], seeds: number[] = [], kinds: number[] = [];
  for (const [kind, count] of counts.entries()) {
    for (let i = 0; i < count; i++) {
      const surface = kind >= 2;
      positions.push((particleRand()-0.5)*(surface ? 8 : 18),
        surface ? -0.1-particleRand()*1.8 : 0, surface ? 1+particleRand()*5.8 : -7+particleRand()*13);
      seeds.push(particleRand(),particleRand(),particleRand());
      kinds.push(kind);
    }
  }
  const bubbleGeo = new BufferGeometry();
  bubbleGeo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  bubbleGeo.setAttribute('aSeed', new Float32BufferAttribute(seeds, 3));
  bubbleGeo.setAttribute('aKind', new Float32BufferAttribute(kinds, 1));
  const bubbleMat = new ShaderMaterial({
    vertexShader: BUBBLE_VERT, fragmentShader: BUBBLE_FRAG,
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 }, uPixels: { value: 900 }, uAge: { value: 0 },
      uNear: { value: 0 }, uDirection: { value: 1 },
    },
  });
  const bubblePoints = new Points(bubbleGeo, bubbleMat);
  bubblePoints.name = 'marine-particles';
  bubblePoints.frustumCulled = false;
  bubblePoints.renderOrder = 1;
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
    bubblePoints.position.x = -organismX;
  };

  // A small dead band prevents camera bob at the interface from continually
  // restarting the burst. Re-arm on either side, including on reverse scroll.
  let side = 0;
  let crossedAt = -Infinity;
  const update = (elapsed: number, cameraY: number, ptrX: number, ptrY: number, pixels = 900) => {
    const distance = cameraY - WATER_Y;
    const next = Math.abs(distance) > 0.035 ? Math.sign(distance) : side;
    if (side && next !== side) {
      crossedAt = elapsed;
      bubbleMat.uniforms.uDirection.value = side;
    }
    side = next;
    const oceanVisible = cameraY < -64 && cameraY > -98;
    oceanicGroup.visible = oceanVisible;
    if (oceanVisible) {
      waterMat.uniforms.uTime.value = elapsed;
      bubbleMat.uniforms.uTime.value = elapsed;
      bubbleMat.uniforms.uPixels.value = pixels;
      const age = elapsed - crossedAt;
      bubbleMat.uniforms.uAge.value = age < 2.5 ? age : 0;
      bubbleMat.uniforms.uNear.value = 1 - MathUtils.smoothstep(Math.abs(distance), 0, 1.6);
      for (const sm of shaftMats) {
        sm.uniforms.uTime.value = elapsed;
      }
      for (const j of jellies) {
        for (const m of j.mats) m.uniforms.uTime.value = elapsed;
        j.group.position.y = j.baseY + Math.sin(elapsed * 0.5 + j.phase) * 0.45;
        j.group.position.x = j.baseX + Math.cos(elapsed * 0.3 + j.phase) * 0.25 + (ptrX - 0.5) * 0.2;
        j.group.rotation.z = Math.sin(elapsed * 0.4 + j.phase) * 0.12 + MathUtils.clamp((ptrY - 0.5) * 0.12, -0.12, 0.12);
      }
    }
  };

  return { oceanicGroup, layout, update };
}
