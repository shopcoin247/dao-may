// Đảo chính: Anh Hùng và Pet đứng trước lâu đài mây, chạm công trình để mở khu vực.
import * as THREE from 'three';
import { DECOS, type El } from '../../../shared/catalog.ts';
import { View } from '../engine/stage.ts';
import { WalkView } from './walk.ts';
import { cloudSea, island, MOODS, noise, paths, sky, type Paint } from '../engine/world.ts';
import { items, kit, piece, scatter, type Lib } from '../engine/assets.ts';
import { HeroActor, PetActor, type Actor, type Look } from '../characters/actor.ts';
import { quality } from '../engine/quality.ts';
import { go, type FarmState, type Route } from '../core/game.ts';
import { sfx } from '../core/audio.ts';

/** Rải cây, đá, hoa quanh rìa, tránh vùng trống. */
export function dress(scene: THREE.Object3D, k: Lib, it: Lib, r: number, clear: { x: number; z: number; r: number }[], seed = 1, dense = 1) {
  const sets: Record<string, [Lib, { x: number; z: number; s: number; r: number }[], number]> = { tree_single_A: [k, [], 2.6], tree_single_B: [k, [], 2.6], rock_single_A: [k, [], 2.4], rock_single_C: [k, [], 2.4], 'khom-hoa': [it, [], 1.3], 'co-may': [it, [], 1.7] }, names = Object.keys(sets);
  const n = Math.min({ low: 200, mid: 380, high: 640 }[quality.level], Math.round(r * r * 0.62 * dense * (quality.level === 'low' ? 0.6 : 1))); for (let i = 0; i < n; i++) { const a = i * 2.399 + seed, f = Math.sqrt((i + 0.5) / n), d = f * r * 0.95, x = Math.cos(a) * d, z = Math.sin(a) * d; if (clear.some((c) => Math.hypot(c.x - x, c.z - z) < c.r)) continue; const h = noise(x * 1.3 + seed, z * 1.3), out = f > 0.72; const pick = out ? (h < 0.36 ? 0 : h < 0.62 ? 1 : h < 0.7 ? 2 : h < 0.78 ? 3 : 5) : h < 0.12 ? 0 : h < 0.3 ? 4 : 5; const [, list, s] = sets[names[pick]]; list.push({ x, z, s: s * (0.75 + noise(x * 9, z * 9) * 0.6), r: h * 40 }); }
  for (const [name, [lib, list]] of Object.entries(sets)) if (list.length) { const m = scatter(lib, name, list); if (name === 'co-may' || name === 'khom-hoa') m.castShadow = false; scene.add(m); }
}
export const far = (scene: THREE.Scene, k: Lib, it: Lib, list: [number, number, number, number, string][]) => list.forEach(([x, y, z, r, b], i) => { const g = new THREE.Group(); g.add(island(r, { seed: i * 3 + 2 })); const o = piece(k[b] ? k : it, b, r * (b.startsWith('thap') ? 0.42 : 0.75)); g.add(o); g.position.set(x, y, z); scene.add(g); });

