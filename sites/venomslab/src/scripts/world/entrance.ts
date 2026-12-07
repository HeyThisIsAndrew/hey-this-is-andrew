import {
  AdditiveBlending, BufferGeometry, CatmullRomCurve3, DoubleSide, ExtrudeGeometry,
  Float32BufferAttribute, Group, MathUtils, Mesh, Points, ShaderMaterial, Shape,
  TorusGeometry, Vector3,
} from 'three';
import { createDnaV } from './dna-v.ts';

// The same moving studio reflections cross the cut faces, bevels and folded strip.
function polishedMetal() {
  return new ShaderMaterial({
    side: DoubleSide,
    uniforms: { time: { value: 0 }, dissolve: { value: 0 } },
    vertexShader: `
      varying vec3 n, eye, local;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        local = position;
        n = normalMatrix * normal;
        eye = -p.xyz;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec3 n, eye, local;
      uniform float time, dissolve;
      float strip(float x, float width) { return exp(-x*x/(width*width)); }
      void main() {
        // DNA V: the blade dissolves into the helix, edge first, with a glowing seam.
        float seam = 0.;
        if (dissolve > 0.) {
          float h = fract(sin(dot(floor(local*95.), vec3(12.9898,78.233,37.719)))*43758.5453);
          float k = .55*h + .45*clamp(abs(local.x)/.27 + (local.y+.27)*.35, 0., 1.);
          if (k < dissolve*1.1 - .05) discard;
          seam = 1. - smoothstep(0., .09, k - (dissolve*1.1 - .05));
        }
        vec3 N = normalize(n) * (gl_FrontFacing ? 1. : -1.);
        vec3 V = normalize(eye);
        float edge = pow(1. - abs(dot(N,V)), 2.4);
        vec3 R = reflect(-V,N);
        float sweep = .35*sin(time*.62 + local.y*.65);
        float a = dot(R,normalize(vec3(.68,.72,.15))) + sweep + local.x*.48;
        float b = dot(R,normalize(vec3(-.4,.85,-.24))) - sweep + local.y*.32;
        vec3 jade = vec3(0.,.561,.396), pearl = vec3(.898,.882,.839), gold = vec3(0.5922,0.2784,1.0); // Venom Emerald, Ivory, Ultraviolet edge
        vec3 c = vec3(.019,.052,.045) + jade*(.19*strip(a,.32) + .29*edge);
        c += pearl*(.78*strip(a-.12,.048) + .48*strip(b+.42,.085));
        c += gold*(.58*strip(b-.24,.14) + .18*edge);
        c += jade*.62*strip(a+.29,.13) + pearl*.58*edge*edge;
        c += .012*sin(local.y*730. + local.x*85.);
        c += vec3(0.0,0.851,0.5647)*seam*1.6*step(.001,dissolve);
        gl_FragColor = vec4(c,1.);
      }`,
  });
}

