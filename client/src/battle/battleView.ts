// Sân đấu 3D: diễn lại sự kiện do server tính. Client không quyết định kết quả.
import * as THREE from 'three';
import { HEROES, type El } from '../../../shared/catalog.ts';
import type { Ev, Fighter } from '../../../shared/battle.ts';
import { View, stage } from '../engine/stage.ts';
import { cloudSea, island, MOODS, paths, sky } from '../engine/world.ts';
import { items, kit, piece } from '../engine/assets.ts';
import { HeroActor, MonsterActor, PetActor, type Actor } from '../characters/actor.ts';
import { Fx, wait } from '../engine/fx.ts';
import { dress, far } from '../maps/home.ts';
import { sfx } from '../core/audio.ts';

const ELC: Record<El, string> = { kim: HEROES.kim.color, moc: HEROES.moc.color, thuy: HEROES.thuy.color, hoa: HEROES.hoa.color, tho: HEROES.tho.color };
const RANGED = new Set(['thuy1', 'thuy3', 'hoa1', 'hoa2', 'hoa3', 'moc2', 'thuy2', 'tho2', 'boss1', 'boss2']);
const SKILL_ID: Record<string, string> = Object.fromEntries([...Object.values(HEROES).flatMap((h) => h.skills.map((s) => [s.name, s.id])), ['Cú Đánh Mạnh', 'mob1'], ['Gào Thét', 'boss1'], ['Đòn Hủy Diệt', 'boss2']]);
export type Pop = (p: { x: number; y: number }, text: string, cls: string) => void;
export class BattleView extends View {
  speed = 1; pop: Pop = () => {}; onHp: (side: 0 | 1, hp: number) => void = () => {}; private f: [Fighter, Fighter]; private arena: boolean; private floor: number; private a: Actor[] = []; private pets: (PetActor | null)[] = []; private home = [new THREE.Vector3(-0.75, 0, 2.7), new THREE.Vector3(0.45, 0, -3)]; private fx!: Fx; private zoom = 0; private zt = 0; private focus = 0;
  constructor(f: [Fighter, Fighter], floor: number) { super(); this.f = f; this.floor = floor; this.arena = !floor; }
  async build() {
    const mk = (f: Fighter) => (f.kind === 'hero' ? HeroActor.make(f.el, f.look ?? {}, { own: true }) : MonsterActor.make(f.model)), mp = (f: Fighter) => (f.pet ? PetActor.make(f.pet.species, { own: true }) : null), [k, it, a, b, p, q] = await Promise.all([kit(), items(), mk(this.f[0]), mk(this.f[1]), mp(this.f[0]), mp(this.f[1])]);
    const mood = this.arena ? 'dawn' : ['day', 'forest', 'dawn', 'ember', 'night', 'crystal'][Math.floor((this.floor - 1) / 10) % 6]; sky(this.scene, MOODS[mood], { shadowR: 8 });
    this.scene.add(island(8.4, { seed: 5 + this.floor, ...(mood === 'ember' ? { grass: '#D98A5F', grass2: '#B0584F' } : mood === 'night' || mood === 'crystal' ? { grass: '#7FA8E0', grass2: '#6B7BD0' } : {}), paint: paths([], [{ x: 0, z: 0, r: 5.6, c: this.arena ? '#EFE3FF' : '#EBD9B4' }, { x: 0, z: 0, r: 2, c: this.arena ? '#C9B2F5' : '#D9BE8E' }]) }));
    if (this.arena) { const s = piece(it, 'khan-dai', 1.02); s.position.z = -1.2; this.scene.add(s); for (const x of [-4.8, 4.8]) { const g = piece(k, x < 0 ? 'flag_red' : 'flag_blue', 4); g.position.set(x, 0, -2.6); this.scene.add(g); } } else { dress(this.scene, k, it, 8, [{ x: 0, z: 0.5, r: 5.4 }, { x: 0, z: 6, r: 4 }], this.floor, 1.5); far(this.scene, k, it, [[-9, -1.5, -19, 3.6, 'thap-vo-tan'], [11, 2, -25, 3.2, 'building_tower_B_red']]); }
    this.scene.add(cloudSea(k, 19, -6)); this.a = [a, b]; this.pets = [p, q]; [a, b].forEach((x, i) => { x.root.position.copy(this.home[i]); x.root.rotation.y = i ? 0 : Math.PI; this.scene.add(x.root); }); if (p) { p.root.position.set(0.95, 0, 3.3); p.root.rotation.y = Math.PI - 0.2; this.scene.add(p.root); } if (q) { q.root.position.set(-1.35, 0, -3.6); this.scene.add(q.root); } this.fx = new Fx(this.scene);
    this.onFrame((dt, t) => { const d = dt * this.speed; this.fx.update(d); this.a.forEach((x) => x.update(d, t)); this.pets.forEach((x) => x?.update(d, t)); this.zoom += (this.zt - this.zoom) * Math.min(1, d * 5); const c = this.camera, s = this.fx.shake, big = this.f[1].boss ? 1.4 : 0; c.position.set(1.1 - this.zoom * 0.5 + (Math.random() - 0.5) * s, 5.1 + big * 0.6 - this.zoom * 0.9 + (Math.random() - 0.5) * s, 11.6 + big - this.zoom * 2.4); c.lookAt(0.1 + this.focus * 0.3, 1.15 + big * 0.4, -0.7 - this.zoom * 0.4); });
  }
  resize(w: number, h: number) { const c = this.camera; c.fov = w / h < 0.62 ? 50 : 38; c.setViewOffset(w, h, 0, h * 0.09, w, h); c.updateProjectionMatrix(); }
  private at(i: number, up = 0.5) { return this.a[i].root.position.clone().setY(this.a[i].height * up); }
  private say(i: number, text: string, cls: string, up = 1.05) { const p = stage.project(this.at(i, up)); p.x += (Math.random() - 0.5) * 46; p.y += (Math.random() - 0.5) * 22; this.pop(p, text, cls); }
  private t(ms: number) { return wait(ms / this.speed); }
  private slide(i: number, to: THREE.Vector3, ms: number) { const o = this.a[i].root.position, s = o.clone(); return this.fx.run(ms / 1000, (k) => { const e = k * k * (3 - 2 * k); o.lerpVectors(s, to, e); }).then(() => {}); }
  /** Diễn lần lượt các sự kiện của 1 hiệp. */
  async play(ev: Ev[]) {
    let away = -1; const back = async () => { if (away >= 0) { const i = away; away = -1; this.zt = 0; await this.slide(i, this.home[i], 240 / this.speed); } };
    for (let n = 0; n < ev.length; n++) {
      if (this.dead) return; const e = ev[n];
      if (e.t === 'act') {
        await back(); const i = e.s, j = i ? 0 : 1, me = this.a[i], id = SKILL_ID[e.name], col = ELC[this.f[i].el]; if (e.a === 'guard') { me.once('block', 1); sfx('guard'); void this.fx.bubble(this.at(i), '#BFE6FF', me.height * 0.62); this.say(i, 'Thủ', 'fx', 1.2); await this.t(420); continue; }
        if (id) { this.say(i, e.name, 'skill', 1.3); sfx('cast'); this.zt = this.f[i].skillLv && ['kim3', 'moc3', 'thuy3', 'hoa3', 'tho3', 'boss2'].includes(id) ? 1 : 0.4; this.focus = i ? 1 : -1; }
        const melee = id ? !RANGED.has(id) : !['thuy', 'hoa'].includes(this.f[i].el) || this.f[i].kind === 'mob'; const anim = me.has(e.anim) ? e.anim : e.anim === 'cheer' ? 'happy' : 'attack';
        if (melee) { const dir = this.home[j].clone().sub(this.home[i]).normalize(), to = this.a[j].root.position.clone().addScaledVector(dir, -(0.75 + this.a[j].height * 0.42)); me.play('run'); await this.slide(i, to, 260 / this.speed); me.play('idle'); away = i; }
        me.once(anim, this.speed * 1.15); await this.t(melee ? 230 : 330); await this.fx.cast(id ?? (melee ? 'basic' : this.f[i].el === 'hoa' ? 'mini-hoa' : 'mini-thuy'), this.a[i].root.position.clone().setY(0), this.a[j].root.position.clone().setY(0), col); if (!id && !melee) { await this.fx.bolt(this.at(i, 0.6), this.at(j), col, 0.2, 0.2); }
      } else if (e.t === 'dmg') {
        const who = this.a[e.s]; this.onHp(e.s, e.hp); if (e.src === 'dot') { this.fx.emit(this.at(e.s), '#B7FF6B', 12); this.say(e.s, `${e.n}`, 'dot'); await this.t(240); continue; }
        who.flash(e.blocked ? '#9FD8FF' : '#FFFFFF'); this.fx.hit(this.at(e.s), e.src === 'pet' ? '#FFD98A' : ELC[this.f[e.s ? 0 : 1].el], e.crit); sfx(e.crit ? 'crit' : 'hit'); if (e.hp > 0 && !e.blocked) who.once('hit', 1.5);
        this.say(e.s, `${e.crit ? 'Chí mạng ' : ''}${e.n}`, e.crit ? 'crit' : e.src === 'pet' ? 'petdmg' : e.el > 1 ? 'strong' : e.el < 1 ? 'weak' : 'dmg'); if (e.absorbed) this.say(e.s, `Khiên ${e.absorbed}`, 'fx', 1.3); await this.t(ev[n + 1]?.t === 'dmg' ? 130 : 300);
      } else if (e.t === 'heal') { this.onHp(e.s, e.hp); this.fx.healing(this.a[e.s].root.position); sfx('heal'); this.say(e.s, `+${e.n}`, 'heal'); await this.t(330); }
      else if (e.t === 'fx') { const NAME: Record<string, string> = { burn: 'Thiêu đốt', poison: 'Trúng độc', regen: 'Hồi phục', shield: 'Khiên', stun: 'Choáng', slow: 'Chậm', atkUp: 'Tăng công', defUp: 'Tăng thủ', defDown: 'Giảm thủ', weaken: 'Suy yếu' }; this.say(e.s, NAME[e.k], 'fx', 1.25); if (e.k === 'shield') void this.fx.bubble(this.at(e.s), '#BFE6FF', this.a[e.s].height * 0.6); await this.t(180); }
      else if (e.t === 'pet') { await back(); const p = this.pets[e.s]; if (p) { p.once('attack', this.speed); this.say(e.s, e.name, 'petname', 0.5); const nx = ev[n + 1]; if (nx?.t === 'dmg') await this.fx.bolt(p.root.position.clone().setY(0.8), this.at(e.s ? 0 : 1), '#FFD98A', 0.16, 0.24 / this.speed); else await this.t(260); } }
      else if (e.t === 'skip') { this.say(e.s, 'Choáng', 'fx'); await this.t(420); }
      else if (e.t === 'ko') { await back(); this.a[e.s].once('death', 1, true); sfx(e.s ? 'win' : 'lose'); this.fx.hit(this.at(e.s), '#FFFFFF', true); await this.t(650); const w = e.s ? 0 : 1; if (this.a[w].has('cheer')) this.a[w].once('cheer'); else this.a[w].once('happy'); this.pets[w]?.once('happy'); await this.t(700); }
    }
    await back();
  }
  dispose() { this.a.forEach((x) => x.dispose()); this.pets.forEach((x) => x?.dispose()); super.dispose(); }
}
