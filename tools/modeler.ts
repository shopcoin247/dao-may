// Bộ dựng model riêng của Đảo Mây: ghép khối tròn mềm, gắn xương, sinh hoạt ảnh, xuất GLB.
// Mỗi model là 1 mesh 1 vật liệu (1 draw call), màu nằm ở vertex color.
import * as THREE from 'three';
import { Document, NodeIO, type Node as GNode } from '@gltf-transform/core';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export type V3 = [number, number, number];
export interface PartOpts { p?: V3; r?: V3; s?: V3 | number; ao?: number; glow?: number }
type Track = { r?: [number, number, number, number][]; p?: [number, number, number, number][]; s?: [number, number, number, number][] };

const deg = Math.PI / 180;

export class Model {
  bones: { name: string; parent: number; pos: THREE.Vector3 }[] = [{ name: 'root', parent: -1, pos: new THREE.Vector3() }];
  private pos: number[] = []; private nor: number[] = []; private col: number[] = []; private joint: number[] = []; private idx: number[] = [];
  private anims: { name: string; dur: number; tracks: Record<string, Track> }[] = [];
  opts: { roughness: number; metalness: number; emissive?: V3; alpha?: number };
  name: string;
  constructor(name: string, opts: Partial<Model['opts']> = {}) { this.name = name; this.opts = { roughness: 0.62, metalness: 0, ...opts }; }

  bone(name: string, parent: string, pos: V3) { this.bones.push({ name, parent: this.bi(parent), pos: new THREE.Vector3(...pos) }); return name; }
  private bi(name: string) { const i = this.bones.findIndex((b) => b.name === name); if (i < 0) throw new Error(`Thiếu xương ${name}`); return i; }
  has(name: string) { return this.bones.some((b) => b.name === name); }

  add(bone: string, geo: THREE.BufferGeometry, color: string, o: PartOpts = {}) {
    const big = o.s === undefined ? 1 : typeof o.s === 'number' ? o.s : Math.max(...o.s.map(Math.abs));
    const g = (geo === ball && big < 0.12 ? tiny : geo).clone(); // khối nhỏ dùng lưới thưa
    const s = o.s === undefined ? new THREE.Vector3(1, 1, 1) : typeof o.s === 'number' ? new THREE.Vector3(o.s, o.s, o.s) : new THREE.Vector3(...o.s);
    const r = o.r ?? [0, 0, 0];
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...(o.p ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0] * deg, r[1] * deg, r[2] * deg)), s);
    g.applyMatrix4(m);
    if (!g.index) { const n = g.attributes.position.count; g.setIndex([...Array(n).keys()]); }
    g.computeBoundingBox();
    const bb = g.boundingBox!, h = Math.max(1e-4, bb.max.y - bb.min.y), base = this.pos.length / 3, c = new THREE.Color(color), j = this.bi(bone);
    const P = g.attributes.position, N = g.attributes.normal, ao = o.ao ?? 0.22, flip = m.determinant() < 0;
    for (let i = 0; i < P.count; i++) {
      this.pos.push(P.getX(i), P.getY(i), P.getZ(i)); this.nor.push(N.getX(i), N.getY(i), N.getZ(i));
      const k = 1 - ao * (1 - (P.getY(i) - bb.min.y) / h) + ao * 0.25 * ((P.getY(i) - bb.min.y) / h); // tối dần xuống dưới, hơi sáng phía trên
      this.col.push(Math.min(1, c.r * k), Math.min(1, c.g * k), Math.min(1, c.b * k)); this.joint.push(j);
    }
    const I = g.index!;
    for (let i = 0; i < I.count; i += 3) flip ? this.idx.push(base + I.getX(i), base + I.getX(i + 2), base + I.getX(i + 1)) : this.idx.push(base + I.getX(i), base + I.getX(i + 1), base + I.getX(i + 2));
    return this;
  }
  /** Thêm một bộ phận và bản đối xứng qua trục X. */
  pair(boneL: string, boneR: string, geo: THREE.BufferGeometry, color: string, o: PartOpts) {
    this.add(boneL, geo, color, o);
    const p = o.p ?? [0, 0, 0], r = o.r ?? [0, 0, 0];
    return this.add(boneR, geo, color, { ...o, p: [-p[0], p[1], p[2]], r: [r[0], -r[1], -r[2]] });
  }
  anim(name: string, dur: number, tracks: Record<string, Track>) { this.anims.push({ name, dur, tracks: Object.fromEntries(Object.entries(tracks).filter(([b]) => this.has(b))) }); return this; }
  /** Dữ liệu thô để gộp vào nhân vật khác: mỗi đỉnh bám 1 xương theo tên. */
  raw() { return { pos: this.pos, nor: this.nor, col: this.col, idx: this.idx, bone: this.joint.map((j) => this.bones[j].name) }; }
  get tris() { return this.idx.length / 3; }

  async save(file: string) {
    const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene(this.name);
    const acc = (arr: Float32Array | Uint16Array | Uint32Array | Uint8Array, type: 'VEC3' | 'VEC4' | 'SCALAR' | 'MAT4') => doc.createAccessor().setArray(arr as never).setType(type).setBuffer(buf);
    const mat = doc.createMaterial('may').setRoughnessFactor(this.opts.roughness).setMetallicFactor(this.opts.metalness);
    if (this.opts.emissive) mat.setEmissiveFactor(this.opts.emissive);
    if (this.opts.alpha !== undefined) mat.setAlphaMode('BLEND').setBaseColorFactor([1, 1, 1, this.opts.alpha]);
    const prim = doc.createPrimitive().setMaterial(mat).setAttribute('POSITION', acc(new Float32Array(this.pos), 'VEC3')).setAttribute('NORMAL', acc(new Float32Array(this.nor), 'VEC3')).setAttribute('COLOR_0', acc(new Float32Array(this.col), 'VEC3')).setIndices(acc(new Uint32Array(this.idx), 'SCALAR'));
    const mesh = doc.createMesh(this.name).addPrimitive(prim), node = doc.createNode(this.name).setMesh(mesh);
    if (this.bones.length === 1 && !this.anims.length) { scene.addChild(node); }
    else {
      const n = this.joint.length, J = new Uint8Array(n * 4), W = new Float32Array(n * 4);
      this.joint.forEach((j, i) => { J[i * 4] = j; W[i * 4] = 1; });
      prim.setAttribute('JOINTS_0', acc(J, 'VEC4')).setAttribute('WEIGHTS_0', acc(W, 'VEC4'));
      const nodes: GNode[] = this.bones.map((b) => doc.createNode(b.name));
      const local = (i: number) => { const b = this.bones[i]; return b.parent < 0 ? b.pos.clone() : b.pos.clone().sub(this.bones[b.parent].pos); };
      this.bones.forEach((b, i) => { const l = local(i); nodes[i].setTranslation([l.x, l.y, l.z]); if (b.parent >= 0) nodes[b.parent].addChild(nodes[i]); });
      const ibm = new Float32Array(this.bones.length * 16);
      this.bones.forEach((b, i) => new THREE.Matrix4().makeTranslation(-b.pos.x, -b.pos.y, -b.pos.z).toArray(ibm, i * 16));
      const skin = doc.createSkin('rig').setInverseBindMatrices(acc(ibm, 'MAT4')).setSkeleton(nodes[0]);
      nodes.forEach((x) => skin.addJoint(x));
      node.setSkin(skin); scene.addChild(node); scene.addChild(nodes[0]);
      for (const a of this.anims) {
        const an = doc.createAnimation(a.name);
        for (const [bn, t] of Object.entries(a.tracks)) {
          const i = this.bi(bn), l = local(i);
          const put = (keys: [number, number, number, number][], path: 'rotation' | 'translation' | 'scale') => {
            const T = new Float32Array(keys.map((k) => k[0] * a.dur)), w = path === 'rotation' ? 4 : 3, O = new Float32Array(keys.length * w);
            keys.forEach((k, q) => {
              if (path === 'rotation') new THREE.Quaternion().setFromEuler(new THREE.Euler(k[1] * deg, k[2] * deg, k[3] * deg)).toArray(O, q * 4);
              else if (path === 'translation') { O[q * 3] = l.x + k[1]; O[q * 3 + 1] = l.y + k[2]; O[q * 3 + 2] = l.z + k[3]; } else { O[q * 3] = k[1]; O[q * 3 + 1] = k[2]; O[q * 3 + 2] = k[3]; }
            });
            const s = doc.createAnimationSampler().setInput(acc(T, 'SCALAR')).setOutput(acc(O, w === 4 ? 'VEC4' : 'VEC3')).setInterpolation('LINEAR');
            an.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(nodes[i]).setTargetPath(path).setSampler(s));
          };
          if (t.r) put(t.r, 'rotation'); if (t.p) put(t.p, 'translation'); if (t.s) put(t.s, 'scale');
        }
      }
    }
    mkdirSync(dirname(file), { recursive: true });
    await new NodeIO().write(file, doc);
  }
}

