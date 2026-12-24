// ════════════════════════════════════════════════════════════════════════
// CINEMATIC POST — bloom, lens and the "membrane crossing" between floors.
//
// The scene renders to the screen exactly as before (all hand-tuned shaders
// keep their look). This pass then copies that finished frame, builds a
// two-level bloom at quarter / eighth resolution and composites it back with
// lens chromatic aberration, a barrel warp that swells while the camera passes
// between biological states, a tinted transition glow, vignette and grain.
//
// Cost: one framebuffer copy + four tiny blur passes + one composite. Quality
// steps (0 = full … 2 = lean) let the caller trade fidelity for frame rate.
// ════════════════════════════════════════════════════════════════════════

import {
  Camera,
  Color,
  FramebufferTexture,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  UnsignedByteType,
  Vector2,
  WebGLRenderTarget,
  type WebGLRenderer,
} from 'three';

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const BRIGHT_FRAG = /* glsl */ `
  uniform sampler2D tSrc;
  uniform vec2 uTexel;
  uniform float uThreshold;
  uniform float uBoost;
  varying vec2 vUv;
  void main() {
    // 4-tap box downsample keeps fireflies from strobing.
    vec3 c = texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb;
    c += texture2D(tSrc, vUv + uTexel * vec2(1.0, -1.0)).rgb;
    c += texture2D(tSrc, vUv + uTexel * vec2(-1.0, 1.0)).rgb;
    c += texture2D(tSrc, vUv + uTexel * vec2(1.0, 1.0)).rgb;
    c *= 0.25;
    float l = max(c.r, max(c.g, c.b));
    float knee = smoothstep(uThreshold, uThreshold + 0.32, l);
    gl_FragColor = vec4(c * knee * uBoost, 1.0);
  }
`;

const BLUR_FRAG = /* glsl */ `
  uniform sampler2D tSrc;
  uniform vec2 uDir;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tSrc, vUv).rgb * 0.2270;
    c += texture2D(tSrc, vUv + uDir * 1.3846).rgb * 0.3162;
    c += texture2D(tSrc, vUv - uDir * 1.3846).rgb * 0.3162;
    c += texture2D(tSrc, vUv + uDir * 3.2308).rgb * 0.0703;
    c += texture2D(tSrc, vUv - uDir * 3.2308).rgb * 0.0703;
    gl_FragColor = vec4(c, 1.0);
  }
`;

