import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  MeshBasicMaterial,
  Points,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LinearFilter,
  MathUtils,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  NormalBlending,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Raycaster,
  ShaderMaterial,
  SphereGeometry,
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
  vec3 N = normalize(vNormalDir);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(vViewVec);
  float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 2.0);
  vec3 R = reflect(-V, N);
  vec3 L = normalize(vec3(0.45, 0.72, 0.52));
  float spec = pow(max(dot(R, L), 0.0), 34.0);
  float strip = exp(-pow((dot(R, L) - 0.42) / 0.14, 2.0));

  float ambientWave = exp(-pow(fract(vUv.x * 2.4 - uTime * 0.32) - 0.5, 2.0) * 42.0);
  float targeted = exp(-pow(vUv.x - uPulseUv, 2.0) * 140.0) * uPulseAmp;

  // Solid translucent crystal tube: dark refractive interior, vivid neon core filament, glossy Fresnel rim.
  vec3 interior = mix(vec3(0.025, 0.055, 0.06), uHueA * 0.22, ndv * 0.65);
  vec3 coreGlow = mix(uHueA, uHueB, 0.4 + 0.6 * ambientWave) * (0.36 + 0.65 * ambientWave);
  vec3 col = interior + coreGlow * (0.32 + 0.52 * (1.0 - fres)) + uHueB * (targeted * 1.45 + fres * 0.92);
  col += vec3(0.898, 0.882, 0.839) * (spec * 0.65 + strip * 0.32);
  col += vec3(0.898, 0.882, 0.839) * exp(-pow((vUv.x - front + 0.09) * 18.0, 2.0)) * (1.0 - step(1.0, uReveal)) * 0.9;
  float alpha = clamp((0.68 + 0.30 * fres) * shown, 0.0, 1.0);
  gl_FragColor = vec4(col, alpha);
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
uniform sampler2D uHudTex;
uniform float uHasMap;
uniform float uHasHud;
uniform float uTime;
uniform float uHover;
uniform float uHot;
uniform float uGlitch;
uniform float uDecrypt;
uniform float uDissolve;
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

  vec3 N = normalize(vNormalDir);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(vViewVec);
  float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 2.3);
  // Optical glass: near-clear face-on, a mirror as it turns edge-on. The
  // reflection is of the lab itself (dark floor, emerald / UV haze above, a
  // studio light strip), so it slides across the glass as the carriage turns.
  vec3 R = reflect(-V, N);
  // The panel's reflections shift as it detects the visitor.
  R.x += uHot * 0.22;
  R.y += uHot * 0.08;
  float mirror = smoothstep(0.04, 0.62, 1.0 - ndv);
  vec3 envCol = mix(vec3(0.02, 0.03, 0.03), mix(vec3(0.0, 0.851, 0.5647), vec3(0.5922, 0.2784, 1.0), smoothstep(-0.2, 0.7, R.x)), smoothstep(-0.35, 0.6, R.y) * 0.8);
  float stripH = exp(-pow((R.y - 0.12) / 0.11, 2.0));
  float stripV = exp(-pow((R.x + 0.22) / 0.07, 2.0)) * smoothstep(-0.6, 0.2, R.y);
  envCol += vec3(0.898, 0.882, 0.839) * (stripH * 0.85 + stripV * 0.55);
  float sweep = 0.5 + 0.5 * sin(vUv.x * 4.5 - vUv.y * 2.5 + uTime * 0.7);

  // The preview stays a faint ghost in the glass until access is granted.
  float previewWeight = mix(0.26, 0.96, clamp(uHover * 0.22 + uDecrypt * 1.05, 0.0, 1.0));
  vec3 baseGlass = mix(carbon, smoked, 0.65 + 0.25 * sweep);
  vec3 col = mix(baseGlass, texCol, previewWeight);

  // Subtle iridescent edges + localized RGB separation during glitch
  vec3 edgeCol = mix(biolum, mix(brightRim, ultraviolet, fres), clamp(uHover * 0.65 + uGlitch * 0.85, 0.0, 1.0));
  col += edgeCol * fres * (0.42 + uHover * 0.45 + uGlitch * 0.55);
  col += edgeCol * band * (0.35 + uHover * 0.2 + uHot * 1.1);
  col += edgeCol * fres * uHot * 0.35;
  // Interference lines through the material while it processes the visitor.
  float interference = step(0.55, fract(vUv.y * 70.0 + uTime * 9.0)) * step(0.35, hash(floor(vUv.y * 9.0) + floor(uTime * 14.0)));
  col += mix(brightRim, ultraviolet, vUv.x) * interference * uGlitch * 0.22;

  if (uGlitch > 0.02 && gate > 0.5) {
    col.g += 0.14 * uGlitch;
    col.b += 0.18 * uGlitch;
  }

  // Embedded in-glass typography, technical markers & live access log lines
  // Mirror U on the back side so text never reads backwards through double-sided glass
  float hudA = 0.0;
  if (uHasHud > 0.5) {
    vec2 hudUv = vec2(gl_FrontFacing ? vUv.x : 1.0 - vUv.x, vUv.y);
    float sideFade = gl_FrontFacing ? 1.0 : 0.42;
    // Text fragments with the material: the same slices, plus a channel split.
    vec2 tUv = clamp(hudUv + vec2(sliceShift, 0.0), 0.01, 0.99);
    vec4 hud = texture2D(uHudTex, tUv);
    float hudR = texture2D(uHudTex, clamp(tUv + vec2(split * 1.4, 0.0), 0.01, 0.99)).a;
    float hudB = texture2D(uHudTex, clamp(tUv - vec2(split * 1.4, 0.0), 0.01, 0.99)).a;
    hud.rgb += vec3(hudR - hud.a, 0.0, hudB - hud.a) * uGlitch * 0.9;
    hudA = hud.a * sideFade * (1.0 - uDissolve * 0.85);
    col = mix(col, hud.rgb, hudA);
  }

  // Geometric hexagonal shard dissolve as the camera passes through the glass
  float shardMask = 1.0;
  if (uDissolve > 0.01) {
    vec2 gUv = vUv * vec2(8.0, 11.0);
    vec2 cell = floor(gUv);
    vec2 local = fract(gUv) - 0.5;
    float h = hash(cell.x * 37.0 + cell.y * 91.0);
    float vanish = smoothstep(h * 0.65, h * 0.65 + 0.35, uDissolve);
    float shardEdge = smoothstep(0.32, 0.48, max(abs(local.x), abs(local.y))) * (1.0 - vanish);
    col += mix(brightRim, ultraviolet, h) * shardEdge * uDissolve * 2.2;
    shardMask = 1.0 - vanish;
  }

  col = mix(col, envCol, mirror * 0.8 * (1.0 - uDecrypt * 0.8) * (1.0 - uHover * 0.35) * (1.0 - hudA * 0.85));
  col += vec3(0.898, 0.882, 0.839) * (stripH + stripV) * (1.0 - mirror) * 0.22;
  col *= mix(1.0, 0.42, uDim);
  float centerAlpha = mix(mix(0.5, 0.94, mirror), 0.16, uDecrypt);
  float alpha = mix(centerAlpha, 0.96, band) * mix(1.0, 0.42, uDim) * shardMask;
  // The text stays embedded and legible while the surface around it clears.
  alpha = max(alpha, hudA * 0.95 * shardMask);
  if (alpha < 0.01) discard;

  gl_FragColor = vec4(col, alpha);
}
`;

// Alphanumerics, hexadecimal, mathematical symbols and procedural marks.
const SCRAMBLE_GLYPHS = '0123456789ABCDEFXZ#%&*=+/<>{}[]ΣΔΩλπ∂∇∫√∞≈≠±';
const HEX_TOKENS = ['0x', '3F', 'A9', 'E7', '1C', 'FF', '0b', '7D'];

function scrambleLabel(target: string, progress: number, seed = 0): string {
  if (progress >= 1) return target;
  // The name resolves left to right, after a moment of pure noise.
  const resolve = Math.max(0, (progress - 0.3) / 0.7);
  const locked = Math.floor(resolve * resolve * target.length);
  const frame = Math.floor(progress * 40) + seed * 13;
  let out = '';
  for (let i = 0; i < target.length; i += 1) {
    const ch = target[i];
    if (i < locked) {
      out += ch;
    } else if (ch === ' ' && progress > 0.3) {
      out += ' ';
    } else {
      const h = Math.abs(Math.sin((i + 1) * 12.9898 + frame * 78.233) * 43758.5453) % 1;
      if (h > 0.86 && i + 1 < target.length && progress < 0.6) {
        out += HEX_TOKENS[Math.floor(h * 997) % HEX_TOKENS.length];
        i += 1;
      } else {
        out += SCRAMBLE_GLYPHS[Math.floor(h * SCRAMBLE_GLYPHS.length)];
      }
    }
  }
  return out;
}

function drawModuleGlassHud(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cfg: DnaModuleConfig,
  accessLines: string[],
  displayLabel = cfg.label,
) {
  ctx.clearRect(0, 0, w, h);

  // Subtle corner technical hairline frame embedded inside the glass
  ctx.strokeStyle = 'rgba(0, 217, 144, 0.38)';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  // Header embedded telemetry + delicate oxblood threshold bar
  ctx.font = '600 17px monospace';
  ctx.fillStyle = '#00D990';
  ctx.fillText(`${cfg.code || '00'} // ${cfg.motorId || 'AXIS_001'}`, 34, 54);
  ctx.fillStyle = '#652B35';
  ctx.fillRect(34, 64, 56, 3);
  ctx.fillStyle = 'rgba(229, 225, 214, 0.72)';
  ctx.textAlign = 'right';
  ctx.fillText(`BP_${cfg.basePair || '006'} · A/B`, w - 34, 54);
  ctx.textAlign = 'left';

  // Category title & environment name embedded into the lower glass
  const baseY = accessLines.length > 0 ? 118 : h - 98;
  ctx.font = '700 42px sans-serif';
  ctx.fillStyle = '#E5E1D6';
  ctx.fillText(displayLabel, 34, baseY);

  ctx.font = '500 18px monospace';
  ctx.fillStyle = '#00F5FF';
  ctx.fillText(cfg.envName || 'CHAMBER', 34, baseY + 36);

  // In-glass procedural system access sequence lines
  if (accessLines.length > 0) {
    ctx.fillStyle = 'rgba(8, 11, 9, 0.72)';
    ctx.fillRect(28, 174, w - 56, h - 220);
    ctx.strokeStyle = 'rgba(0, 245, 255, 0.55)';
    ctx.strokeRect(28, 174, w - 56, h - 220);

    ctx.font = '500 18px monospace';
    let y = 212;
    for (const line of accessLines.slice(-8)) {
      ctx.fillStyle = line.includes('GRANTED') ? '#C4FF36' : line.includes('align') ? '#00F5FF' : '#00D990';
      ctx.fillText(line.slice(0, 38), 42, y);
      y += 38;
    }
  }
}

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
  setModuleExtend: (index: number, amount: number) => void;
  setDissolveProgress: (index: number, amount: number) => void;
  setAccessLogLines: (index: number, lines: string[]) => void;
  setModuleStatusOverride: (status: DnaTelemetrySnapshot['status'] | null) => void;
  getWorldTargetForModule: (index: number, outPos: Vector3) => void;
  onDragDelta: (deltaPxX: number) => void;
  onDragEnd: () => void;
  update: (dt: number, elapsed: number, scrollMorph: number, cameraPos: Vector3) => void;
  raycastPointer: (raycaster: Raycaster, pointerNdc: Vector2, camera: PerspectiveCamera) => number;
  getModuleByIndex: (index: number) => DnaModuleConfig | undefined;
  getModuleCount: () => number;
  getTelemetry: () => DnaTelemetrySnapshot;
  getModuleHoverState: (index: number) => { displayedLabel: string; scrambling: boolean };
  /** Current Y rotation of the helix axis (the State 05 spine continues it). */
  getAxisSpin: () => number;
  /** Increments on every new module hover/focus: drives the spine pulse. */
  getHoverSerial: () => number;
  /** World Y of the module the last pulse was sent to (the spine pulse stops there). */
  getPulseTargetY: () => number;
  /** Subtle camera lean toward the module in focus: amount 0..1 and its world position. */
  getFocusLean: (out: Vector3) => number;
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
  // Anchor helical navigation panels around the State 05 spine (world y -37.6 .. -57.2, centre -47.4)
  modulesOrbitGroup.position.y = -18.4;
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

  const strandGeoA = new TubeGeometry(new CatmullRomCurve3(strandAPts), strandSteps, 0.062, 16, false);
  const strandGeoB = new TubeGeometry(new CatmullRomCurve3(strandBPts), strandSteps, 0.062, 16, false);
  // Two-tone solid translucent glass backbones: Cyan and Ultraviolet strands, Orchid/Cyan pulses.
  const strandMat = new ShaderMaterial({
    vertexShader: NEURAL_STRAND_VERT,
    fragmentShader: NEURAL_STRAND_FRAG,
    transparent: true,
    depthWrite: true,
    blending: NormalBlending,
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
  // G–C Coral/Ultraviolet) plus luminous molecular joint nodes.
  const rungGeo = new CylinderGeometry(0.022, 0.022, 0.5, 8, 1);
  rungGeo.translate(0, 0.25, 0);
  const rungMat = new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });
  const rungInst = new InstancedMesh(rungGeo, rungMat, rungMatrices.length * 2);
  const nodeGeo = new SphereGeometry(0.044, 10, 8);
  const nodeInst = new InstancedMesh(nodeGeo, rungMat, rungMatrices.length);
  const BASES = [[0x00f5ff, 0xf34dff], [0xf34dff, 0x9747ff], [0x00ffcf, 0x4169ff], [0x9747ff, 0xc4ff36]].map(([x, y]) => [new Color(x), new Color(y)]);
  const flip = new Matrix4().makeRotationZ(Math.PI);
  for (let i = 0; i < rungMatrices.length; i += 1) {
    const pair = BASES[(i * 7 + (i >> 2)) % 4];
    rungInst.setMatrixAt(i * 2, rungMatrices[i]);
    rungInst.setMatrixAt(i * 2 + 1, rungMatrices[i].clone().multiply(flip));
    rungInst.setColorAt(i * 2, pair[0]);
    rungInst.setColorAt(i * 2 + 1, pair[1]);
    nodeInst.setMatrixAt(i, rungMatrices[i]);
    nodeInst.setColorAt(i, pair[0].clone().lerp(pair[1], 0.5));
  }
  rungInst.instanceMatrix.needsUpdate = true;
  if (rungInst.instanceColor) rungInst.instanceColor.needsUpdate = true;
  nodeInst.instanceMatrix.needsUpdate = true;
  if (nodeInst.instanceColor) nodeInst.instanceColor.needsUpdate = true;
  axisGroup.add(rungInst, nodeInst);
  disposables.push(rungGeo, nodeGeo, rungMat);

  // ── 1b. Particle assembly: flows between the solid translucent strands ───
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
      if (kind < 0.14) { u = Math.random(); curveA.getPoint(u, tmp); col = cA; }
      else if (kind < 0.28) { u = Math.random(); curveB.getPoint(u, tmp); col = cB; }
      else {
        // Particles flowing in the lumen and molecular channels between the strands.
        u = Math.random();
        const pa = curveA.getPoint(u), pb = curveB.getPoint(u);
        const f = 0.15 + Math.random() * 0.70;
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
    emissiveIntensity: 0.52,
    roughness: 0.25,
    metalness: 0.8,
  });
  const glassGeo = createCurvedGlassGeometry(isMobile ? 0.86 : 1.36, isMobile ? 1.08 : 1.68, isMobile ? 1.7 : 2.4);
  const collarGeo = new TorusGeometry(0.64, 0.022, 8, isMobile ? 28 : 40);
  const outerRingGeo = new TorusGeometry(isMobile ? 0.44 : 0.68, 0.016, 8, isMobile ? 28 : 40);
  const innerRingGeo = new TorusGeometry(isMobile ? 0.35 : 0.55, 0.012, 8, isMobile ? 24 : 36);
  const armGeo = new CylinderGeometry(0.016, 0.016, 1, 8, 1);
  disposables.push(chromeMat, encoderIvoryMat, glassGeo, collarGeo, outerRingGeo, innerRingGeo, armGeo);

  const orbitRadius = isMobile ? 1.5 : 2.65;
  const texLoader = new TextureLoader();

  interface InternalModule {
    cfg: DnaModuleConfig;
    index: number;
    phi: number;
    baseY: number;
    holder: Group;
    arm: Mesh;
    armMat: MeshStandardMaterial;
    leds: Mesh[];
    armJoint: Mesh;
    mechPivot: Group;
    ringOuter: Mesh;
    ringInner: Mesh;
    glassMesh: Mesh;
    glassMat: ShaderMaterial;
    hudCanvas?: HTMLCanvasElement;
    hudCtx?: CanvasRenderingContext2D | null;
    hudTex?: CanvasTexture;
    accessLines: string[];
    displayedLabel: string;
    scrambleActive: boolean;
    scrambleElapsed: number;
    scrambleDuration: number;
    lastScrambleStep: number;
    hoverTarget: number;
    hoverCurrent: number;
    radialBoost: number;
    extendTarget: number;
    extendCurrent: number;
    ringVelocity: number;
    glitchTimeLeft: number;
    glitchDuration: number;
    dimTarget: number;
    dimCurrent: number;
    decryptTarget: number;
    decryptCurrent: number;
    dissolveTarget: number;
    dissolveCurrent: number;
  }

  const helixStep = isMobile ? 0.84 : 0.96;
  const ledGeo = new SphereGeometry(0.03, 8, 6);
  const ledMat = new MeshBasicMaterial({ color: 0x00f5ff, transparent: true, opacity: 0.5 });
  disposables.push(ledGeo, ledMat);
  const internals: InternalModule[] = [];
  const interactiveMeshes: Mesh[] = [];
  const jointGeo = new TorusGeometry(0.055, 0.012, 8, 20);
  const suspensionRingGeo = new TorusGeometry(0.74, 0.011, 8, isMobile ? 24 : 36);
  disposables.push(jointGeo, suspensionRingGeo);

  for (let i = 0; i < count; i += 1) {
    const cfg = modules[i];
    const phi = (i / count) * Math.PI * 2;
    // A compact helix centred on the spine stage: one turn, six detents, all
    // six modules in frame together, each a step lower than the last.
    const baseY = helixStep * ((count - 1) / 2 - i);

    const holder = new Group();
    holder.position.y = baseY;

    const collar = new Mesh(collarGeo, chromeMat);
    collar.rotation.x = Math.PI / 2;
    holder.add(collar);

    // Magnetic suspension halo ring separated cleanly from the central bearing collar
    const suspensionRing = new Mesh(suspensionRingGeo, encoderIvoryMat);
    suspensionRing.rotation.x = Math.PI / 2;
    holder.add(suspensionRing);

    // Each arm has its own material so a pulse can light the arm it reaches.
    const armMat = encoderIvoryMat.clone();
    disposables.push(armMat);
    const arm = new Mesh(armGeo, armMat);
    arm.scale.set(1, orbitRadius, 1);
    arm.position.set(Math.sin(phi) * (orbitRadius * 0.5), 0, Math.cos(phi) * (orbitRadius * 0.5));
    arm.quaternion.setFromUnitVectors(
      upVec,
      new Vector3(Math.sin(phi), 0, Math.cos(phi)).normalize(),
    );
    holder.add(arm);

    // Bearing lights set into the collar; they turn with the carriage and
    // brighten with the drive.
    const leds: Mesh[] = [];
    for (let k = 0; k < 4; k += 1) {
      const a = phi + (k / 4) * Math.PI * 2 + Math.PI / 4;
      const led = new Mesh(ledGeo, ledMat);
      led.position.set(Math.sin(a) * 0.66, 0, Math.cos(a) * 0.66);
      holder.add(led);
      leds.push(led);
    }
    const armJoint = new Mesh(jointGeo, chromeMat);
    armJoint.position.set(Math.sin(phi) * (orbitRadius * 0.72), 0, Math.cos(phi) * (orbitRadius * 0.72));
    armJoint.rotation.y = phi;
    holder.add(armJoint);

    const mechPivot = new Group();
    mechPivot.position.set(Math.sin(phi) * orbitRadius, 0, Math.cos(phi) * orbitRadius);
    mechPivot.rotation.y = phi;
    holder.add(mechPivot);

    const ringOuter = new Mesh(outerRingGeo, chromeMat);
    ringOuter.position.z = -0.06;
    const ringInner = new Mesh(innerRingGeo, encoderIvoryMat);
    ringInner.position.z = -0.04;
    mechPivot.add(ringOuter, ringInner);

    let hudCanvas: HTMLCanvasElement | undefined;
    let hudCtx: CanvasRenderingContext2D | null | undefined;
    let hudTex: CanvasTexture | undefined;
    if (typeof document !== 'undefined') {
      hudCanvas = document.createElement('canvas');
      hudCanvas.width = 512;
      hudCanvas.height = 640;
      hudCtx = hudCanvas.getContext('2d');
      if (hudCtx) {
        drawModuleGlassHud(hudCtx, 512, 640, cfg, []);
        hudTex = new CanvasTexture(hudCanvas);
        hudTex.colorSpace = SRGBColorSpace;
        hudTex.minFilter = LinearFilter;
        hudTex.magFilter = LinearFilter;
        disposables.push(hudTex);
      }
    }

    const glassMat = new ShaderMaterial({
      vertexShader: SMOKED_GLASS_VERT,
      fragmentShader: SMOKED_GLASS_FRAG,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      uniforms: {
        uMap: { value: null },
        uHasMap: { value: 0 },
        uHudTex: { value: hudTex ?? null },
        uHasHud: { value: hudTex ? 1 : 0 },
        uTime: { value: 0 },
        uHover: { value: 0 },
        uHot: { value: 0 },
        uGlitch: { value: 0 },
        uDecrypt: { value: 0 },
        uDissolve: { value: 0 },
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
    glassMesh.renderOrder = 3;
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
      arm,
      armMat,
      leds,
      armJoint,
      mechPivot,
      ringOuter,
      ringInner,
      glassMesh,
      glassMat,
      hudCanvas,
      hudCtx,
      hudTex,
      accessLines: [],
      displayedLabel: cfg.label,
      scrambleActive: false,
      scrambleElapsed: 0,
      scrambleDuration: 0.65,
      lastScrambleStep: -1,
      hoverTarget: 0,
      hoverCurrent: 0,
      radialBoost: 0,
      extendTarget: 0,
      extendCurrent: 0,
      ringVelocity: 0,
      glitchTimeLeft: 0,
      glitchDuration: 0.42,
      dimTarget: 0,
      dimCurrent: 0,
      decryptTarget: 0,
      decryptCurrent: 0,
      dissolveTarget: 0,
      dissolveCurrent: 0,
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
  // The module the drive last sent a pulse to, and when.
  let pulseModule = -1;
  let pulseStart = -100;
  let lastElapsed = 0;
  // Camera lean toward the module in focus (0..1).
  let leanIndex = -1;
  let leanTarget = 0;
  let leanAmt = 0;
  let leanHold = 0;
  const sendPulse = (index: number) => {
    pulseModule = index;
    pulseStart = lastElapsed;
    leanIndex = index;
    leanTarget = 1;
    leanHold = 2.6;
  };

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

  let cameraYaw = 0;
  // The module in focus is carried along the spine to eye level.
  let liftIndex = -1;
  let liftCurrent = 0;
  const focusModule = (index: number) => {
    const safeIdx = ((index % count) + count) % count;
    const mod = internals[safeIdx];
    if (!mod) return;
    liftIndex = safeIdx;
    // Align to the camera's bearing, not world +z: the camera sits off-axis.
    const desired = cameraYaw - mod.phi;
    const twoPi = Math.PI * 2;
    const delta = ((((desired - currentAngle) % twoPi) + twoPi + Math.PI) % twoPi) - Math.PI;
    targetAngle = currentAngle + delta;
    pulseUv = 1.0 - (safeIdx / Math.max(1, count));
    pulseAmp = 1.0;
    idleTime = 0;
    hoverSerial += 1;
    sendPulse(safeIdx);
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
        m.scrambleActive = true;
        m.scrambleElapsed = 0;
        m.lastScrambleStep = -1;
        pulseUv = MathUtils.clamp(0.5 - m.baseY / 10.0, 0.05, 0.95);
        pulseAmp = 1.0;
      }
    }
    idleTime = 0;
    if (index >= 0) {
      hoverSerial += 1;
      sendPulse(index);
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
    idleTime = 0;
  };

  const onDragDelta = (deltaPxX: number) => {
    clearModuleHover();
    isDragging = true;
    liftIndex = -1;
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
    // Subtle coupling to vertical scroll as panels wrap around the spine
    // Scrolling through the spine stage turns the carriage: about a third of
    // a revolution across the stage, so modules pass in front of and behind
    // the spine as the visitor descends.
    const scrollPhase = (scrollMorph - 1.85) * 3.6;
    const goalAngle = targetAngle + (isDragging ? 0 : scrollPhase);

    // A weighted carriage: eases in, carries a little momentum past the
    // detent and settles back (slightly under-damped, ~1.3 s to rest).
    const stiffness = 16.0;
    const damping = 6.2;
    lastElapsed = elapsed;
    const force = (goalAngle - currentAngle) * stiffness;
    angularVelocity += (force - angularVelocity * damping) * dt;
    currentAngle += angularVelocity * dt;

    modulesOrbitGroup.rotation.y = currentAngle;
    // The carriage rides down the spine with the visitor (clamped to the
    // spine's length), so all six modules stay framed through the stage.
    const carriageY = MathUtils.clamp(cameraPos.y - (isMobile ? 0.7 : 1.1), -55.5, -41.5) - rootGroup.position.y;
    const liftGoal = liftIndex >= 0 && !isDragging ? -internals[liftIndex].baseY : 0;
    liftCurrent += (liftGoal - liftCurrent) * (1 - Math.exp(-2.6 * dt));
    modulesOrbitGroup.position.y += (carriageY + liftCurrent - modulesOrbitGroup.position.y) * (1 - Math.exp(-4.0 * dt));
    // The DNA turns on its own clock: it is a stage of the journey, not a dial,
    // so dragging or focusing the navigation never spins it.
    axisGroup.rotation.y = elapsed * 0.14;

    pulseAmp = Math.max(0, pulseAmp - dt * 1.65);
    ledMat.opacity = 0.35 + Math.min(0.65, Math.abs(angularVelocity) * 0.8);
    chromeMat.emissiveIntensity = 0.4 + Math.min(1.1, Math.abs(angularVelocity) * 0.9);
    // Camera lean decays once the focus has been held a moment.
    if (hoveredIndex < 0) {
      leanHold -= dt;
      if (leanHold <= 0) leanTarget = 0;
    }
    leanAmt += (leanTarget - leanAmt) * (1 - Math.exp(-3.0 * dt));
    // Motor drive: after a quiet spell the carriage indexes one detent around the spine,
    // the drive rings spin up and a pulse runs the backbone.
    const parked = scrollMorph > 1.38 && scrollMorph < 2.28;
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
    const assemble = MathUtils.smoothstep(scrollMorph, 0.35, 0.88);
    const disperse = MathUtils.smoothstep(scrollMorph, 1.22, 1.75);
    swarmMat.uniforms.uTime.value = elapsed;
    swarmMat.uniforms.uAssemble.value = assemble;
    swarmMat.uniforms.uDisperse.value = disperse;
    swarmMat.uniforms.uPixels.value =
      typeof window !== 'undefined' ? window.innerHeight * Math.min(window.devicePixelRatio || 1, 2) : 900;
    const reveal = MathUtils.smoothstep(assemble, 0.12, 0.85);
    rungMat.opacity = MathUtils.smoothstep(assemble, 0.38, 0.88) * 0.92;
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
      m.extendCurrent += (m.extendTarget - m.extendCurrent) * damp;
      m.dissolveCurrent += (m.dissolveTarget - m.dissolveCurrent) * damp;

      if (m.glitchTimeLeft > 0) {
        m.glitchTimeLeft = Math.max(0, m.glitchTimeLeft - dt);
      }
      const glitchVal = m.glitchTimeLeft > 0 ? Math.sin((m.glitchTimeLeft / m.glitchDuration) * Math.PI) : 0;

      if (m.scrambleActive && m.hudCtx && m.hudCanvas && m.hudTex) {
        m.scrambleElapsed += dt;
        const p = Math.min(1, m.scrambleElapsed / m.scrambleDuration);
        const step = p >= 1 ? 999 : Math.floor(p * 24);
        if (step !== m.lastScrambleStep) {
          m.lastScrambleStep = step;
          m.displayedLabel = scrambleLabel(m.cfg.label, p, m.index);
          drawModuleGlassHud(m.hudCtx, m.hudCanvas.width, m.hudCanvas.height, m.cfg, m.accessLines, m.displayedLabel);
          m.hudTex.needsUpdate = true;
          if (p >= 1) m.scrambleActive = false;
        }
      }

      m.ringVelocity *= Math.exp(-3.2 * dt);
      const drive = Math.min(3, Math.abs(angularVelocity) * 2.2);
      m.ringOuter.rotation.z += (0.22 + m.ringVelocity + drive) * dt;
      m.ringInner.rotation.z -= (0.34 + (m.ringVelocity + drive) * 0.7) * dt;

      const worldTheta = m.phi + currentAngle;
      const frontWeight = MathUtils.smoothstep(Math.cos(worldTheta), 0.35, 0.98);
      // Neighbours of the module in focus make room for it.
      const sel = leanIndex >= 0 ? leanIndex : -1;
      const ring = sel >= 0 ? Math.min((m.index - sel + count) % count, (sel - m.index + count) % count) : 0;
      const neighbour = sel >= 0 && ring === 1 ? leanAmt : 0;
      m.radialBoost += ((m.hoverTarget * 0.28 + frontWeight * 0.12 + neighbour * 0.16) - m.radialBoost) * damp;
      // Inertia: panels trail the carriage as it accelerates and swing
      // through as it brakes.
      m.mechPivot.rotation.z += ((-angularVelocity * 0.09) - m.mechPivot.rotation.z) * damp;
      m.holder.rotation.x += ((neighbour * (m.index < sel ? -0.05 : 0.05)) - m.holder.rotation.x) * damp;
      // Pulse arrival: the arm lights from the collar out to the module.
      const pt = elapsed - pulseStart;
      const armGlow = m.index === pulseModule && pt > 0.45 && pt < 1.6 ? Math.sin(MathUtils.clamp((pt - 0.45) / 1.15, 0, 1) * Math.PI) : 0;
      m.armMat.emissive.setHex(armGlow > 0.01 ? 0x00f5ff : 0x652b35);
      m.armMat.emissiveIntensity = 0.52 + armGlow * 2.2;
      const driveGlow = Math.min(1, Math.abs(angularVelocity) * 0.9);
      for (const led of m.leds) led.scale.setScalar(1 + driveGlow * 0.6 + armGlow * 0.8);
      const rad = orbitRadius + m.radialBoost + m.extendCurrent * 0.85;
      m.mechPivot.position.set(Math.sin(m.phi) * rad, Math.sin(elapsed * 1.1 + m.phi) * 0.04, Math.cos(m.phi) * rad);
      m.arm.scale.set(1, rad, 1);
      m.arm.position.set(Math.sin(m.phi) * (rad * 0.5), 0, Math.cos(m.phi) * (rad * 0.5));
      m.armJoint.position.set(Math.sin(m.phi) * (rad * 0.72), 0, Math.cos(m.phi) * (rad * 0.72));

      // Gently turn front-facing module toward camera view
      const lookYaw = Math.atan2(cameraPos.x - rootGroup.position.x, cameraPos.z - rootGroup.position.z);
      cameraYaw = lookYaw;
      const deltaYaw = lookYaw - worldTheta;
      const turn = Math.max(frontWeight * 0.45, m.index === leanIndex ? leanAmt * 0.95 : 0, m.hoverCurrent * 0.6);
      const targetRotY = m.phi + Math.atan2(Math.sin(deltaYaw), Math.cos(deltaYaw)) * turn;
      m.mechPivot.rotation.y += (targetRotY - m.mechPivot.rotation.y) * damp;

      m.glassMat.uniforms.uTime.value = elapsed;
      m.glassMat.uniforms.uHover.value = Math.max(m.hoverCurrent, frontWeight * 0.72);
      m.glassMat.uniforms.uHot.value = m.hoverCurrent;
      m.glassMat.uniforms.uGlitch.value = glitchVal;
      m.glassMat.uniforms.uDecrypt.value = m.decryptCurrent;
      m.glassMat.uniforms.uDissolve.value = m.dissolveCurrent;
      m.glassMat.uniforms.uDim.value = m.dimCurrent;
    }
  };

  const raycastPointer = (raycaster: Raycaster, pointerNdc: Vector2, cam: PerspectiveCamera): number => {
    if (!interactiveMeshes.length) return -1;
    raycaster.setFromCamera(pointerNdc, cam);
    const hits = raycaster.intersectObjects(interactiveMeshes, false);
    const hit = hits[0];
    const idx = hit?.object?.userData?.dnaModuleIndex;
    if (typeof idx !== 'number') return -1;
    // A module behind the spine cannot be touched through it.
    const o = raycaster.ray.origin;
    const d = raycaster.ray.direction;
    const cx = rootGroup.position.x;
    const cz = rootGroup.position.z;
    const r = 0.42;
    const ox = o.x - cx;
    const oz = o.z - cz;
    const a = d.x * d.x + d.z * d.z;
    const b = 2 * (ox * d.x + oz * d.z);
    const c = ox * ox + oz * oz - r * r;
    const disc = b * b - 4 * a * c;
    if (a > 1e-6 && disc > 0) {
      const t = (-b - Math.sqrt(disc)) / (2 * a);
      const y = o.y + d.y * t;
      if (t > 0 && t < hit.distance && y < -36.5 && y > -58) return -1;
    }
    return idx;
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
    getPulseTargetY: () => {
      const m = internals[pulseModule] ?? internals[0];
      const wp = new Vector3();
      m.mechPivot.getWorldPosition(wp);
      return wp.y;
    },
    getFocusLean: (out: Vector3) => {
      const m = internals[leanIndex];
      if (!m || leanAmt < 0.001) return 0;
      m.glassMesh.getWorldPosition(out);
      return leanAmt;
    },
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
    setModuleExtend: (index: number, amount: number) => {
      const mod = internals[((index % count) + count) % count];
      if (mod) mod.extendTarget = amount;
    },
    setDissolveProgress: (index: number, amount: number) => {
      const mod = internals[((index % count) + count) % count];
      if (mod) mod.dissolveTarget = amount;
    },
    setAccessLogLines: (index: number, lines: string[]) => {
      const mod = internals[((index % count) + count) % count];
      if (!mod) return;
      mod.accessLines = [...lines];
      if (mod.hudCtx && mod.hudCanvas && mod.hudTex) {
        drawModuleGlassHud(mod.hudCtx, mod.hudCanvas.width, mod.hudCanvas.height, mod.cfg, mod.accessLines, mod.displayedLabel);
        mod.hudTex.needsUpdate = true;
      }
    },
    getModuleHoverState: (index: number) => {
      const mod = internals[((index % count) + count) % count];
      return {
        displayedLabel: mod?.displayedLabel ?? '',
        scrambling: Boolean(mod?.scrambleActive),
      };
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
