import {
  AdditiveBlending,
  BufferGeometry,
  CatmullRomCurve3,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from 'three';

const WATER_SURFACE_VERT = `
uniform float uTime;
varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vNormalDir;
varying vec3 vViewVec;

void main() {
  vUv = uv;
  vec3 pos = position;
  float waveA = sin(pos.x * 0.75 + uTime * 1.35) * cos(pos.y * 0.65 - uTime * 1.1) * 0.22;
  float waveB = sin((pos.x + pos.y) * 1.2 - uTime * 1.8) * 0.09;
  pos.z += waveA + waveB;
  vec4 wp = modelMatrix * vec4(pos, 1.0);
  vWorldPos = wp.xyz;
  vec4 mv = viewMatrix * wp;
  vNormalDir = normalize(normalMatrix * normal);
  vViewVec = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

const WATER_SURFACE_FRAG = `
precision highp float;
uniform float uTime;
varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vNormalDir;
varying vec3 vViewVec;

float causticLayer(vec2 p, float t) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float c = 0.0;
  c += sin(p.x * 2.1 + t + sin(p.y * 1.9 - t * 0.8));
  c += cos(p.y * 2.4 - t * 1.1 + cos(p.x * 2.2 + t * 0.7));
  return pow(0.5 + 0.25 * c, 3.2);
}

void main() {
  vec2 centered = (vUv - 0.5) * 2.0;
  float radial = clamp(1.0 - dot(centered, centered), 0.0, 1.0);
  if (radial < 0.01) discard;

  vec2 uvScaled = vUv * 7.5;
  float c1 = causticLayer(uvScaled, uTime * 0.9);
  float c2 = causticLayer(uvScaled * 1.35 + vec2(3.1, -1.7), -uTime * 0.75);
  float caustics = clamp((c1 + c2) * 0.68, 0.0, 1.0);

  vec3 N = normalize(vNormalDir) * (gl_FrontFacing ? 1.0 : -1.0);
  float fres = pow(1.0 - clamp(abs(dot(N, normalize(vViewVec))), 0.0, 1.0), 2.2);

  vec3 deepWater = vec3(0.027, 0.110, 0.082);
  vec3 biolum = vec3(0.271, 0.839, 0.627);
  vec3 electric = vec3(0.208, 0.851, 0.910);
  vec3 uvRim = vec3(0.545, 0.361, 0.965);

  vec3 col = deepWater * 0.65;
  col += mix(biolum, electric, 0.55) * caustics * 0.95;
  col += mix(electric, uvRim, 0.38) * fres * 0.72;

  float alpha = radial * (0.28 + caustics * 0.36 + fres * 0.24);
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.78));
}
`;

const LIGHT_SHAFT_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const LIGHT_SHAFT_FRAG = `
precision highp float;
uniform float uTime;
uniform float uSeed;
varying vec2 vUv;

void main() {
  float horiz = 1.0 - abs(vUv.x * 2.0 - 1.0);
  horiz = pow(clamp(horiz, 0.0, 1.0), 2.4);
  float vert = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
  float shimmer = 0.65 + 0.35 * sin(vUv.x * 14.0 + uTime * 1.1 + uSeed * 6.28);
  vec3 col = mix(vec3(0.271, 0.839, 0.627), vec3(0.208, 0.851, 0.910), vUv.y);
  float alpha = horiz * vert * shimmer * 0.16;
  gl_FragColor = vec4(col, alpha);
}
`;

const JELLY_VERT = `
uniform float uTime;
uniform float uPhase;
varying vec3 vNormalDir;
varying vec3 vViewVec;
varying float vY;

