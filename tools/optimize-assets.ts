// Biến asset gốc (KayKit CC0 + model tự dựng) thành gói nhẹ cho game ở client/public/models.
// Gộp mesh nhân vật thành 1 draw call, đổi màu theo nguyên tố, tách hoạt ảnh dùng chung, tạo LOD, nén meshopt + webp.
import * as THREE from 'three';
import sharp from 'sharp';
import { Document, NodeIO, type Node as GNode, type Primitive } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplify, resample, meshopt, unpartition } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import { mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { ARMOR } from './hero-armor.ts';

await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const SRC = 'assets/source', OUT = 'client/public/models';
rmSync(OUT, { recursive: true, force: true });
const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
const files = walk(SRC), find = (n: string) => { const f = files.find((x) => basename(x) === n); if (!f) throw new Error(`Không thấy ${n}`); return f; };

type Grad = [string, string];
const cellMap = async (img: Uint8Array, map: Record<string, Grad>, size = 256) => {
  const { data, info } = await sharp(img).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const cw = info.width / 8, ch = info.height / 4;
  for (const [key, [a, b]] of Object.entries(map)) {
    const [cx, cy] = key.split(',').map(Number), A = new THREE.Color(a).convertLinearToSRGB(), B = new THREE.Color(b).convertLinearToSRGB(), c = new THREE.Color();
    for (let y = Math.floor(cy * ch); y < (cy + 1) * ch; y++) for (let x = Math.floor(cx * cw); x < (cx + 1) * cw; x++) { c.lerpColors(A, B, (y - cy * ch) / ch); const i = (y * info.width + x) * 4; data[i] = c.r * 255; data[i + 1] = c.g * 255; data[i + 2] = c.b * 255; }
  }
  return new Uint8Array(await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).resize(size, size, { kernel: 'cubic' }).removeAlpha().webp({ quality: 92 }).toBuffer());
};

const M4 = (n: GNode) => new THREE.Matrix4().fromArray(n.getWorldMatrix());
interface Soup { pos: number[]; nor: number[]; uv: number[]; j: number[]; w: number[]; idx: number[] }
const soup = (): Soup => ({ pos: [], nor: [], uv: [], j: [], w: [], idx: [] });
function pushPrim(s: Soup, p: Primitive, m: THREE.Matrix4, joints: ((i: number) => [number[], number[]]) | null) {
  const P = p.getAttribute('POSITION')!, N = p.getAttribute('NORMAL')!, U = p.getAttribute('TEXCOORD_0')!, base = s.pos.length / 3, nm = new THREE.Matrix3().getNormalMatrix(m), v = new THREE.Vector3(), e: number[] = [];
  for (let i = 0; i < P.getCount(); i++) {
    v.fromArray(P.getElement(i, e)).applyMatrix4(m); s.pos.push(v.x, v.y, v.z);
    v.fromArray(N.getElement(i, e)).applyMatrix3(nm).normalize(); s.nor.push(v.x, v.y, v.z);
    U.getElement(i, e); s.uv.push(e[0], e[1]);
    if (joints) { const [a, b] = joints(i); s.j.push(...a); s.w.push(...b); }
  }
  const I = p.getIndices(); if (I) for (let i = 0; i < I.getCount(); i++) s.idx.push(base + I.getScalar(i)); else for (let i = 0; i < P.getCount(); i++) s.idx.push(base + i);
}
function emit(doc: Document, name: string, s: Soup, tex: Uint8Array, mats: Map<string, ReturnType<Document['createMaterial']>>, key: string, rough = 0.72) {
  const buf = doc.getRoot().listBuffers()[0] ?? doc.createBuffer();
  if (!mats.has(key)) mats.set(key, doc.createMaterial(key).setRoughnessFactor(rough).setMetallicFactor(0).setBaseColorTexture(doc.createTexture(key).setImage(tex).setMimeType('image/webp')));
  const a = (arr: Float32Array | Uint8Array | Uint32Array, t: 'VEC2' | 'VEC3' | 'VEC4' | 'SCALAR') => doc.createAccessor().setArray(arr as never).setType(t).setBuffer(buf);
  const p = doc.createPrimitive().setMaterial(mats.get(key)!).setAttribute('POSITION', a(new Float32Array(s.pos), 'VEC3')).setAttribute('NORMAL', a(new Float32Array(s.nor), 'VEC3')).setAttribute('TEXCOORD_0', a(new Float32Array(s.uv), 'VEC2')).setIndices(a(new Uint32Array(s.idx), 'SCALAR'));
  if (s.j.length) p.setAttribute('JOINTS_0', a(new Uint8Array(s.j), 'VEC4')).setAttribute('WEIGHTS_0', a(new Float32Array(s.w), 'VEC4'));
  return doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p));
}
const webp = (doc: Document) => { if (doc.getRoot().listTextures().length) doc.createExtension(EXTTextureWebP).setRequired(true); };
let total = 0;
async function finish(doc: Document, file: string, ratio: number | null, error = 0.004) {
  webp(doc);
  const steps = [unpartition(), dedup(), weld()];
  if (ratio) steps.push(simplify({ simplifier: MeshoptSimplifier, ratio, error }));
  steps.push(prune({ keepLeaves: true, keepAttributes: false }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14 }));
  await doc.transform(...steps);
  mkdirSync(dirname(`${OUT}/${file}`), { recursive: true }); await io.write(`${OUT}/${file}`, doc);
  let t = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) t += p.getIndices()!.getCount() / 3;
  const kb = statSync(`${OUT}/${file}`).size / 1024; total += kb; console.log(`${file.padEnd(34)} ${kb.toFixed(0).padStart(5)} KB  ${t} tris`);
}

