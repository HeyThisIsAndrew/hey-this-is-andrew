import {
  AdditiveBlending,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  MeshBasicMaterial,
  Points,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Raycaster,
  ShaderMaterial,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';

export interface DnaModuleConfig {
  id: string;
  motorId: string;
  code: string;
  label: string;
  envName: string;
  recordId: string;
  basePair: string;
  href: string;
  src?: string;
}

export interface DnaTelemetrySnapshot {
  activeIndex: number;
  hoveredIndex: number;
  motorId: string;
  label: string;
  envName: string;
  href: string;
  rotationDeg: string;
  targetAlignmentDeg: string;
  basePair: string;
  strand: 'A/B';
  status: 'IDLE' | 'ALIGNING' | 'LOCKED' | 'DECRYPTING' | 'GRANTED';
  neuralConnection: 'ACTIVE';
  recordId: string;
}

const NEURAL_STRAND_VERT = `
varying vec2 vUv;
varying vec3 vNormalDir;
varying vec3 vViewVec;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vNormalDir = normalize(normalMatrix * normal);
  vViewVec = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

const NEURAL_STRAND_FRAG = `
precision highp float;
varying vec2 vUv;
varying vec3 vNormalDir;
varying vec3 vViewVec;

uniform float uTime;
uniform float uPulseUv;
uniform float uPulseAmp;
uniform vec3 uHueA;
uniform vec3 uHueB;
uniform float uReveal;

void main() {
  // The helix is written top to bottom as the particles land.
  float front = uReveal * 1.3;
  float shown = 1.0 - smoothstep(front - 0.18, front, vUv.x);
  if (shown < 0.01) discard;
  vec3 emerald = uHueA * 0.42;
  vec3 biolum = uHueA;
  vec3 electric = uHueB;

  float ambientWave = exp(-pow(fract(vUv.x * 2.4 - uTime * 0.32) - 0.5, 2.0) * 52.0);
  float targeted = exp(-pow(vUv.x - uPulseUv, 2.0) * 140.0) * uPulseAmp;
  float fres = pow(1.0 - clamp(abs(dot(normalize(vNormalDir), normalize(vViewVec))), 0.0, 1.0), 2.1);

  vec3 col = mix(emerald, biolum, 0.45 + 0.55 * ambientWave);
  col += electric * (targeted * 1.45 + fres * 0.42);
  // A hot seam right at the writing front.
  col += vec3(0.898, 0.882, 0.839) * exp(-pow((vUv.x - front + 0.09) * 18.0, 2.0)) * (1.0 - step(1.0, uReveal)) * 0.9;
  gl_FragColor = vec4(col, 0.95 * shown);
}
`;

const SWARM_VERT = `
attribute vec3 aOffset;
attribute vec3 aColor;
attribute vec2 aSeed;
uniform float uTime;
uniform float uAssemble;
uniform float uDisperse;
uniform float uPixels;
varying vec3 vColor;
varying float vAlpha;
varying float vFly;
void main() {
  // Each particle lands on its own schedule (top of the helix first).
  float a = clamp((uAssemble - aSeed.x * 0.55) / 0.45, 0.0, 1.0);
  float e = a * a * (3.0 - 2.0 * a);
  float fly = 1.0 - e;
  vec3 off = aOffset;
  float sw = uTime * 0.25 + aSeed.y * 6.28;
  off.xz = mat2(cos(sw), -sin(sw), sin(sw), cos(sw)) * off.xz;
  vec3 p = position + off * fly;
  // Spiral in: swing around the axis while approaching.
  float spin = fly * 2.4;
  p.xz = mat2(cos(spin), -sin(spin), sin(spin), cos(spin)) * p.xz;
  // Leaving State 04 the swarm rains down into the spine.
  p.y -= uDisperse * (2.0 + aSeed.y * 9.0);
  p.x += uDisperse * sin(aSeed.y * 40.0) * 0.6;
  // Resting particles shimmer on the surface.
  p += normalize(position + vec3(0.001)) * 0.02 * sin(uTime * 3.0 + aSeed.y * 50.0) * (1.0 - fly);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vColor = aColor;
  vFly = fly;
  vAlpha = (0.3 + 1.2 * fly) * smoothstep(0.0, 0.08, uAssemble) * (1.0 - uDisperse * 0.85);
  gl_PointSize = clamp(uPixels * (0.01 + 0.055 * fly + 0.01 * aSeed.y) / max(0.5, -mv.z), 1.5, 22.0);
  gl_Position = projectionMatrix * mv;
}
`;

const SWARM_FRAG = `
varying vec3 vColor;
varying float vAlpha;
varying float vFly;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float core = smoothstep(0.5, 0.0, d);
  vec3 col = mix(vColor, vec3(0.898, 0.882, 0.839), pow(core, 4.0) * 0.6);
  gl_FragColor = vec4(col * core * core * vAlpha * 1.25, 1.0);
}
`;

const SMOKED_GLASS_VERT = `
varying vec2 vUv;
varying vec3 vNormalDir;
varying vec3 vViewVec;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vNormalDir = normalize(normalMatrix * normal);
  vViewVec = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