interface Me { hero: El; look: Look; pet: string | null }
export class HomeView extends WalkView {
  private me: Me; private spots: { o: THREE.Object3D; to: Route }[] = [];
  constructor(me: Me) { super(); this.me = me; this.radius = 31; this.camH = 9.6; this.camD = 18; this.lookY = 1.7; this.lead = 2.4; }
  async build() {
    const [k, it, hero, pet] = await Promise.all([kit(), items(), HeroActor.make(this.me.hero, this.me.look), this.me.pet ? PetActor.make(this.me.pet) : null]); this.sun = sky(this.scene, MOODS.day, { shadowR: 20 });
    this.scene.add(island(33.5, { seed: 4, paint: paths([{ a: [0, 24], b: [0, -17], w: 2.2 }, { a: [0, -4], b: [-9, -6], w: 1.6 }, { a: [0, -4], b: [9.4, -6], w: 1.6 }, { a: [0, -14], b: [-10, -16], w: 1.5 }, { a: [0, -14], b: [11, -16], w: 1.5 }, { a: [0, 2], b: [7.4, 3], w: 1.3 }, { a: [0, 14], b: [-19, 12], w: 1.4 }, { a: [0, 14], b: [19, 13], w: 1.4 }], [{ x: 0, z: 6.2, r: 4.6, c: '#F6E7C4' }, { x: 0, z: -20, r: 6, c: '#F6E7C4' }]) }));
    const put = (lib: Lib, n: string, x: number, z: number, s: number, r = 0, wall = 0, to?: Route, text?: string, icon = 'nav-map') => { const o = piece(lib, n, s); o.position.set(x, 0, z); o.rotation.y = r; this.scene.add(o); if (wall) this.walls.push({ x, z, r: wall }); if (to) { this.spots.push({ o, to }); this.hints.push({ id: to, x, z, r: wall + 2.8, h: new THREE.Box3().setFromObject(o).max.y, text: text!, icon }); } return o; };
    put(k, 'building_castle_blue', 0, -23, 4.6, 0, 4.4, 'arena', 'Vào Đấu Trường', 'nav-arena'); put(k, 'building_market_yellow', 9.6, -7, 3.6, -0.5, 2.5, 'market', 'Vào Chợ Mây', 'nav-market'); put(it, 'thap-vo-tan', -10.4, -17, 1.5, 0, 2.3, 'tower', 'Leo Tháp Vô Tận', 'nav-tower'); put(k, 'building_windmill_red', -9.2, -6.6, 3.6, 0.5, 2, 'farm', 'Về Nông Trại', 'nav-farm'); put(it, 'cong-dich-chuyen', 7.6, 3, 1.5, -0.7, 0.8, 'plaza', 'Tới Quảng Trường', 'nav-plaza'); put(k, 'building_blacksmith_red', 11.4, -17, 3.4, -0.4, 2.3, 'gear', 'Vào Lò Rèn', 'nav-gear');
    put(k, 'building_home_A_yellow', -20, 11, 3.6, 0.9, 2.1, 'tour', 'Đi thăm nhà', 'nav-friends'); put(k, 'building_tavern_yellow', 20, 12, 3.4, -0.9, 2.3, 'guild', 'Vào Hội Quán', 'nav-guild'); put(k, 'building_well_blue', -8, 14, 3, 0, 1.3); put(k, 'building_home_B_green', -21, -4, 3.4, 1.2, 2.1); put(k, 'building_home_B_red', 21, -4, 3.4, -1.2, 2.1); put(it, 'dai-phun', 9, 17, 1.7, 0, 1.8); put(k, 'wheelbarrow', -14, 3, 3); put(k, 'resource_lumber', -15.4, 5, 3, 0.4); put(k, 'barrel', 13, -4, 3); put(k, 'crate_A_big', 14.2, -5.2, 3, 0.4);
    for (const [x, z] of [[-3, 1.6], [3, -2.2], [-3, -10], [3, -10], [-3, 13], [3, 19]]) put(it, 'den-long', x, z, 1.9, x < 0 ? 0 : Math.PI); put(k, 'flag_blue', -4.4, -17.6, 3.8); put(k, 'flag_yellow', 4.4, -17.6, 3.8);
    dress(this.scene, k, it, 32.6, [...this.walls.map((w) => ({ x: w.x, z: w.z, r: w.r + 1.8 })), ...[-14, -10, -6, -2, 2].map((z) => ({ x: 0, z, r: 3.4 })), ...[7, 12, 17, 22, 27].map((z) => ({ x: 0, z, r: 5.4 })), { x: -5, z: -5, r: 2.6 }, { x: 5, z: -5, r: 2.6 }, { x: -6, z: -15, r: 2.6 }, { x: 6, z: -15, r: 2.6 }, { x: -11, z: 13, r: 3 }, { x: 11, z: 14, r: 3 }], 2, 0.6);
    this.scene.add(cloudSea(k, 52, -9, 3, 1.8)); far(this.scene, k, it, [[-50, 8, -72, 9, 'building_church_blue'], [48, 14, -84, 10, 'building_tower_B_red'], [64, -4, -44, 8, 'building_tavern_yellow'], [-66, -3, -34, 7, 'building_home_A_yellow']]);
    this.hero = hero; hero.root.position.set(pet ? -0.75 : 0, 0, 6.3); this.scene.add(hero.root); if (pet) { this.pet = pet; pet.root.position.set(1.15, 0, 6.8); pet.root.rotation.y = -0.25; this.scene.add(pet.root); }
    this.onFrame((dt, t) => { const go = this.walk(dt, t); if (go) this.moved = true; this.cam(dt); this.sense(dt, t); if (!this.moved) { hero.root.rotation.y = 0; pet?.root.position.set(1.15, 0, 6.8); if (pet) pet.root.rotation.y = -0.25; } });
  }
  private moved = false;
  tap(ray: THREE.Raycaster) {
    const hit = (a: Actor | null) => a && ray.intersectObject(a.root, true).length > 0; if (hit(this.pet)) { this.pet!.once('happy'); sfx('good'); return; } if (hit(this.hero)) { this.hero!.once('cheer'); sfx('good'); return; }
    let best: Route | null = null, bd = 1e9; for (const s of this.spots) { const h = ray.intersectObject(s.o, true)[0]; if (h && h.distance < bd) { bd = h.distance; best = s.to; } } if (best) { go(best); return; } const p = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3()); if (p) this.walkTo(p.x, p.z);
  }
}