const isIK = (n: string) => /IK|control|toe-roll/i.test(n);
async function character(src: string, out: string, o: { cells: Record<string, Grad>; hat?: string; skip: RegExp; armor?: string }, lods: [string, number][]) {
  for (const [suffix, ratio] of lods) {
    const s = await io.read(find(src)), root = s.getRoot(), skin = root.listSkins()[0], joints = skin.listJoints(), keep = joints.filter((j) => !isIK(j.getName())), ibm = skin.getInverseBindMatrices()!;
    const tex = await cellMap(root.listTextures()[0].getImage()!, o.cells), doc = new Document(), mats = new Map(), scene = doc.createScene('hero'), nodes = new Map<GNode, GNode>(), holder = doc.createNode('Rig');
    scene.addChild(holder);
    for (const j of keep) nodes.set(j, doc.createNode(j.getName()).setTranslation(j.getTranslation()).setRotation(j.getRotation()).setScale(j.getScale()));
    for (const j of keep) { const p = j.getParentNode(); (p && nodes.get(p) ? nodes.get(p)! : holder).addChild(nodes.get(j)!); }
    const body = soup(), hat = soup();
    for (const n of root.listNodes()) {
      const mesh = n.getMesh(); if (!mesh || o.skip.test(n.getName())) continue;
      const isHat = n.getName() === o.hat;
      for (const p of mesh.listPrimitives()) {
        if (n.getSkin()) {
          const J = p.getAttribute('JOINTS_0')!, W = p.getAttribute('WEIGHTS_0')!, own = n.getSkin()!.listJoints(), a: number[] = [], b: number[] = [];
          pushPrim(body, p, new THREE.Matrix4(), (i) => { J.getElement(i, a); W.getElement(i, b); const jj = a.map((q) => keep.indexOf(own[q])); const ww = b.map((q, k) => (jj[k] < 0 ? 0 : q)); const sum = ww.reduce((x, y) => x + y, 0) || 1; return [jj.map((q) => Math.max(0, q)), ww.map((q) => q / sum)]; });
        } else {
          const bone = n.getParentNode()!, bi = keep.indexOf(bone); if (bi < 0) continue;
          const local = M4(bone).invert().multiply(M4(n));
          if (isHat) pushPrim(hat, p, local, null);
          else { const e: number[] = []; ibm.getElement(joints.indexOf(bone), e); pushPrim(body, p, new THREE.Matrix4().fromArray(e).invert().multiply(local), () => [[bi, 0, 0, 0], [1, 0, 0, 0]]); }
        }
      }
    }
    const node = emit(doc, 'body', body, tex, mats, 'hero'), I = new Float32Array(keep.length * 16);
    keep.forEach((j, i) => { const e: number[] = []; ibm.getElement(joints.indexOf(j), e); I.set(e, i * 16); });
    const sk = doc.createSkin('rig').setInverseBindMatrices(doc.createAccessor().setArray(I).setType('MAT4').setBuffer(doc.getRoot().listBuffers()[0])).setSkeleton(nodes.get(keep[0])!);
    keep.forEach((j) => sk.addJoint(nodes.get(j)!)); node.setSkin(sk); holder.addChild(node);
    if (o.armor) {
      // Giáp riêng: 1 mesh nữa chung bộ xương, màu ở đỉnh.
      const g = ARMOR[o.armor]().raw(), buf = doc.getRoot().listBuffers()[0], at = keep.map((j) => j.getName()), J = new Uint8Array(g.bone.length * 4), W = new Float32Array(g.bone.length * 4); g.bone.forEach((b, i) => { const k = at.indexOf(b); if (k < 0) throw new Error(`Thiếu xương ${b}`); J[i * 4] = k; W[i * 4] = 1; });
      const ac = (arr: Float32Array | Uint8Array | Uint32Array, t: 'VEC3' | 'VEC4' | 'SCALAR') => doc.createAccessor().setArray(arr as never).setType(t).setBuffer(buf), pr = doc.createPrimitive().setMaterial(doc.createMaterial('giap').setRoughnessFactor(0.38).setMetallicFactor(0.12)).setAttribute('POSITION', ac(new Float32Array(g.pos), 'VEC3')).setAttribute('NORMAL', ac(new Float32Array(g.nor), 'VEC3')).setAttribute('COLOR_0', ac(new Float32Array(g.col), 'VEC3')).setAttribute('JOINTS_0', ac(J, 'VEC4')).setAttribute('WEIGHTS_0', ac(W, 'VEC4')).setIndices(ac(new Uint32Array(g.idx), 'SCALAR'));
      holder.addChild(doc.createNode('giap').setMesh(doc.createMesh('giap').addPrimitive(pr)).setSkin(sk));
      // Dáng dũng mãnh: đầu nhỏ lại, vai rộng, chân dài. Tỷ lệ đặt ở xương nên hoạt ảnh vẫn dùng chung.
      const size = (n: string, s: [number, number, number]) => nodes.get(keep[at.indexOf(n)])!.setScale(s), big = o.armor === 'tho' ? 1.1 : 1, C = [1.2 * big, 1.1, 1.14 * big], H = 0.72, leg = 1.46;
      size('chest', C as [number, number, number]); size('head', [H / C[0], H / C[1], H / C[2]]); for (const s of ['l', 'r']) size(`upperleg.${s}`, [1.14 * big, leg, 1.14 * big]); holder.setTranslation([0, 0.52 * (leg - 1), 0]);
    }
    if (hat.pos.length) nodes.get(keep.find((j) => j.getName() === 'head')!)!.addChild(emit(doc, 'hat', hat, tex, mats, 'hero'));
    await finish(doc, `${out}${suffix}.glb`, ratio, suffix ? 0.02 : 0.003);
  }
}
const GEAR = /Sword|Shield|Axe|Mug|Wand|Staff|Spellbook|Crossbow|Knife|Throwable/;
const LOD: [string, number][] = [['', 0.62], ['-lod', 0.22]];
// Kim: giáp bạc viền vàng. Mộc: lục non. Thủy: lam ngọc. Hỏa: đỏ cam. Thổ: hổ phách nâu.
await character('Knight.glb', 'heroes/kim', { armor: 'kim', hat: 'Knight_Helmet', skip: GEAR, cells: { '0,1': ['#FFE58A', '#D98A1E'], '2,2': ['#FFE58A', '#C9781A'], '3,0': ['#FFFFFF', '#A9B4D6'], '4,0': ['#D5DCF2', '#7F89B0'], '7,0': ['#F4F7FF', '#9AA5CC'], '1,1': ['#FFFFFF', '#D5DDF2'], '2,1': ['#FFFFFF', '#A9B4D6'], '3,1': ['#F2F5FF', '#98A3CA'], '4,1': ['#FFF0A0', '#E59A1C'], '7,1': ['#D5DCF2', '#7F89B0'], '1,0': ['#FFE9A8', '#D9A24A'] } }, LOD);
await character('Rogue.glb', 'heroes/moc', { armor: 'moc', skip: GEAR, cells: { '0,1': ['#3FC46A', '#137A52'], '1,1': ['#A6E85C', '#3AA84A'], '1,2': ['#A6E85C', '#3AA84A'], '4,1': ['#7A9A55', '#3E5B34'], '1,0': ['#8A5A3A', '#5B3524'] } }, LOD);
await character('Rogue_Hooded.glb', 'heroes/thuy', { armor: 'thuy', skip: GEAR, cells: { '0,1': ['#2F9BE8', '#1C3FA0'], '1,1': ['#7FE3FF', '#2A86DE'], '1,2': ['#7FE3FF', '#2A86DE'], '5,0': ['#B9D9F5', '#6E9CCB'], '6,0': ['#5A8CC9', '#2F4F94'], '5,1': ['#B9D9F5', '#6E9CCB'], '6,1': ['#5A8CC9', '#2F4F94'], '7,1': ['#5A8CC9', '#2F4F94'], '4,1': ['#4A6AA8', '#263B70'] } }, LOD);
await character('Mage.glb', 'heroes/hoa', { armor: 'hoa', skip: /Sword|Shield|Axe|Mug|Wand|Staff|Spellbook|Crossbow|Knife|Throwable|Mage_Hat/, cells: { '0,1': ['#FF6A45', '#B3182E'], '1,1': ['#FF6A45', '#B3182E'], '2,1': ['#FFD45E', '#FF8A2E'], '1,2': ['#FFD45E', '#FF8A2E'], '7,1': ['#A3283E', '#4A1030'], '2,2': ['#FFB04A', '#D9512E'], '5,0': ['#FFB04A', '#C9421E'] } }, LOD);
await character('Barbarian.glb', 'heroes/tho', { armor: 'tho', hat: 'Barbarian_Hat', skip: GEAR, cells: { '0,1': ['#F2B65A', '#A8622A'], '1,1': ['#F2B65A', '#A8622A'], '2,2': ['#E8C27A', '#9A5F2E'], '1,0': ['#D9B48A', '#8A5E3E'], '1,2': ['#FFE08A', '#C98A2A'] } }, LOD);
for (const [f, n, hat] of [['Skeleton_Minion', 'linh-xuong'], ['Skeleton_Warrior', 'chien-binh-xuong', 'Skeleton_Warrior_Helmet'], ['Skeleton_Rogue', 'thich-khach-xuong', 'Skeleton_Rogue_Hood'], ['Skeleton_Mage', 'phap-su-xuong', 'Skeleton_Mage_Hat']] as const)
  await character(`${f}.glb`, `monsters/${n}`, { hat, skip: /^$/, cells: { '1,2': ['#8E7BF0', '#46309E'], '2,2': ['#D95CC0', '#5B2470'] } }, [['', 0.6]]);