// Khối cơ bản dùng chung. Đơn vị: bán kính 1 hoặc chiều cao 1, tâm ở gốc.
export const ball = new THREE.SphereGeometry(1, 16, 12);
export const tiny = new THREE.SphereGeometry(1, 8, 6);
export const cone = new THREE.ConeGeometry(1, 1, 12);
export const cyl = new THREE.CylinderGeometry(1, 1, 1, 12);
export const taper = new THREE.CylinderGeometry(0.62, 1, 1, 12);
export const caps = new THREE.CapsuleGeometry(1, 1, 5, 12);
export const box = new THREE.BoxGeometry(1, 1, 1);
export const gem = new THREE.OctahedronGeometry(1, 0).toNonIndexed(); gem.computeVertexNormals();
export const rock = (seed = 1, detail = 1) => {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.13 * Math.sin(x * 5.1 + seed) * Math.cos(y * 4.3 + seed * 2) + 0.08 * Math.sin(z * 7 + seed * 3); p.setXYZ(i, x * k, y * k, z * k); }
  g.computeVertexNormals(); return g;
};
export const torus = (tube = 0.2, arc = Math.PI * 2) => new THREE.TorusGeometry(1, tube, 8, 20, arc);
export const lathe = (pts: [number, number][], seg = 16) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
export const tube = (pts: V3[], r: number, seg = 16) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, 8);
/** Lá, lông vũ, cánh: hình phẳng có độ dày, hướng lên +Y, gốc ở (0,0,0). */
export const leaf = (w = 0.4, h = 1, d = 0.06) => {
  const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(w, h * 0.25, w, h * 0.7, 0, h); s.bezierCurveTo(-w, h * 0.7, -w, h * 0.25, 0, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: d * 0.5, bevelThickness: d * 0.5, bevelSegments: 1, curveSegments: 6 }); g.translate(0, 0, -d / 2); return g;
};
export const star = (r = 1, inner = 0.45, d = 0.25, n = 5) => {
  const s = new THREE.Shape(); for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2, q = i % 2 ? inner * r : r; i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(Math.cos(a) * q, Math.sin(a) * q); }
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.08 * r, bevelThickness: 0.06 * r, bevelSegments: 2 }); g.translate(0, 0, -d / 2); return g;
};