/** Bệ trưng bày cho màn Anh Hùng, Pet, Trang bị. Phần trên màn hình là 3D, phần dưới là bảng. */
export class ShowcaseView extends View {
  private me: Me; private mode: 'hero' | 'pet' | 'auth'; private a!: Actor; private spin = 0; private moodName: string;
  constructor(mode: 'hero' | 'pet' | 'auth', me: Me) { super(); this.me = me; this.mode = mode; this.moodName = mode === 'pet' ? 'forest' : ({ kim: 'day', moc: 'forest', thuy: 'crystal', hoa: 'ember', tho: 'dawn' } as const)[me.hero]; }
  async build() {
    const [k, it, a] = await Promise.all([kit(), items(), this.mode === 'pet' ? PetActor.make(this.me.pet!, { scale: 1.75 }) : HeroActor.make(this.me.hero, this.me.look)]); sky(this.scene, MOODS[this.moodName], { shadowR: 5 }); this.a = a;
    this.scene.add(island(3.6, { seed: 7, paint: paths([], [{ x: 0, z: 0, r: 1.9, c: '#F6E7C4' }]) })); dress(this.scene, k, it, 3.5, [{ x: 0, z: 1.6, r: 3.25 }], 5, 3); this.scene.add(cloudSea(k, 17, -5)); far(this.scene, k, it, [[-11, 1.5, -20, 2.6, 'building_tower_A_blue'], [12, 3, -25, 3, 'building_church_blue']]); this.scene.add(a.root); const rim = new THREE.DirectionalLight('#FFF6E0', 1.5); rim.position.set(-6, 7, -8); this.scene.add(rim);
    this.onFrame((dt, t) => { a.root.rotation.y += (this.spin - a.root.rotation.y) * Math.min(1, dt * 9); a.update(dt, t); });
  }
  resize(w: number, h: number) { const c = this.camera; const login = this.mode === 'auth'; c.fov = 36; c.setViewOffset(w, h, 0, h * (login ? 0.1 : 0.27), w, h); c.position.set(0, 2.1, (w / h < 0.62 ? 13.2 : 11.5) + (login ? 2.5 : 0)); c.lookAt(0, 1.2, 0); c.updateProjectionMatrix(); }
  drag(dx: number) { this.spin += dx * 0.012; }
  tap(ray: THREE.Raycaster) { if (ray.intersectObject(this.a.root, true).length) { this.cheer(); sfx('good'); } }
  cheer() { this.a.once(this.mode === 'pet' ? 'happy' : 'cheer'); } show(anim: string) { this.a.once(anim); }
}
export type FarmData = { farm: FarmState; plots: number; coops: number; pond: number; mine: boolean; friend?: boolean; owner?: { id: number; name: string; level: number; hero: El; look: Look; pet: string | null }; island: { id: number; deco: string; x: number; z: number; rot: number }[]; me: Me };
void DECOS; export type { Me }; export type { Paint };
