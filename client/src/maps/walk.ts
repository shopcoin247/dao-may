// Cảnh có thể đi lại: đi bằng cần gạt, bàn phím hoặc chạm; camera theo sau, thu phóng được; gợi ý việc khi lại gần.
import * as THREE from 'three';
import { View } from '../engine/stage.ts';
import type { HeroActor, PetActor } from '../characters/actor.ts';

export const WALK_SPEED = 8;
/** Một việc làm được khi đứng trong tầm r quanh điểm (x, z). h là độ cao mũi tên chỉ. */
export interface Hint { id: string; x: number; z: number; r: number; h: number; text: string; icon: string }
export abstract class WalkView extends View {
  stick = { x: 0, y: 0 }; near: Hint | null = null; hero: HeroActor | null = null; pet: PetActor | null = null;
  protected hints: Hint[] = []; protected walls: { x: number; z: number; r: number }[] = []; protected target: THREE.Vector3 | null = null; protected radius = 20; protected sun: THREE.DirectionalLight | null = null;
  protected camH = 17; protected camD = 20; protected lookY = 1.2; protected lead = 0; protected yaw = 0; protected spin = 0; private zoomTo = 1; private zoom = 1; private cx = NaN; private cz = 0; private tick = 0; private arrow: THREE.Mesh | null = null;
  pinch(k: number) { this.zoomTo = THREE.MathUtils.clamp(this.zoomTo * k, 0.45, 1.5); }
  resize(w: number, h: number) { this.camera.fov = w / h < 0.62 ? 52 : 44; this.camera.updateProjectionMatrix(); }
  walkTo(x: number, z: number) { if (Math.hypot(x, z) < this.radius) this.target = new THREE.Vector3(x, 0, z); }
  /** Tiến một bước. Trả về true khi đang đi. */
  protected walk(dt: number, t: number) {
    const h = this.hero; if (!h) return false; const pos = h.root.position; let vx = this.stick.x, vz = this.stick.y;
    if (vx || vz) { this.target = null; const c = Math.cos(this.yaw), s = Math.sin(this.yaw); [vx, vz] = [vx * c + vz * s, vz * c - vx * s]; } else if (this.target) { const dx = this.target.x - pos.x, dz = this.target.z - pos.z, d = Math.hypot(dx, dz); if (d < 0.25) this.target = null; else { vx = dx / d; vz = dz / d; } }
    const n = Math.hypot(vx, vz), mag = Math.min(1, n), moving = mag > 0.12;
    if (moving) {
      const v = (mag * WALK_SPEED * dt) / n; let x = pos.x + vx * v, z = pos.z + vz * v; for (const w of this.walls) { const dx = x - w.x, dz = z - w.z, d = Math.hypot(dx, dz), r = w.r + 0.4; if (d < r && d > 0.001) { x = w.x + (dx / d) * r; z = w.z + (dz / d) * r; } }
      const q = Math.hypot(x, z); if (q > this.radius) { x *= this.radius / q; z *= this.radius / q; } if (Math.hypot(x - pos.x, z - pos.z) < dt * WALK_SPEED * 0.12) this.target = null; pos.x = x; pos.z = z; h.face(pos.x + vx, pos.z + vz, Math.min(1, dt * 14)); h.play('run');
    } else if (h.base === 'run') h.play('idle');
    h.update(dt, t); follow(this.pet, pos, h.root.rotation.y, dt, t); return moving;
  }
  /** Camera theo sau nhân vật, bóng đổ đi theo. */
  protected cam(dt: number) {
    const p = this.hero?.root.position, tx = p?.x ?? 0, tz = p?.z ?? 0, k = Math.min(1, dt * 6); if (Number.isNaN(this.cx)) { this.cx = tx; this.cz = tz; } this.cx += (tx - this.cx) * k; this.cz += (tz - this.cz) * k; this.zoom += (this.zoomTo - this.zoom) * k; this.yaw += (this.spin - this.yaw) * k;
    const d = this.camD * this.zoom, z = this.cz - this.lead; this.camera.position.set(this.cx + Math.sin(this.yaw) * d, this.camH * this.zoom, z + Math.cos(this.yaw) * d); this.camera.lookAt(this.cx, this.lookY, z);
    if (this.sun) { this.sun.position.set(this.cx + 9, 18, this.cz + 11); this.sun.target.position.set(this.cx, 0, this.cz); }
  }
  protected extra(): Hint[] { return []; }
  /** Tìm việc gần nhất và đặt mũi tên lên trên. */
  protected sense(dt: number, t: number) {
    if ((this.tick += dt) > 0.12) { this.tick = 0; const p = this.hero?.root.position; let best: Hint | null = null, bd = 0; if (p) for (const h of [...this.hints, ...this.extra()]) { const d = Math.hypot(h.x - p.x, h.z - p.z) - h.r; if (d < bd) { bd = d; best = h; } } this.near = best; }
    if (!this.arrow) { this.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.8, 5), new THREE.MeshBasicMaterial({ color: '#FFC02E' })); this.arrow.rotation.x = Math.PI; this.arrow.userData.own = true; this.scene.add(this.arrow); }
    this.arrow.visible = !!this.near; if (this.near) { this.arrow.position.set(this.near.x, this.near.h + 0.6 + Math.sin(t * 5) * 0.22, this.near.z); this.arrow.rotation.y = t * 2; }
  }
}
/** Pet chạy theo sau chủ. */
export function follow(p: PetActor | null, pos: THREE.Vector3, rot: number, dt: number, t: number) { if (!p) return; const tx = pos.x - Math.sin(rot) * 1 + Math.cos(rot) * 0.95, tz = pos.z - Math.cos(rot) * 1 - Math.sin(rot) * 0.95, c = p.root.position, d = Math.hypot(tx - c.x, tz - c.z); if (d > 9) c.set(tx, 0, tz); else if (d > 0.35) { const v = Math.min(d, dt * Math.min(12, 2 + d * 3.6)); p.face(tx, tz, Math.min(1, dt * 10)); c.x += ((tx - c.x) / d) * v; c.z += ((tz - c.z) / d) * v; p.play('walk'); } else p.play('idle'); p.update(dt, t); }