// A single closed strip folds behind the rim and crosses in depth on the way
// down to the DNA axis. A narrow rounded cross-section catches grazing light.
export function foldedRibbon(mobile: boolean) {
  const side = (s: number) => [
    new Vector3(s*.56, 0, -.05), new Vector3(s*.53, -.72, -.09),
    new Vector3(-s*.23, -2.28, s*.42), new Vector3(-s*.85, -4.4, -.25),
    new Vector3(s*.83, -7.8, -s*.9), new Vector3(s*1.28, -11, -.55),
    new Vector3(-s*.94, -15.2, -1+s*.62), new Vector3(s*.51, -19, -1.4),
    new Vector3(s*.46, -22, -1.65),
  ];
  const path = new CatmullRomCurve3([
    ...side(1), new Vector3(0,-22.5,-1.65), ...side(-1).reverse(),
    new Vector3(-.39,.39,-.09), new Vector3(0,.56,-.09), new Vector3(.39,.39,-.09),
  ], true);
  const segments = mobile ? 320 : 560;
  const edges = 8;
  const frames = path.computeFrenetFrames(segments, true);
  const vertices = [], indices = [];
  for (let i = 0; i < segments; i++) {
    const u = i / segments;
    const p = path.getPointAt(u);
    const twist = u * Math.PI * 16 + Math.sin(u * Math.PI * 6);
    const width = .023 + .115 * MathUtils.smoothstep(-p.y, 1.5, 9);
    for (let j = 0; j < edges; j++) {
      const angle = j * Math.PI * 2 / edges;
      const x = Math.cos(angle) * width, y = Math.sin(angle) * width * .17;
      const v = p.clone()
        .addScaledVector(frames.normals[i], x*Math.cos(twist) - y*Math.sin(twist))
        .addScaledVector(frames.binormals[i], x*Math.sin(twist) + y*Math.cos(twist));
      vertices.push(v.x,v.y,v.z);
      const a = i*edges+j, b = i*edges+(j+1)%edges;
      const c = (a+edges)%(segments*edges), d = (b+edges)%(segments*edges);
      indices.push(a,b,c,b,d,c);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(vertices,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Cluster small grains in a single sprite. Their different depths, sizes and
// drift give the camera a visible path through the otherwise dark shaft.
export function suspension(mobile: boolean) {
  const xyz = [], seeds = [];
  let state = 479;
  const rand = () => (state = Math.imul(state,1664525) + 1013904223 >>> 0) / 4294967296;
  for (let i = 0; i < (mobile ? 480 : 1200); i++) {
    const u = rand(), phase = rand()*Math.PI*2;
    const near = i % 5 < 2;
    const y = near ? -.42 - u*3.7 : i%5 === 2 ? -4-u*27 : 4-u*116;
    const radius = near ? .35 + rand()*(.48-y*.48) : .4 + rand()*3.8;
    const x = radius*Math.cos(phase) + .32*Math.sin(y*1.6);
    xyz.push(x,y,Math.sin(phase)*radius - (near ? .42 : 1.6));
    seeds.push(rand(),rand(),rand());
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geo.setAttribute('seed',new Float32BufferAttribute(seeds,3));
  const mat = new ShaderMaterial({
    transparent:true, depthWrite:false, blending:AdditiveBlending,
    uniforms:{ time:{value:0}, pixels:{value:900} },
    vertexShader:`
      attribute vec3 seed;
      uniform float time, pixels;
      varying vec3 grain;
      varying float strength;
      void main(){
        vec3 p=position;
        p.x+=.12*sin(time*.21+seed.x*6.28+p.y);
        p.y+=.16*sin(time*.28+seed.y*6.28);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        float depth=max(.1,-mv.z);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(pixels*(.04+.18*seed.z*seed.z)/depth,3.,84.);
        grain=seed;
        strength=smoothstep(.4,2.,depth)*(1.-smoothstep(16.,32.,depth))*(.24+.19*sin(time*.54+seed.z*32.));
      }`,
    fragmentShader:`
      varying vec3 grain;
      varying float strength;
      float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){
        vec2 uv=gl_PointCoord;
        vec2 cell=floor(uv*3.);
        float r=hash(cell+grain.xy*34.);
        vec2 q=fract(uv*3.)-.5+.48*(vec2(r,hash(cell+grain.yz*24.))-.5);
        float d=length(q)/(.055+.20*r*r);
        float core=1.-smoothstep(.38,1.,d);
        float light=core+.21*exp(-d*d*.43);
        vec3 tint=mix(vec3(.12,.71,.48),vec3(.86,.69,.4),smoothstep(.35,.92,grain.x));
        tint=mix(tint,vec3(.94,1.,.85),pow(r,13.));
        gl_FragColor=vec4(tint,light*strength*(.25+1.5*r*r));
      }`,
  });
  return new Points(geo,mat);
}

export function createEntrance(mobile: boolean, disposables: {dispose:()=>void}[]) {
  const root = new Group(), seal = new Group();
  const metal = polishedMetal();
  const letterMetal = polishedMetal();
  const dna = createDnaV(mobile, disposables);
  seal.add(dna.root);
  const v = new Shape();
  v.moveTo(-.268,.225);
  v.lineTo(-.163,.225);
  v.lineTo(0,-.137);
  v.lineTo(.165,.225);
  v.lineTo(.265,.225);
  v.lineTo(.04,-.272);
  v.lineTo(-.04,-.272);
  v.closePath();
  const letter = new ExtrudeGeometry(v,{depth:.064,bevelEnabled:true,bevelSize:.012,bevelThickness:.014,bevelSegments:4});
  letter.translate(0,.014,-.032);
  const rim = new TorusGeometry(.54,.036,mobile ? 14 : 24,mobile ? 84 : 144);
  rim.scale(1,1,1.55);
  const ribbon = foldedRibbon(mobile);
  const dust = suspension(mobile);
  seal.add(new Mesh(letter,letterMetal),new Mesh(rim,metal));
  root.add(new Mesh(ribbon,metal),seal,dust);
  disposables.push(letter,rim,ribbon,metal,letterMetal,dust.geometry,dust.material);
  let age = 0;
  return {
    root,
    seal,
    update(dt:number, time:number, morph:number, px:number, py:number, pixels:number) {
      age += dt;
      const reveal = 1 - MathUtils.smoothstep(age,0,1.65);
      const turn = MathUtils.smoothstep(morph,0,.32);
      seal.visible = morph < .48;
      // The helix spins on its own, so the seal turns less and the lattice stays face-on.
      seal.rotation.y = reveal*1.48 + turn*.9 + .16*Math.sin(time*.53) + px*.6;
      seal.rotation.x = .09*Math.cos(time*.42) + py*.44;
      seal.scale.setScalar(1 + .84*reveal);
      metal.uniforms.time.value = time;
      dna.update(dt, time, morph, pixels, (1 - reveal) * (1 - MathUtils.smoothstep(morph, .34, .47)));
      letterMetal.uniforms.time.value = time;
      letterMetal.uniforms.dissolve.value = MathUtils.smoothstep(dna.progress, .04, .34);
      dust.material.uniforms.time.value = time;
      dust.material.uniforms.pixels.value = pixels;
      return reveal === 0;
    },
  };
}
