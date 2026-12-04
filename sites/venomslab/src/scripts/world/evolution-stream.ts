// ════════════════════════════════════════════════════════════════════════
// DEPTH FIELD — plankton, far stars and nebula veils at every depth.
//
// Venom's Doc 2 §4 binding correction: the DNA appears at State 04 only, so
// this layer no longer carries a helix through the page. It keeps the world
// between states alive (dust, motes, volumetric veils) so the camera always
// travels through something. The tree lives in spine-tree.ts.
//
// Rules honoured: no lights, custom ShaderMaterials only, every geometry and
// material is pushed to `disposables`, and every band is culled by camera Y.
// ════════════════════════════════════════════════════════════════════════

import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  MathUtils,
  Mesh,
  Points,
  ShaderMaterial,
} from 'three';

type Disposables = { dispose: () => void }[];

// Depth palette shared by the field shaders (fluorescents are shader-only).
const GLSL_EVO = /* glsl */ `
  vec3 evoColor(float y) {
    float t = -y;
    vec3 emer = vec3(0.0, 0.5608, 0.3961);    // #008F65 Venom Emerald
    vec3 bio = vec3(0.2706, 0.8392, 0.6275);  // #45D6A0 Bioluminescence
    vec3 cyan = vec3(0.2078, 0.851, 0.9098);  // #35D9E8 Fluorescent Cyan
    vec3 orch = vec3(0.8353, 0.2941, 0.9216); // #D54BEB Electric Orchid
    vec3 uvc = vec3(0.5451, 0.3608, 0.9647);  // #8B5CF6 Ultraviolet
    vec3 c = mix(emer, bio, smoothstep(8.0, 40.0, t));
    c = mix(c, cyan, smoothstep(78.0, 90.0, t) * 0.7);
    c = mix(c, orch, smoothstep(88.0, 100.0, t) * 0.55);
    c = mix(c, uvc, smoothstep(97.0, 108.0, t) * 0.75);
    return c;
  }
`;

const DUST_VERT = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uTime;
  uniform float uPixels;
  varying float vY;
  varying float vSeed;
  varying float vDepth;
  void main() {
    vec3 p = position;
    p.x += sin(uTime * 0.07 + aSeed.x * 6.28) * 0.4 * aSeed.z;
    p.y += sin(uTime * 0.11 + aSeed.y * 6.28) * 0.3 * aSeed.z;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vY = p.y;
    vSeed = aSeed.w;
    vDepth = -mv.z;
    gl_PointSize = clamp(uPixels * (0.008 + 0.02 * aSeed.z) / max(0.5, -mv.z), 1.0, 6.0);
    gl_Position = projectionMatrix * mv;
  }
`;

const DUST_FRAG = /* glsl */ `
  uniform float uTime;
  varying float vY;
  varying float vSeed;
  varying float vDepth;
  ${GLSL_EVO}
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.05, d);
    float tw = 0.4 + 0.6 * pow(0.5 + 0.5 * sin(uTime * (0.6 + vSeed * 1.8) + vSeed * 53.0), 3.0);
    vec3 col = mix(evoColor(vY), vec3(0.898, 0.882, 0.839), 0.35 * step(0.82, vSeed));
    float atten = exp(-pow(vDepth * 0.02, 2.0));
    gl_FragColor = vec4(col * a * tw * 0.55 * atten, 1.0);
  }
`;

const VEIL_VERT = /* glsl */ `
  attribute vec2 aCorner;
  attribute float aSize;
  attribute float aSeed;
  varying vec2 vUv;
  varying float vY;
  varying float vSeed;
  void main() {
    vec4 center = modelViewMatrix * vec4(position, 1.0);
    center.xy += aCorner * aSize;
    vUv = aCorner;
    vY = position.y;
    vSeed = aSeed;
    gl_Position = projectionMatrix * center;
  }
`;

const VEIL_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying float vY;
  varying float vSeed;
  ${GLSL_EVO}
  void main() {
    float r = length(vUv);
    float ang = atan(vUv.y, vUv.x);
    float wisp = 0.75 + 0.25 * sin(ang * 3.0 + vSeed * 9.0 + uTime * 0.05) * sin(r * 5.0 - uTime * 0.07 + vSeed * 4.0);
    float a = exp(-r * r * 3.2) * wisp;
    gl_FragColor = vec4(evoColor(vY - 6.0 * vSeed) * a * 0.075, 1.0);
  }
`;