void main() {
  vec3 pos = position;
  float pulse = sin(uTime * 1.85 + uPhase);
  float skirt = smoothstep(0.25, -0.35, pos.y);
  pos.x *= 1.0 + skirt * pulse * 0.14;
  pos.z *= 1.0 + skirt * pulse * 0.14;
  vY = pos.y;
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  vNormalDir = normalize(normalMatrix * normal);
  vViewVec = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

const JELLY_FRAG = `
precision highp float;
varying vec3 vNormalDir;
varying vec3 vViewVec;
varying float vY;

void main() {
  float fres = pow(1.0 - clamp(abs(dot(normalize(vNormalDir), normalize(vViewVec))), 0.0, 1.0), 2.0);
  vec3 biolum = vec3(0.271, 0.839, 0.627);
  vec3 electric = vec3(0.208, 0.851, 0.910);
  vec3 uvTint = vec3(0.545, 0.361, 0.965);
  vec3 col = mix(biolum, mix(electric, uvTint, fres), 0.45 + 0.35 * fres);
  float alpha = (0.14 + fres * 0.62) * smoothstep(-0.35, 0.1, vY);
  gl_FragColor = vec4(col, alpha);
}
`;

const BUBBLE_VERT = `
attribute vec3 aSeed;
uniform float uTime;
uniform float uHeight;
varying float vAlpha;

void main() {
  vec3 pos = position;
  float cycle = fract(aSeed.x + uTime * (0.045 + aSeed.y * 0.04));
  pos.y = -15.5 + cycle * uHeight;
  pos.x += sin(uTime * (0.9 + aSeed.z) + aSeed.x * 12.0) * 0.24;
  pos.z += cos(uTime * (0.7 + aSeed.y) + aSeed.z * 10.0) * 0.22;
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp((10.0 + aSeed.z * 14.0) / max(1.0, -mv.z), 1.5, 5.5);
  vAlpha = smoothstep(0.0, 0.14, cycle) * smoothstep(1.0, 0.82, cycle) * (0.35 + aSeed.y * 0.45);
}
`;

const BUBBLE_FRAG = `
precision highp float;
varying float vAlpha;

void main() {
  vec2 p = gl_PointCoord - 0.5;
  float r = length(p);
  if (r > 0.5) discard;
  float ring = smoothstep(0.5, 0.28, r) * (0.45 + 0.55 * smoothstep(0.18, 0.42, r));
  vec3 col = mix(vec3(0.271, 0.839, 0.627), vec3(0.208, 0.851, 0.910), 0.6);
  gl_FragColor = vec4(col, ring * vAlpha);
}
`;

export interface BotanicalOceanicController {
  botanicalGroup: Group;
  oceanicGroup: Group;
  update: (elapsed: number, cameraY: number, ptrX: number, ptrY: number) => void;
}

export function createBotanicalOceanicLayers(options: {
  isMobile: boolean;
  disposables: { dispose: () => void }[];
}): BotanicalOceanicController {
  const { isMobile, disposables } = options;

  // ── 1. State 06: Botanical Canopy & Descending Roots (world y = -59.5) ───
  const botanicalGroup = new Group();
  botanicalGroup.position.set(0, -59.5, -1.8);
  botanicalGroup.visible = false;

  const barkMat = new MeshStandardMaterial({
    color: 0x071c15,
    emissive: 0x075c42,
    emissiveIntensity: 0.42,
    roughness: 0.34,
    metalness: 0.55,
  });
  const rootVeinMat = new MeshStandardMaterial({
    color: 0x45d6a0,
    emissive: 0x008f65,
    emissiveIntensity: 0.9,
    roughness: 0.22,
    metalness: 0.35,
  });
  disposables.push(barkMat, rootVeinMat);

  const tendrilCount = isMobile ? 4 : 6;
  const tendrilSegs = isMobile ? 28 : 44;
  for (let i = 0; i < tendrilCount; i += 1) {
    const angle = (i / tendrilCount) * Math.PI * 2 + 0.35;
    const spread = isMobile ? 2.1 : 3.2;
    const curve = new CatmullRomCurve3([
      new Vector3(Math.cos(angle) * 0.22, 4.4, Math.sin(angle) * 0.22),
      new Vector3(Math.cos(angle + 0.25) * (spread * 0.45), 1.6, Math.sin(angle + 0.25) * (spread * 0.4)),
      new Vector3(Math.cos(angle + 0.55) * spread, -2.2, Math.sin(angle + 0.55) * (spread * 0.72)),
      new Vector3(Math.cos(angle + 0.35) * (spread * 0.75), -7.4, Math.sin(angle + 0.35) * (spread * 0.65)),
      new Vector3(Math.cos(angle) * (spread * 0.32), -14.2, Math.sin(angle) * (spread * 0.35)),
    ]);
    const geo = new TubeGeometry(curve, tendrilSegs, i % 2 === 0 ? 0.075 : 0.045, 7, false);
    const mesh = new Mesh(geo, i % 2 === 0 ? barkMat : rootVeinMat);
    botanicalGroup.add(mesh);
    disposables.push(geo);
  }

  // ── 2. State 07: Oceanic Caustic Water Surface & Abyss (world y = -76.5) ─
  const oceanicGroup = new Group();
  oceanicGroup.position.set(0, -76.5, -1.2);
  oceanicGroup.visible = false;

  const waterGeo = new PlaneGeometry(24, 24, isMobile ? 18 : 28, isMobile ? 18 : 28);
  const waterMat = new ShaderMaterial({
    vertexShader: WATER_SURFACE_VERT,
    fragmentShader: WATER_SURFACE_FRAG,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: {
      uTime: { value: 0 },
    },
  });
  const waterSurface = new Mesh(waterGeo, waterMat);
  waterSurface.rotation.x = -Math.PI / 2;
  oceanicGroup.add(waterSurface);
  disposables.push(waterGeo, waterMat);

  // Refracted underwater caustic light shafts descending below the surface
  const shaftMats: ShaderMaterial[] = [];
  const shaftGeo = new PlaneGeometry(isMobile ? 2.4 : 3.4, 15.5, 1, 1);
  disposables.push(shaftGeo);
  const shaftSpecs = [
    { x: -2.1, z: -1.6, rz: 0.14, ry: 0.25, seed: 0.1 },
    { x: 0.4, z: -2.2, rz: -0.09, ry: -0.15, seed: 0.47 },
    { x: 2.3, z: -1.4, rz: -0.17, ry: -0.3, seed: 0.83 },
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
      },
    });
    const shaft = new Mesh(shaftGeo, mat);
    shaft.position.set(s.x, -7.8, s.z);
    shaft.rotation.set(0, s.ry, s.rz);
    oceanicGroup.add(shaft);
    shaftMats.push(mat);
    disposables.push(mat);
  }

  // Ascending bubbles & marine particles
  const bubbleCount = isMobile ? 90 : 210;
  const bPos = new Float32Array(bubbleCount * 3);
  const bSeed = new Float32Array(bubbleCount * 3);
  let rng = 918273;
  const nextRand = () => ((rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < bubbleCount; i += 1) {
    const ang = nextRand() * Math.PI * 2;
    const rad = 0.8 + nextRand() * (isMobile ? 3.2 : 5.4);
    bPos[i * 3] = Math.cos(ang) * rad;
    bPos[i * 3 + 1] = -nextRand() * 15.5;
    bPos[i * 3 + 2] = Math.sin(ang) * rad - 0.8;
    bSeed[i * 3] = nextRand();
    bSeed[i * 3 + 1] = nextRand();
    bSeed[i * 3 + 2] = nextRand();
  }
  const bubbleGeo = new BufferGeometry();
  bubbleGeo.setAttribute('position', new Float32BufferAttribute(bPos, 3));
  bubbleGeo.setAttribute('aSeed', new Float32BufferAttribute(bSeed, 3));
  const bubbleMat = new ShaderMaterial({
    vertexShader: BUBBLE_VERT,
    fragmentShader: BUBBLE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uHeight: { value: 15.5 },
    },
  });
  const bubblePoints = new Points(bubbleGeo, bubbleMat);
  oceanicGroup.add(bubblePoints);
  disposables.push(bubbleGeo, bubbleMat);

  // Restrained bioluminescent jellyfish silhouettes
  const jellyGeo = new SphereGeometry(0.46, isMobile ? 14 : 20, isMobile ? 10 : 14, 0, Math.PI * 2, 0, Math.PI * 0.62);
  disposables.push(jellyGeo);
  const jellies: { group: Group; mat: ShaderMaterial; baseX: number; baseY: number; baseZ: number; phase: number }[] = [];
  const jellySpecs = [
    { x: isMobile ? -1.45 : -3.1, y: -5.8, z: -1.6, scale: 1.0, phase: 0.4 },
    { x: isMobile ? 1.55 : 3.25, y: -10.4, z: -1.9, scale: 0.82, phase: 2.6 },
  ];
  for (const js of jellySpecs) {
    const jGroup = new Group();
    jGroup.position.set(js.x, js.y, js.z);
    jGroup.scale.setScalar(js.scale);
    const jMat = new ShaderMaterial({
      vertexShader: JELLY_VERT,
      fragmentShader: JELLY_FRAG,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPhase: { value: js.phase },
      },
    });
    const bell = new Mesh(jellyGeo, jMat);
    jGroup.add(bell);
    for (let t = 0; t < 3; t += 1) {
      const ox = (t - 1) * 0.14;
      const tCurve = new CatmullRomCurve3([
        new Vector3(ox, -0.06, 0),
        new Vector3(ox * 1.4, -0.58, 0.08 * (t - 1)),
        new Vector3(ox * 0.7, -1.18, -0.06 * (t - 1)),
      ]);
      const tGeo = new TubeGeometry(tCurve, 12, 0.012, 5, false);
      jGroup.add(new Mesh(tGeo, jMat));
      disposables.push(tGeo);
    }
    oceanicGroup.add(jGroup);
    jellies.push({ group: jGroup, mat: jMat, baseX: js.x, baseY: js.y, baseZ: js.z, phase: js.phase });
    disposables.push(jMat);
  }

  const update = (elapsed: number, cameraY: number, ptrX: number, ptrY: number) => {
    const botVisible = cameraY < -42 && cameraY > -78;
    botanicalGroup.visible = botVisible;
    if (botVisible) {
      botanicalGroup.rotation.y = Math.sin(elapsed * 0.18) * 0.16 + (ptrX - 0.5) * 0.18;
    }

    const oceanVisible = cameraY < -62 && cameraY > -98;
    oceanicGroup.visible = oceanVisible;
    if (oceanVisible) {
      waterMat.uniforms.uTime.value = elapsed;
      bubbleMat.uniforms.uTime.value = elapsed;
      for (const sm of shaftMats) {
        sm.uniforms.uTime.value = elapsed;
      }
      for (const j of jellies) {
        j.mat.uniforms.uTime.value = elapsed;
        j.group.position.y = j.baseY + Math.sin(elapsed * 0.9 + j.phase) * 0.35;
        j.group.position.x = j.baseX + Math.cos(elapsed * 0.55 + j.phase) * 0.22 + (ptrX - 0.5) * 0.24;
        j.group.rotation.z = Math.sin(elapsed * 0.7 + j.phase) * 0.12 + MathUtils.clamp((ptrY - 0.5) * 0.15, -0.15, 0.15);
      }
    }
  };

  return { botanicalGroup, oceanicGroup, update };
}