// Hoạt ảnh dùng chung cho mọi nhân vật cùng bộ xương.
{
  const CLIPS: Record<string, string> = { idle: 'Idle', run: 'Running_A', walk: 'Walking_A', attack: '1H_Melee_Attack_Slice_Diagonal', chop: '1H_Melee_Attack_Chop', heavy: '2H_Melee_Attack_Chop', spin: '2H_Melee_Attack_Spin', stab: 'Dualwield_Melee_Attack_Stab', shoot: 'Spellcast_Shoot', skill: 'Spellcast_Long', hit: 'Hit_A', death: 'Death_A', cheer: 'Cheer', block: 'Blocking', interact: 'Interact', jump: 'Jump_Full_Short', sit: 'Sit_Floor_Idle' };
  const doc = await io.read(find('Knight.glb')), r = doc.getRoot(), inv = new Map(Object.entries(CLIPS).map(([a, b]) => [b, a]));
  for (const n of r.listNodes()) if (n.getMesh()) n.dispose();
  for (const m of r.listMeshes()) m.dispose(); for (const s of r.listSkins()) s.dispose(); for (const m of r.listMaterials()) m.dispose(); for (const t of r.listTextures()) t.dispose();
  for (const a of r.listAnimations()) {
    const id = inv.get(a.getName()); if (!id) { a.listSamplers().forEach((s) => s.dispose()); a.dispose(); continue; } a.setName(id);
    for (const c of a.listChannels()) { const n = c.getTargetNode()?.getName() ?? '', path = c.getTargetPath(); if (isIK(n) || /toes|handslot/.test(n) || path === 'scale' || (path === 'translation' && !['root', 'hips'].includes(n))) { c.getSampler()?.dispose(); c.dispose(); } }
  }
  await doc.transform(resample());
  // Bỏ khung hình thừa (Douglas-Peucker): xoay lệch dưới ~0,7 độ thì mắt không thấy.
  const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
  for (const a of r.listAnimations()) for (const c of a.listChannels()) {
    const s = c.getSampler()!, rot = c.getTargetPath() === 'rotation', T = [...s.getInput()!.getArray()!], O = [...s.getOutput()!.getArray()!], w = rot ? 4 : 3, n = T.length, keep = new Set([0, n - 1]);
    const split = (i: number, j: number) => {
      let worst = 0, at = -1;
      for (let k = i + 1; k < j; k++) { const f = (T[k] - T[i]) / (T[j] - T[i]); const e = rot ? q0.fromArray(O, i * 4).slerp(q1.fromArray(O, j * 4), f).angleTo(q2.fromArray(O, k * 4)) : v0.fromArray(O, i * 3).lerp(v1.fromArray(O, j * 3), f).distanceTo(v2.fromArray(O, k * 3)); if (e > worst) { worst = e; at = k; } }
      if (worst > (rot ? 0.012 : 0.004)) { keep.add(at); split(i, at); split(at, j); }
    };
    split(0, n - 1);
    const ks = [...keep].sort((x, y) => x - y), buf = r.listBuffers()[0];
    s.setInput(doc.createAccessor().setArray(new Float32Array(ks.map((k) => T[k]))).setType('SCALAR').setBuffer(buf));
    s.setOutput(rot ? doc.createAccessor().setArray(new Int16Array(ks.flatMap((k) => O.slice(k * w, k * w + w).map((x) => Math.round(x * 32767))))).setNormalized(true).setType('VEC4').setBuffer(buf) : doc.createAccessor().setArray(new Float32Array(ks.flatMap((k) => O.slice(k * w, k * w + w)))).setType('VEC3').setBuffer(buf));
  } const used = new Set(r.listAnimations().flatMap((a) => a.listSamplers().flatMap((s) => [s.getInput(), s.getOutput()]))); for (const x of r.listAccessors()) if (!used.has(x)) x.dispose();
  await finish(doc, 'heroes/anims.glb', null);
}

