// Nhân vật động: Anh Hùng, Pet, quái. Cùng giao diện play/once/face để các cảnh dùng chung.
import * as THREE from 'three';
import { GEAR_MODEL, HEROES, MONSTERS, PET, RARITY, type El, type Slot } from '../../../shared/catalog.ts';
import { cloneRig, gearLib, load, type Pack } from '../engine/assets.ts';
import { blob, glow } from '../engine/world.ts';
import { quality } from '../engine/quality.ts';

export class Actor {
  root = new THREE.Group(); body = new THREE.Group(); mixer!: THREE.AnimationMixer; height = 2; private acts: Record<string, THREE.AnimationAction> = {}; private cur = ''; private busy = 0; base = 'idle'; aura: Aura | null = null; private flashT = 0; private flashC = new THREE.Color(); private mats: { m: THREE.MeshStandardMaterial; e: THREE.Color }[] = [];
  protected setup(model: THREE.Object3D, clips: THREE.AnimationClip[], shadow: number) {
    this.body.add(model); this.root.add(this.body); if (!quality.shadow) this.root.add(blob(shadow)); this.mixer = new THREE.AnimationMixer(model);
    for (const c of clips) this.acts[c.name] = this.mixer.clipAction(c); this.play('idle', 0);
  }
  /** Tách vật liệu riêng để nháy sáng mà không ảnh hưởng nhân vật khác. */
  protected ownMats() { const seen = new Map<THREE.Material, THREE.Material>(); this.body.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const src = m.material as THREE.MeshStandardMaterial; let n = seen.get(src) as THREE.MeshStandardMaterial | undefined; if (!n) { n = src.clone(); seen.set(src, n); this.mats.push({ m: n, e: n.emissive.clone() }); } m.material = n; }); }
  has(n: string) { return !!this.acts[n]; }
  play(name: string, fade = 0.18) { if (!this.acts[name]) name = name === 'run' && this.acts.walk ? 'walk' : 'idle'; this.base = name; if (this.busy > 0) return; this.to(name, fade); }
  private to(name: string, fade: number, loop = true, speed = 1) { if (this.cur === name && loop) return; const a = this.acts[name], b = this.acts[this.cur]; if (!a) return; a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1); a.clampWhenFinished = !loop; a.timeScale = speed; a.play(); if (b && b !== a) a.crossFadeFrom(b, fade, false); this.cur = name; }
  /** Diễn 1 lần rồi về động tác nền. Trả về thời lượng (giây). */
  once(name: string, speed = 1, hold = false): number { const a = this.acts[name]; if (!a) return 0.4; const d = a.getClip().duration / speed; this.cur = ''; this.to(name, 0.1, false, speed); this.busy = hold ? 1e9 : d; return d; }
  release() { this.busy = 0; this.to(this.base, 0.2); }
  flash(color: string) { this.flashC.set(color); this.flashT = 1; }
  update(dt: number, t: number) {
    this.mixer.update(dt); if (this.busy > 0 && this.busy < 1e8 && (this.busy -= dt) <= 0.08) { this.busy = 0; this.cur = this.cur === this.base ? '' : this.cur; this.to(this.base, 0.15); }
    if (this.flashT > 0) { this.flashT = Math.max(0, this.flashT - dt * 5); for (const x of this.mats) x.m.emissive.copy(x.e).lerp(this.flashC, this.flashT * 0.7); } this.aura?.update(dt, t);
  }
  face(x: number, z: number, k = 1) { const d = Math.atan2(x - this.root.position.x, z - this.root.position.z), diff = ((d - this.root.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI; this.root.rotation.y += diff * k; }
  dispose() { this.mats.forEach((x) => x.m.dispose()); this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.mixer.getRoot()); this.root.removeFromParent(); }
}

const anims = () => load('heroes/anims');
const tint = new Map<string, THREE.Material>();
/** Nhuộm trang bị theo phẩm chất: sáng dần và phát sáng từ Sử thi trở lên. */
export function rarityMat(src: THREE.Material, rarity: number, k0 = 0.72): THREE.Material {
  const k = `${src.uuid}:${rarity}:${k0}`; let m = tint.get(k) as THREE.MeshStandardMaterial | undefined;
  if (!m) { m = (src as THREE.MeshStandardMaterial).clone(); const c = new THREE.Color(RARITY[rarity - 1].color); m.color.lerp(c, rarity === 1 ? 0.1 : k0); m.emissive = c.clone().multiplyScalar([0, 0.03, 0.08, 0.14, 0.18][rarity - 1]); m.emissiveIntensity = 1; tint.set(k, m); } return m;
}
export type Look = Partial<Record<Slot, number>>;