// Microorganisms: procedural diatoms, radiolarians and ciliates drawn in the
// point sprite. They sit in the mid layer so the gaps between states read as
// living water, with parallax against the dust behind them.
const ORG_VERT = /* glsl */ `
  attribute vec4 aSeed;
  attribute float aType;
  uniform float uTime;
  uniform float uPixels;
  uniform float uCamY;
  varying float vY;
  varying vec4 vSeed;
  varying float vType;
  varying float vFade;
  void main() {
    vec3 p = position;
    float t = uTime * (0.05 + 0.05 * aSeed.z);
    p.x += sin(t + aSeed.x * 6.28) * 0.55;
    p.y += sin(t * 0.8 + aSeed.y * 6.28) * 0.4 + 0.12 * sin(uTime * 0.6 + aSeed.w * 30.0);
    p.z += cos(t * 0.7 + aSeed.w * 6.28) * 0.35;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float dist = max(1.0, -mv.z);
    vY = p.y;
    vSeed = aSeed;
    vType = aType;
    // Fade near the camera (no screen-filling sprites) and far from the current depth.
    vFade = smoothstep(3.5, 7.0, dist) * (1.0 - smoothstep(13.0, 22.0, abs(p.y - uCamY)));
    gl_PointSize = clamp(uPixels * (0.22 + 0.5 * aSeed.z * aSeed.z) / dist, 3.0, 84.0);
    gl_Position = projectionMatrix * mv;
  }
`;

const ORG_FRAG = /* glsl */ `
  uniform float uTime;
  varying float vY;
  varying vec4 vSeed;
  varying float vType;
  varying float vFade;
  ${GLSL_EVO}
  float ring(float r, float c, float w) { return smoothstep(w, 0.0, abs(r - c)); }
  void main() {
    vec2 q = gl_PointCoord - 0.5;
    float rot = vSeed.x * 6.28 + uTime * (0.08 + 0.1 * vSeed.y) * (vSeed.w > 0.5 ? 1.0 : -1.0);
    float cs = cos(rot), sn = sin(rot);
    q = mat2(cs, -sn, sn, cs) * q;
    float r = length(q) * 2.0;
    float ang = atan(q.y, q.x);
    float shape = 0.0;
    vec3 accent;
    vec3 cyan = vec3(0.2078, 0.851, 0.9098);
    vec3 orch = vec3(0.8353, 0.2941, 0.9216);
    vec3 uvc = vec3(0.5451, 0.3608, 0.9647);
    vec3 bio = vec3(0.2706, 0.8392, 0.6275);
    vec3 coral = vec3(1.0, 0.3294, 0.4392);
    if (vType < 0.5) {
      // Diatom: frustule ring, radial ribs, pore ring.
      float ribs = smoothstep(0.82, 1.0, cos(ang * (10.0 + floor(vSeed.z * 8.0))));
      shape = ring(r, 0.82, 0.09) + ribs * step(0.3, r) * step(r, 0.82) * 0.45 + ring(r, 0.32, 0.06) * 0.6;
      accent = cyan;
    } else if (vType < 1.5) {
      // Radiolarian: lattice shell with glass spines.
      float spines = pow(max(0.0, cos(ang * (6.0 + floor(vSeed.y * 6.0)))), 40.0) * step(r, 0.98);
      float lattice = ring(r, 0.55, 0.06) * (0.6 + 0.4 * cos(ang * 18.0));
      shape = spines * 0.9 + lattice + smoothstep(0.22, 0.0, r) * 0.8;
      accent = mix(orch, uvc, vSeed.w);
    } else {
      // Ciliate: elliptical membrane, beating cilia, nucleus.
      vec2 e = q * vec2(2.0, 3.4);
      float er = length(e);
      float beat = sin(ang * 26.0 + uTime * 5.0 + vSeed.x * 20.0);
      shape = ring(er, 0.78, 0.08) + ring(er, 0.92 + 0.05 * beat, 0.04) * 0.5 + smoothstep(0.28, 0.0, length(e - vec2(0.18, 0.0))) * 0.7;
      accent = mix(bio, coral, step(0.7, vSeed.y) * smoothstep(-74.0, -84.0, vY));
    }
    shape *= smoothstep(1.0, 0.86, r);
    float pulse = 0.65 + 0.35 * sin(uTime * (0.7 + vSeed.z) + vSeed.y * 40.0);
    vec3 col = mix(evoColor(vY), accent, 0.62);
    float a = clamp(shape, 0.0, 1.0) * vFade * pulse * 0.85;
    if (a < 0.004) discard;
    gl_FragColor = vec4(col * a, 1.0);
  }
`;

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── Public API ───────────────────────────────────────────────────────────

export interface EvolutionStream {
  root: Group;
  parts: { depth: Group[] };
  layout(opts: { frame: number; knotX: number; mobile: boolean }): void;
  update(time: number, cameraY: number, pixels: number, ptrX: number): void;
}