// Vũ khí, khiên, mũ: 1 file, mỗi món 1 node.
{
  const doc = new Document(), scene = doc.createScene('gear'), mats = new Map();
  const add = async (file: string, name: string, only?: string) => {
    const s = await io.read(find(file)), key = basename(file).startsWith('Skeleton') ? 'skeleton' : s.getRoot().listTextures()[0].getName() || 'atlas', sp = soup();
    for (const n of s.getRoot().listNodes()) { if (!n.getMesh() || (only && n.getName() !== only)) continue; const m = only ? M4(n.getParentNode()!).invert().multiply(M4(n)) : M4(n); for (const p of n.getMesh()!.listPrimitives()) pushPrim(sp, p, m, null); }
    scene.addChild(emit(doc, name, sp, await cellMap(s.getRoot().listTextures()[0].getImage()!, {}), mats, key, 0.45));
  };
  for (const n of ['sword_1handed', 'sword_2handed', 'sword_2handed_color', 'axe_1handed', 'axe_2handed', 'dagger', 'staff', 'wand', 'spellbook_open', 'shield_round', 'shield_badge_color', 'shield_square_color', 'shield_spikes_color', 'shield_round_color']) await add(`${n}.gltf`, n);
  for (const n of ['Skeleton_Blade', 'Skeleton_Axe', 'Skeleton_Staff', 'Skeleton_Shield_Large_A']) await add(`${n}.gltf`, n);
  await add('Knight.glb', 'helm_knight', 'Knight_Helmet'); await add('Barbarian.glb', 'helm_bear', 'Barbarian_Hat'); await add('Mage.glb', 'helm_mage', 'Mage_Hat'); await add('Skeleton_Warrior.glb', 'helm_warrior', 'Skeleton_Warrior_Helmet'); await add('Skeleton_Rogue.glb', 'helm_hood', 'Skeleton_Rogue_Hood');
  await finish(doc, 'gear.glb', 0.7);
}

