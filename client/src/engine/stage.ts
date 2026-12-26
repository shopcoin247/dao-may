// Sân khấu 3D: 1 renderer cho cả game, đổi cảnh theo màn hình, dừng vẽ khi ẩn tab.
import * as THREE from 'three';
import { quality } from './quality.ts';

export abstract class View {
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(42, 0.5, 0.1, 700); dead = false; private tickers: ((dt: number, t: number) => void)[] = [];
  /** Tải tài nguyên và dựng cảnh. */
  abstract build(): Promise<void>;
  onFrame(f: (dt: number, t: number) => void) { this.tickers.push(f); }
  frame(dt: number, t: number) { for (const f of this.tickers) f(dt, t); }
  tap(_ray: THREE.Raycaster, _x: number, _y: number) {} drag(_dx: number, _dy: number) {} pinch(_k: number) {} twist(_a: number) {} resize(_w: number, _h: number) {}
  dispose() { this.dead = true; this.scene.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); if (o.userData.own) { const m = o as THREE.Mesh; m.geometry?.dispose(); (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => { (x as THREE.MeshBasicMaterial)?.map?.dispose(); x?.dispose(); }); } }); }
}

class Stage {
  renderer!: THREE.WebGLRenderer; view: View | null = null; private last = 0; private time = 0; private ratio = 1; private slow = 0; private fast = 0; fps = 60; private token = 0; lost = false;
  init(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: quality.level !== 'low', powerPreference: 'high-performance', stencil: false });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace; this.renderer.toneMapping = THREE.NoToneMapping; this.renderer.shadowMap.enabled = quality.shadow; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.ratio = Math.min(devicePixelRatio || 1, quality.ratio); const fit = () => this.fit(); addEventListener('resize', fit); fit(); this.input(canvas);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; });
    this.renderer.setAnimationLoop((t) => this.loop(t));
  }
  private fit() { const el = this.renderer.domElement.parentElement!, w = el.clientWidth, h = el.clientHeight; this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h, false); if (this.view) { this.view.camera.aspect = w / h; this.view.camera.updateProjectionMatrix(); this.view.resize(w, h); } }
  async show(v: View) {
    const my = ++this.token; await v.build(); if (my !== this.token) { v.dispose(); return false; }
    this.view?.dispose(); this.view = v; this.fit(); return true;
  }
  private loop(ms: number) {
    const raw = (ms - this.last) / 1000; this.last = ms; if (document.hidden || this.lost || !this.view) return; const dt = Math.min(raw, 0.1); this.time += dt; this.fps += (1 / Math.max(raw, 0.001) - this.fps) * 0.05;
    this.view.frame(dt, this.time); this.renderer.render(this.view.scene, this.view.camera);
    // Tự giữ mượt: dưới 28 hình/giây kéo dài thì giảm độ phân giải, trên 55 lâu thì tăng lại.
    if (this.fps < 28) { if ((this.slow += dt) > 2 && this.ratio > 0.7) { this.ratio = Math.max(0.7, this.ratio * 0.85); this.slow = 0; this.fit(); } } else this.slow = 0;
    if (this.fps > 55 && this.ratio < Math.min(devicePixelRatio || 1, quality.ratio)) { if ((this.fast += dt) > 12) { this.ratio = Math.min(quality.ratio, devicePixelRatio || 1, this.ratio * 1.12); this.fast = 0; this.fit(); } } else this.fast = 0;
  }
  private input(c: HTMLCanvasElement) {
    let px = 0, py = 0, moved = 0, id = -1, gap = 0, ang = 0; const pts = new Map<number, [number, number]>(), dist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }, angle = () => { const [a, b] = [...pts.values()]; return Math.atan2(b[1] - a[1], b[0] - a[0]); }; c.parentElement!.addEventListener('contextmenu', (e) => { const t = e.target as HTMLElement; if (t === c || t.closest('.padzone')) e.preventDefault(); });
    // Một ngón (hoặc chuột) kéo: xoay góc nhìn. Hai ngón: chụm để thu phóng, vặn để xoay. Lăn chuột: thu phóng.
    c.parentElement!.addEventListener('wheel', (e) => { const t = e.target as HTMLElement; if (t === c || t.closest('.padzone')) this.view?.pinch(e.deltaY > 0 ? 1.1 : 0.91); }, { passive: true });
    c.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { gap = dist(); ang = angle(); moved = 99; c.setPointerCapture(e.pointerId); } if (id !== -1) return; id = e.pointerId; px = e.clientX; py = e.clientY; moved = 0; c.setPointerCapture(id); });
    c.addEventListener('pointermove', (e) => { if (pts.has(e.pointerId)) pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const d = dist(); if (gap > 0 && d > 0) this.view?.pinch(gap / d); gap = d; const a = angle(), da = ((a - ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI; ang = a; this.view?.twist(da); return; } if (e.pointerId !== id) return; const dx = e.clientX - px, dy = e.clientY - py; moved += Math.abs(dx) + Math.abs(dy); px = e.clientX; py = e.clientY; if (moved > 8) this.view?.drag(dx, dy); });
    const up = (e: PointerEvent) => { pts.delete(e.pointerId); if (e.pointerId !== id) return; id = -1; if (moved <= 8 && e.type === 'pointerup' && e.button === 0) this.tapAt(e.clientX, e.clientY); };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  }
  tapAt(x: number, y: number) { if (!this.view) return; const r = this.renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), this.view.camera); this.view.tap(ray, x, y); }
  /** Vị trí màn hình (px trong khung game) của một điểm 3D. */
  project(v: THREE.Vector3) { const p = v.clone().project(this.view!.camera), e = this.renderer.domElement; return { x: (p.x * 0.5 + 0.5) * e.clientWidth, y: (-p.y * 0.5 + 0.5) * e.clientHeight, ok: p.z < 1 }; }
}
export const stage = new Stage();
