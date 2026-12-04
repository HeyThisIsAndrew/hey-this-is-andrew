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
  uniform sampler2D uMap;
  uniform float uTime, uHover, uFocus, uSeed, uPaper;
  varying vec2 vUv;
  varying vec3 vN, vEye;
  ${GLSL_FOG}
  float sdRound(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
  }
  void main() {
    vec2 c = vUv - 0.5;
    float d = sdRound(c, vec2(0.5), 0.045);
    if (d > 0.0) discard;
    vec3 carbon = vec3(0.0353, 0.0549, 0.0471);
    vec3 blackEm = vec3(0.0275, 0.1098, 0.0824);
    vec3 bio = vec3(0.2706, 0.8392, 0.6275);
    vec3 cyan = vec3(0.2078, 0.851, 0.9098);
    vec3 uvc = vec3(0.5451, 0.3608, 0.9647);
    vec3 orchid = vec3(0.8353, 0.2941, 0.9216);
    vec3 ivory = vec3(0.898, 0.8824, 0.8392);

    vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
    vec3 V = normalize(vEye);
    float fres = pow(1.0 - abs(dot(N, V)), 2.2);

    // Thin-film iridescence on the optical edge, cycling through the palette only.
    float band = smoothstep(-0.028, -0.008, d) * (1.0 - smoothstep(-0.004, 0.0, d));
    float t = fract(atan(c.y, c.x) / 6.2832 + uTime * 0.05 + fres * 0.6 + uSeed);
    vec3 irid = t < 0.25 ? mix(cyan, uvc, t * 4.0)
              : t < 0.5 ? mix(uvc, orchid, (t - 0.25) * 4.0)
              : t < 0.75 ? mix(orchid, bio, (t - 0.5) * 4.0)
              : mix(bio, cyan, (t - 0.75) * 4.0);

    float flow = 0.5 + 0.5 * sin(vUv.x * 3.0 + vUv.y * 2.0 + uTime * 0.3 + uSeed * 6.0);
    vec3 glass = mix(carbon, blackEm * 1.35, flow);

    vec3 col;
    float alpha;
    if (gl_FrontFacing) {
      vec4 tex = texture2D(uMap, vUv);
      // Smoked when resting; optically clear when focused.
      float clarity = mix(0.8, 1.0, max(uFocus, uHover * 0.6));
      col = mix(glass, tex.rgb, tex.a * clarity);
      col = mix(col, col * vec3(0.78, 0.97, 0.9) + blackEm * 0.2, (1.0 - uFocus) * 0.22 * (1.0 - uPaper * 0.6));
      // Controlled refraction: a faint, slow lensing of the glass body.
      col += blackEm * 0.4 * smoothstep(0.2, 0.0, length(c - vec2(0.18 * sin(uTime * 0.2 + uSeed), 0.22))) * (1.0 - uFocus);
      alpha = mix(0.84, 0.98, uFocus);
    } else {
      col = glass * 0.8;
      alpha = 0.72;
    }
    col += mix(bio, uvc, fres) * fres * 0.3 * (1.0 - uFocus * 0.6);
    col += irid * band * (0.55 + 0.75 * uHover + 0.6 * uFocus);
    // Specular sweep across the curved surface.
    float sweep = smoothstep(0.985, 1.0, sin((vUv.x - vUv.y) * 4.0 + uTime * 0.45 + uSeed * 3.0));
    col += ivory * sweep * 0.08;
    alpha = max(alpha, band);
    gl_FragColor = vec4(applyFog(col), alpha);
  }
