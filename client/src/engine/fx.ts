// Hiệu ứng chiến đấu: 1 hệ hạt dùng chung (1 draw call) và các khối ngắn hạn. Công thức từng chiêu nằm ở cast().
import * as THREE from 'three';
import { quality } from './quality.ts';
import { glow } from './world.ts';
import { ringTex } from '../characters/actor.ts';
import { gearLib, items } from './assets.ts';

const MAX = 420, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a = 1) => (Math.random() - 0.5) * 2 * a;
export class Fx {
  private pos = new Float32Array(MAX * 3); private col = new Float32Array(MAX * 3); private vel = new Float32Array(MAX * 3); private life = new Float32Array(MAX); private max = new Float32Array(MAX); private grav = new Float32Array(MAX); private base = new Float32Array(MAX * 3); private next = 0; private points: THREE.Points; private live: { t: number; d: number; f: (k: number, dt: number) => void; end: () => void }[] = []; private scene: THREE.Scene; shake = 0;
  constructor(scene: THREE.Scene) { this.scene = scene; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3)); this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.34, map: glow(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.points.frustumCulled = false; this.points.renderOrder = 6; this.pos.fill(-999); scene.add(this.points); }
  emit(p: THREE.Vector3, color: string, n: number, o: { speed?: number; up?: number; life?: number; grav?: number; spread?: number } = {}) {
    const c = new THREE.Color(color); n = Math.max(1, Math.round(n * quality.particles)); for (let q = 0; q < n; q++) { const i = this.next; this.next = (i + 1) % MAX; const s = o.spread ?? 0.15; this.pos.set([p.x + rnd(s), p.y + rnd(s), p.z + rnd(s)], i * 3); const v = V(rnd(), rnd(), rnd()).normalize().multiplyScalar((o.speed ?? 3) * (0.4 + Math.random() * 0.7)); this.vel.set([v.x, v.y + (o.up ?? 0), v.z], i * 3); this.base.set([c.r, c.g, c.b], i * 3); this.life[i] = this.max[i] = (o.life ?? 0.7) * (0.6 + Math.random() * 0.6); this.grav[i] = o.grav ?? 4; }
  }
  run(d: number, f: (k: number, dt: number) => void, end: () => void = () => {}) { this.live.push({ t: 0, d, f, end }); return new Promise<void>((r) => setTimeout(r, d * 1000)); }
  mesh(m: THREE.Object3D, d: number, f: (k: number) => void) { this.scene.add(m); return this.run(d, f, () => { m.removeFromParent(); m.traverse((o) => { const x = o as THREE.Mesh; if (x.userData.own) { x.geometry?.dispose(); (x.material as THREE.Material)?.dispose(); } }); }); }
  private mat(color: string, op = 1) { return new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); }
  ring(p: THREE.Vector3, color: string, r = 2.4, d = 0.5) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: ringTex(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.userData.own = true; m.rotation.x = -Math.PI / 2; m.position.set(p.x, 0.08, p.z); return this.mesh(m, d, (k) => { m.scale.setScalar(0.3 + k * r); (m.material as THREE.Material).opacity = 1 - k; m.rotation.z += 0.04; }); }
  slash(p: THREE.Vector3, color: string, rot = 0.6, size = 1.5) { const g = new THREE.RingGeometry(size * 0.62, size, 28, 1, 0, Math.PI * 1.1), m = new THREE.Mesh(g, this.mat(color)); m.userData.own = true; m.position.copy(p); m.rotation.z = rot; return this.mesh(m, 0.24, (k) => { m.rotation.z = rot - k * 2.4; m.scale.setScalar(0.8 + k * 0.5); (m.material as THREE.Material).opacity = 1 - k * k; }); }
  bolt(from: THREE.Vector3, to: THREE.Vector3, color: string, size = 0.32, d = 0.34) { const m = new THREE.Mesh(new THREE.SphereGeometry(size, 12, 8), this.mat(color)); m.userData.own = true; const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.setScalar(size * 6); m.add(halo); return this.mesh(m, d, (k) => { m.position.lerpVectors(from, to, k); m.position.y += Math.sin(k * Math.PI) * 0.5; this.emit(m.position, color, 2, { speed: 0.6, life: 0.4, grav: 0 }); }); }
  bubble(p: THREE.Vector3, color: string, r = 1.5) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), this.mat(color, 0.35)); m.userData.own = true; m.position.copy(p); return this.mesh(m, 0.9, (k) => { m.scale.setScalar(k < 0.25 ? k * 4 : 1); m.rotation.y += 0.03; (m.material as THREE.Material).opacity = 0.4 * (1 - k); }); }
  pillar(p: THREE.Vector3, color: string, r = 1, h = 7) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.2, h, 18, 1, true), this.mat(color, 0.6)); m.userData.own = true; m.position.set(p.x, h / 2, p.z); return this.mesh(m, 0.55, (k) => { m.scale.set(1 - k * 0.8, 1, 1 - k * 0.8); (m.material as THREE.Material).opacity = 0.7 * (1 - k); }); }
  /** Vật thể rơi từ trời hoặc trồi từ đất. */
  private async fall(make: () => THREE.Object3D, to: THREE.Vector3, n: number, gap: number, color: string, up = false) { for (let i = 0; i < n; i++) { const o = make(), x = to.x + rnd(0.9), z = to.z + rnd(0.7), r = rnd(0.35); o.rotation.z = up ? r : Math.PI + r; void this.mesh(o, up ? 0.75 : 0.34, (k) => { if (up) o.position.set(x, -1.6 + Math.min(1, k * 4) * 1.6 - Math.max(0, k - 0.75) * 6, z); else o.position.set(x - r * (1 - k) * 5, 6.5 * (1 - k) + 0.7, z); }).then(() => { if (!up) { this.emit(V(x, 0.5, z), color, 14, { speed: 4 }); this.shake = Math.max(this.shake, 0.16); } }); if (up) this.emit(V(x, 0.2, z), color, 8, { speed: 2.5, up: 2 }); await wait(gap * 1000); } }
  private shard(color: string, h: number, w: number) { const m = new THREE.Mesh(new THREE.ConeGeometry(w, h, 5), new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.35, flatShading: true })); m.userData.own = true; m.geometry.translate(0, h / 2, 0); return m; }

  /** Diễn chiêu. Trả về khi tới thời điểm chạm đòn. */
  async cast(id: string, a: THREE.Vector3, b: THREE.Vector3, color: string) {
    const A = a.clone().setY(a.y + 1.3), B = b.clone().setY(b.y + 1.1);
    switch (id) {
      case 'kim1': this.pillar(b, color, 0.7); await this.slash(B, '#FFF3B0', 1.2, 2.1); return;
      case 'kim2': this.slash(B, color, 0.2, 1.8); await this.slash(B, '#FFFFFF', 2.2, 1.8); this.ring(b, color); return;
      case 'kim3': { const g = await gearLib(); this.ring(b, color, 3.4, 1); void this.fall(() => { const s = g.sword_2handed_color.clone(); s.scale.multiplyScalar(1.5); return s; }, b, 9, 0.085, color); await wait(420); return; }
      case 'moc1': await this.bolt(A, B, '#8BE07A', 0.2, 0.26); for (let i = 0; i < 6; i++) this.emit(B, '#9CFF6B', 7, { speed: 3.5, up: 1, life: 0.9, grav: 1 }); return;
      case 'moc2': this.healing(a, '#8BFF9A'); await wait(420); return;
      case 'moc3': this.ring(b, color, 3.6, 0.9); void this.fall(() => this.shard('#3FA34D', 2.3, 0.26), b, 10, 0.05, '#A8FF7A', true); await wait(420); this.healing(a, '#8BFF9A'); return;
      case 'thuy1': for (let i = 0; i < 2; i++) { void this.bolt(A, B, color, 0.22, 0.3); await wait(90); } await wait(230); this.emit(B, '#BFF0FF', 26, { speed: 4 }); return;
      case 'thuy2': case 'tho2': this.ring(a, color); await this.wait2(this.bubble(A.setY(1.2), color, 1.7), 380); return;
      case 'thuy3': this.ring(b, '#BFF0FF', 4, 1); void this.fall(() => this.shard('#9BE7FF', 2.1, 0.34), b, 11, 0.045, '#D8F7FF', true); await wait(430); return;
      case 'hoa1': await this.bolt(A, B, color, 0.42, 0.36); this.emit(B, '#FFC04A', 34, { speed: 5 }); this.ring(b, color); return;
      case 'hoa2': this.pillar(a, color, 1); this.emit(A, '#FFB04A', 40, { speed: 2.5, up: 4, grav: -1, life: 1 }); await wait(320); void this.bolt(A, B, color, 0.24, 0.24); await wait(240); return;
      case 'hoa3': this.ring(b, color, 4.2, 1.3); void this.fall(() => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.48, 0), new THREE.MeshBasicMaterial({ color: '#FFB347' })); m.userData.own = true; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: '#FF5A2E', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.scale.setScalar(3); m.add(s); return m; }, b, 8, 0.1, '#FF7A3D'); await wait(450); return;
      case 'tho1': this.ring(b, color, 3.2); this.shake = 0.3; void this.fall(() => this.shard('#B98556', 1.2, 0.35), b, 6, 0.03, '#E8C27A', true); await wait(200); return;
      case 'tho3': { const it = await items(); void it; this.ring(b, color, 4.4, 1); this.shake = 0.5; void this.fall(() => this.shard('#9A6B42', 2.8, 0.55), b, 11, 0.04, '#FFD28A', true); await wait(430); return; }
      case 'boss1': this.ring(a, '#FF4A55', 3.4, 0.8); this.shake = 0.3; await wait(420); return;
      case 'boss2': this.pillar(b, '#B45CFF', 1.6, 9); this.shake = 0.5; this.emit(B, '#D9A8FF', 50, { speed: 6 }); await wait(160); return;
      case 'mob1': await this.slash(B, '#FF8A8A', 1, 2); return;
      default: await this.slash(B, color, 0.7, 1.4);
    }
  }
  private wait2(_p: Promise<void>, ms: number) { return wait(ms); }
  healing(p: THREE.Vector3, color = '#8BFF9A') { this.ring(p, color, 2, 0.8); for (let i = 0; i < 4; i++) setTimeout(() => this.emit(V(p.x, 0.3, p.z), color, 10, { speed: 0.9, up: 2.6, grav: -0.5, life: 1.1, spread: 0.7 }), i * 110); }
  hit(p: THREE.Vector3, color: string, big = false) { this.emit(p, color, big ? 34 : 16, { speed: big ? 6 : 4 }); if (big) { this.shake = Math.max(this.shake, 0.32); this.ring(p, color, 2.2, 0.35); } }
  update(dt: number) {
    for (let i = 0; i < MAX; i++) { if (this.life[i] <= 0) continue; this.life[i] -= dt; const j = i * 3; if (this.life[i] <= 0) { this.pos[j + 1] = -999; continue; } this.vel[j + 1] -= this.grav[i] * dt; this.pos[j] += this.vel[j] * dt; this.pos[j + 1] += this.vel[j + 1] * dt; this.pos[j + 2] += this.vel[j + 2] * dt; const k = this.life[i] / this.max[i]; this.col[j] = this.base[j] * k; this.col[j + 1] = this.base[j + 1] * k; this.col[j + 2] = this.base[j + 2] * k; }
    this.points.geometry.attributes.position.needsUpdate = true; this.points.geometry.attributes.color.needsUpdate = true; this.shake = Math.max(0, this.shake - dt * 0.9);
    this.live = this.live.filter((l) => { l.t += dt; const k = Math.min(1, l.t / l.d); l.f(k, dt); if (k >= 1) { l.end(); return false; } return true; });
  }
}
export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
