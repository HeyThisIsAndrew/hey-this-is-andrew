import {
  CatmullRomCurve3,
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

void main() {
  vec3 emerald = vec3(0.027, 0.361, 0.259);
  vec3 biolum = vec3(0.271, 0.839, 0.627);
  vec3 electric = vec3(0.208, 0.851, 0.910);

  float ambientWave = exp(-pow(fract(vUv.x * 2.4 - uTime * 0.32) - 0.5, 2.0) * 52.0);
  float targeted = exp(-pow(vUv.x - uPulseUv, 2.0) * 140.0) * uPulseAmp;
  float fres = pow(1.0 - clamp(abs(dot(normalize(vNormalDir), normalize(vViewVec))), 0.0, 1.0), 2.1);

  vec3 col = mix(emerald, biolum, 0.45 + 0.55 * ambientWave);
  col += electric * (targeted * 1.45 + fres * 0.42);
  gl_FragColor = vec4(col, 0.95);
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

  vec3 carbon = vec3(0.0353, 0.0549, 0.0471);
  vec3 smoked = vec3(0.0275, 0.1098, 0.0824);
  vec3 biolum = vec3(0.2706, 0.8392, 0.6275);
  vec3 brightRim = vec3(0.2078, 0.8510, 0.9098);
  vec3 ultraviolet = vec3(0.5451, 0.3608, 0.9647);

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
  const strandMat = new ShaderMaterial({
    vertexShader: NEURAL_STRAND_VERT,
    fragmentShader: NEURAL_STRAND_FRAG,
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uPulseUv: { value: 0.5 },
      uPulseAmp: { value: 0.0 },
    },
  });
  axisGroup.add(new Mesh(strandGeoA, strandMat), new Mesh(strandGeoB, strandMat));
  disposables.push(strandGeoA, strandGeoB, strandMat);

  const coreGeo = new CylinderGeometry(0.11, 0.11, helixHeight, 12, 1);
  const coreMat = new MeshStandardMaterial({
    color: 0x090e0c,
    emissive: 0x071c15,
    emissiveIntensity: 0.35,
    roughness: 0.18,
    metalness: 0.72,
    transparent: true,
    opacity: 0.62,
  });
  axisGroup.add(new Mesh(coreGeo, coreMat));
  disposables.push(coreGeo, coreMat);

  const rungGeo = new CylinderGeometry(0.015, 0.015, 1, 6, 1);
  const rungMat = new MeshStandardMaterial({
    color: 0x45d6a0,
    emissive: 0x008f65,
    emissiveIntensity: 0.9,
    roughness: 0.18,
    metalness: 0.45,
  });
  const rungInst = new InstancedMesh(rungGeo, rungMat, rungMatrices.length);
  for (let i = 0; i < rungMatrices.length; i += 1) {
    rungInst.setMatrixAt(i, rungMatrices[i]);
  }
  rungInst.instanceMatrix.needsUpdate = true;
  axisGroup.add(rungInst);
  disposables.push(rungGeo, rungMat);

  // ── 2. 6 Motorized Smoked-Emerald Glass Modules ──────────────────────────
  const chromeMat = new MeshStandardMaterial({
    color: 0x090e0c,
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
  };

  const onDragDelta = (deltaPxX: number) => {
    clearModuleHover();
    isDragging = true;
    targetAngle += deltaPxX * 0.0085;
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
    strandMat.uniforms.uTime.value = elapsed;
    strandMat.uniforms.uPulseUv.value = pulseUv;
    strandMat.uniforms.uPulseAmp.value = pulseAmp;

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
      m.ringOuter.rotation.z += (0.22 + m.ringVelocity) * dt;
      m.ringInner.rotation.z -= (0.34 + m.ringVelocity * 0.7) * dt;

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