`;

// ── Card artwork (CanvasTexture) ─────────────────────────────────────────

const CSS = (name: string, fallback: string) => {
  if (typeof document === 'undefined') return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
};

const INK = {
  carbon: '#090E0C',
  blackEmerald: '#071C15',
  imperial: '#075C42',
  emerald: '#008F65',
  bio: '#45D6A0',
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

function drawCard(canvas: HTMLCanvasElement, spec: CardSpec, img: HTMLImageElement | null) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  const mono = CSS('--venom-font-mono', 'ui-monospace, monospace');
  const serif = CSS('--venom-font-serif', 'Georgia, serif');
  const sans = CSS('--venom-font-sans', 'system-ui, sans-serif');
  const paper = spec.kind === 'note';
  const pad = Math.round(W * 0.075);
  ctx.clearRect(0, 0, W, H);

  // Lab Notes are physical Archival Paper sheets sealed inside the glass.
  if (paper) {
    ctx.fillStyle = INK.paper;
    roundRect(ctx, pad * 0.5, pad * 0.5, W - pad, H - pad, 14);
    ctx.fill();
  }
  const ink = paper ? INK.carbon : INK.ivory;
  const accent = paper ? INK.imperial : INK.bio;

  // Corner registration marks (floating technical annotation).
  ctx.strokeStyle = paper ? 'rgba(9, 14, 12, 0.5)' : 'rgba(69, 214, 160, 0.65)';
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
      ctx.fillStyle = INK.blackEmerald;
      ctx.fillRect(pad, y, iw, ih);
      if (img && img.naturalWidth) {
        const s = Math.max(iw / img.naturalWidth, ih / img.naturalHeight);
        const dw = img.naturalWidth * s;
        const dh = img.naturalHeight * s;
        ctx.drawImage(img, pad + (iw - dw) / 2, y + (ih - dh) / 2, dw, dh);
      }
      ctx.restore();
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
    ctx.fillStyle = paper ? 'rgba(9, 14, 12, 0.82)' : 'rgba(229, 225, 214, 0.82)';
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
    ctx.strokeStyle = paper ? 'rgba(9, 14, 12, 0.35)' : 'rgba(205, 200, 184, 0.35)';
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(W - pad, y);
    ctx.stroke();
    y += W * 0.06;
    ctx.font = `italic 400 ${Math.round(W * 0.04)}px ${serif}`;
    ctx.fillStyle = INK.oxblood;
    ctx.fillText(spec.signature, pad, y);
  }

  // CTA pinned to the bottom.
  ctx.font = `600 ${Math.round(W * 0.034)}px ${mono}`;
  ctx.fillStyle = paper ? INK.imperial : INK.paper;
  ctx.fillText(`${spec.cta.toUpperCase()} →`, pad, H - pad * 1.1);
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

  const leaderMat = new LineBasicMaterial({ color: 0x45d6a0, transparent: true, opacity: 0.22, depthWrite: false });
  disposables.push(leaderMat);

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
    const geo = curvedPanel(w, h, (isMobile ? opts.mobileRadius : opts.radius) + 0.2);
    disposables.push(geo);

    specs.forEach((spec, index) => {
      const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
      let tex: CanvasTexture | null = null;
      if (canvas) {
        canvas.width = 512;
        canvas.height = Math.round((512 * h) / w);
        tex = new CanvasTexture(canvas);
        tex.minFilter = LinearFilter;
        tex.generateMipmaps = false;
        disposables.push(tex);
        const paint = (img: HTMLImageElement | null) => {
          drawCard(canvas, spec, img);
          tex!.needsUpdate = true;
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
        side: DoubleSide,
        uniforms: {
          uMap: { value: tex },
          uTime: { value: 0 },
          uHover: { value: 0 },
          uFocus: { value: 0 },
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
    facing.lerp(toCam, 0.72).normalize();
    tmpM.lookAt(tmpV.copy(outPos).add(facing), outPos, up);
    outQuat.setFromRotationMatrix(tmpM);
    return outPos;
  };

  let frame = 1;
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
          c.mat.uniforms.uTime.value = time;
          c.mat.uniforms.uHover.value = c.hover;
          c.mat.uniforms.uFocus.value = f;
          // Leader line from the axis to the panel.
          lp.setXYZ(c.index * 2, axisPos.x, c.ringPos.y, axisPos.z);
          lp.setXYZ(c.index * 2 + 1, c.mesh.position.x, c.mesh.position.y, c.mesh.position.z);
        }
        lp.needsUpdate = true;
        ring.leaders.visible = !focused;
      }
    },
  };
}