const SMOKED_GLASS_FRAG = `
precision highp float;
varying vec2 vUv;
varying vec3 vNormalDir;
varying vec3 vViewVec;

uniform sampler2D uMap;
uniform float uHasMap;
uniform float uTime;
uniform float uHover;
uniform float uGlitch;
uniform float uDecrypt;
uniform float uDim;

float hash(float n) {
  return fract(sin(n) * 43758.5453123);
}

float roundedRectSDF(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

void main() {
  vec2 centered = vUv - 0.5;
  float d = roundedRectSDF(centered, vec2(0.495, 0.495), 0.055);
  if (d > 0.0) discard;

  float band = smoothstep(-0.022, -0.006, d) * (1.0 - smoothstep(-0.006, 0.0, d));

  // Localized glitch slice offset strictly within mesh bounds
  float row = floor(vUv.y * 26.0);
  float gate = step(0.76, hash(row + floor(uTime * 22.0)));
  float sliceShift = (hash(row * 3.1 + floor(uTime * 19.0)) - 0.5) * 0.095 * gate * uGlitch;

  float split = 0.004 + uGlitch * 0.018 + uHover * 0.004;
  vec2 baseUv = clamp(vUv + vec2(sliceShift, 0.0), 0.01, 0.99);

  vec3 texCol = vec3(0.0275, 0.1098, 0.0824);
  if (uHasMap > 0.5) {
    float rCh = texture2D(uMap, clamp(baseUv + vec2(split, 0.0), 0.01, 0.99)).r;
    float gCh = texture2D(uMap, baseUv).g;
    float bCh = texture2D(uMap, clamp(baseUv - vec2(split, 0.0), 0.01, 0.99)).b;
    // The texture is decoded to linear light. The glass shader writes display colour.
    texCol = pow(max(vec3(rCh, gCh, bCh), vec3(0.0)), vec3(1.0 / 2.2));
  }

  vec3 carbon = vec3(0.0314, 0.0431, 0.0353);
  vec3 smoked = vec3(0.0275, 0.1098, 0.0824);
  vec3 biolum = vec3(0.0, 0.851, 0.5647);
  vec3 brightRim = vec3(0.0, 0.9608, 1.0);
  vec3 ultraviolet = vec3(0.5922, 0.2784, 1.0);

  float fres = pow(1.0 - clamp(abs(dot(normalize(vNormalDir), normalize(vViewVec))), 0.0, 1.0), 2.3);
  float sweep = 0.5 + 0.5 * sin(vUv.x * 4.5 - vUv.y * 2.5 + uTime * 0.7);

  float previewWeight = mix(0.42, 0.96, clamp(uHover * 1.12 + uDecrypt * 0.92, 0.0, 1.0));
  vec3 baseGlass = mix(carbon, smoked, 0.65 + 0.25 * sweep);
  vec3 col = mix(baseGlass, texCol, previewWeight);

  // Subtle iridescent edges + localized RGB separation during glitch
  vec3 edgeCol = mix(biolum, mix(brightRim, ultraviolet, fres), clamp(uHover * 0.65 + uGlitch * 0.85, 0.0, 1.0));
  col += edgeCol * fres * (0.42 + uHover * 0.45 + uGlitch * 0.55);
  col += edgeCol * band * (0.35 + uHover * 0.36);

  if (uGlitch > 0.02 && gate > 0.5) {
    col.g += 0.14 * uGlitch;
    col.b += 0.18 * uGlitch;
  }

  col *= mix(1.0, 0.42, uDim);
  float centerAlpha = mix(0.95, 0.38, uDecrypt);
  float alpha = mix(centerAlpha, 0.96, band) * mix(1.0, 0.42, uDim);

  gl_FragColor = vec4(col, alpha);
}
`;