const COMPOSITE_FRAG = /* glsl */ `
  uniform sampler2D tScene;
  uniform sampler2D tBloomA;
  uniform sampler2D tBloomB;
  uniform float uTime;
  uniform float uTransition;
  uniform float uVelocity;
  uniform float uBloom;
  uniform float uWide;
  uniform vec3 uTint;
  uniform vec3 uShadowKey;
  uniform vec3 uHiKey;
  uniform float uGreenTame;
  uniform float uWaterNear;
  uniform float uWaterUnder;
  uniform float uWaterLine;
  uniform float uWaterFlash; // caustic flash on impact (0..1, decays)
  uniform float uWaterDepth; // 0 at the surface, 1 deep below it
  uniform float uWaterDrops; // lens droplets after breaking the surface (0..1)
  uniform float uWaterShock; // venom bloom shockwave progress (0..1, <0 idle)
  uniform vec2 uShockCenter;
  uniform vec2 uAspect;
  uniform float uMobile;
  varying vec2 vUv;

  float hash(vec2 p) {
    p = fract(p * vec2(443.897, 441.423));
    p += dot(p, p.yx + 19.19);
    return fract((p.x + p.y) * p.x);
  }

  void main() {
    vec2 c = vUv - 0.5;
    vec2 ca = c * uAspect;
    float r2 = dot(ca, ca);
    // Membrane crossing: barrel warp swells mid-transition then relaxes.
    float warp = uTransition * (0.055 - 0.02 * uMobile);
    vec2 uv = 0.5 + c * (1.0 - warp * (0.35 - r2));
    // Water: a wavy surface line while the lens is at the surface, refraction
    // wobble on the submerged part of the frame.
    // Surface line: layered swell + chop, it heaves as a whole at the lens.
    float lineV = uWaterLine + (sin(vUv.x * 7.0 + uTime * 1.3) * 0.012 + sin(vUv.x * 17.0 + uTime * 2.1) * 0.007 + sin(vUv.x * 43.0 - uTime * 3.3) * 0.003 + sin(uTime * 0.9) * 0.01) * uWaterNear;
    float belowLine = smoothstep(lineV + 0.003, lineV - 0.003, vUv.y);
    float sub = max(uWaterUnder * (1.0 - uWaterNear), belowLine * uWaterNear);
    // Meniscus lens: water climbing the glass magnifies a band above and
    // below the line, pulling the picture toward it.
    float dLine = vUv.y - lineV;
    float lens = exp(-pow(dLine * 26.0, 2.0)) * uWaterNear;
    uv.y -= dLine * lens * 0.22;
    // Refraction: slow swell plus fine ripple below the surface. From just
    // under the surface the part above the line is the rippled underside.
    vec2 rip = vec2(sin(vUv.y * 34.0 + uTime * 1.7) + 0.6 * sin(vUv.y * 11.0 - uTime * 0.8 + vUv.x * 5.0),
                    cos(vUv.x * 27.0 - uTime * 1.3) + 0.6 * cos(vUv.x * 9.0 + uTime * 0.7));
    uv += rip * (0.0018 + 0.004 * uWaterNear) * sub;
    float underside = (1.0 - belowLine) * uWaterNear * uWaterUnder;
    uv += rip * 0.011 * underside;
    // Lens droplets (after breaking out): small refracting beads sliding down.
    float dropMask = 0.0;
    if (uWaterDrops > 0.001) {
      vec2 g = vec2(vUv.x * 14.0 * uAspect.x / max(uAspect.y, 0.001), vUv.y * 9.0 + uTime * 0.05);
      vec2 cell = floor(g);
      vec2 f = fract(g) - 0.5;
      float rnd = hash(cell + 3.7);
      vec2 off = vec2(hash(cell) - 0.5, hash(cell + 1.3) - 0.5) * 0.5;
      off.y += fract(uTime * (0.05 + rnd * 0.1) + rnd) * 0.6 - 0.3;
      float rad = 0.08 + 0.16 * hash(cell + 9.1);
      float dd = length(f - off);
      float bead = step(0.45, rnd) * smoothstep(rad, rad * 0.6, dd) * uWaterDrops;
      uv += (f - off) * bead * 0.035;
      dropMask = bead;
    }
    // Venom bloom shockwave: an expanding ring refracts the frame and splits
    // colour along its front. Localised to the ring, never a full-frame flash.
    float shockBand = 0.0;
    vec2 shockDir = vec2(0.0);
    if (uWaterShock >= 0.0) {
      vec2 sv = (vUv - uShockCenter) * vec2(uAspect.x / max(uAspect.y, 0.001), 1.0);
      float sd = length(sv);
      float sr = 0.04 + uWaterShock * 1.25;
      float sw = 0.05 + 0.06 * uWaterShock;
      float x = (sd - sr) / sw;
      shockBand = exp(-x * x) * (1.0 - smoothstep(0.55, 1.0, uWaterShock)) * smoothstep(0.0, 0.06, uWaterShock);
      shockDir = sv / max(sd, 1e-4);
      uv -= shockDir * shockBand * 0.03 * x;
    }
    // Lens chromatic aberration: hairline optical dispersion at rest and subtle pulse on transition.
    float ab = (0.00018 + uTransition * 0.00085 + min(abs(uVelocity), 2.0) * 0.00022) * (0.2 + r2 * 1.4);
    vec2 dir = normalize(c + 1e-5) * ab + shockDir * shockBand * 0.003;
    vec3 col;
    col.r = texture2D(tScene, uv + dir).r;
    col.g = texture2D(tScene, uv).g;
    col.b = texture2D(tScene, uv - dir).b;

    // Two-level bloom: tight core + wide atmospheric halo.
    vec3 bA = texture2D(tBloomA, uv).rgb;
    vec3 bB = texture2D(tBloomB, uv).rgb;
    vec3 bloom = bA * 0.6 + bB * 0.5 * uWide;
    bloom = bloom / (1.0 + bloom * 1.4); // soft-limit so bright water never blows out
    col += bloom * uBloom * (1.0 + uTransition * 0.35);
    col = col / (1.0 + max(col - 0.92, 0.0) * 0.8); // gentle highlight shoulder

    // Transition glow tinted toward the next biological state.
    float halo = exp(-r2 * 5.0);
    col += uTint * uTransition * (0.05 + 0.07 * halo);
    // Shockwave front: thin neon rim, cyan leading edge into ultraviolet.
    if (shockBand > 0.001) {
      float ang = atan(shockDir.y, shockDir.x);
      vec3 sc = mix(vec3(0.0, 0.9608, 1.0), vec3(0.5922, 0.2784, 1.0), 0.5 + 0.5 * sin(ang * 3.0 + uTime * 2.0));
      col += sc * shockBand * 0.42;
    }

    // Underwater: water absorbs warm light first, so colour drains with
    // depth; light comes from the surface above, the abyss darkens below;
    // contrast softens with suspended particles; faint shafts from above.
    vec3 wCyan = vec3(0.0, 0.9608, 1.0);
    vec3 wUvc = vec3(0.5922, 0.2784, 1.0);
    vec3 wDeep = vec3(0.0275, 0.1098, 0.0824);
    float dep = clamp(uWaterDepth, 0.0, 1.0);
    vec3 absorb = mix(vec3(0.8, 0.97, 1.05), vec3(0.52, 0.84, 1.0), dep);
    float lumW = dot(col, vec3(0.2126, 0.7152, 0.0722));
    vec3 wet = mix(col, vec3(lumW), 0.18 + 0.2 * dep) * absorb;
    float skyward = smoothstep(0.05, 1.0, vUv.y);
    wet *= mix(0.8 - 0.15 * dep, 1.04, skyward);
    wet += mix(wDeep * 0.5, wCyan * 0.05, skyward) * (0.6 + 0.4 * (1.0 - dep));
    float shaftX = vUv.x + (1.0 - vUv.y) * 0.18;
    float shafts = pow(0.5 + 0.5 * sin(shaftX * 31.0 + sin(shaftX * 9.0 + uTime * 0.25) * 2.0 + uTime * 0.15), 6.0);
    wet += mix(wCyan, vec3(0.898, 0.882, 0.839), 0.3) * shafts * skyward * skyward * 0.045 * (1.0 - 0.6 * dep);
    // Rippled underside of the surface, lit from above.
    vec2 cq0 = vUv * vec2(14.0, 30.0) + vec2(uTime * 0.4, uTime * 0.6);
    float ca0 = abs(sin(cq0.x + sin(cq0.y * 0.7 + uTime))) * abs(sin(cq0.y * 0.5 + sin(cq0.x * 1.1 - uTime * 0.8)));
    wet += mix(wCyan, vec3(0.898, 0.882, 0.839), 0.5) * pow(1.0 - ca0, 5.0) * underside * 0.22;
    col = mix(col, wet, sub * 0.92 + underside * 0.6);
    // Meniscus: a bright refracting crest with a dark shadow just beneath
    // it, a chromatic edge and a thin film of foam where the glass breaks the water.
    float men = exp(-pow(dLine * 300.0, 2.0)) * uWaterNear;
    float crest = exp(-pow((dLine - 0.006) * 140.0, 2.0)) * uWaterNear;
    float shade = exp(-pow((dLine + 0.014) * 90.0, 2.0)) * uWaterNear;
    float foamN = hash(floor(vec2(vUv.x * 260.0, dLine * 900.0 + uTime * 3.0)));
    col *= 1.0 - 0.38 * shade;
    col += mix(wCyan, vec3(0.898, 0.882, 0.839), 0.55) * (men * 0.55 + crest * 0.12);
    col += vec3(0.898, 0.882, 0.839) * step(0.82, foamN) * crest * 0.12;
    col.b += crest * 0.04;
    col.r -= crest * 0.02;
    // Droplet rims catch the light.
    col += wCyan * dropMask * 0.03;
    // Impact: a caustic flash (patterned, capped, never a full-screen white)
    // and a colour pressure shift toward ultraviolet depth.
    if (uWaterFlash > 0.001) {
      vec2 cq = vUv * vec2(9.0, 6.0) + vec2(uTime * 0.6, -uTime * 0.4);
      float ca = abs(sin(cq.x + sin(cq.y * 1.7 + uTime))) * abs(sin(cq.y + sin(cq.x * 1.3 - uTime * 0.8)));
      float caustic = pow(1.0 - ca, 6.0);
      col += wCyan * caustic * uWaterFlash * 0.16 * sub;
      vec3 wUv = vec3(0.5922, 0.2784, 1.0);
      col = mix(col, col * (vec3(0.86, 0.94, 1.0) + wUv * 0.12), uWaterFlash * 0.5 * sub);
    }

    // Palette grade: each biological state has its own key colour. Emerald
    // stays the brand, but it no longer floods every pixel: green-dominant
    // light is pulled back, shadows take the state's key (Ultraviolet,
    // Oxblood, Orchid, Cyan) and highlights pick up its accent.
    float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
    float gEx = max(0.0, col.g - max(col.r, col.b));
    col.g -= gEx * uGreenTame;
    col += uShadowKey * (1.0 - smoothstep(0.0, 0.2, lum)) * 0.05 * smoothstep(0.0, 0.5, length(ca) + 0.2);
    col = mix(col, col * (0.7 + 0.6 * uHiKey), smoothstep(0.2, 0.85, lum) * 0.32);

    // Soft optical vignette + filmic grain (dithers 8-bit bloom gradients).
    col *= mix(1.0, smoothstep(0.95, 0.18, length(ca) * 1.05), 0.55);
    float g = hash(vUv * 1024.0 + fract(uTime * 7.31) * 113.0) - 0.5;
    col += g * (0.022 + 0.01 * uTransition);
    gl_FragColor = vec4(max(col, 0.0), 1.0);
  }
`;