export function createEvolutionStream(isMobile: boolean, disposables: Disposables): EvolutionStream {
  const root = new Group();
  root.name = 'depth-field';
  const rand = mulberry(0x5eed);

  // Parallax depth field: dust/plankton, far stars and nebula veils ─
  const dustMat = new ShaderMaterial({
    vertexShader: DUST_VERT,
    fragmentShader: DUST_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPixels: { value: 900 } },
  });
  const veilMat = new ShaderMaterial({
    vertexShader: VEIL_VERT,
    fragmentShader: VEIL_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
  });
  const orgMat = new ShaderMaterial({
    vertexShader: ORG_VERT,
    fragmentShader: ORG_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPixels: { value: 900 }, uCamY: { value: 0 } },
  });
  disposables.push(dustMat, veilMat, orgMat);

  const depthGroups: Group[] = [];
  const BAND = 24;
  for (let top = 10; top > -122; top -= BAND) {
    const g = new Group();
    g.userData.center = top - BAND / 2;
    const count = isMobile ? 110 : 240;
    const pos: number[] = [];
    const seed: number[] = [];
    for (let i = 0; i < count; i += 1) {
      const layer = rand();
      const z = layer < 0.55 ? -10 - rand() * 7 : -20 - rand() * 16;
      const spreadX = 7 + Math.abs(z) * 0.62;
      pos.push((rand() - 0.5) * 2 * spreadX + 0.8, top - rand() * BAND, z);
      seed.push(rand(), rand(), layer < 0.55 ? 0.5 + rand() * 0.5 : rand() * 0.5, rand());
    }
    const dGeo = new BufferGeometry();
    dGeo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    dGeo.setAttribute('aSeed', new Float32BufferAttribute(seed, 4));
    const dust = new Points(dGeo, dustMat);
    dust.frustumCulled = false;
    g.add(dust);

    // Soft volumetric veils, billboarded in view space.
    const veils = isMobile ? 2 : 4;
    const vPos: number[] = [];
    const vCorner: number[] = [];
    const vSize: number[] = [];
    const vSeed: number[] = [];
    const vIdx: number[] = [];
    for (let i = 0; i < veils; i += 1) {
      const cx = (rand() - 0.5) * 22;
      const cy = top - rand() * BAND;
      const cz = -24 - rand() * 14;
      const size = 9 + rand() * 9;
      const sd = rand();
      const base = vPos.length / 3;
      for (const [ux, uy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        vPos.push(cx, cy, cz);
        vCorner.push(ux, uy);
        vSize.push(size);
        vSeed.push(sd);
      }
      vIdx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    // Microorganisms in the mid layer; denser where the descent is sparsest
    // (between the trunk roots and the ocean floor).
    const bandMid = top - BAND / 2;
    const sparse = bandMid < -60 && bandMid > -104 ? 1.8 : 1;
    const orgCount = Math.round((isMobile ? 30 : 92) * sparse);
    const oPos: number[] = [];
    const oSeed: number[] = [];
    const oType: number[] = [];
    for (let i = 0; i < orgCount; i += 1) {
      const z = -2.5 - rand() * 12;
      const spreadX = isMobile ? 3.2 + Math.abs(z) * 0.35 : 9 + Math.abs(z) * 0.55;
      oPos.push((rand() - 0.5) * 2 * spreadX, top - rand() * BAND, z);
      oSeed.push(rand(), rand(), rand(), rand());
      // Diatoms high, radiolarians deep, ciliates everywhere.
      const deep = MathUtils.clamp(-bandMid / 100, 0, 1);
      const u = rand();
      oType.push(u < 0.42 * (1 - deep * 0.5) ? 0 : u < 0.42 + 0.3 * deep ? 1 : 2);
    }
    const oGeo = new BufferGeometry();
    oGeo.setAttribute('position', new Float32BufferAttribute(oPos, 3));
    oGeo.setAttribute('aSeed', new Float32BufferAttribute(oSeed, 4));
    oGeo.setAttribute('aType', new Float32BufferAttribute(oType, 1));
    const orgs = new Points(oGeo, orgMat);
    orgs.frustumCulled = false;
    orgs.renderOrder = 2;
    g.add(orgs);
    disposables.push(oGeo);

    const vGeo = new BufferGeometry();
    vGeo.setAttribute('position', new Float32BufferAttribute(vPos, 3));
    vGeo.setAttribute('aCorner', new Float32BufferAttribute(vCorner, 2));
    vGeo.setAttribute('aSize', new Float32BufferAttribute(vSize, 1));
    vGeo.setAttribute('aSeed', new Float32BufferAttribute(vSeed, 1));
    vGeo.setIndex(vIdx);
    const veil = new Mesh(vGeo, veilMat);
    veil.frustumCulled = false;
    veil.renderOrder = -5;
    g.add(veil);
    disposables.push(dGeo, vGeo);
    depthGroups.push(g);
    root.add(g);
  }

  return {
    root,
    parts: { depth: depthGroups },
    layout() {},
    update(time, cameraY, pixels) {
      dustMat.uniforms.uTime.value = time;
      dustMat.uniforms.uPixels.value = pixels;
      veilMat.uniforms.uTime.value = time;
      orgMat.uniforms.uTime.value = time;
      orgMat.uniforms.uPixels.value = pixels;
      orgMat.uniforms.uCamY.value = cameraY;
      for (const g of depthGroups) g.visible = Math.abs(cameraY - g.userData.center) < 32;
    },
  };
}
