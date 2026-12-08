// ════════════════════════════════════════════════════════════════════════
// STATE 01 · THE OPENING ORGANISM (Venom's Dec 4 direction, Fix 01)
//
// One suspended biological organism, built as a single connected body:
//
//   central node ─ primary veins ─ branch veins ─ twigs ─ membrane rosettes
//                                     │                └─ lateral veins join
//                                     └─ mineral crystals   each rosette to
//                                                            its neighbours
//
// Every part hangs off one luminous vein network that grows out of the
// central node, and light visibly travels outward along it, into the
// membranes and up the crystals. Growth is mathematical: the node, branch
// and tip directions are Fibonacci spheres (21 → 89 → 610 on desktop), each
// tip carries a golden-angle rosette of membranes, and each level is wired
// to its nearest parent, so the spiral order is legible up close.
//
// The surface has three zones that share the network: microscopic forest
// (upright, veined membranes), cellular tissue (broad membranes filled with
// living cells and nuclei) and mechanical structure (machined plates with
// mineral crystal clusters growing through them). Colour is emitted by the
// organism itself and runs across the surface from the first frame:
// emerald, lime, cyan, turquoise, ultraviolet, orchid. Scrolling opens the
// rosettes, swells the whole body, turns it and shifts the colours through
// the evolution; then it unravels into the DNA exactly as before.
//
// Driven by the single scroll timeline (`morph`), so it is fully reversible.
// Custom ShaderMaterials only, no lights, everything disposed, culled by Y.
// ════════════════════════════════════════════════════════════════════════

import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LineSegments,
  MathUtils,
  Mesh,
  NormalBlending,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';

type Disposables = { dispose: () => void }[];

/** Where the unravelled helix meets the State 02 DNA (dna-navigation rig). */
export const ORGANISM_HELIX = { topY: -1.4, joinY: -22, z: -1.65, radius: 0.52, turnsPerUnit: 0.25 };

// Venom's Dec 4 scroll evolution, as one function of x (0..6).
export const GLSL_EVOLUTION = /* glsl */ `
  vec3 evoColor(float x) {
    vec3 c0 = vec3(0.0, 0.851, 0.5647);    // Venom emerald #00D990
    vec3 c1 = vec3(0.7686, 1.0, 0.2118);   // Electric lime #C4FF36
    vec3 c2 = vec3(0.0, 0.9608, 1.0);      // Fluorescent cyan #00F5FF
    vec3 c3 = vec3(0.0, 1.0, 0.8118);      // Bioluminescent teal #00FFCF
    vec3 c4 = vec3(0.2549, 0.4118, 1.0);   // Electric blue #4169FF
    vec3 c5 = vec3(0.5922, 0.2784, 1.0);   // Ultraviolet #9747FF
    vec3 c6 = vec3(0.9529, 0.302, 1.0);    // Electric orchid #F34DFF
    x = clamp(x, 0.0, 6.0);
    vec3 c = mix(c0, c1, smoothstep(0.0, 1.0, x));
    c = mix(c, c2, smoothstep(1.0, 2.0, x));
    c = mix(c, c3, smoothstep(2.0, 3.0, x));
    c = mix(c, c4, smoothstep(3.0, 4.0, x));
    c = mix(c, c5, smoothstep(4.0, 5.0, x));
    c = mix(c, c6, smoothstep(5.0, 6.0, x));
    return c;
  }
`;

// The surface colour coordinate (0..6) shifted by scroll, folded so the
// evolution keeps cycling through the palette instead of saturating.
const GLSL_SURFACE = /* glsl */ `
  uniform float uShift;
  float surfX(float c) {
    float x = mod(c + uShift, 12.0);
    return 6.0 - abs(x - 6.0);
  }
  // Light leaving the central node: discrete packets that travel outward
  // along the network (d = path length from the node). Every branch carries
  // the seed of its trunk, so one packet runs the whole way from the node
  // through its twigs and membranes; trunks fire out of step, about once
  // every six seconds each. The packet has a bright head and a soft tail.
  uniform float uTime;
  float flowPulse(float d, float seed) {
    float w = fract(d * 0.5 - uTime * 0.16 + seed);
    return smoothstep(0.0, 0.15, w) * (1.0 - smoothstep(0.15, 0.17, w));
  }
`;

// Path of the unravelled helix, shared by every layer so they agree.
const GLSL_HELIX = /* glsl */ `
  uniform float uSpin;
  vec3 helixPoint(float h, float strand, float rOff) {
    float y = mix(${ORGANISM_HELIX.topY.toFixed(2)}, ${ORGANISM_HELIX.joinY.toFixed(2)}, h);
    float z = mix(0.0, ${ORGANISM_HELIX.z.toFixed(2)}, smoothstep(0.0, 0.6, h));
    // A funnel: wide where it leaves the organism, DNA-width below.
    float r = mix(1.05, ${ORGANISM_HELIX.radius.toFixed(2)}, smoothstep(0.0, 0.35, h)) + rOff;
    // Same phase as the DNA rig at the join, so the strands run straight on.
    float a = (y - (${ORGANISM_HELIX.joinY.toFixed(2)})) * ${(ORGANISM_HELIX.turnsPerUnit * Math.PI * 2).toFixed(4)} * -1.0 - uSpin + strand * 3.14159;
    return vec3(cos(a) * r, y, z + sin(a) * r);
  }
`;

// Depth cue shared by every layer: the far side of the planet, seen through
// the translucent near side, sits back in the haze.
const GLSL_DEPTH = /* glsl */ `
  float farSide(vec3 world) {
    vec3 c = modelMatrix[3].xyz;
    float f = dot(normalize(world - c), normalize(cameraPosition - c));
    return mix(0.28, 1.0, smoothstep(-0.55, 0.45, f));
  }
`;

// ── Vein network: instanced screen-space ribbons ─────────────────────────
const VEIN_VERT = /* glsl */ `
  attribute vec3 aA;
  attribute vec3 aB;
  attribute vec4 aInfo;   // x dist at A, y dist at B, z width px, w unravel order
  attribute vec2 aCol;    // x colour coordinate, y seed
  uniform float uScale, uUnravel, uPixels;
  varying float vAcross, vDist, vC, vSeed, vVis, vDepth;
  ${GLSL_DEPTH}
  void main() {
    vec3 a = aA * uScale;
    vec3 b = aB * uScale;
    vec3 p = mix(a, b, position.x);
    // The network withdraws into the node as its membranes leave for the helix.
    float k = smoothstep(aInfo.w * 0.72, aInfo.w * 0.72 + 0.28, uUnravel);
    p *= 1.0 - 0.55 * k;
    a *= 1.0 - 0.55 * k;
    b *= 1.0 - 0.55 * k;
    vVis = 1.0 - k;
    vec4 wp = modelMatrix * vec4(p, 1.0);
    vDepth = farSide(wp.xyz);
    mat4 vp = projectionMatrix * viewMatrix;
    vec4 ca = vp * (modelMatrix * vec4(a, 1.0));
    vec4 cb = vp * (modelMatrix * vec4(b, 1.0));
    vec4 cp = vp * wp;
    float aspect = projectionMatrix[1][1] / projectionMatrix[0][0];
    vec2 d = (cb.xy / max(cb.w, 1e-3) - ca.xy / max(ca.w, 1e-3)) * vec2(aspect, 1.0);
    d = length(d) > 1e-6 ? normalize(d) : vec2(1.0, 0.0);
    vec2 n = vec2(-d.y, d.x);
    // Width in device pixels; a little thicker up close for perspective.
    float w = aInfo.z * (uPixels / 900.0) * clamp(4.2 / max(cp.w, 0.1), 0.65, 1.8);
    cp.xy += vec2(n.x / aspect, n.y) * (w / uPixels) * position.y * cp.w;
    gl_Position = cp;
    vAcross = position.y;
    vDist = mix(aInfo.x, aInfo.y, position.x);
    vC = aCol.x;
    vSeed = aCol.y;
  }
`;