function createCurvedGlassGeometry(width: number, height: number, arcRadius: number): PlaneGeometry {
  const geo = new PlaneGeometry(width, height, 18, 12);
  const pos = geo.attributes.position as Float32BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const theta = x / arcRadius;
    const nx = Math.sin(theta) * arcRadius;
    const nz = Math.cos(theta) * arcRadius - arcRadius;
    pos.setXYZ(i, nx, y, nz);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export interface DnaNavigationController {
  rootGroup: Group;
  interactiveMeshes: Mesh[];
  spinBySteps: (deltaSteps: number) => void;
  focusModule: (index: number) => void;
  alignModuleForEntry: (index: number) => void;
  triggerModuleHover: (index: number) => void;
  clearModuleHover: () => void;
  setDimOthers: (selectedIndex: number | null, amount: number) => void;
  setDecryptionProgress: (index: number, amount: number) => void;
  setModuleStatusOverride: (status: DnaTelemetrySnapshot['status'] | null) => void;
  getWorldTargetForModule: (index: number, outPos: Vector3) => void;
  onDragDelta: (deltaPxX: number) => void;
  onDragEnd: () => void;
  update: (dt: number, elapsed: number, scrollMorph: number, cameraPos: Vector3) => void;
  raycastPointer: (raycaster: Raycaster, pointerNdc: Vector2, camera: PerspectiveCamera) => number;
  getModuleByIndex: (index: number) => DnaModuleConfig | undefined;
  getModuleCount: () => number;
  getTelemetry: () => DnaTelemetrySnapshot;
  /** Current Y rotation of the helix axis (the State 05 spine continues it). */
  getAxisSpin: () => number;
  /** Increments on every new module hover/focus: drives the spine pulse. */
  getHoverSerial: () => number;
  /** Idle motor indexing: the helix steps one detent after a quiet spell. */
  setAutoIndex: (enabled: boolean) => void;
}

// Keep the navigation and the continuous spine on the same world axis.
// An off-centre projection reserves space for the copy and keeps picking accurate.
export function frameDnaAxis(camera: PerspectiveCamera, width: number, morph: number, focusMix = 0): number {
  const weight = MathUtils.smoothstep(morph, .76, .98) * (1 - MathUtils.smoothstep(morph, 1.1, 1.48));
  // The same axis carries the State 05 spine and the State 06 trunk, so the
  // editorial off-centre framing holds from L-01 through L-03.
  const axisWeight = MathUtils.smoothstep(morph, .76, .98) * (1 - MathUtils.smoothstep(morph, 3.3, 3.75));
  const wide = width >= 1024;
  // A focused object owns the frame: fade the editorial offset out while focusing.
  const shift = wide ? Math.min(0.21, 310 / width) * axisWeight * (1 - focusMix) : 0;
  if (shift) {
    camera.setViewOffset(camera.aspect, 1, -shift * camera.aspect, 0, camera.aspect, 1);
  } else if (camera.view?.enabled) {
    camera.clearViewOffset();
  }
  // Fit the outer detents between the copy and the elevator rail on narrow desktops.
  const pullback = wide ? Math.max(6, 23 / camera.aspect - 8) : 2;
  return pullback * weight;
}

export function createDnaNavigationRig(
  modules: DnaModuleConfig[],
  options: {
    isMobile: boolean;
    worldY?: number;
    disposables: { dispose: () => void }[];
  },
): DnaNavigationController {
  const { isMobile, worldY = -29.0, disposables } = options;
  const count = Math.max(1, modules.length);
  const rootGroup = new Group();
  rootGroup.position.set(0, worldY, -1.65);

  const axisGroup = new Group();
  const modulesOrbitGroup = new Group();
  rootGroup.add(axisGroup, modulesOrbitGroup);

  // ── 1. Illuminated DNA Double Helix Axis ─────────────────────────────────
  const helixHeight = 14.0;
  const helixTurns = 3.5;
  const helixRadius = 0.52;
  const strandSteps = isMobile ? 64 : 104;
  const strandAPts: Vector3[] = [];
  const strandBPts: Vector3[] = [];
  const rungMatrices: Matrix4[] = [];
  const upVec = new Vector3(0, 1, 0);

  for (let i = 0; i <= strandSteps; i += 1) {
    const u = i / strandSteps;
    const theta = u * Math.PI * 2 * helixTurns;
    const y = helixHeight * (0.5 - u);
    const pA = new Vector3(Math.cos(theta) * helixRadius, y, Math.sin(theta) * helixRadius);
    const pB = new Vector3(-pA.x, y, -pA.z);
    strandAPts.push(pA);
    strandBPts.push(pB);

    if (i % 3 === 0) {
      const mid = new Vector3().addVectors(pA, pB).multiplyScalar(0.5);
      const dir = new Vector3().subVectors(pB, pA);
      const q = new Quaternion().setFromUnitVectors(upVec, dir.clone().normalize());
      rungMatrices.push(new Matrix4().compose(mid, q, new Vector3(1, dir.length(), 1)));
    }
  }

  const strandGeoA = new TubeGeometry(new CatmullRomCurve3(strandAPts), strandSteps, 0.032, 8, false);
  const strandGeoB = new TubeGeometry(new CatmullRomCurve3(strandBPts), strandSteps, 0.032, 8, false);
  // Two-tone backbone: Cyan and Ultraviolet strands, Orchid/Cyan pulses.
  const strandMat = new ShaderMaterial({
    vertexShader: NEURAL_STRAND_VERT,
    fragmentShader: NEURAL_STRAND_FRAG,
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uPulseUv: { value: 0.5 },
      uPulseAmp: { value: 0.0 },
      uHueA: { value: new Vector3(0.0, 0.9608, 1.0) },
      uHueB: { value: new Vector3(0.9529, 0.302, 1.0) },
      uReveal: { value: 1 },
    },
  });
  const strandMatB = strandMat.clone();
  strandMatB.uniforms.uHueA.value = new Vector3(0.5922, 0.2784, 1.0);
  strandMatB.uniforms.uHueB.value = new Vector3(0.0, 0.9608, 1.0);
  axisGroup.add(new Mesh(strandGeoA, strandMat), new Mesh(strandGeoB, strandMatB));
  disposables.push(strandGeoA, strandGeoB, strandMat, strandMatB);

  const coreGeo = new CylinderGeometry(0.11, 0.11, helixHeight, 12, 1);
  const coreMat = new MeshStandardMaterial({
    color: 0x080b09,
    emissive: 0x071c15,
    emissiveIntensity: 0.35,
    roughness: 0.18,
    metalness: 0.72,
    transparent: true,
    opacity: 0.62,
  });
  axisGroup.add(new Mesh(coreGeo, coreMat));
  disposables.push(coreGeo, coreMat);

  // Base pairs: each rung is two bases in palette colours (A–T Cyan/Orchid,
  // G–C Coral/Ultraviolet), like a real double helix.
  const rungGeo = new CylinderGeometry(0.017, 0.017, 0.5, 6, 1);
  rungGeo.translate(0, 0.25, 0);
  const rungMat = new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 });
  const rungInst = new InstancedMesh(rungGeo, rungMat, rungMatrices.length * 2);
  const BASES = [[0x00f5ff, 0xf34dff], [0xf34dff, 0x9747ff], [0xf34dff, 0x00f5ff], [0x9747ff, 0xf34dff]].map(([x, y]) => [new Color(x), new Color(y)]);
  const flip = new Matrix4().makeRotationZ(Math.PI);
  for (let i = 0; i < rungMatrices.length; i += 1) {
    const pair = BASES[(i * 7 + (i >> 2)) % 4];
    rungInst.setMatrixAt(i * 2, rungMatrices[i]);
    rungInst.setMatrixAt(i * 2 + 1, rungMatrices[i].clone().multiply(flip));
    rungInst.setColorAt(i * 2, pair[0]);
    rungInst.setColorAt(i * 2 + 1, pair[1]);
  }
  rungInst.instanceMatrix.needsUpdate = true;
  if (rungInst.instanceColor) rungInst.instanceColor.needsUpdate = true;
  axisGroup.add(rungInst);
  disposables.push(rungGeo, rungMat);

  // ── 1b. Particle assembly: the helix condenses out of a swarm ───────────
  const swarmCount = isMobile ? 1400 : 3200;
  const sTarget = new Float32Array(swarmCount * 3);
  const sOffset = new Float32Array(swarmCount * 3);
  const sColor = new Float32Array(swarmCount * 3);
  const sSeed = new Float32Array(swarmCount * 2);
  {
    const curveA = new CatmullRomCurve3(strandAPts);
    const curveB = new CatmullRomCurve3(strandBPts);
    const tmp = new Vector3();
    const cA = new Color(0x00f5ff), cB = new Color(0x9747ff);
    for (let i = 0; i < swarmCount; i += 1) {
      const kind = Math.random();
      let col: Color;
      let u: number;
      if (kind < 0.36) { u = Math.random(); curveA.getPoint(u, tmp); col = cA; }
      else if (kind < 0.72) { u = Math.random(); curveB.getPoint(u, tmp); col = cB; }
      else {
        // On a base pair.
        u = Math.random();
        const pa = curveA.getPoint(u), pb = curveB.getPoint(u);
        const f = Math.random();
        tmp.copy(pa).lerp(pb, f);
        col = BASES[Math.floor(Math.random() * 4)][f < 0.5 ? 0 : 1];
      }
      tmp.x += (Math.random() - 0.5) * 0.05; tmp.z += (Math.random() - 0.5) * 0.05;
      sTarget.set([tmp.x, tmp.y, tmp.z], i * 3);
      // Start scattered in a wide, slowly swirling cloud, mostly above.
      const ang = Math.random() * Math.PI * 2;
      const rad = 1.0 + Math.pow(Math.random(), 0.7) * 4.2;
      sOffset.set([Math.cos(ang) * rad, 6 + Math.random() * 11 - u * 5, Math.sin(ang) * rad * 0.7], i * 3);
      sColor.set([col.r, col.g, col.b], i * 3);
      // Delay follows the writing order (top first), plus jitter.
      sSeed.set([MathUtils.clamp(u * 0.75 + Math.random() * 0.25, 0, 1), Math.random()], i * 2);
    }
  }
  const swarmGeo = new BufferGeometry();
  swarmGeo.setAttribute('position', new Float32BufferAttribute(sTarget, 3));
  swarmGeo.setAttribute('aOffset', new Float32BufferAttribute(sOffset, 3));
  swarmGeo.setAttribute('aColor', new Float32BufferAttribute(sColor, 3));
  swarmGeo.setAttribute('aSeed', new Float32BufferAttribute(sSeed, 2));
  const swarmMat = new ShaderMaterial({
    vertexShader: SWARM_VERT,
    fragmentShader: SWARM_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uAssemble: { value: 1 }, uDisperse: { value: 0 }, uPixels: { value: 900 } },
  });
  const swarm = new Points(swarmGeo, swarmMat);
  swarm.frustumCulled = false;
  axisGroup.add(swarm);
  disposables.push(swarmGeo, swarmMat);

  // ── 2. 6 Motorized Smoked-Emerald Glass Modules ──────────────────────────
  const chromeMat = new MeshStandardMaterial({
    color: 0x080b09,
    emissive: 0x071c15,
    emissiveIntensity: 0.4,
    roughness: 0.14,
    metalness: 0.85,
  });
  const encoderIvoryMat = new MeshStandardMaterial({
    color: 0xe5e1d6,
    emissive: 0x652b35,
    emissiveIntensity: 0.32,
    roughness: 0.25,
    metalness: 0.8,
  });
  const glassGeo = createCurvedGlassGeometry(isMobile ? 1.05 : 1.46, isMobile ? 1.38 : 1.92, 3.8);
  const collarGeo = new TorusGeometry(0.64, 0.022, 8, isMobile ? 28 : 40);
  const outerRingGeo = new TorusGeometry(isMobile ? 0.56 : 0.78, 0.018, 8, isMobile ? 28 : 40);
  const innerRingGeo = new TorusGeometry(isMobile ? 0.44 : 0.62, 0.014, 8, isMobile ? 24 : 36);
  const armGeo = new CylinderGeometry(0.016, 0.016, 1, 8, 1);
  disposables.push(chromeMat, encoderIvoryMat, glassGeo, collarGeo, outerRingGeo, innerRingGeo, armGeo);

  const orbitRadius = isMobile ? 1.78 : 2.65;
  const texLoader = new TextureLoader();

  interface InternalModule {
    cfg: DnaModuleConfig;
    index: number;
    phi: number;
    baseY: number;
    holder: Group;
    mechPivot: Group;
    ringOuter: Mesh;
    ringInner: Mesh;
    glassMesh: Mesh;
    glassMat: ShaderMaterial;
    hoverTarget: number;
    hoverCurrent: number;
    radialBoost: number;
    ringVelocity: number;
    glitchTimeLeft: number;
    glitchDuration: number;
    dimTarget: number;
    dimCurrent: number;
    decryptTarget: number;
    decryptCurrent: number;
  }

  const internals: InternalModule[] = [];
  const interactiveMeshes: Mesh[] = [];

  for (let i = 0; i < count; i += 1) {
    const cfg = modules[i];
    const phi = (i / count) * Math.PI * 2;
    const baseY = 2.6 - i * 1.04;

    const holder = new Group();
    holder.position.y = baseY;

    const collar = new Mesh(collarGeo, chromeMat);
    collar.rotation.x = Math.PI / 2;
    holder.add(collar);

    const arm = new Mesh(armGeo, encoderIvoryMat);
    arm.scale.set(1, orbitRadius, 1);
    arm.position.set(Math.sin(phi) * (orbitRadius * 0.5), 0, Math.cos(phi) * (orbitRadius * 0.5));
    arm.quaternion.setFromUnitVectors(
      upVec,
      new Vector3(Math.sin(phi), 0, Math.cos(phi)).normalize(),
    );
    holder.add(arm);

    const mechPivot = new Group();
    mechPivot.position.set(Math.sin(phi) * orbitRadius, 0, Math.cos(phi) * orbitRadius);
    mechPivot.rotation.y = phi;
    holder.add(mechPivot);

    const ringOuter = new Mesh(outerRingGeo, chromeMat);
    ringOuter.position.z = -0.06;
    const ringInner = new Mesh(innerRingGeo, encoderIvoryMat);
    ringInner.position.z = -0.04;
    mechPivot.add(ringOuter, ringInner);

    const glassMat = new ShaderMaterial({
      vertexShader: SMOKED_GLASS_VERT,
      fragmentShader: SMOKED_GLASS_FRAG,
      transparent: true,
      side: DoubleSide,
      uniforms: {
        uMap: { value: null },
        uHasMap: { value: 0 },
        uTime: { value: 0 },
        uHover: { value: 0 },
        uGlitch: { value: 0 },
        uDecrypt: { value: 0 },
        uDim: { value: 0 },
      },
    });
    disposables.push(glassMat);

    if (cfg.src) {
      texLoader.load(
        cfg.src,
        (tex: Texture) => {
          tex.colorSpace = SRGBColorSpace;
          glassMat.uniforms.uMap.value = tex;
          glassMat.uniforms.uHasMap.value = 1;
          disposables.push(tex);
        },
        undefined,
        () => {},
      );
    }

    const glassMesh = new Mesh(glassGeo, glassMat);
    glassMesh.userData.dnaModuleIndex = i;
    glassMesh.userData.href = cfg.href;
    mechPivot.add(glassMesh);
    interactiveMeshes.push(glassMesh);

    modulesOrbitGroup.add(holder);

    internals.push({
      cfg,
      index: i,
      phi,
      baseY,
      holder,
      mechPivot,
      ringOuter,
      ringInner,
      glassMesh,
      glassMat,
      hoverTarget: 0,
      hoverCurrent: 0,
      radialBoost: 0,
      ringVelocity: 0,
      glitchTimeLeft: 0,
      glitchDuration: 0.28,
      dimTarget: 0,
      dimCurrent: 0,
      decryptTarget: 0,
      decryptCurrent: 0,
    });
  }

  // Rotary spring-damper kinematic state
  let currentAngle = 0;
  let targetAngle = 0;
  let angularVelocity = 0;
  let isDragging = false;
  let hoveredIndex = -1;
  let statusOverride: DnaTelemetrySnapshot['status'] | null = null;
  let pulseUv = 0.5;
  let pulseAmp = 0;
  let hoverSerial = 0;
  let idleTime = 0;
  let autoIndex = true;

  const getSelectedIndex = () => {
    let best = 0;
    let bestZ = -Infinity;
    for (const m of internals) {
      const worldZ = Math.cos(m.phi + targetAngle);
      if (worldZ > bestZ) {
        bestZ = worldZ;
        best = m.index;
      }
    }
    return best;
  };

  const focusModule = (index: number) => {
    const safeIdx = ((index % count) + count) % count;
    const mod = internals[safeIdx];
    if (!mod) return;
    const desired = -mod.phi;
    const twoPi = Math.PI * 2;
    const delta = ((((desired - currentAngle) % twoPi) + twoPi + Math.PI) % twoPi) - Math.PI;
    targetAngle = currentAngle + delta;
    pulseUv = 1.0 - (safeIdx / Math.max(1, count));
    pulseAmp = 1.0;
    idleTime = 0;
    hoverSerial += 1;
  };

  const triggerModuleHover = (index: number) => {
    if (hoveredIndex === index) return;
    hoveredIndex = index;
    for (const m of internals) {
      const hit = m.index === index;
      m.hoverTarget = hit ? 1 : 0;
      if (hit) {
        m.ringVelocity = 2.4;
        m.glitchTimeLeft = m.glitchDuration;
        pulseUv = 0.5 - m.baseY / helixHeight;
        pulseAmp = 1.0;
      }
    }
    idleTime = 0;
    if (index >= 0) hoverSerial += 1;
  };

  const clearModuleHover = () => {
    if (hoveredIndex === -1) return;
    hoveredIndex = -1;
    for (const m of internals) m.hoverTarget = 0;
  };

  const spinBySteps = (deltaSteps: number) => {
    clearModuleHover();
    const stepAngle = (Math.PI * 2) / count;
    targetAngle -= deltaSteps * stepAngle;
    pulseAmp = 0.85;
    idleTime = 0;
  };

  const onDragDelta = (deltaPxX: number) => {
    clearModuleHover();
    isDragging = true;
    targetAngle += deltaPxX * 0.0085;
    idleTime = 0;
  };

  const onDragEnd = () => {
    if (!isDragging) return;
    isDragging = false;
    const stepAngle = (Math.PI * 2) / count;
    targetAngle = Math.round(targetAngle / stepAngle) * stepAngle;
  };

  const update = (dt: number, elapsed: number, scrollMorph: number, cameraPos: Vector3) => {
    // Subtle coupling to vertical scroll when passing the DNA hub without stealing drag
    const scrollPhase = (scrollMorph - 1.0) * 0.42;
    const goalAngle = targetAngle + (isDragging ? 0 : scrollPhase);

    const stiffness = 42.0;
    const damping = 11.5;
    const force = (goalAngle - currentAngle) * stiffness;
    angularVelocity += (force - angularVelocity * damping) * dt;
    currentAngle += angularVelocity * dt;

    modulesOrbitGroup.rotation.y = currentAngle;
    axisGroup.rotation.y = currentAngle * 0.45 + elapsed * 0.14;

    pulseAmp = Math.max(0, pulseAmp - dt * 1.65);
    // Motor drive: after a quiet spell the carriage indexes one detent, the
    // drive rings spin up and a pulse runs the backbone.
    const parked = scrollMorph > 0.86 && scrollMorph < 1.2;
    if (autoIndex && parked && !isDragging && hoveredIndex < 0 && statusOverride === null) {
      idleTime += dt;
      if (idleTime > 6.5) {
        idleTime = 0;
        targetAngle -= (Math.PI * 2) / count;
        pulseUv = 1.0;
        pulseAmp = 0.8;
        for (const m of internals) m.ringVelocity = Math.max(m.ringVelocity, 1.6);
      }
    } else {
      idleTime = 0;
    }
    // Scroll-driven assembly: the swarm arrives over States 03→04 and writes
    // the helix; leaving State 04 it rains down into the spine.
    const assemble = MathUtils.smoothstep(scrollMorph, 0.4, 0.97);
    const disperse = MathUtils.smoothstep(scrollMorph, 1.22, 1.75);
    swarmMat.uniforms.uTime.value = elapsed;
    swarmMat.uniforms.uAssemble.value = assemble;
    swarmMat.uniforms.uDisperse.value = disperse;
    swarmMat.uniforms.uPixels.value = window.innerHeight * Math.min(window.devicePixelRatio || 1, 2);
    const reveal = MathUtils.smoothstep(assemble, 0.25, 1);
    rungMat.opacity = MathUtils.smoothstep(assemble, 0.55, 1);
    rungMat.visible = rungMat.opacity > 0.01;
    for (const m of [strandMat, strandMatB]) {
      m.uniforms.uTime.value = elapsed;
      m.uniforms.uPulseUv.value = pulseUv;
      m.uniforms.uPulseAmp.value = pulseAmp;
      m.uniforms.uReveal.value = reveal;
    }

    const damp = 1 - Math.exp(-9.0 * dt);

    for (const m of internals) {
      m.hoverCurrent += (m.hoverTarget - m.hoverCurrent) * damp;
      m.dimCurrent += (m.dimTarget - m.dimCurrent) * damp;
      m.decryptCurrent += (m.decryptTarget - m.decryptCurrent) * damp;

      if (m.glitchTimeLeft > 0) {
        m.glitchTimeLeft = Math.max(0, m.glitchTimeLeft - dt);
      }
      const glitchVal = m.glitchTimeLeft > 0 ? Math.sin((m.glitchTimeLeft / m.glitchDuration) * Math.PI) : 0;

      m.ringVelocity *= Math.exp(-3.2 * dt);
      const drive = Math.min(3, Math.abs(angularVelocity) * 2.2);
      m.ringOuter.rotation.z += (0.22 + m.ringVelocity + drive) * dt;
      m.ringInner.rotation.z -= (0.34 + (m.ringVelocity + drive) * 0.7) * dt;

      const worldTheta = m.phi + currentAngle;
      const frontWeight = MathUtils.smoothstep(Math.cos(worldTheta), 0.35, 0.98);
      m.radialBoost += ((m.hoverTarget * 0.28 + frontWeight * 0.12) - m.radialBoost) * damp;
      const rad = orbitRadius + m.radialBoost;
      m.mechPivot.position.set(Math.sin(m.phi) * rad, Math.sin(elapsed * 1.1 + m.phi) * 0.04, Math.cos(m.phi) * rad);

      // Gently turn front-facing module toward camera view
      const lookYaw = Math.atan2(cameraPos.x - rootGroup.position.x, cameraPos.z - rootGroup.position.z);
      const deltaYaw = lookYaw - worldTheta;
      const targetRotY = m.phi + Math.atan2(Math.sin(deltaYaw), Math.cos(deltaYaw)) * frontWeight * 0.45;
      m.mechPivot.rotation.y += (targetRotY - m.mechPivot.rotation.y) * damp;

      m.glassMat.uniforms.uTime.value = elapsed;
      m.glassMat.uniforms.uHover.value = Math.max(m.hoverCurrent, frontWeight * 0.72);
      m.glassMat.uniforms.uGlitch.value = glitchVal;
      m.glassMat.uniforms.uDecrypt.value = m.decryptCurrent;
      m.glassMat.uniforms.uDim.value = m.dimCurrent;
    }
  };

  const raycastPointer = (raycaster: Raycaster, pointerNdc: Vector2, cam: PerspectiveCamera): number => {
    if (!interactiveMeshes.length) return -1;
    raycaster.setFromCamera(pointerNdc, cam);
    const hits = raycaster.intersectObjects(interactiveMeshes, false);
    const idx = hits[0]?.object?.userData?.dnaModuleIndex;
    return typeof idx === 'number' ? idx : -1;
  };

  const getWorldTargetForModule = (index: number, outPos: Vector3) => {
    const safeIdx = ((index % count) + count) % count;
    const mod = internals[safeIdx];
    if (!mod) return;
    mod.glassMesh.getWorldPosition(outPos);
  };

  const getTelemetry = (): DnaTelemetrySnapshot => {
    const activeIndex = getSelectedIndex();
    const displayIndex = hoveredIndex >= 0 ? hoveredIndex : activeIndex;
    const mod = internals[displayIndex] ?? internals[0];
    const deg = ((MathUtils.radToDeg(currentAngle) % 360) + 360) % 360;
    const targetDeg = ((MathUtils.radToDeg(targetAngle) % 360) + 360) % 360;
    const diff = Math.abs(targetAngle - currentAngle);
    const autoStatus: DnaTelemetrySnapshot['status'] =
      diff > 0.04 ? 'ALIGNING' : hoveredIndex >= 0 ? 'LOCKED' : 'IDLE';

    return {
      activeIndex: displayIndex,
      hoveredIndex,
      motorId: mod.cfg.motorId,
      label: mod.cfg.label,
      envName: mod.cfg.envName,
      href: mod.cfg.href,
      rotationDeg: `${deg.toFixed(2)}°`,
      targetAlignmentDeg: `${targetDeg.toFixed(2)}°`,
      basePair: mod.cfg.basePair,
      strand: 'A/B',
      status: statusOverride ?? autoStatus,
      neuralConnection: 'ACTIVE',
      recordId: mod.cfg.recordId,
    };
  };

  return {
    rootGroup,
    interactiveMeshes,
    getAxisSpin: () => axisGroup.rotation.y,
    spinBySteps,
    focusModule,
    alignModuleForEntry: (index: number) => {
      focusModule(index);
      const safeIdx = ((index % count) + count) % count;
      const mod = internals[safeIdx];
      if (mod) {
        mod.ringVelocity = 3.2;
        mod.glitchTimeLeft = 0.24;
      }
    },
    triggerModuleHover,
    getHoverSerial: () => hoverSerial,
    setAutoIndex: (enabled: boolean) => {
      autoIndex = enabled;
      idleTime = 0;
    },
    clearModuleHover,
    setDimOthers: (selectedIndex: number | null, amount: number) => {
      for (const m of internals) {
        m.dimTarget = selectedIndex === null || m.index === selectedIndex ? 0 : amount;
      }
    },
    setDecryptionProgress: (index: number, amount: number) => {
      const mod = internals[((index % count) + count) % count];
      if (mod) mod.decryptTarget = amount;
    },
    setModuleStatusOverride: (status) => {
      statusOverride = status;
    },
    getWorldTargetForModule,
    onDragDelta,
    onDragEnd,
    update,
    raycastPointer,
    getModuleByIndex: (index: number) => internals[index]?.cfg,
    getModuleCount: () => internals.length,
    getTelemetry,
  };
}