// Bộ công trình và thiên nhiên: 1 file, 1 texture, 1 vật liệu cho mọi hòn đảo.
{
  const doc = new Document(), scene = doc.createScene('kit'), mats = new Map();
  const CELLS: Record<string, Grad> = { '4,1': ['#B8EE74', '#5FBF56'], '1,2': ['#62D68C', '#1E9A74'], '3,3': ['#62D68C', '#1E9A74'], '0,2': ['#D8EE6A', '#8FBF3E'], '0,3': ['#7FA8FF', '#5B5BE0'], '1,1': ['#7FD8FF', '#4A8CF0'], '3,0': ['#8C90B4', '#5E6190'], '2,0': ['#D5DAF0', '#8D94BC'], '2,2': ['#D5DAF0', '#8D94BC'], '7,3': ['#A08BB4', '#5D4B78'], '6,3': ['#D5C5DE', '#8D77A6'], '7,1': ['#A08BB4', '#6A5788'], '6,1': ['#CFC7E4', '#9489B4'], '6,2': ['#FF9A5C', '#E8506E'] };
  let tex: Uint8Array | null = null;
  for (const n of ['building_castle_blue', 'building_market_yellow', 'building_market_red', 'building_blacksmith_red', 'building_home_A_blue', 'building_home_B_red', 'building_home_A_yellow', 'building_home_B_green', 'building_tavern_yellow', 'building_windmill_red', 'building_church_blue', 'building_tower_A_blue', 'building_tower_B_red', 'building_well_blue', 'building_barracks_red', 'building_archeryrange_green', 'building_watermill_blue', 'building_bridge_A', 'building_stage_C',
    'fence_wood_straight', 'fence_wood_straight_gate', 'fence_stone_straight', 'cloud_big', 'cloud_small', 'hill_single_A', 'hill_single_C', 'mountain_A_grass', 'mountain_B', 'mountain_C_grass_trees', 'rock_single_A', 'rock_single_B', 'rock_single_C', 'rock_single_D', 'rock_single_E', 'trees_A_large', 'trees_B_medium', 'tree_single_A', 'tree_single_B', 'tree_single_A_cut', 'waterlily_A', 'waterplant_A', 'waterplant_B',
    'barrel', 'bucket_water', 'crate_A_big', 'crate_B_small', 'crate_open', 'flag_blue', 'flag_red', 'flag_yellow', 'flag_green', 'resource_lumber', 'resource_stone', 'sack', 'target', 'tent', 'weaponrack', 'wheelbarrow', 'pallet']) {
    const s = await io.read(find(`${n}.gltf`)); tex ??= await cellMap(s.getRoot().listTextures()[0].getImage()!, CELLS);
    const sp = soup(); for (const q of s.getRoot().listNodes()) if (q.getMesh()) for (const p of q.getMesh()!.listPrimitives()) pushPrim(sp, p, M4(q), null);
    scene.addChild(emit(doc, n, sp, tex, mats, 'kit', 0.85));
  }
  await finish(doc, 'kit.glb', 0.7, 0.004);
}