export class HeroActor extends Actor {
  el: El = 'kim';
  static async make(el: El, look: Look = {}, o: { lod?: boolean; aura?: boolean; own?: boolean } = {}) {
    const a = new HeroActor(); a.el = el; const lod = o.lod || quality.lod, [p, an, gl] = await Promise.all([load(`heroes/${el}${lod ? '-lod' : ''}`), anims(), gearLib()]), m = cloneRig(p); a.height = 2.55; a.setup(m, an.clips, 0.85);
    const bone = (n: string) => m.getObjectByName(n), put = (slot: string, model: string, rarity: number, s = 1) => { const b = bone(slot), src = gl[model] as THREE.Mesh | undefined; if (!b || !src) return; const c = src.clone(); c.material = rarityMat(src.material as THREE.Material, rarity, 0.4); c.scale.multiplyScalar(s); b.add(c); return c; };
    const h = HEROES[el], w = look.kiem ?? 1, two = !h.offhand;
    // Anh hùng phép giữ vũ khí riêng, đổi màu theo phẩm chất; Kim đổi hẳn mẫu kiếm.
    put('handslotr', el === 'kim' ? GEAR_MODEL.kiem[w - 1] : h.weapon, w, 1.3 + (w - 1) * 0.05);
    if (look.khien && !two && el !== 'moc') put('handslotl', GEAR_MODEL.khien[look.khien - 1], look.khien, 1.12); else if (h.offhand) put('handslotl', h.offhand, look.khien ?? 1, el === 'moc' ? 1.3 : 1.1);
    const hat = m.getObjectByName('hat') as THREE.Mesh | undefined; if (hat && look.mu) hat.material = rarityMat(hat.material as THREE.Material, look.mu, 0.12); else if (look.mu && look.mu >= 3 && el === 'moc') put('head', GEAR_MODEL.mu[look.mu - 1], look.mu);
    if (look.ao && look.ao >= 2) for (const n of ['body', 'giap']) { const body = m.getObjectByName(n) as THREE.Mesh | undefined; if (body) { const c = new THREE.Color(RARITY[look.ao - 1].color), n = (body.material as THREE.MeshStandardMaterial).clone(); n.emissive = c.multiplyScalar(0.01 * look.ao); body.material = n; } }
    if (o.own) a.ownMats(); if (o.aura !== false) { a.aura = new Aura(h.color, 0.9 + (look.ao ?? 1) * 0.05); a.root.add(a.aura.group); } return a;
  }
}
export class PetActor extends Actor {
  species = ''; hover = 0;
  static async make(species: string, o: { scale?: number; lod?: boolean; own?: boolean } = {}) {
    const a = new PetActor(), d = PET[species]; a.species = species; const p = await load(`pets/${species}${o.lod || quality.lod ? '-lod' : ''}`), m = cloneRig(p), s = (o.scale ?? 1) * (d.kind === 'than' || species === 'thin' ? 1.15 : 1); a.setup(m, p.clips, 0.42 * s); a.body.scale.setScalar(s); a.height = 1.2 * s; a.hover = d.fly ? 0.35 : 0; a.body.position.y = a.hover; if (o.own) a.ownMats(); return a;
  }
}
export class MonsterActor extends Actor {
  static async make(id: string) {
    const a = new MonsterActor(), d = MONSTERS[id], own = d.rig === 'own'; const [p, an, gl] = await Promise.all([load(`monsters/${d.model}`), own ? null : anims(), own ? null : gearLib()]), m = cloneRig(p as Pack); a.setup(m, own ? p.clips : an!.clips, 0.55 * d.scale * (own ? 0.9 : 1.3)); a.body.scale.setScalar(d.scale); a.height = (own ? 1.15 : 2.35) * d.scale;
    if (gl) for (const [slot, w] of [['handslotr', d.weapon], ['handslotl', d.offhand]] as const) if (w) { const b = m.getObjectByName(slot); if (b) b.add(gl[w].clone()); } a.ownMats(); return a;
  }
}

/** Hào quang nguyên tố: vòng phép dưới chân và hạt bay lên. */
export class Aura {
  group = new THREE.Group(); private ring: THREE.Mesh; private pts: THREE.Points; private seed: Float32Array; private n: number;
  constructor(color: string, r = 1) {
    this.ring = new THREE.Mesh(new THREE.PlaneGeometry(r * 2.3, r * 2.3), new THREE.MeshBasicMaterial({ map: ringTex(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85 })); this.ring.rotation.x = -Math.PI / 2; this.ring.position.y = 0.05; this.ring.renderOrder = 2;
    this.n = Math.round(16 * quality.particles); this.seed = Float32Array.from({ length: this.n * 2 }, (_, i) => (i * 0.61803) % 1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.n * 3), 3));
    this.pts = new THREE.Points(g, new THREE.PointsMaterial({ map: glow(), color, size: 0.2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.pts.frustumCulled = false; this.group.add(this.ring, this.pts); this.r = r;
  }
  private r: number;
  update(dt: number, t: number) { this.ring.rotation.z += dt * 0.5; const p = this.pts.geometry.attributes.position as THREE.BufferAttribute; for (let i = 0; i < this.n; i++) { const f = (t * 0.35 + this.seed[i * 2]) % 1, a = this.seed[i * 2 + 1] * 6.283 + t * 0.7; p.setXYZ(i, Math.cos(a) * this.r * (0.95 - f * 0.25), f * 2.2, Math.sin(a) * this.r * (0.95 - f * 0.25)); } p.needsUpdate = true; }
}
let rt: THREE.Texture | null = null;
export function ringTex() {
  if (rt) return rt; const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!; x.translate(128, 128); x.strokeStyle = '#fff'; x.lineWidth = 5; x.beginPath(); x.arc(0, 0, 112, 0, 7); x.stroke(); x.lineWidth = 2; x.beginPath(); x.arc(0, 0, 92, 0, 7); x.stroke(); x.globalAlpha = 0.8;
  for (const o of [0, Math.PI]) { x.beginPath(); for (let i = 0; i < 6; i++) { const a = o + i * 2.5133 * 1; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 92, Math.sin(a) * 92); } x.stroke(); } for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283; x.fillStyle = '#fff'; x.beginPath(); x.arc(Math.cos(a) * 102, Math.sin(a) * 102, i % 5 ? 1.6 : 4, 0, 7); x.fill(); }
  const g = x.createRadialGradient(0, 0, 10, 0, 0, 92); g.addColorStop(0, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,.04)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 92, 0, 7); x.fill(); rt = new THREE.CanvasTexture(c); return rt;
}
