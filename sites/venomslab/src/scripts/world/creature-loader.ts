// ─────────────────────────────────────────────────────────────────────────────
// LAZY GLB CREATURE LOADER (v5 Phase B)
//
// Loads meshopt-compressed GLBs on demand when the camera approaches a chapter
// (morph >= chapterStart - 0.6), keeping initial mobile homepage transfer well
// under 2.0 MB. Procedural stand-ins remain visible until each GLB resolves.
// ─────────────────────────────────────────────────────────────────────────────
import {
  AnimationMixer,
  Box3,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  Material,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Vector3,
  type AnimationClip,
  type Texture,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export type Disposables = { dispose: () => void }[];

export interface LoadedCreature {
  group: Group;
  mixer: AnimationMixer | null;
  clips: AnimationClip[];
  materials: MeshStandardMaterial[];
  ready: boolean;
}

export interface LoadCreatureOptions {
  url: string;
  name: string;
  targetSize: number;
  /** Y rotation (radians) to align the GLB forward vector with local +X. */
  alignYaw?: number;
  /** Optional clip name substrings to prefer (e.g. ['Idle', 'Swim']). */
  preferredClips?: string[];
  /** Custom material styling applied to every MeshStandardMaterial in the GLB. */
  styleMaterial?: (mat: MeshStandardMaterial, meshName: string) => void;
  disposables: Disposables;
  onLoaded?: (loaded: LoadedCreature) => void;
}

let sharedLoader: GLTFLoader | null = null;

async function getLoader(): Promise<GLTFLoader> {
  if (!sharedLoader) {
    await MeshoptDecoder.ready;
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    sharedLoader = loader;
  }
  return sharedLoader;
}

function disposeObjectResources(obj: Object3D): void {
  obj.traverse((child) => {
    const mesh = child as Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const m of mats) {
      const std = m as MeshStandardMaterial;
      for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap'] as const) {
        const tex = std[key] as Texture | null | undefined;
        if (tex && typeof tex.dispose === 'function') tex.dispose();
      }
      m.dispose();
    }
  });
}

export function createLazyCreature(opts: LoadCreatureOptions): {
  state: LoadedCreature;
  ensureLoaded: () => void;
} {
  const group = new Group();
  group.name = opts.name;
  group.visible = false;

  const state: LoadedCreature = {
    group,
    mixer: null,
    clips: [],
    materials: [],
    ready: false,
  };

  let requested = false;
  let disposed = false;

  opts.disposables.push({
    dispose: () => {
      disposed = true;
      if (state.mixer) {
        state.mixer.stopAllAction();
        state.mixer = null;
      }
      disposeObjectResources(group);
    },
  });

  const ensureLoaded = () => {
    if (requested || disposed || typeof window === 'undefined') return;
    requested = true;

    void getLoader()
      .then((loader) => loader.loadAsync(opts.url))
      .then((gltf) => {
        if (disposed) {
          disposeObjectResources(gltf.scene);
          return;
        }

        const inner = new Group();
        inner.add(gltf.scene);

        // Normalize bounding box to targetSize and align forward vector to +X.
        const box = new Box3().setFromObject(gltf.scene);
        const size = new Vector3();
        const centre = new Vector3();
        box.getSize(size);
        box.getCenter(centre);
        const maxDim = Math.max(0.0001, size.x, size.y, size.z);
        const s = opts.targetSize / maxDim;
        gltf.scene.scale.setScalar(s);
        gltf.scene.position.set(-centre.x * s, -centre.y * s, -centre.z * s);
        if (opts.alignYaw) inner.rotation.y = opts.alignYaw;

        const styledMats: MeshStandardMaterial[] = [];
        gltf.scene.traverse((child) => {
          const mesh = child as Mesh;
          if (!mesh.isMesh) return;
          mesh.frustumCulled = false;
          const origMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          const nextMats: Material[] = origMats.map((orig) => {
            let std: MeshStandardMaterial;
            if (orig instanceof MeshStandardMaterial) {
              std = orig;
            } else {
              std = new MeshStandardMaterial({
                color: new Color(0xd8f5ec),
                roughness: 0.35,
                metalness: 0.25,
                side: DoubleSide,
              });
              orig?.dispose();
            }
            std.transparent = true;
            if (opts.styleMaterial) opts.styleMaterial(std, mesh.name || '');
            styledMats.push(std);
            return std;
          });
          mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
        });

        group.add(inner);
        state.materials = styledMats;
        state.clips = gltf.animations ?? [];

        if (state.clips.length > 0) {
          const mixer = new AnimationMixer(gltf.scene);
          const prefs = opts.preferredClips ?? ['Idle', 'Swim', 'Swimming'];
          let clip = state.clips[0];
          for (const pref of prefs) {
            const match = state.clips.find((c) => c.name.toLowerCase().includes(pref.toLowerCase()));
            if (match) {
              clip = match;
              break;
            }
          }
          const action = mixer.clipAction(clip);
          action.play();
          state.mixer = mixer;
        }

        state.ready = true;
        opts.onLoaded?.(state);
      })
      .catch(() => {
        // Keep procedural stand-in visible if model fetch fails (e.g. offline).
      });
  };

  return { state, ensureLoaded };
}

/**
 * Extracts and normalizes the primary mesh geometry from a GLB for instancing,
 * returning non-indexed positions, barycentric coordinates, and per-face aMark.
 */
export async function extractMeshGeometry(
  url: string,
  targetSize: number,
  alignYaw = Math.PI / 2,
): Promise<BufferGeometry | null> {
  if (typeof window === 'undefined') return null;
  try {
    const loader = await getLoader();
    const gltf = await loader.loadAsync(url);
    let sourceGeo: BufferGeometry | null = null;
    gltf.scene.traverse((child) => {
      if (!sourceGeo && (child as Mesh).isMesh && (child as Mesh).geometry) {
        sourceGeo = (child as Mesh).geometry;
      }
    });
    if (!sourceGeo) {
      disposeObjectResources(gltf.scene);
      return null;
    }

    const work = (sourceGeo as BufferGeometry).index ? (sourceGeo as BufferGeometry).toNonIndexed() : (sourceGeo as BufferGeometry).clone();
    work.computeBoundingBox();
    const bb = work.boundingBox!;
    const sz = new Vector3();
    const ctr = new Vector3();
    bb.getSize(sz);
    bb.getCenter(ctr);
    const s = targetSize / Math.max(0.0001, sz.x, sz.y, sz.z);
    const mat = new Matrix4()
      .makeRotationY(alignYaw)
      .multiply(new Matrix4().makeScale(s, s, s))
      .multiply(new Matrix4().makeTranslation(-ctr.x, -ctr.y, -ctr.z));
    work.applyMatrix4(mat);

    const pos = work.getAttribute('position');
    const count = pos.count;
    const bary = new Float32Array(count * 3);
    const mark = new Float32Array(count);
    for (let i = 0; i < count; i += 3) {
      bary.set([1, 0, 0, 0, 1, 0, 0, 0, 1], i * 3);
      const yMid = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
      const m = yMid < -0.02 * targetSize ? 1.0 : 0.35;
      mark[i] = m;
      mark[i + 1] = m;
      mark[i + 2] = m;
    }
    const out = new BufferGeometry();
    out.setAttribute('position', pos);
    out.setAttribute('aBary', new BufferAttribute(bary, 3));
    out.setAttribute('aMark', new BufferAttribute(mark, 1));
    disposeObjectResources(gltf.scene);
    return out;
  } catch {
    return null;
  }
}