const VEIN_FRAG = /* glsl */ `
  uniform float uFade;
  varying float vAcross, vDist, vC, vSeed, vVis, vDepth;
  ${GLSL_EVOLUTION}
  ${GLSL_SURFACE}
  void main() {
    float core = exp(-vAcross * vAcross * 3.2);
    float pulse = flowPulse(vDist, vSeed);
    // The core radiates ultraviolet and orchid; each vein shades into the
    // colour of the surface it feeds.
    vec3 c = mix(evoColor(surfX(5.35 + vSeed * 0.6)), evoColor(surfX(vC)), smoothstep(0.06, 0.26, vDist));
    // Brighter toward the node: the light originates in the centre.
    float source = mix(1.0, 0.55, smoothstep(0.0, 1.6, vDist));
    vec3 col = c * (0.38 + 3.2 * pulse) * source + vec3(1.0) * pulse * core * 1.0;
    float a = core * vVis * uFade * vDepth;
    gl_FragColor = vec4(col * a, 1.0);
  }
`;

// ── Membranes / plates, anchored on the vein tips ────────────────────────
const LEAF_VERT = /* glsl */ `
  attribute vec3 aTip;     // anchor: the end of its twig
  attribute vec3 aDir;     // outward normal at the anchor
  attribute vec4 aSeed;    // x rand, y rosette angle, z size, w rosette rank (0 inner..1 outer)
  attribute vec4 aInfo;    // x zone (0 forest, 1 tissue, 2 mechanical), y unravel order, z colour coord, w path dist
  attribute float aLin;    // pulse seed of the trunk it grows from
  uniform float uOpen, uUnravel, uScale;
  varying vec2 vLeaf;      // x across (-1..1), y along (0..1)
  varying vec3 vN, vView, vWorld;
  varying float vRegion, vUnr, vSeed, vC, vDist, vDepth, vRank, vLin;
  ${GLSL_HELIX}
  ${GLSL_DEPTH}
  void main() {
    vec2 uv = position.xy + vec2(0.0, 0.5); // x -0.5..0.5, y 0..1
    vLeaf = vec2(uv.x * 2.0, uv.y);
    vRegion = aInfo.x;
    vSeed = aSeed.x;
    vLin = aLin;
    vC = aInfo.z;
    vDist = aInfo.w;
    vRank = aSeed.w;
    float order = aInfo.y;
    // Per-membrane unravel progress (bottom of the organism leaves first).
    float k = smoothstep(order * 0.72, order * 0.72 + 0.28, uUnravel);
    k = k * k * (3.0 - 2.0 * k);
    vUnr = k;
    vec3 N = aDir;
    vec3 up = abs(N.y) > 0.92 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
    vec3 T = normalize(cross(up, N));
    vec3 B = cross(N, T);
    // Golden-angle rosette: each membrane leaves the tip on its own azimuth.
    float ph = aSeed.y;
    vec3 out1 = T * cos(ph) + B * sin(ph);
    vec3 side = -T * sin(ph) + B * cos(ph);
    // Elevation: forests stand up, tissue spreads, plates sit flush. Inner
    // ranks stand taller (a succulent rosette). Scrolling opens them out.
    float open = mix(0.0, 1.0, uOpen);
    float elev = vRegion < 0.5 ? mix(0.95, 0.38, vRank) : (vRegion < 1.5 ? mix(0.72, 0.2, vRank) : 0.06);
    elev -= open * (vRegion < 1.5 ? 0.32 : 0.0);
    vec3 along = cos(elev) * out1 + sin(elev) * N;
    vec3 nrmL = normalize(cross(side, along));
    // Membrane shape: cupped across, curled along; folds shut as it unravels.
    float size = aSeed.z * (1.0 - 0.78 * k) * (1.0 + 0.18 * open);
    float x = uv.x * (vRegion > 1.5 ? 1.0 : (vRegion < 0.5 ? 0.72 : 0.82));
    float y = uv.y;
    float cup = (0.22 + 0.9 * k) * x * x * 2.0;
    float curl = 0.14 * y * y * (1.0 - k);
    vec3 anchor = aTip * uScale;
    vec3 pSphere = anchor + (side * x + along * y + nrmL * (cup + curl)) * size;
    // Unravelled: a molecular bead on the helix, aligned along it.
    float strand = mod(floor(aSeed.x * 1000.0), 2.0);
    vec3 hp = helixPoint(order, strand, (aSeed.x - 0.5) * 0.12);
    vec3 hp2 = helixPoint(order + 0.004, strand, (aSeed.x - 0.5) * 0.12);
    vec3 tan = normalize(hp2 - hp);
    vec3 hs = normalize(cross(tan, vec3(0.0, 0.0, 1.0)));
    vec3 pHelix = hp + (hs * x + tan * (y - 0.5)) * size * 0.9 + cross(tan, hs) * cup * size;
    // Path from the sphere to the helix swings round, it does not cut through.
    vec3 swirl = normalize(vec3(N.x, 0.0, N.z) + 1e-4) * sin(k * 3.14159) * 0.9;
    vec3 p = mix(pSphere, pHelix, k) + swirl;
    vec3 nrm = normalize(mix(nrmL, cross(tan, hs), k));
    vec4 world = modelMatrix * vec4(p, 1.0);
    vWorld = world.xyz;
    vN = normalize(mat3(modelMatrix) * nrm);
    vView = normalize(cameraPosition - world.xyz);
    vDepth = mix(farSide(world.xyz), 1.0, k);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const LEAF_FRAG = /* glsl */ `
  uniform float uFade;
  uniform vec3 uLightDir;
  varying vec2 vLeaf;
  varying vec3 vN, vView, vWorld;
  varying float vRegion, vUnr, vSeed, vC, vDist, vDepth, vRank, vLin;
  ${GLSL_EVOLUTION}
  ${GLSL_SURFACE}
  float hexMask(vec2 p) {
    p = abs(p);
    return max(p.x * 0.866 + p.y * 0.5, p.y);
  }
  vec2 hash2(vec2 p) {
    p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
    return fract(sin(p) * 43758.5453);
  }
  // Animated cells: x distance to nearest centre, y distance to the wall.
  vec2 cells(vec2 p, float t) {
    vec2 g = floor(p), f = fract(p);
    float d1 = 8.0, d2 = 8.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 o = vec2(float(i), float(j));
      vec2 h = hash2(g + o);
      vec2 r = o + 0.5 + 0.38 * sin(t * 0.6 + 6.2832 * h) - f;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
    }
    return vec2(sqrt(d1), sqrt(d2) - sqrt(d1));
  }
  void main() {
    float u = vLeaf.x, v = vLeaf.y;
    float edge, w = 1.0, feather = 1.0;
    float plate = 0.0;
    if (vRegion > 1.5) {
      // Mechanical plate: honeycomb hexagon with precision encoder grooves.
      float h = hexMask(vec2(u, (v - 0.5) * 2.0));
      if (h > 0.98) discard;
      float ringA = smoothstep(0.032, 0.0, abs(h - 0.62));
      float ringB = smoothstep(0.024, 0.0, abs(h - 0.34));
      float ticks = step(0.65, fract(atan(v - 0.5, u) * 3.8197));
      edge = smoothstep(0.82, 0.98, h);
      plate = ringA + 0.7 * ringB * (0.4 + 0.6 * ticks);
    } else {
      // Membrane outline: rounded and irregularly lobed, never a pointed
      // blade. The tip is blunt (an ellipse) and the margin ripples.
      float vv = clamp(v, 0.0, 1.0);
      float env = sqrt(max(0.0, 1.0 - pow(2.0 * vv - 1.0, 2.0)));
      env = pow(env, vRegion < 0.5 ? 0.75 : 0.6);
      float lob = 0.8 + 0.2 * sin(vv * 11.0 + vSeed * 23.0 + sign(u) * 1.7) * sin(vv * 5.0 + vSeed * 7.0);
      w = env * lob;
      float a = abs(u);
      if (a > w) discard;
      edge = smoothstep(w - 0.14, w, a);
      // The margin feathers out, so it merges with what is behind it.
      feather = 1.0 - smoothstep(w * 0.6, w, a) * 0.55 - smoothstep(0.72, 1.0, vv) * 0.35;
    }
    vec3 N = normalize(vN);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(vView);
    float ndv = abs(dot(N, V));
    float fres = pow(1.0 - ndv, 2.4);
    vec3 L = normalize(uLightDir);
    float x = surfX(vC);
    vec3 base = evoColor(x);
    // Light arriving from the twig continues up the membrane's veins.
    float len = vRegion < 0.5 ? 0.2 : 0.15;
    float pulse = 0.15 + 0.45 * flowPulse(vDist + v * len, vLin);
    float mid = exp(-pow(u / 0.045, 2.0)) * smoothstep(1.0, 0.75, v);
    float lat = 0.0;
    if (vRegion < 0.5) {
      // Paired lateral veins sweeping toward the tip.
      float l = fract(v * 6.0 - abs(u) * 1.6 + 0.2);
      lat = smoothstep(0.06, 0.0, abs(l - 0.5) - 0.44) * smoothstep(w * 1.02, w * 0.2, abs(u));
    }
    float veins = max(mid, lat * 0.6);
    vec3 col = vec3(0.0);
    float alpha;
    // Iridescent thin film on some membranes, near-clear on others.
    bool iri = vSeed > 0.58;
    vec3 film = evoColor(mod(x + 1.3 * fres + 0.6 * vRank, 6.0));
    if (vRegion > 1.5) {
      // Machined plate: a studio-strip reflection along its facets.
      vec3 R = reflect(-V, N);
      float strip = exp(-pow((dot(R, L) - 0.5) / 0.07, 2.0));
      col += base * (0.05 + 0.5 * plate * (0.35 + pulse)) + film * fres * 0.5;
      col += vec3(0.898, 0.8824, 0.8392) * strip * 0.32;
      col += base * edge * 0.45;
      alpha = 0.55 + 0.3 * fres;
    } else {
      // Translucent body: the light behind glows through it.
      float through = pow(max(dot(V, -L), 0.0), 3.0) * 0.35;
      vec3 body = base * (0.13 + through) + (iri ? film * fres * 0.9 : base * fres * 0.35);
      // Nested micro-structure: living cells, with a luminous nucleus each.
      vec2 cl = cells(vec2(u * 2.2, v * 4.2) + vSeed * 17.0, uTime + vSeed * 9.0);
      float wall = smoothstep(0.07, 0.0, cl.y);
      float nucleus = smoothstep(0.14, 0.0, cl.x);
      float cellAmt = vRegion < 0.5 ? 0.28 : 1.0;
      body += base * wall * 0.45 * cellAmt + mix(base, vec3(1.0), 0.35) * nucleus * 0.9 * cellAmt * (0.5 + 0.5 * sin(uTime * 1.3 + vSeed * 40.0));
      col += body;
      col += base * veins * (0.25 + 1.6 * pulse) + vec3(1.0) * veins * pulse * 0.25;
      col += mix(base, film, 0.5) * edge * 0.35;
      alpha = (iri ? 0.5 : 0.3) + 0.12 * fres + 0.2 * edge + 0.35 * veins + 0.4 * nucleus * cellAmt + 0.25 * wall * cellAmt;
      // Seen edge-on a membrane is a sliver; at the limb those slivers would
      // read as pointed blades, so they dissolve into the glow instead.
      alpha *= feather * mix(0.12, 1.0, smoothstep(0.06, 0.42, ndv));
      col *= mix(0.35, 1.0, smoothstep(0.06, 0.42, ndv));
    }
    // Molecular beads (unravelled) glow a little brighter.
    col += base * vUnr * 0.3;
    // Membranes right at the lens dissolve, so flying through never fills
    // the screen with haze.
    float near = smoothstep(0.35, 1.4, length(cameraPosition - vWorld));
    alpha = clamp(alpha, 0.0, 1.0) * uFade * near;
    gl_FragColor = vec4(col * vDepth * alpha, alpha);
  }
