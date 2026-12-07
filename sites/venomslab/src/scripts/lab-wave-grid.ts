// ─────────────────────────────────────────────────────────────────────────────
// THE LAB WAVE GRID (v4 §11, Venom's Dec 4 recording)
//
// The final section, in place of a conventional footer. A square field of
// glass tiles turned 45° into a diamond, tilted upright toward the viewer.
// Concentric ripples radiate from the centre; the cursor (or a tap) drops new
// ripples where it lands. Tiles reflect a soft environment, and "THE LAB" is
// written across the field so the ripple carries the words.
//
// Two versions for Venom to compare (toggle in the section):
//   visual    — the words and the ripple only.
//   fragments — archive fragments (specimen ids, coordinates, notes) are
//               scattered across the tiles around the words.
// ─────────────────────────────────────────────────────────────────────────────
import {
  BoxGeometry,
  CanvasTexture,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  Mesh,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from 'three';

const DROPS = 6;

const VERT = /* glsl */ `
  attribute vec2 aCell;
  uniform float uTime, uSpan, uTile;
  uniform vec4 uDrops[${DROPS}];
  varying vec3 vN, vWorld;
  varying vec2 vUv, vCell, vLp;
  varying float vH, vTop;
  float waveAt(vec2 p) {
    float d = length(p);
    float h = sin(d * 1.9 - uTime * 1.5) * 0.2 * exp(-d * 0.1);
    for (int i = 0; i < ${DROPS}; i++) {
      vec4 dr = uDrops[i];
      float age = uTime - dr.z;
      if (age < 0.0 || age > 7.0) continue;
      float dd = length(p - dr.xy);
      float front = age * 3.4;
      h += sin((dd - front) * 2.6) * exp(-abs(dd - front) * 1.1) * exp(-age * 0.55) * 0.55 * dr.w;
    }
    return h;
  }
  void main() {
    vec2 c = aCell * uSpan;
    float h = waveAt(c);
    float e = 0.12;
    vec2 g = vec2(waveAt(c + vec2(e, 0.0)) - h, waveAt(c + vec2(0.0, e)) - h) / e;
    vec3 X = normalize(vec3(1.0, g.x, 0.0));
    vec3 Z = normalize(vec3(0.0, g.y, 1.0));
    vec3 Y = normalize(cross(Z, X));
    vec3 lp = position;
    vec3 p = vec3(c.x, h, c.y) + X * lp.x + Y * lp.y + Z * lp.z;
    vec3 n = X * normal.x + Y * normal.y + Z * normal.z;
    // Turn the square field 45 degrees into a diamond.
    const float s = 0.70710678;
    mat2 r45 = mat2(s, -s, s, s);
    p.xz = r45 * p.xz;
    n.xz = r45 * n.xz;
    vec4 w = modelMatrix * vec4(p, 1.0);
    vWorld = w.xyz;
    vN = normalize(mat3(modelMatrix) * n);
    vTop = step(0.5, normal.y);
    vH = h;
    vCell = aCell;
    vLp = lp.xz / uTile;
    // Text reads level across the diamond: map from the rotated position.
    vec2 q = r45 * (c + lp.xz);
    vUv = vec2(q.x, -q.y) / (uSpan * 2.0 * 1.41421356) + 0.5;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const FRAG = /* glsl */ `
  uniform sampler2D uTex;
  uniform float uTime, uMode;
  varying vec3 vN, vWorld;
  varying vec2 vUv, vCell, vLp;
  varying float vH, vTop;
  void main() {
    vec3 obsidian = vec3(0.0314, 0.0431, 0.0353);
    vec3 emerald = vec3(0.0, 0.851, 0.5647);
    vec3 cyan = vec3(0.0, 0.9608, 1.0);
    vec3 uv = vec3(0.5922, 0.2784, 1.0);
    vec3 orchid = vec3(0.9529, 0.302, 1.0);
    vec3 ivory = vec3(0.898, 0.8824, 0.8392);
    vec3 N = normalize(vN);
    vec3 V = normalize(cameraPosition - vWorld);
    float fres = pow(1.0 - abs(dot(N, V)), 3.0);
    // Reflections: a soft lab environment with drifting light bands.
    vec3 R = reflect(-V, N);
    float sky = R.y * 0.5 + 0.5;
    vec3 env = mix(obsidian, mix(emerald * 0.35, uv * 0.45, smoothstep(0.35, 0.9, sky)), smoothstep(0.1, 1.0, sky));
    env += cyan * pow(0.5 + 0.5 * sin(R.x * 7.0 + uTime * 0.35), 10.0) * smoothstep(0.45, 0.9, sky) * 0.6;
    vec3 col = obsidian * 0.7 + env * (0.22 + 0.7 * fres);
    vec4 tex = texture2D(uTex, vUv);
    float letters = tex.r;
    float frag = tex.g * uMode;
    float crest = smoothstep(0.05, 0.45, vH);
    col += mix(emerald, cyan, crest) * letters * (0.5 + 1.6 * max(vH, 0.0) + 0.2) * vTop;
    col += ivory * frag * (0.32 + 0.5 * crest) * vTop;
    // Each tile's edge glows faintly: the grid lines.
    float edge = smoothstep(0.4, 0.48, max(abs(vLp.x), abs(vLp.y)));
    col += mix(emerald * 0.5, cyan, crest) * edge * vTop * 0.35;
    col += mix(cyan, orchid, smoothstep(0.15, 0.5, vH)) * crest * 0.22;
    col += emerald * (1.0 - vTop) * 0.12;
    float fade = 1.0 - smoothstep(0.82, 1.0, max(abs(vCell.x), abs(vCell.y)));
    gl_FragColor = vec4(col * fade, 1.0);
  }
`;

const FRAGMENTS = [
  'SPECIMEN_001', 'SPECIMEN_002', 'SPECIMEN_003', 'SPECIMEN_004', 'SPECIMEN_005', 'SPECIMEN_006',
  'EXPERIMENT_000', 'LAB NOTES', 'THE ARCHIVE', 'VENOM THEORIES', 'ACQUISITIONS', 'THE SUBJECT',
  'NOT CREATED. IDENTIFIED.', 'PRECISION MEETS INSTINCT.', 'X_ 0.731', 'Y_ 0.482', 'Z_ 0.908',
  'ORIGIN: UNKNOWN', 'STATUS: EVOLVING', '-500m', 'L-04', 'OBS. 03', 'ACCESS GRANTED',
];

function makeTexture(): CanvasTexture {
  const size = 1024;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, size, size);
  g.globalCompositeOperation = 'lighter';
  // Archive fragments in the green channel.
  g.fillStyle = '#00ff00';
  let seed = 9;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 70; i += 1) {
    const x = 120 + rnd() * (size - 240);
    const y = 160 + rnd() * (size - 320);
    if (Math.abs(y - size / 2) < 90 && Math.abs(x - size / 2) < 330) continue;
    g.font = `${14 + Math.floor(rnd() * 3) * 6}px "JetBrains Mono", ui-monospace, monospace`;
    g.fillText(FRAGMENTS[i % FRAGMENTS.length], x - 60, y);
  }
  // THE LAB in the red channel.
  g.fillStyle = '#ff0000';
  g.font = '600 118px "JetBrains Mono", ui-monospace, monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const word = 'THE LAB';
  const spaced = word.split('').join(String.fromCharCode(8202));
  g.fillText(spaced, size / 2, size / 2);
  const tex = new CanvasTexture(cv);
  tex.colorSpace = SRGBColorSpace;
  tex.minFilter = LinearFilter;
  tex.magFilter = LinearFilter;
  return tex;
}

export function mountLabWaveGrid(host: HTMLElement): () => void {
  const canvas = host.querySelector<HTMLCanvasElement>('canvas[data-wave-canvas]');
  if (!canvas) return () => {};
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = window.matchMedia('(max-width: 767px)').matches;
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: !mobile, alpha: true, powerPreference: 'high-performance' });
  } catch {
    host.dataset.waveGrid = 'unsupported';
    return () => {};
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75));
  const scene = new Scene();
  const camera = new PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 5.2, 15.5);
  camera.lookAt(0, 0.4, 0);

  const N = mobile ? 26 : 44;
  const span = 6.2;
  const tile = (span * 2) / N;
  const box = new BoxGeometry(tile * 0.9, tile * 0.16, tile * 0.9);
  const geo = new InstancedBufferGeometry();
  geo.index = box.index;
  geo.setAttribute('position', box.getAttribute('position'));
  geo.setAttribute('normal', box.getAttribute('normal'));
  const cells = new Float32Array(N * N * 2);
  for (let i = 0; i < N; i += 1) {
    for (let j = 0; j < N; j += 1) {
      const k = (i * N + j) * 2;
      cells[k] = ((i + 0.5) / N) * 2 - 1;
      cells[k + 1] = ((j + 0.5) / N) * 2 - 1;
    }
  }
  geo.setAttribute('aCell', new InstancedBufferAttribute(cells, 2));
  geo.instanceCount = N * N;
  const tex = makeTexture();
  const drops = Array.from({ length: DROPS }, () => new Vector4(0, 0, -100, 0));
  const mat = new ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uTime: { value: 0 },
      uSpan: { value: span },
      uTile: { value: tile },
      uDrops: { value: drops },
      uTex: { value: tex },
      uMode: { value: 0 },
    },
  });
  const grid = new Group();
  // "More upright": the field leans toward the viewer like a standing surface.
  grid.rotation.x = 0.62;
  const mesh = new Mesh(geo, mat);
  mesh.frustumCulled = false;
  grid.add(mesh);
  scene.add(grid);

  const resize = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    // Keep the whole diamond in frame on a narrow phone.
    const narrow = camera.aspect < 0.8 ? 0.8 - camera.aspect : 0;
    camera.position.set(0, 5.2 + narrow * 10, 15.5 + narrow * 44);
    camera.lookAt(0, 0.4 - narrow * 2.5, 0);
    camera.updateProjectionMatrix();
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  // Pointer ripples: the cursor drops new rings where it meets the field.
  const ray = new Raycaster();
  const ndc = new Vector2();
  const plane = new Plane();
  const hit = new Vector3();
  let nextDrop = 0;
  let lastDropAt = -10;
  let time = 0;
  const local = new Vector3();
  const dropAt = (clientX: number, clientY: number, strength: number) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    grid.updateMatrixWorld();
    plane.setFromNormalAndCoplanarPoint(new Vector3(0, 1, 0).applyQuaternion(grid.quaternion), grid.position);
    if (!ray.ray.intersectPlane(plane, hit)) return;
    local.copy(hit);
    grid.worldToLocal(local);
    // Undo the 45-degree turn to land in grid space.
    const s = Math.SQRT1_2;
    const gx = s * local.x + s * local.z;
    const gz = -s * local.x + s * local.z;
    if (Math.abs(gx) > span || Math.abs(gz) > span) return;
    drops[nextDrop].set(gx, gz, time, strength);
    nextDrop = (nextDrop + 1) % DROPS;
    lastDropAt = time;
  };
  const onMove = (e: PointerEvent) => {
    if (time - lastDropAt > 0.45) dropAt(e.clientX, e.clientY, 0.7);
  };
  const onDown = (e: PointerEvent) => dropAt(e.clientX, e.clientY, 1.1);
  host.addEventListener('pointermove', onMove);
  host.addEventListener('pointerdown', onDown);

  // Version toggle: visual vs archive fragments.
  const toggles = host.querySelectorAll<HTMLButtonElement>('[data-wave-mode]');
  let modeTarget = 0;
  const setMode = (m: string) => {
    modeTarget = m === 'fragments' ? 1 : 0;
    host.dataset.waveMode = m;
    toggles.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.waveMode === m)));
  };
  toggles.forEach((b) =>
    b.addEventListener('click', () => {
      setMode(b.dataset.waveMode || 'visual');
      if (reduced && !raf) raf = requestAnimationFrame(frame);
    }),
  );
  setMode(host.dataset.waveMode || 'visual');

  let visible = false;
  let raf = 0;
  let last = performance.now();
  const frame = (now: number) => {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += reduced ? 0 : dt;
    mat.uniforms.uTime.value = time;
    const m = mat.uniforms.uMode.value as number;
    mat.uniforms.uMode.value = m + (modeTarget - m) * Math.min(1, dt * 4 + (reduced ? 1 : 0));
    renderer.render(scene, camera);
    if (visible && !reduced) raf = requestAnimationFrame(frame);
  };
  const io = new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
    if (visible && !raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  });
  io.observe(host);
  if (reduced) {
    // A still frame: one gentle ripple frozen in place.
    time = 2.2;
    requestAnimationFrame(frame);
  }
  host.dataset.waveGrid = 'ready';

  return () => {
    if (raf) cancelAnimationFrame(raf);
    io.disconnect();
    ro.disconnect();
    host.removeEventListener('pointermove', onMove);
    host.removeEventListener('pointerdown', onDown);
    box.dispose();
    geo.dispose();
    mat.dispose();
    tex.dispose();
    renderer.dispose();
  };
}