export interface CinematicPost {
  render(scene: Scene, camera: Camera, frame: PostFrame): void;
  resize(): void;
  /** 0 = full fidelity, 1 = single bloom level, 2 = bypass (plain render). */
  setQuality(level: number): void;
  readonly quality: number;
  dispose(): void;
}

export interface PostFrame {
  time: number;
  transition: number;
  velocity: number;
  tint: Color;
  /** State key colour for the shadows (palette grade). */
  shadowKey?: Color;
  /** State accent multiplied into the highlights. */
  hiKey?: Color;
  /** Water crossing state (see water-crossing.ts). */
  water?: { near: number; under: number; line: number; flash?: number; depth?: number; drops?: number; shock?: number; shockX?: number; shockY?: number };
}

export function createCinematicPost(renderer: WebGLRenderer, opts: { mobile: boolean }): CinematicPost {
  const quadGeo = new PlaneGeometry(2, 2);
  const quadScene = new Scene();
  const quadCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new Mesh(quadGeo);
  quad.frustumCulled = false;
  quadScene.add(quad);

  const mkTarget = () =>
    new WebGLRenderTarget(1, 1, {
      type: UnsignedByteType,
      format: RGBAFormat,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      depthBuffer: false,
      generateMipmaps: false,
    });
  const a1 = mkTarget();
  const a2 = mkTarget();
  const b1 = mkTarget();
  const b2 = mkTarget();
  let fbTex: FramebufferTexture | null = null;
  const size = new Vector2();

  const bright = new ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: BRIGHT_FRAG,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tSrc: { value: null },
      uTexel: { value: new Vector2() },
      uThreshold: { value: 0.5 },
      uBoost: { value: 1.0 },
    },
  });
  const blur = new ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: BLUR_FRAG,
    depthTest: false,
    depthWrite: false,
    uniforms: { tSrc: { value: null }, uDir: { value: new Vector2() } },
  });
  const composite = new ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: COMPOSITE_FRAG,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tScene: { value: null },
      tBloomA: { value: a1.texture },
      tBloomB: { value: b1.texture },
      uTime: { value: 0 },
      uTransition: { value: 0 },
      uVelocity: { value: 0 },
      uBloom: { value: opts.mobile ? 0.8 : 1.0 },
      uWide: { value: 1 },
      uTint: { value: new Color() },
      uShadowKey: { value: new Color() },
      uHiKey: { value: new Color(1, 1, 1) },
      uGreenTame: { value: 0.4 },
      uWaterNear: { value: 0 },
      uWaterUnder: { value: 0 },
      uWaterLine: { value: 0.5 },
      uWaterFlash: { value: 0 },
      uWaterDepth: { value: 0 },
      uWaterDrops: { value: 0 },
      uWaterShock: { value: -1 },
      uShockCenter: { value: new Vector2(0.5, 0.5) },
      uAspect: { value: new Vector2(1, 1) },
      uMobile: { value: opts.mobile ? 1 : 0 },
    },
  });

  let quality = 0;

  const pass = (mat: ShaderMaterial, target: WebGLRenderTarget | null) => {
    quad.material = mat;
    renderer.setRenderTarget(target);
    renderer.render(quadScene, quadCam);
  };

  const resize = () => {
    renderer.getDrawingBufferSize(size);
    const w = Math.max(1, Math.floor(size.x));
    const h = Math.max(1, Math.floor(size.y));
    fbTex?.dispose();
    fbTex = new FramebufferTexture(w, h);
    fbTex.minFilter = LinearFilter;
    fbTex.magFilter = LinearFilter;
    composite.uniforms.tScene.value = fbTex;
    const qw = Math.max(1, Math.floor(w / 4));
    const qh = Math.max(1, Math.floor(h / 4));
    a1.setSize(qw, qh);
    a2.setSize(qw, qh);
    b1.setSize(Math.max(1, Math.floor(qw / 2)), Math.max(1, Math.floor(qh / 2)));
    b2.setSize(Math.max(1, Math.floor(qw / 2)), Math.max(1, Math.floor(qh / 2)));
    const aspect = w / h;
    composite.uniforms.uAspect.value.set(aspect > 1 ? aspect : 1, aspect > 1 ? 1 : 1 / aspect);
  };

  return {
    get quality() {
      return quality;
    },
    setQuality(level: number) {
      quality = Math.max(0, Math.min(2, Math.round(level)));
      composite.uniforms.uWide.value = quality === 0 ? 1 : 0;
    },
    resize,
    render(scene, camera, frame) {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      if (quality >= 2 || !fbTex) return;

      // 1. Capture the finished frame.
      renderer.copyFramebufferToTexture(fbTex);

      // 2. Bright-pass at quarter resolution, then blur (H + V).
      bright.uniforms.tSrc.value = fbTex;
      bright.uniforms.uTexel.value.set(1 / fbTex.image.width, 1 / fbTex.image.height);
      bright.uniforms.uBoost.value = 1.0 + frame.transition * 0.25;
      pass(bright, a1);
      blur.uniforms.tSrc.value = a1.texture;
      blur.uniforms.uDir.value.set(1 / a1.width, 0);
      pass(blur, a2);
      blur.uniforms.tSrc.value = a2.texture;
      blur.uniforms.uDir.value.set(0, 1 / a1.height);
      pass(blur, a1);

      // 3. Wide halo at eighth resolution.
      if (quality === 0) {
        blur.uniforms.tSrc.value = a1.texture;
        blur.uniforms.uDir.value.set(2 / b1.width, 0);
        pass(blur, b2);
        blur.uniforms.tSrc.value = b2.texture;
        blur.uniforms.uDir.value.set(0, 2 / b1.height);
        pass(blur, b1);
      }

      // 4. Composite back to the screen.
      composite.uniforms.uTime.value = frame.time;
      composite.uniforms.uTransition.value = frame.transition;
      composite.uniforms.uVelocity.value = frame.velocity;
      composite.uniforms.uTint.value.copy(frame.tint);
      if (frame.shadowKey) composite.uniforms.uShadowKey.value.copy(frame.shadowKey);
      if (frame.hiKey) composite.uniforms.uHiKey.value.copy(frame.hiKey);
      composite.uniforms.uWaterNear.value = frame.water?.near ?? 0;
      composite.uniforms.uWaterUnder.value = frame.water?.under ?? 0;
      composite.uniforms.uWaterLine.value = frame.water?.line ?? 0.5;
      composite.uniforms.uWaterFlash.value = frame.water?.flash ?? 0;
      composite.uniforms.uWaterDepth.value = frame.water?.depth ?? 0;
      composite.uniforms.uWaterDrops.value = frame.water?.drops ?? 0;
      composite.uniforms.uWaterShock.value = frame.water?.shock ?? -1;
      if (frame.water) composite.uniforms.uShockCenter.value.set(frame.water.shockX ?? 0.5, frame.water.shockY ?? 0.5);
      pass(composite, null);
    },
    dispose() {
      fbTex?.dispose();
      a1.dispose();
      a2.dispose();
      b1.dispose();
      b2.dispose();
      bright.dispose();
      blur.dispose();
      composite.dispose();
      quadGeo.dispose();
    },
  };
}