for (const f of walk('assets/original')) {
  const dir = basename(dirname(f)), n = basename(f, '.glb');
  if (dir === 'items') continue;
  await finish(await io.read(f), `${dir}/${n}.glb`, 0.42, 0.006);
  if (dir === 'pets') await finish(await io.read(f), `${dir}/${n}-lod.glb`, 0.13, 0.03);
}
// Vật phẩm: gộp vào 1 file để chỉ tốn 1 lượt tải.
{
  const doc = new Document(), scene = doc.createScene('items'), buf = doc.createBuffer(), { copyToDocument } = await import('@gltf-transform/functions');
  void buf;
  for (const f of walk('assets/original/items')) {
    const n = basename(f, '.glb'), s = await io.read(f);
    if (n === 'ga-mai') { await finish(s, 'items/ga-mai.glb', 0.4, 0.006); continue; }
    const node = s.getRoot().listNodes().find((x) => x.getName() === n)!; scene.addChild(copyToDocument(doc, s, [node]).get(node) as GNode);
  }
  const b = doc.getRoot().listBuffers()[0]; for (const a of doc.getRoot().listAccessors()) a.setBuffer(b);
  await finish(doc, 'items/items.glb', 0.5, 0.004);
}
console.log(`Tổng ${(total / 1024).toFixed(2)} MB`);
