// Tải và nhớ đệm model. Mỗi khu vực chỉ tải phần nó cần. Vật liệu đổi theo mức đồ họa.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { quality } from './quality.ts';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export interface Pack { scene: THREE.Group; clips: THREE.AnimationClip[] }
const cache = new Map<string, Promise<Pack>>();
let pending = 0; const watchers = new Set<(n: number) => void>();
export const onLoading = (f: (n: number) => void) => { watchers.add(f); return () => watchers.delete(f); };
const tick = (d: number) => { pending += d; watchers.forEach((f) => f(pending)); };

const mats = new Map<THREE.Material, THREE.Material>();
/** Máy yếu dùng Lambert (rẻ), máy khỏe giữ Standard. */
function tune(m: THREE.Material): THREE.Material {
  if (quality.level === 'high' || !(m instanceof THREE.MeshStandardMaterial)) return m;
  let o = mats.get(m); if (!o) { o = new THREE.MeshLambertMaterial({ map: m.map, color: m.color, vertexColors: m.vertexColors, emissive: m.emissive, transparent: m.transparent, opacity: m.opacity, side: m.side }); mats.set(m, o); } return o;
}
export function load(path: string): Promise<Pack> {
  let p = cache.get(path);
  if (!p) {
    tick(1);
    p = loader.loadAsync(`/models/${path}.glb`).then((g) => { g.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.material = tune(m.material as THREE.Material); m.castShadow = true; m.receiveShadow = true; if ((m as never as THREE.SkinnedMesh).isSkinnedMesh) m.frustumCulled = false; } }); return { scene: g.scene as THREE.Group, clips: g.animations }; })
      .catch((e) => { cache.delete(path); throw e; }).finally(() => tick(-1));
    cache.set(path, p);
  }
  return p;
}
export const cloneRig = (p: Pack) => cloneSkinned(p.scene) as THREE.Group;

export type Lib = Record<string, THREE.Object3D>;
const libOf = (p: Pack): Lib => Object.fromEntries(p.scene.children.map((c) => [c.name, c]));
export const kit = () => load('kit').then(libOf), items = () => load('items/items').then(libOf), gearLib = () => load('gear').then(libOf);
/** Bản sao nhẹ của một món tĩnh (dùng chung hình học và vật liệu). */
export function piece(lib: Lib, name: string, scale = 1): THREE.Object3D { const s = lib[name]; if (!s) throw new Error(`Thiếu model ${name}`); const g = new THREE.Group(), c = s.clone(); g.add(c); g.scale.setScalar(scale); return g; }
/** Rải nhiều bản của một món bằng InstancedMesh: 1 draw call. */
export function scatter(lib: Lib, name: string, list: { x: number; y?: number; z: number; s?: number; r?: number }[]): THREE.InstancedMesh {
  const src = lib[name] as THREE.Mesh; if (!src) throw new Error(`Thiếu model ${name}`); const im = new THREE.InstancedMesh(src.geometry, src.material, list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0); src.updateMatrix();
  list.forEach((l, i) => { m.compose(new THREE.Vector3(l.x, l.y ?? 0, l.z), q.setFromAxisAngle(up, l.r ?? 0), new THREE.Vector3().setScalar(l.s ?? 1)).multiply(src.matrix); im.setMatrixAt(i, m); });
  im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); return im;
}