`;

// ── Mineral crystals growing out of the same network ─────────────────────
const CRYSTAL_VERT = /* glsl */ `
  attribute vec3 aBase;
  attribute vec3 aAxis;
  attribute vec4 aShape;   // x length, y radius, z twist, w unravel order
  attribute vec3 aCInfo;   // x colour coord, y path dist, z seed
  uniform float uScale, uUnravel, uOpen;
  varying vec3 vView, vWorld, vLocal;
  varying float vC, vDist, vSeed, vVis, vDepth, vH;
  ${GLSL_DEPTH}
  void main() {
    vec3 A = normalize(aAxis);
    vec3 up = abs(A.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
    vec3 T = normalize(cross(up, A));
    vec3 B = cross(A, T);
    float tw = aShape.z;
    vec3 T2 = T * cos(tw) + B * sin(tw);
    vec3 B2 = cross(A, T2);
    float k = smoothstep(aShape.w * 0.72, aShape.w * 0.72 + 0.22, uUnravel);
    vVis = 1.0 - k;
    float grow = (1.0 - k) * (0.9 + 0.15 * uOpen);
    vec3 p = aBase * uScale * (1.0 - 0.4 * k)
      + (T2 * position.x + B2 * position.z) * aShape.y * grow
      + A * position.y * aShape.x * grow;
    vec4 w = modelMatrix * vec4(p, 1.0);
    vWorld = w.xyz;
    vView = cameraPosition - w.xyz;
    vLocal = position;
    vH = position.y;
    vC = aCInfo.x;
    vDist = aCInfo.y;
    vSeed = aCInfo.z;
    vDepth = farSide(w.xyz);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const CRYSTAL_FRAG = /* glsl */ `
  uniform float uFade;
  uniform vec3 uLightDir;
  varying vec3 vView, vWorld, vLocal;
  varying float vC, vDist, vSeed, vVis, vDepth, vH;
  ${GLSL_EVOLUTION}
  ${GLSL_SURFACE}
  void main() {
    // Faceted normal from the screen-space derivatives: sharp mineral faces.
    vec3 N = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
    vec3 V = normalize(vView);
    if (dot(N, V) < 0.0) N = -N;
    float ndv = max(dot(N, V), 0.0);
    float fres = pow(1.0 - ndv, 3.0);
    vec3 L = normalize(uLightDir);
    float x = surfX(vC);
    vec3 base = evoColor(x);
    vec3 R = reflect(-V, N);
    // Reflects the organism's own colours, with a sharp studio glint.
    vec3 env = evoColor(mod(x + 1.5 + R.y * 2.2, 6.0));
    float glint = pow(max(dot(R, L), 0.0), 40.0);
    // Light from the vein rises through the crystal from its root.
    float pulse = 0.15 + 0.6 * flowPulse(vDist + vH * 0.25, vSeed);
    float inner = (1.0 - vH) * 0.25 + pulse * 0.9 * (1.0 - 0.5 * vH);
    vec3 col = base * (0.05 + inner) + env * fres * 0.85 + vec3(1.0) * glint * 0.9;
    // Bright facet edges.
    float edge = 1.0 - smoothstep(0.0, 0.08, min(abs(fract(atan(vLocal.z, vLocal.x) * 0.9549 + 0.5) - 0.5), 1.0));
    col += mix(base, vec3(1.0), 0.4) * edge * 0.25;
    float alpha = (0.42 + 0.45 * fres + 0.3 * inner) * vVis * uFade;
    float near = smoothstep(0.35, 1.2, length(cameraPosition - vWorld));
    alpha = clamp(alpha * near, 0.0, 1.0);
    gl_FragColor = vec4(col * vDepth * alpha, alpha);
  }
`;

// ── Machined structure: rings, fins, hex joints and a strut lattice ──────
// One patch of the body is engineered rather than grown. Same placement
// rules as the crystals (base, axis, length, radius), opaque gunmetal that
// reflects the organism's own colours, with a light band in each part that
// the vein pulse runs through.
const MECH_VERT = /* glsl */ `
  attribute vec3 aBase;
  attribute vec3 aAxis;
  attribute vec4 aShape;   // x length (along axis), y radius, z twist, w unravel order
  attribute vec3 aMInfo;   // x colour coord, y path dist, z pulse seed
  attribute float aPart;   // 0 ring, 1 fin, 2 hex hub, 3 strut
  uniform float uScale, uUnravel;
  varying vec3 vView, vWorld, vLocal;
  varying float vC, vDist, vLin, vPart, vDepth;
  ${GLSL_DEPTH}
  void main() {
    vec3 A = normalize(aAxis);
    vec3 up = abs(A.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
    vec3 T = normalize(cross(up, A));
    vec3 B = cross(A, T);
    float tw = aShape.z;
    vec3 T2 = T * cos(tw) + B * sin(tw);
    vec3 B2 = cross(A, T2);
    float k = smoothstep(aShape.w * 0.72, aShape.w * 0.72 + 0.2, uUnravel);
    float grow = 1.0 - k;
    vec3 p = aBase * uScale * (1.0 - 0.4 * k)
      + (T2 * position.x + B2 * position.z) * aShape.y * grow
      + A * position.y * aShape.x * grow;
    vec4 w = modelMatrix * vec4(p, 1.0);
    vWorld = w.xyz;
    vView = cameraPosition - w.xyz;
    vLocal = position;
    vC = aMInfo.x;
    vDist = aMInfo.y;
    vLin = aMInfo.z;
    vPart = aPart;
    vDepth = farSide(w.xyz);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const MECH_FRAG = /* glsl */ `
  uniform float uFade;
  uniform vec3 uLightDir;
  varying vec3 vView, vWorld, vLocal;
  varying float vC, vDist, vLin, vPart, vDepth;
  ${GLSL_EVOLUTION}
  ${GLSL_SURFACE}
  void main() {
    vec3 N = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
    vec3 V = normalize(vView);
    if (dot(N, V) < 0.0) N = -N;
    float ndv = max(dot(N, V), 0.0);
    float fres = pow(1.0 - ndv, 3.0);
    vec3 L = normalize(uLightDir);
    vec3 R = reflect(-V, N);
    float x = surfX(vC);
    vec3 base = evoColor(x);
    // Brushed gunmetal reflecting the organism, with a hard studio strip.
    vec3 env = evoColor(mod(x + 1.2 + R.y * 1.8, 6.0));
    float strip = exp(-pow((dot(R, L) - 0.45) / 0.06, 2.0));
    float diff = 0.35 + 0.65 * max(dot(N, L), 0.0);
    vec3 metal = vec3(0.1, 0.11, 0.12) * diff + env * (0.16 + 0.6 * fres) + vec3(0.898, 0.8824, 0.8392) * strip * 0.9;
    // Light channel: the groove round each ring, the fin roots, the hub's
    // bore and the struts' spine carry the vein pulse.
    float d = vDist + (vPart > 2.5 ? vLocal.y * 0.12 : 0.0);
    float pulse = flowPulse(d, vLin);
    float band;
    if (vPart < 0.5) band = smoothstep(0.045, 0.0, abs(vLocal.y - 0.32));
    else if (vPart < 1.5) band = smoothstep(0.25, 0.0, vLocal.y) * 0.6;
    else if (vPart < 2.5) band = smoothstep(0.5, 0.2, length(vLocal.xz)) * step(0.99, vLocal.y);
    else band = 0.3;
    vec3 col = metal + base * band * (0.6 + 2.4 * pulse) + vec3(1.0) * band * pulse * 0.6;
    // Slightly translucent, like the rest of the body.
    float a = (0.72 + 0.28 * max(band, fres)) * uFade;
    gl_FragColor = vec4(col * vDepth * a, a);
  }
`;

// ── Fibres: core → shell; they become the two helix backbones ───────────
const FIBRE_VERT = /* glsl */ `
  attribute vec3 aEnd;      // shell end (start is near the core)
  attribute vec3 aInfo;     // x t along the fibre, y fibre index 0..1, z strand
  attribute vec2 aSeg;      // the stretch of backbone this fibre becomes (start, length)
  uniform float uTime, uUnravel, uOpen;
  varying float vT, vIdx, vK;
  ${GLSL_HELIX}
  void main() {
    float t = aInfo.x;
    vT = t; vIdx = aInfo.y;
    float k = smoothstep(aInfo.y * 0.6, aInfo.y * 0.6 + 0.4, uUnravel);
    k = k * k * (3.0 - 2.0 * k);
    vK = k;
    vec3 start = aEnd * 0.16;
    vec3 ctrl = normalize(aEnd + vec3(0.3 * sin(aInfo.y * 40.0), 0.2, 0.3 * cos(aInfo.y * 31.0))) * 0.95;
    vec3 pS = mix(mix(start, ctrl, t), mix(ctrl, aEnd * mix(0.85, 1.02, uOpen), t), t);
    // Each fibre becomes one segment of a backbone; together they tile both.
    vec3 pH = helixPoint(aSeg.x + t * aSeg.y, aInfo.z, 0.0);
    vec3 p = mix(pS, pH, k);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const FIBRE_FRAG = /* glsl */ `
  uniform float uTime, uEvo, uFade;
  varying float vT, vIdx, vK;
  ${GLSL_EVOLUTION}
  void main() {
    float pulse = smoothstep(0.1, 0.0, abs(fract(vT - uTime * 0.35 - vIdx * 7.0) - 0.5) - 0.4);
    vec3 c = evoColor(1.75 + uEvo * 0.6 + vIdx * 3.85);
    c += vec3(0.3961, 0.1686, 0.2078) * 0.22 * (1.0 - vT);
    // At rest they radiate from the node and hand over to the vein network
    // further out; unravelling, they brighten into the backbones.
    float reach = mix(1.0 - 0.85 * smoothstep(0.1, 0.6, vT), 1.0, vK);
    float a = (0.05 + 0.55 * pulse) * (0.35 + 0.65 * vK) * reach * uFade;
    gl_FragColor = vec4(c * a, 1.0);
  }
`;

// ── Microscopic dust: the node, motes held in the body; then between strands
const DUST_VERT = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uTime, uUnravel, uPixels, uScale;
  varying float vA, vS;
  ${GLSL_HELIX}
  void main() {
    vec3 p = position * uScale;
    p += 0.03 * vec3(sin(uTime * 0.4 + aSeed.x * 20.0), cos(uTime * 0.33 + aSeed.y * 17.0), sin(uTime * 0.37 + aSeed.z * 13.0));
    float k = smoothstep(aSeed.w * 0.7, aSeed.w * 0.7 + 0.3, uUnravel);
    // Between the strands: rungs and the space round them.
    float h = fract(aSeed.w + uTime * 0.01);
    vec3 a = helixPoint(h, 0.0, 0.0);
    vec3 b = helixPoint(h, 1.0, 0.0);
    vec3 pH = mix(a, b, aSeed.x) + (aSeed.yzx - 0.5) * 0.15;
    p = mix(p, pH, k);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float d = max(0.2, -mv.z);
    gl_PointSize = clamp(uPixels * (0.005 + 0.011 * aSeed.z) / d, 1.0, 12.0);
    vA = 0.5 + 0.5 * sin(uTime * (1.0 + aSeed.y * 2.0) + aSeed.x * 30.0);
    vS = aSeed.x;
  }
`;

const DUST_FRAG = /* glsl */ `
  uniform float uEvo, uFade;
  varying float vA, vS;
  ${GLSL_EVOLUTION}
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = dot(c, c);
    if (d > 0.25) discard;
    float g = exp(-d * 18.0);
    vec3 col = evoColor(1.25 + uEvo * 0.65 + vS * 4.5);
    gl_FragColor = vec4(col * g * (0.35 + 0.65 * vA) * uFade, 1.0);
  }
`;

// ── Atmosphere: the planet's soft limb ───────────────────────────────────
const ATMO_VERT = /* glsl */ `
  varying vec3 vN, vV;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vN = normalize(mat3(modelMatrix) * normal);
    vV = normalize(cameraPosition - w.xyz);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const ATMO_FRAG = /* glsl */ `
  uniform float uEvo, uFade;
  varying vec3 vN, vV;
  ${GLSL_EVOLUTION}
  void main() {
    float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 3.0);
    vec3 c = mix(evoColor(0.6 + uEvo * 0.45), evoColor(5.4), smoothstep(-0.55, 0.75, vN.y));
    gl_FragColor = vec4(c * f * 0.3 * uFade, 1.0);
  }
`;

export interface OpeningOrganism {
  root: Group;
  /** morph: the shared scroll timeline. spin: the DNA rig's axis spin. */
  update(dt: number, time: number, morph: number, camY: number, pixels: number, spin: number): void;
}

/** A node of the vein tree. */
interface VNode {
  p: Vector3;
  dir: Vector3;
  dist: number;
  c: number;
  order: number;
  /** Pulse seed shared by everything grown from the same trunk. */
  lin: number;
}

export function createOpeningOrganism(isMobile: boolean, disposables: Disposables): OpeningOrganism {
  const root = new Group();
  root.name = 'opening-organism';

  const rand = (() => {
    let s = 20261204;
    return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  })();
  const golden = Math.PI * (3 - Math.sqrt(5));
  const fib = (n: number, i: number, twist = 0) => {
    const y = 1 - ((i + 0.5) / n) * 2;
    const r = Math.sqrt(1 - y * y);
    const th = golden * i + twist;
    return new Vector3(Math.cos(th) * r, y, Math.sin(th) * r);
  };
  // Smooth low-frequency field over the sphere (CPU side).
  const field = (d: Vector3) =>
    Math.sin(d.x * 2.3 + 1.1) * Math.cos(d.y * 1.9 - 0.5) * 0.55 + Math.sin(d.z * 2.7 + d.y * 1.3 + 0.4) * 0.45;
  // Colour coordinate: the evolution runs across the planet, emerald low to
  // orchid high, broken into organic patches. The zones follow it.
  const AX = new Vector3(0.42, 0.86, 0.3).normalize();
  const baseColourAt = (d: Vector3) => MathUtils.clamp(2.9 + 2.85 * d.dot(AX) + 0.95 * field(d), 0, 6);
  // The hue drawn from it leans the lower two-thirds back toward emerald and
  // teal and lets the electric-blue band stay a narrow transition, so the
  // foundation stays green while the violet end still owns the crown.
  const hueOf = (c: number) => (c < 4 ? c * 0.72 : 2.88 + (c - 4) * 1.56);
  // A second ultraviolet / orchid region low on the opposite side, so the
  // violet end of the evolution is not confined to the crystal crown. It
  // recolours that side's forest and tissue; it does not change the zones.
  const AX2 = new Vector3(-0.55, -0.45, 0.7).normalize();
  const colourAt = (d: Vector3) => {
    const patch = MathUtils.smoothstep(d.dot(AX2), 0.48, 0.82);
    return MathUtils.lerp(hueOf(baseColourAt(d)), MathUtils.clamp(5.25 + 0.8 * field(d.clone().multiplyScalar(1.7)), 4.4, 6), patch);
  };
  const zoneAt = (c: number) => (c < 2.05 ? 0 : c < 3.85 ? 1 : 2);
  const orderAt = (d: Vector3) => MathUtils.clamp((d.y + 1) / 2 + (rand() - 0.5) * 0.06, 0, 1);

  // ── The vein tree ───────────────────────────────────────────────────────
  const N1 = isMobile ? 13 : 21;
  const N2 = isMobile ? 55 : 89;
  const NT = isMobile ? 377 : 610;
  const coreR = 0.12;
  const nearest = (d: Vector3, list: VNode[]) => {
    let best = 0;
    let bd = -2;
    for (let j = 0; j < list.length; j += 1) {
      const v = d.dot(list[j].dir);
      if (v > bd) {
        bd = v;
        best = j;
      }
    }
    return list[best];
  };
  const mk = (dir: Vector3, r: number, parent: VNode | null): VNode => {
    const p = dir.clone().multiplyScalar(r);
    const from = parent ? parent.p : dir.clone().multiplyScalar(coreR);
    const dist = (parent ? parent.dist : 0) + p.distanceTo(from) * 1.06;
    const c = colourAt(dir);
    return { p, dir, dist, c, order: orderAt(dir), lin: parent ? parent.lin : MathUtils.euclideanModulo(dir.x * 12.9898 + dir.y * 78.233 + dir.z * 37.719, 1) };
  };
  const L1: VNode[] = [];
  for (let i = 0; i < N1; i += 1) L1.push(mk(fib(N1, i, 0.4), 0.58, null));
  const L2: VNode[] = [];
  const L2parent: VNode[] = [];
  for (let i = 0; i < N2; i += 1) {
    const d = fib(N2, i, 1.7);
    const par = nearest(d, L1);
    const n = mk(d, 1.06, par);
    L2.push(n);
    L2parent.push(par);
  }
  const tips: VNode[] = [];
  const tipParent: VNode[] = [];
  const tipZone: number[] = [];
  // The machined patch: low on the front-right of the body, facing the
  // camera at first view, away from the crystal crown and the cellular core.
  const AXM = new Vector3(0.45, -0.32, 0.83).normalize();
  const mechAt = (d: Vector3) => d.dot(AXM) > 0.85;
  const tipMech: boolean[] = [];
  for (let i = 0; i < NT; i += 1) {
    const d = fib(NT, i, 2.9);
    const c = colourAt(d);
    const z = zoneAt(baseColourAt(d));
    // Real relief: forests stand proud, tissue mid, mechanical sits low.
    const relief = 1 + 0.06 * field(d.clone().multiplyScalar(2.3));
    const r = (z === 0 ? 1.5 : z === 1 ? 1.44 : 1.38) * relief;
    const par = nearest(d, L2);
    tips.push(mk(d, r, par));
    tipParent.push(par);
    tipZone.push(z);
    tipMech.push(mechAt(d));
  }

  // Ribbon segments.
  const vA: number[] = [];
  const vB: number[] = [];
  const vInfo: number[] = [];
  const vCol: number[] = [];
  const pushCurve = (from: Vector3, to: Vector3, d0: number, d1: number, width0: number, width1: number, c: number, order: number, segs: number, bow: number, seed: number) => {
    rand(); // keeps the layout's random sequence as it was before lineage seeds
    const mid = from.clone().add(to).multiplyScalar(0.5);
    const radial = mid.length() > 1e-4 ? mid.clone().normalize() : new Vector3(0, 1, 0);
    // Bow outward and a little sideways, like a vessel finding its way.
    const ctrl = mid.add(radial.multiplyScalar(from.distanceTo(to) * bow)).add(
      new Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(from.distanceTo(to) * 0.18),
    );
    let prev = from.clone();
    for (let s = 1; s <= segs; s += 1) {
      const t = s / segs;
      const it = 1 - t;
      const cur = new Vector3()
        .addScaledVector(from, it * it)
        .addScaledVector(ctrl, 2 * it * t)
        .addScaledVector(to, t * t);
      const ta = (s - 1) / segs;
      vA.push(prev.x, prev.y, prev.z);
      vB.push(cur.x, cur.y, cur.z);
      vInfo.push(d0 + (d1 - d0) * ta, d0 + (d1 - d0) * t, width0 + (width1 - width0) * ta, order);
      vCol.push(c, seed);
      prev = cur;
    }
  };
  const S = isMobile ? 0.8 : 1;
  for (const n of L1) {
    pushCurve(n.dir.clone().multiplyScalar(coreR), n.p, 0, n.dist, 4.2 * S, 3.0 * S, n.c, n.order, isMobile ? 5 : 7, 0.15, n.lin);
  }
  for (let i = 0; i < L2.length; i += 1) {
    const n = L2[i];
    const par = L2parent[i];
    pushCurve(par.p, n.p, par.dist, n.dist, 2.8 * S, 1.9 * S, n.c, n.order, isMobile ? 4 : 6, 0.22, n.lin);
  }
  for (let i = 0; i < tips.length; i += 1) {
    const n = tips[i];
    const par = tipParent[i];
    pushCurve(par.p, n.p, par.dist, n.dist, 1.7 * S, 1.1 * S, n.c, n.order, isMobile ? 3 : 5, 0.3, n.lin);
  }
  // Lateral veins: each tip joins its two nearest neighbours along the
  // surface, so membrane is wired to membrane, not just back to the node.
  const lateralTarget = isMobile ? 1 : 2;
  const linked = new Set<string>();
  for (let i = 0; i < tips.length; i += 1) {
    const a = tips[i];
    // Two nearest neighbours by angle (a single pass, no sort).
    let b1 = -1, b2 = -1, v1 = -2, v2 = -2;
    for (let j = 0; j < tips.length; j += 1) {
      if (j === i) continue;
      const v = a.dir.dot(tips[j].dir);
      if (v > v1) { v2 = v1; b2 = b1; v1 = v; b1 = j; } else if (v > v2) { v2 = v; b2 = j; }
    }
    const cand = [b1, b2];
    for (let q = 0; q < lateralTarget; q += 1) {
      const j = cand[q];
      const key = i < j ? `${i}-${j}` : `${j}-${i}`;
      if (linked.has(key)) continue;
      linked.add(key);
      const b = tips[j];
      // Ride just inside the membrane bases.
      pushCurve(a.p.clone().multiplyScalar(0.985), b.p.clone().multiplyScalar(0.985), a.dist, a.dist + a.p.distanceTo(b.p), 0.9 * S, 0.9 * S, (a.c + b.c) / 2, Math.min(a.order, b.order), 3, -0.05, a.lin);
    }
  }
  // Tethers: every membrane tip is moored to the outer shell by a fine
  // filament, so at the rim the membranes read as attached, not loose.
  for (let i = 0; i < tips.length; i += 1) {
    const n = tips[i];
    if (tipZone[i] === 2) continue;
    const to = n.dir.clone().multiplyScalar(1.7);
    pushCurve(n.p, to, n.dist, n.dist + to.distanceTo(n.p), 0.75 * S, 0.45 * S, n.c, n.order, 3, 0.05, n.lin);
  }
  // Micro-fibres: hair-fine branchlets off each twig.
  if (!isMobile) {
    for (let i = 0; i < tips.length; i += 1) {
      const n = tips[i];
      const par = tipParent[i];
      const at = par.p.clone().lerp(n.p, 0.6);
      for (let h = 0; h < 2; h += 1) {
        // Off to the side of the twig, curling outward toward the surface.
        const twig = n.p.clone().sub(par.p).normalize();
        const off = new Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).cross(twig).normalize().multiplyScalar(0.035 + rand() * 0.035);
        const to = at.clone().add(off).add(n.dir.clone().multiplyScalar(0.04));
        const d0 = par.dist + (n.dist - par.dist) * 0.6;
        pushCurve(at, to, d0, d0 + 0.08, 0.7, 0.4, n.c, n.order, 2, 0.25, n.lin);
      }
    }
  }
  const nSeg = vA.length / 3;
  const quad = new BufferGeometry();
  quad.setAttribute('position', new Float32BufferAttribute([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0], 3));
  quad.setIndex([0, 1, 2, 2, 1, 3]);
  const veinGeo = new InstancedBufferGeometry();
  veinGeo.index = quad.index;
  veinGeo.setAttribute('position', quad.getAttribute('position'));
  veinGeo.setAttribute('aA', new InstancedBufferAttribute(new Float32Array(vA), 3));
  veinGeo.setAttribute('aB', new InstancedBufferAttribute(new Float32Array(vB), 3));
  veinGeo.setAttribute('aInfo', new InstancedBufferAttribute(new Float32Array(vInfo), 4));
  veinGeo.setAttribute('aCol', new InstancedBufferAttribute(new Float32Array(vCol), 2));
  veinGeo.instanceCount = nSeg;
  const veinMat = new ShaderMaterial({
    vertexShader: VEIN_VERT,
    fragmentShader: VEIN_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uScale: { value: 1 },
      uUnravel: { value: 0 },
      uPixels: { value: 900 },
      uFade: { value: 1 },
      uShift: { value: 0 },
    },
  });
  const veins = new Mesh(veinGeo, veinMat);
  veins.frustumCulled = false;
  veins.renderOrder = 3;
  root.add(veins);
  disposables.push(quad, veinGeo, veinMat);

  // ── Membrane rosettes on the tips ───────────────────────────────────────
  const tipSize = isMobile ? 1.45 : 1.22;
  const mTip: number[] = [];
  const mDir: number[] = [];
  const mSeed: number[] = [];
  const mInfo: number[] = [];
  const mLin: number[] = [];
  for (let i = 0; i < tips.length; i += 1) {
    const n = tips[i];
    const z = tipMech[i] ? 2 : tipZone[i];
    const K = z === 0 ? 5 : z === 1 ? 4 : 2;
    const rot = rand() * Math.PI * 2;
    const order = n.order;
    for (let k = 0; k < K; k += 1) {
      const rank = k / (K - 1);
      const base = z === 0 ? 0.22 : z === 1 ? 0.2 : 0.13;
      const size = base * tipSize * (0.6 + 0.4 * rank) * (0.85 + rand() * 0.3);
      mTip.push(n.p.x, n.p.y, n.p.z);
      mDir.push(n.dir.x, n.dir.y, n.dir.z);
      mSeed.push(rand(), rot + k * golden, size, rank);
      mInfo.push(z, order, n.c, n.dist);
      mLin.push(n.lin);
    }
  }
  const nMem = mTip.length / 3;
  const seg = isMobile ? [3, 5] : [4, 7];
  const leafBase = new PlaneGeometry(1, 1, seg[0], seg[1]);
  const leafGeo = new InstancedBufferGeometry();
  leafGeo.index = leafBase.index;
  leafGeo.setAttribute('position', leafBase.getAttribute('position'));
  leafGeo.setAttribute('aTip', new InstancedBufferAttribute(new Float32Array(mTip), 3));
  leafGeo.setAttribute('aDir', new InstancedBufferAttribute(new Float32Array(mDir), 3));
  leafGeo.setAttribute('aSeed', new InstancedBufferAttribute(new Float32Array(mSeed), 4));
  leafGeo.setAttribute('aInfo', new InstancedBufferAttribute(new Float32Array(mInfo), 4));
  leafGeo.setAttribute('aLin', new InstancedBufferAttribute(new Float32Array(mLin), 1));
  leafGeo.instanceCount = nMem;
  const leafMat = new ShaderMaterial({
    vertexShader: LEAF_VERT,
    fragmentShader: LEAF_FRAG,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: NormalBlending,
    premultipliedAlpha: true,
    uniforms: {
      uTime: { value: 0 },
      uOpen: { value: 0 },
      uUnravel: { value: 0 },
      uScale: { value: 1 },
      uFade: { value: 1 },
      uSpin: { value: 0 },
      uShift: { value: 0 },
      uLightDir: { value: [0.6, 0.7, 0.4] },
    },
  });
  const leaves = new Mesh(leafGeo, leafMat);
  leaves.frustumCulled = false;
  leaves.renderOrder = 2;
  root.add(leaves);
  disposables.push(leafBase, leafGeo, leafMat);

  // ── Mineral crystals ────────────────────────────────────────────────────
  // A hexagonal bipyramid: a short root, a waist, a sharp termination.
  const cPos: number[] = [];
  {
    const ring = (r: number, y: number) =>
      Array.from({ length: 6 }, (_, j) => [Math.cos((j / 6) * Math.PI * 2) * r, y, Math.sin((j / 6) * Math.PI * 2) * r]);
    const r0 = ring(0.5, 0);
    const r1 = ring(1, 0.6);
    const apex = [0, 1, 0];
    for (let j = 0; j < 6; j += 1) {
      const a0 = r0[j];
      const a1 = r0[(j + 1) % 6];
      const b0 = r1[j];
      const b1 = r1[(j + 1) % 6];
      cPos.push(...a0, ...b0, ...a1, ...a1, ...b0, ...b1, ...b0, ...apex, ...b1);
    }
  }
  const cBase: number[] = [];
  const cAxis: number[] = [];
  const cShape: number[] = [];
  const cInfo: number[] = [];
  const addCrystal = (at: Vector3, axis: Vector3, len: number, rad: number, c: number, dist: number, order: number, lin: number) => {
    cBase.push(at.x, at.y, at.z);
    cAxis.push(axis.x, axis.y, axis.z);
    cShape.push(len, rad, rand() * Math.PI, order);
    rand();
    cInfo.push(c, dist, lin);
  };
  const jitter = (d: Vector3, amt: number) =>
    d.clone().add(new Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(amt)).normalize();
  const cs = isMobile ? 1.35 : 1;
  for (let i = 0; i < tips.length; i += 1) {
    const n = tips[i];
    const par = tipParent[i];
    const z = tipZone[i];
    // Clusters in the mechanical zone; single crystals interspersed elsewhere.
    const count = tipMech[i] ? 0 : z === 2 ? (i % 2 === 0 ? 3 : 1) : i % 5 === 0 ? 1 : 0;
    for (let q = 0; q < count; q += 1) {
      const at = par.p.clone().lerp(n.p, 0.85 + q * 0.05);
      // Lone crystals outside the crown stay small and sit inside the
      // membranes, so they never poke out of the rim as spikes.
      const len = (0.12 + rand() * 0.16) * cs * (z === 2 ? (q === 0 ? 1.2 : 0.8) : 0.55);
      addCrystal(at, jitter(n.dir, 0.7), len, len * (0.16 + rand() * 0.08), n.c, n.dist, n.order, n.lin);
    }
  }
  // Deeper mineral growth on the branch nodes, seen through the membranes.
  for (const n of L2) {
    const len = (0.14 + rand() * 0.12) * cs;
    if (mechAt(n.dir)) continue; // the machined patch gets joints instead
    addCrystal(n.p, jitter(n.dir, 0.5), len, len * 0.2, n.c, n.dist, n.order, n.lin);
  }
  const nCry = cBase.length / 3;
  const crystalBase = new BufferGeometry();
  crystalBase.setAttribute('position', new Float32BufferAttribute(cPos, 3));
  const crystalGeo = new InstancedBufferGeometry();
  crystalGeo.setAttribute('position', crystalBase.getAttribute('position'));
  crystalGeo.setAttribute('aBase', new InstancedBufferAttribute(new Float32Array(cBase), 3));
  crystalGeo.setAttribute('aAxis', new InstancedBufferAttribute(new Float32Array(cAxis), 3));
  crystalGeo.setAttribute('aShape', new InstancedBufferAttribute(new Float32Array(cShape), 4));
  crystalGeo.setAttribute('aCInfo', new InstancedBufferAttribute(new Float32Array(cInfo), 3));
  crystalGeo.instanceCount = nCry;
  const crystalMat = new ShaderMaterial({
    vertexShader: CRYSTAL_VERT,
    fragmentShader: CRYSTAL_FRAG,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: NormalBlending,
    premultipliedAlpha: true,
    uniforms: {
      uTime: { value: 0 },
      uScale: { value: 1 },
      uUnravel: { value: 0 },
      uOpen: { value: 0 },
      uFade: { value: 1 },
      uShift: { value: 0 },
      uLightDir: { value: [0.6, 0.7, 0.4] },
    },
  });
  const crystals = new Mesh(crystalGeo, crystalMat);
  crystals.frustumCulled = false;
  crystals.renderOrder = 1;
  root.add(crystals);
  disposables.push(crystalBase, crystalGeo, crystalMat);

  // ── Machined patch ──────────────────────────────────────────────────────
  // Part geometry in a unit frame, Y along the outward axis, tagged per part.
  const partPos: number[] = [];
  const partTag: number[] = [];
  const addPart = (g: BufferGeometry, tag: number) => {
    const ng = g.index ? g.toNonIndexed() : g;
    const a = ng.getAttribute('position');
    for (let v = 0; v < a.count; v += 1) {
      partPos.push(a.getX(v), a.getY(v), a.getZ(v));
      partTag.push(tag);
    }
    g.dispose();
    if (ng !== g) ng.dispose();
  };
  // Squared ring standing just proud of the surface.
  addPart(new TorusGeometry(0.82, 0.1, 4, 28).rotateX(Math.PI / 2).rotateY(Math.PI / 4).translate(0, 0.32, 0), 0);
  // Six radial fins from the hub out to the ring.
  for (let f = 0; f < 6; f += 1) {
    addPart(new BoxGeometry(0.5, 0.42, 0.05).translate(0.55, 0.21, 0).rotateY((f / 6) * Math.PI * 2), 1);
  }
  // Hex hub (the joint the twig plugs into).
  addPart(new CylinderGeometry(0.26, 0.3, 0.5, 6).translate(0, 0.25, 0), 2);
  const strutPos: number[] = [];
  const strutTag: number[] = [];
  {
    const g = new BoxGeometry(1, 1, 1, 1, 1, 1).translate(0, 0.5, 0).toNonIndexed();
    const a = g.getAttribute('position');
    for (let v = 0; v < a.count; v += 1) {
      strutPos.push(a.getX(v), a.getY(v), a.getZ(v));
      strutTag.push(3);
    }
    g.dispose();
  }
  const mpBase: number[] = [];
  const mpAxis: number[] = [];
  const mpShape: number[] = [];
  const mpInfo: number[] = [];
  const msBase: number[] = [];
  const msAxis: number[] = [];
  const msShape: number[] = [];
  const msInfo: number[] = [];
  const ms = isMobile ? 1.3 : 1;
  const mechTips: number[] = [];
  for (let i = 0; i < tips.length; i += 1) {
    if (!tipMech[i]) continue;
    mechTips.push(i);
    const n = tips[i];
    const size = (0.085 + rand() * 0.025) * ms;
    mpBase.push(n.p.x, n.p.y, n.p.z);
    mpAxis.push(n.dir.x, n.dir.y, n.dir.z);
    mpShape.push(size * 0.9, size, rand() * Math.PI, n.order);
    mpInfo.push(n.c, n.dist, n.lin);
  }
  // Joints on the forks that feed the patch: a heavier hub and collar.
  for (let i = 0; i < L2.length; i += 1) {
    const n = L2[i];
    if (!mechAt(n.dir)) continue;
    const size = 0.1 * ms;
    mpBase.push(n.p.x, n.p.y, n.p.z);
    mpAxis.push(n.dir.x, n.dir.y, n.dir.z);
    mpShape.push(size * 1.2, size, rand() * Math.PI, n.order);
    mpInfo.push(n.c, n.dist, n.lin);
  }
  // Lattice: each machined tip is braced to its two nearest machined
  // neighbours, at the surface and again at ring height.
  const braced = new Set<string>();
  const pushStrut = (a: Vector3, b: Vector3, thick: number, c: number, dist: number, lin: number, order: number) => {
    const ax = b.clone().sub(a);
    msBase.push(a.x, a.y, a.z);
    msAxis.push(ax.x, ax.y, ax.z);
    msShape.push(ax.length(), thick, 0, order);
    msInfo.push(c, dist, lin);
  };
  for (const i of mechTips) {
    const a = tips[i];
    let b1 = -1, b2 = -1, v1 = -2, v2 = -2;
    for (const j of mechTips) {
      if (j === i) continue;
      const v = a.dir.dot(tips[j].dir);
      if (v > v1) { v2 = v1; b2 = b1; v1 = v; b1 = j; } else if (v > v2) { v2 = v; b2 = j; }
    }
    for (const j of [b1, b2]) {
      if (j < 0) continue;
      const key = i < j ? `${i}-${j}` : `${j}-${i}`;
      if (braced.has(key)) continue;
      braced.add(key);
      const b = tips[j];
      const order = Math.min(a.order, b.order);
      pushStrut(a.p, b.p, 0.006 * ms, (a.c + b.c) / 2, a.dist, a.lin, order);
      const lift = 0.075 * ms;
      pushStrut(a.p.clone().addScaledVector(a.dir, lift), b.p.clone().addScaledVector(b.dir, lift), 0.004 * ms, (a.c + b.c) / 2, a.dist, a.lin, order);
    }
  }
  const mechMat = new ShaderMaterial({
    vertexShader: MECH_VERT,
    fragmentShader: MECH_FRAG,
    transparent: true,
    depthWrite: true,
    side: DoubleSide,
    blending: NormalBlending,
    premultipliedAlpha: true,
    uniforms: {
      uTime: { value: 0 },
      uScale: { value: 1 },
      uUnravel: { value: 0 },
      uFade: { value: 1 },
      uShift: { value: 0 },
      uLightDir: { value: [0.6, 0.7, 0.4] },
    },
  });
  const makeMech = (pos: number[], tag: number[], base: number[], axis: number[], shape: number[], info: number[]) => {
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('aPart', new Float32BufferAttribute(tag, 1));
    g.setAttribute('aBase', new InstancedBufferAttribute(new Float32Array(base), 3));
    g.setAttribute('aAxis', new InstancedBufferAttribute(new Float32Array(axis), 3));
    g.setAttribute('aShape', new InstancedBufferAttribute(new Float32Array(shape), 4));
    g.setAttribute('aMInfo', new InstancedBufferAttribute(new Float32Array(info), 3));
    g.instanceCount = base.length / 3;
    const m = new Mesh(g, mechMat);
    m.frustumCulled = false;
    m.renderOrder = 0;
    root.add(m);
    disposables.push(g);
  };
  makeMech(partPos, partTag, mpBase, mpAxis, mpShape, mpInfo);
  makeMech(strutPos, strutTag, msBase, msAxis, msShape, msInfo);
  disposables.push(mechMat);

  // ── Fibres (the node's radiating filaments; they become the backbones) ─
  const FIB = isMobile ? 96 : 240;
  const FSEG = isMobile ? 14 : 24;
  const fPos: number[] = [];
  const fEnd: number[] = [];
  const fInfo: number[] = [];
  const fSeg: number[] = [];
  const half = FIB / 2;
  for (let f = 0; f < FIB; f += 1) {
    const y = 1 - ((f + 0.5) / FIB) * 2;
    const r = Math.sqrt(1 - y * y);
    const th = golden * f * 7;
    const end = [Math.cos(th) * r * 1.5, y * 1.5, Math.sin(th) * r * 1.5];
    const idx = f / FIB;
    const strand = f % 2;
    for (let s = 0; s < FSEG; s += 1) {
      for (const t of [s / FSEG, (s + 1) / FSEG]) {
        fPos.push(0, 0, 0);
        fEnd.push(...end);
        fInfo.push(t, idx, strand);
        fSeg.push(Math.floor(f / 2) / half, 1 / half);
      }
    }
  }
  const fGeo = new BufferGeometry();
  fGeo.setAttribute('position', new Float32BufferAttribute(fPos, 3));
  fGeo.setAttribute('aEnd', new Float32BufferAttribute(fEnd, 3));
  fGeo.setAttribute('aInfo', new Float32BufferAttribute(fInfo, 3));
  fGeo.setAttribute('aSeg', new Float32BufferAttribute(fSeg, 2));
  const fMat = new ShaderMaterial({
    vertexShader: FIBRE_VERT,
    fragmentShader: FIBRE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uUnravel: { value: 0 }, uOpen: { value: 0 }, uEvo: { value: 0 }, uFade: { value: 1 }, uSpin: { value: 0 } },
  });
  const fibres = new LineSegments(fGeo, fMat);
  fibres.frustumCulled = false;
  root.add(fibres);
  disposables.push(fGeo, fMat);

  // ── Core and dust ───────────────────────────────────────────────────────
  const DN = isMobile ? 900 : 3200;
  const dPos = new Float32Array(DN * 3);
  const dSeed = new Float32Array(DN * 4);
  for (let k = 0; k < DN; k += 1) {
    const core = k < DN * 0.3;
    const rr = core ? Math.pow(rand(), 2) * 0.3 : 0.3 + rand() * 1.05;
    const u = rand() * 2 - 1;
    const th = rand() * 6.283;
    const s = Math.sqrt(1 - u * u);
    dPos.set([Math.cos(th) * s * rr, u * rr, Math.sin(th) * s * rr], k * 3);
    dSeed.set([rand(), rand(), rand(), rand()], k * 4);
  }
  const dGeo = new BufferGeometry();
  dGeo.setAttribute('position', new Float32BufferAttribute(dPos, 3));
  dGeo.setAttribute('aSeed', new Float32BufferAttribute(dSeed, 4));
  const dMat = new ShaderMaterial({
    vertexShader: DUST_VERT,
    fragmentShader: DUST_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uUnravel: { value: 0 }, uPixels: { value: 900 }, uEvo: { value: 0 }, uFade: { value: 1 }, uSpin: { value: 0 }, uScale: { value: 1 } },
  });
  const dust = new Points(dGeo, dMat);
  dust.frustumCulled = false;
  root.add(dust);
  disposables.push(dGeo, dMat);

  // ── Atmosphere ──────────────────────────────────────────────────────────
  const aGeo = new SphereGeometry(1.75, isMobile ? 32 : 56, isMobile ? 24 : 40);
  const aMat = new ShaderMaterial({
    vertexShader: ATMO_VERT,
    fragmentShader: ATMO_FRAG,
    transparent: true,
    depthWrite: false,
    side: BackSide,
    blending: AdditiveBlending,
    uniforms: { uEvo: { value: 0 }, uFade: { value: 1 } },
  });
  const atmo = new Mesh(aGeo, aMat);
  root.add(atmo);
  disposables.push(aGeo, aMat);

  const light = [0.6, 0.7, 0.4];

  return {
    root,
    update(_dt, time, morph, camY, pixels, spin) {
      root.visible = camY > -30 && morph < 1.05;
      if (!root.visible) return;
      const open = MathUtils.smoothstep(morph, 0.0, 0.2);
      const unravel = MathUtils.smoothstep(morph, 0.14, 0.58);
      // Colour evolves across the opening: emerald → lime → cyan → teal → blue → UV → orchid.
      const evo = 0.15 + MathUtils.smoothstep(morph, 0.0, 0.92) * 5.45 + 0.22 * Math.sin(time * 0.12);
      // The surface already carries the whole evolution; scrolling moves
      // every zone further along it.
      const shift = MathUtils.smoothstep(morph, 0.0, 0.92) * 4.5 + 0.25 * Math.sin(time * 0.1);
      const fade = 1 - MathUtils.smoothstep(morph, 0.9, 1.04);
      // The whole body swells as it opens, and breathes as one.
      const scale = (1 + 0.1 * open) * (1 + 0.012 * Math.sin(time * 0.6));
      // A raking light from behind and to the side sweeps slowly across.
      const la = time * 0.16;
      light[0] = Math.sin(la) * 0.95;
      light[1] = 0.45 + 0.3 * Math.sin(time * 0.11);
      light[2] = -0.45 + 0.3 * Math.cos(la);
      for (const m of [leafMat, fMat, dMat, veinMat, crystalMat, mechMat]) {
        m.uniforms.uTime.value = time;
        m.uniforms.uUnravel.value = unravel;
        m.uniforms.uFade.value = fade;
      }
      for (const m of [leafMat, fMat, dMat]) m.uniforms.uSpin.value = spin;
      for (const m of [leafMat, veinMat, crystalMat, mechMat]) m.uniforms.uShift.value = shift;
      for (const m of [leafMat, veinMat, crystalMat, dMat, mechMat]) m.uniforms.uScale.value = scale;
      mechMat.uniforms.uLightDir.value = light;
      fMat.uniforms.uEvo.value = evo;
      dMat.uniforms.uEvo.value = evo;
      leafMat.uniforms.uOpen.value = open;
      leafMat.uniforms.uLightDir.value = light;
      crystalMat.uniforms.uOpen.value = open;
      crystalMat.uniforms.uLightDir.value = light;
      fMat.uniforms.uOpen.value = open;
      dMat.uniforms.uPixels.value = pixels;
      veinMat.uniforms.uPixels.value = pixels;
      aMat.uniforms.uEvo.value = evo;
      aMat.uniforms.uFade.value = fade * (1 - unravel);
      // Deterministic slow turn that stops as it unravels so helix aligns cleanly on forward & reverse scroll.
      const turn = (time * 0.05) % (Math.PI * 2);
      const wrapped = turn > Math.PI ? turn - Math.PI * 2 : turn;
      root.rotation.y = wrapped * (1 - unravel);
    },
  };
}
