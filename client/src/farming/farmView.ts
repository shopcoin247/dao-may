// Đảo cá nhân đi lại được: ruộng, chuồng gà, ao cá, nhà bếp, đồ trang trí. Dùng cho cả đảo mình và đảo bạn bè.
import * as THREE from 'three';
import { DECOS, FARM_RADIUS, ITEMS } from '../../../shared/catalog.ts';
import { blob, cloudSea, island, label, MOODS, paths, sky } from '../engine/world.ts';
import { cloneRig, items, kit, load, piece, type Lib } from '../engine/assets.ts';
import { HeroActor, PetActor } from '../characters/actor.ts';
import { dress, far, type FarmData } from '../maps/home.ts';
import { WalkView } from '../maps/walk.ts';
import { left, now } from '../core/game.ts';

export const plotPos = (i: number): [number, number] => [-9.4 + (i % 3) * 3, -2.4 + Math.floor(i / 3) * 2.75];
const POND = { x: 11, z: 6, r: 5 }, COOP = { x: 11, z: -12 }, HOUSE = { x: -4, z: -14 }, CART = { x: 3.4, z: -9.5 }, HOST = { x: -1.6, z: -9 };
interface Hen { o: THREE.Group; mix: THREE.AnimationMixer; tx: number; tz: number; wait: number }
interface Swim { o: THREE.Object3D; a: number; d: number; v: number; ready: boolean; size: number }
export class FarmView extends WalkView {
  data: FarmData; onPlot: (i: number) => void = () => {}; onCoop: () => void = () => {}; onPond: () => void = () => {}; onGround: (x: number, z: number) => void = () => {}; onDeco: (id: number) => void = () => {};
  private k!: Lib; private it!: Lib; private plots: { g: THREE.Group; key: string; crop: THREE.Object3D | null }[] = []; private hens: Hen[] = []; private henPack: Awaited<ReturnType<typeof load>> | null = null; private swims = new Map<number, Swim>(); private decos = new Map<number, THREE.Object3D>(); private ghost: THREE.Object3D | null = null; private coop!: THREE.Object3D; private pond!: THREE.Object3D; private check = 0; private host: (HeroActor | PetActor)[] = [];
  constructor(d: FarmData) { super(); this.data = d; this.radius = FARM_RADIUS - 1.4; this.camH = 24; this.camD = 26; this.maxZoom = 3.3; }
  async build() {
    const [k, it, hp, hero, pet] = await Promise.all([kit(), items(), load('items/ga-mai'), HeroActor.make(this.data.me.hero, this.data.me.look, { aura: false }), this.data.me.pet ? PetActor.make(this.data.me.pet) : null]); this.k = k; this.it = it; this.henPack = hp; this.sun = sky(this.scene, MOODS.day, { shadowR: 22 });
    this.scene.add(island(FARM_RADIUS, { seed: 9, grass: '#9BE070', paint: paths([{ a: [1.6, 20], b: [1.6, -8], w: 1.3 }, { a: [-14, -6], b: [14, -6], w: 1.2 }, { a: [-4, -6], b: [-4, -12], w: 1.1 }, { a: [1.6, 6], b: [6, 6], w: 1 }], [{ x: COOP.x, z: -10, r: 5.6, c: '#EBD39A' }, { x: HOUSE.x, z: HOUSE.z, r: 4.6, c: '#EBD39A' }, { x: POND.x, z: POND.z, r: 6.4, c: '#D9E6A0' }]) }));
    const put = (l: Lib, n: string, x: number, z: number, s: number, r = 0, wall = 0) => { const o = piece(l, n, s); o.position.set(x, 0, z); o.rotation.y = r; this.scene.add(o); if (wall) this.walls.push({ x, z, r: wall }); return o; };
    put(k, 'building_home_A_blue', HOUSE.x, HOUSE.z, 5, 0.15, 2.7); put(k, 'building_windmill_red', -14.5, -10, 4.2, 0.5, 2.3); this.coop = put(it, 'chuong-ga', COOP.x, COOP.z, 2.2, -0.15, 2); this.pond = put(it, 'ao-ca', POND.x, POND.z, POND.r, 0, POND.r); put(k, 'waterlily_A', POND.x - 2.6, POND.z - 1.6, 2.6).position.y = 0.3; put(k, 'waterplant_A', POND.x + 2.9, POND.z - 2, 2.6).position.y = 0.25; put(k, 'waterplant_B', POND.x + 1.2, POND.z - 3.4, 2.6).position.y = 0.25;
    put(k, 'crate_open', CART.x, CART.z, 3.6, 0.4, 0.8); put(k, 'crate_A_big', CART.x + 1.5, CART.z - 0.5, 3.4, 0.1, 0.8); put(k, 'barrel', -0.6, -13, 3.4, 0, 0.6); put(k, 'wheelbarrow', -12.6, 1, 3.4, 0.8); put(k, 'sack', -8.2, -12.6, 3.2); put(it, 'luong-ga', 9, -8, 1.8); put(k, 'resource_lumber', -9.5, -14, 3.2, 0.6, 0.9); put(k, 'building_well_blue', -16.5, 3, 3, 0, 1.4); put(k, 'tent', 15, 16, 4, -0.8, 1.8);
    for (let i = 0; i < 5; i++) put(k, 'fence_wood_straight', 6.6 + i * 1.9, -5.4, 1.9, Math.PI / 2); for (let i = 0; i < 6; i++) put(k, 'fence_wood_straight', -11.4 + i * 1.9, 8.2, 1.9, Math.PI / 2);
    dress(this.scene, k, it, FARM_RADIUS - 0.8, [{ x: -6.4, z: 1.8, r: 8.4 }, { x: 1.6, z: 4, r: 3 }, { x: 1.6, z: 11, r: 3 }, { x: 1.6, z: 17, r: 3 }, { x: 0, z: -7, r: 4 }, { x: POND.x, z: POND.z, r: 7 }, { x: COOP.x, z: -9.5, r: 6.4 }, { x: HOUSE.x, z: HOUSE.z, r: 4.6 }, { x: -14.5, z: -10, r: 3.6 }, { x: -9, z: -13, r: 2.6 }, { x: -16.5, z: 3, r: 2.4 }, { x: 15, z: 16, r: 3 }, ...this.data.island.map((d) => ({ x: d.x, z: d.z, r: 1.8 }))], 11, 0.55);
    this.scene.add(cloudSea(k, 46, -12, 3, 1.7)); far(this.scene, k, it, [[-48, 4, -58, 8, 'building_tower_A_blue'], [46, 9, -70, 9, 'thap-vo-tan']]);
    hero.root.position.set(1.6, 0, 3.4); hero.root.rotation.y = -0.4; this.scene.add(hero.root); this.hero = hero; if (pet) { pet.root.position.set(3, 0, 4.4); this.scene.add(pet.root); this.pet = pet; }
    const ow = this.data.owner; if (ow) { const [h, p] = await Promise.all([HeroActor.make(ow.hero, ow.look), ow.pet ? PetActor.make(ow.pet) : null]); h.root.position.set(HOST.x, 0, HOST.z); h.root.rotation.y = 0.35; const tag = this.sign(label(ow.name, `Cấp ${ow.level}`, '#FFF3C4')); tag.position.set(HOST.x, 3.4, HOST.z); this.scene.add(h.root, tag); this.host.push(h); if (p) { p.root.position.set(HOST.x + 1.6, 0, HOST.z + 0.5); p.root.rotation.y = 0.2; this.scene.add(p.root); this.host.push(p); } h.once('interact'); }
    this.sync(this.data); this.onFrame((dt, t) => this.step(dt, t));
  }
  sync(d: FarmData) {
    this.data = d; const t = now(); this.hints = [];
    for (let i = 0; i < 12; i++) {
      const [x, z] = plotPos(i); let p = this.plots[i]; if (!p) { const g = new THREE.Group(); g.position.set(x, 0, z); this.scene.add(g); p = this.plots[i] = { g, key: '', crop: null }; }
      const open = i < d.plots, f = d.farm.plots.find((q) => q.idx === i), st = !f ? 0 : t >= f.ready ? 3 : (t - f.planted) / (f.ready - f.planted) > 0.4 ? 2 : 1, key = `${open}:${f?.crop ?? ''}:${st}`, hint = (text: string, icon: string) => this.hints.push({ id: `plot:${i}`, x, z, r: 1.9, h: 1.7, text, icon });
      if (d.mine) { if (f && st === 3) hint(`Thu hoạch ${ITEMS[f.crop].name.toLowerCase()}`, `item-${f.crop}`); else if (f) hint(`${ITEMS[f.crop].name} còn ${left(f.ready - t)}`, `item-${f.crop}`); else if (open) hint('Gieo hạt', 'item-hat-ca-chua'); else if (i === d.plots) hint('Mở ô đất mới', 'item-hat-ngo'); } else if (d.friend && f && st < 3 && !f.watered) hint('Tưới cây giúp bạn', `item-${f.crop}`);
      if (key === p.key) continue; p.key = key; p.g.clear(); p.crop = null;
      if (open || i === d.plots) { const soil = piece(this.it, 'o-dat', 1.95); p.g.add(soil); if (!open) soil.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = new THREE.MeshLambertMaterial({ color: '#C9B08A', transparent: true, opacity: 0.5 }); }); } if (f) { p.crop = piece(this.it, `${f.crop}-${st}`, 1.9); p.crop.position.y = 0.2; p.g.add(p.crop); }
    }
    while (this.hens.length > d.farm.hens.length) this.hens.pop()!.o.removeFromParent();
    while (this.hens.length < d.farm.hens.length) { const o = new THREE.Group(), m = cloneRig(this.henPack!); m.scale.setScalar(1.25); o.add(m, blob(0.55)); o.position.set(7 + Math.random() * 8, 0, -9 + Math.random() * 3); this.scene.add(o); const mix = new THREE.AnimationMixer(m); mix.clipAction(this.henPack!.clips.find((c) => c.name === 'walk')!).play(); this.hens.push({ o, mix, tx: o.position.x, tz: o.position.z, wait: Math.random() * 3 }); }
    const fish = d.farm.fish, fid = new Set(fish.map((x) => x.id)); for (const [id, s] of this.swims) if (!fid.has(id)) { s.o.removeFromParent(); this.swims.delete(id); }
    fish.forEach((x, i) => { let s = this.swims.get(x.id); if (!s) { const o = piece(this.it, x.species, 1); this.scene.add(o); s = { o, a: i * 2.4, d: 1.5 + (i % 4) * 0.75, v: (i % 2 ? 1 : -1) * (0.35 + (i % 3) * 0.1), ready: false, size: 1 }; this.swims.set(x.id, s); } s.ready = t >= x.ready; s.size = 2 + 1.5 * Math.min(1, (t - x.born) / (x.ready - x.born)); s.o.scale.setScalar(s.size); });
    if (d.owner) this.hints.push({ id: 'owner', x: HOST.x, z: HOST.z, r: 3, h: 4, text: `Gặp ${d.owner.name}`, icon: `hero-${d.owner.hero}` });
    if (d.mine) {
      const eggs = d.farm.hens.reduce((n, h) => n + h.nest, 0), hungry = d.farm.hens.some((h) => h.fedUntil <= t), ripe = fish.filter((x) => x.ready <= t).length, unfed = fish.some((x) => !x.fed && x.ready > t);
      this.hints.push({ id: 'coop', x: COOP.x, z: COOP.z, r: 4.8, h: 4.4, icon: 'ga-mai', text: eggs ? `Nhặt ${eggs} trứng` : !d.farm.hens.length ? 'Mua gà về nuôi' : hungry ? 'Cho gà ăn' : 'Xem chuồng gà' }, { id: 'pond', x: POND.x, z: POND.z, r: POND.r + 2.4, h: 1.6, icon: 'item-ca-koi', text: ripe ? `Vớt ${ripe} con cá` : !fish.length ? 'Thả cá giống' : unfed ? 'Cho cá ăn' : 'Xem ao cá' }, { id: 'house', x: HOUSE.x, z: HOUSE.z, r: 5, h: 5.4, icon: 'item-sup-ca-chua', text: 'Nấu ăn cho Pet' }, { id: 'deco', x: CART.x, z: CART.z, r: 2.6, h: 2, icon: 'deco-dai-phun', text: 'Trang trí đảo' });
    }
    const ids = new Set(d.island.map((x) => x.id)); for (const [id, o] of this.decos) if (!ids.has(id)) { o.removeFromParent(); this.decos.delete(id); }
    for (const x of d.island) if (!this.decos.has(x.id)) { const c = DECOS[x.deco], o = piece(c.src === 'kit' ? this.k : this.it, c.model, c.scale * 1.3); o.position.set(x.x, 0, x.z); o.rotation.y = x.rot; this.scene.add(o); this.decos.set(x.id, o); }
  }
  private step(dt: number, t: number) {
    this.walk(dt, t); this.cam(dt); for (const h of this.host) h.update(dt, t); this.sense(dt, t);
    if ((this.check += dt) > 1) { this.check = 0; this.sync(this.data); } for (const p of this.plots) if (p.crop && p.key.endsWith('3')) { p.crop.rotation.z = Math.sin(t * 2.4 + p.g.position.x) * 0.05; p.crop.scale.setScalar(1.9 + Math.sin(t * 3) * 0.04); }
    for (const h of this.hens) { const dx = h.tx - h.o.position.x, dz = h.tz - h.o.position.z, q = Math.hypot(dx, dz); if (q > 0.1) { h.o.position.x += (dx / q) * dt; h.o.position.z += (dz / q) * dt; h.o.rotation.y = Math.atan2(dx, dz); h.mix.update(dt); } else if ((h.wait -= dt) < 0) { h.wait = 1 + Math.random() * 4; h.tx = 7 + Math.random() * 8; h.tz = -9 + Math.random() * 3; } }
    // Cá lượn vòng trong ao, con đã lớn thỉnh thoảng nhảy lên.
    for (const s of this.swims.values()) { s.a += s.v * dt; const j = s.ready ? Math.max(0, Math.sin(t * 1.6 + s.d * 9) - 0.55) * 2.6 : 0, w = s.v > 0 ? -s.a : Math.PI - s.a; s.o.position.set(POND.x + Math.cos(s.a) * s.d, 0.05 + j, POND.z + Math.sin(s.a) * s.d); s.o.rotation.set(0, w + Math.sin(t * 7 + s.d * 5) * 0.18, 0); }
  }
  /** Chủ nhà và khách cùng vui khi được thả tim. */
  love() { this.hero?.once('cheer'); for (const h of this.host) h.once(h instanceof HeroActor ? 'cheer' : 'happy'); }
  cheer() { this.hero?.once('interact'); this.pet?.once('happy'); }
  /** Chế độ đặt đồ: hiện bóng mờ tại chỗ chạm. */
  preview(deco: string | null, x = 0, z = 4, rot = 0) { this.ghost?.removeFromParent(); this.ghost = null; if (!deco) return; const c = DECOS[deco]; this.ghost = piece(c.src === 'kit' ? this.k : this.it, c.model, c.scale * 1.3); this.ghost.position.set(x, 0.06, z); this.ghost.rotation.y = rot; this.ghost.add(blob(1)); this.scene.add(this.ghost); }
  /** Chỗ trống ngay trước mặt nhân vật. */
  front() { const p = this.hero!.root.position; return { x: p.x + 1.5, z: p.z + 2.5 }; }
  tap(ray: THREE.Raycaster) {
    const g = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3()); if (this.ghost && g) { this.onGround(g.x, g.z); return; }
    for (const [id, o] of this.decos) if (ray.intersectObject(o, true).length) { this.onDeco(id); return; } if (ray.intersectObject(this.coop, true).length || this.hens.some((h) => ray.intersectObject(h.o, true).length)) { this.onCoop(); return; } if (ray.intersectObject(this.pond, true).length) { this.onPond(); return; }
    if (!g) return; for (let i = 0; i < 12; i++) { const [x, z] = plotPos(i); if (Math.abs(g.x - x) < 1.45 && Math.abs(g.z - z) < 1.3) { this.onPlot(i); return; } } this.walkTo(g.x, g.z);
  }
}
