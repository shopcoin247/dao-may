// Khối dựng thế giới: bầu trời, ánh sáng, biển mây, đảo bay, bóng tròn, chữ tên. Mọi cảnh dùng chung để đồng nhất.
import * as THREE from 'three';
import { quality } from './quality.ts';
import { scatter, type Lib } from './assets.ts';

export interface Mood { top: string; mid: string; low: string; sun: string; sky: string; ground: string; sunI: number; hemiI: number }
export const MOODS: Record<string, Mood> = {
  day: { top: '#3E9BF0', mid: '#9ADBFF', low: '#FFF1DC', sun: '#FFF2D0', sky: '#DDF1FF', ground: '#C9B6E8', sunI: 2.3, hemiI: 1.75 },
  dawn: { top: '#6C6BE0', mid: '#F2A7C8', low: '#FFE6BE', sun: '#FFE0B0', sky: '#FFE3EE', ground: '#A99BE0', sunI: 2.2, hemiI: 1.6 },
  crystal: { top: '#3B3BB0', mid: '#8F7BF0', low: '#BDF2FF', sun: '#E8E0FF', sky: '#CFE0FF', ground: '#7C6BD8', sunI: 1.9, hemiI: 1.7 },
  ember: { top: '#4A1F52', mid: '#D9563F', low: '#FFC98A', sun: '#FFD0A0', sky: '#FFC9B0', ground: '#7A3E6B', sunI: 2.1, hemiI: 1.5 },
  night: { top: '#141A4A', mid: '#3E4AA0', low: '#A9B8F5', sun: '#CFDCFF', sky: '#B8C6FF', ground: '#5A5AA8', sunI: 1.7, hemiI: 1.6 },
  forest: { top: '#2B8FB8', mid: '#9BE3C8', low: '#F6FFD8', sun: '#FFF6C8', sky: '#E3FFE8', ground: '#8FC0A0', sunI: 2.2, hemiI: 1.7 }
};
export function sky(scene: THREE.Scene, mood: Mood, opt: { shadowR?: number } = {}) {
  const geo = new THREE.SphereGeometry(320, 24, 16), P = geo.attributes.position, col = new Float32Array(P.count * 3), a = new THREE.Color(mood.top), b = new THREE.Color(mood.mid), c = new THREE.Color(mood.low), t = new THREE.Color();
  for (let i = 0; i < P.count; i++) { const h = P.getY(i) / 320; if (h > 0.05) t.lerpColors(b, a, Math.min(1, (h - 0.05) / 0.6)); else t.lerpColors(c, b, THREE.MathUtils.clamp((h + 0.28) / 0.33, 0, 1)); t.toArray(col, i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false })); m.userData.own = true; m.renderOrder = -10; scene.add(m);
  scene.fog = new THREE.Fog(new THREE.Color(mood.mid).lerp(new THREE.Color(mood.low), 0.5), 70, 260); scene.add(new THREE.HemisphereLight(mood.sky, mood.ground, mood.hemiI));
  const sun = new THREE.DirectionalLight(mood.sun, mood.sunI); sun.position.set(9, 18, 11); if (quality.shadow) { sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); const r = opt.shadowR ?? 14; Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 60 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; } scene.add(sun, sun.target); return sun;
}

const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export const noise = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return hash(i, j) * (1 - u) * (1 - v) + hash(i + 1, j) * u * (1 - v) + hash(i, j + 1) * (1 - u) * v + hash(i + 1, j + 1) * u * v; };
export type Paint = (x: number, z: number, c: THREE.Color) => void;

/** Đảo bay: mặt cỏ có mép lượn, sườn đá thon xuống dưới. 1 mesh, tô màu theo đỉnh. */
export function island(r: number, o: { seed?: number; grass?: string; grass2?: string; rock?: string; rock2?: string; paint?: Paint; depth?: number } = {}) {
  const seed = o.seed ?? 1, low = quality.level === 'low', rings = Math.min(low ? 48 : 84, Math.max(10, Math.round(r * 1.7))), segs = Math.min(low || r < 20 ? 96 : 168, Math.max(28, Math.round(r * 5))), pos: number[] = [], col: number[] = [], idx: number[] = [], c = new THREE.Color(), g1 = new THREE.Color(o.grass ?? '#8EDB6A'), g2 = new THREE.Color(o.grass2 ?? '#5FC46B'), k1 = new THREE.Color(o.rock ?? '#C9A98F'), k2 = new THREE.Color(o.rock2 ?? '#7C6AA8');
  const edge = (a: number) => 1 + 0.05 * Math.sin(a * 3 + seed) + 0.035 * Math.sin(a * 7 + seed * 2.3);
  for (let i = 0; i <= rings; i++) for (let j = 0; j < segs; j++) { const f = i / rings, a = (j / segs) * Math.PI * 2, d = f * r * edge(a) * 1.04, x = Math.cos(a) * d, z = Math.sin(a) * d; pos.push(x, f > 0.97 ? -0.12 : 0, z); c.lerpColors(g1, g2, noise(x * 0.35 + seed, z * 0.35) * 0.9); if (f > 0.93) c.lerp(g2, 0.55); else o.paint?.(x, z, c); col.push(c.r, c.g, c.b); }
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) { const a = i * segs + j, b = i * segs + ((j + 1) % segs), d = a + segs, e = b + segs; idx.push(a, b, d, b, e, d); }
  const prof: [number, number][] = [[1.04, -0.12], [1.055, -0.45], [0.96, -0.8], [0.9, -1.6], [0.74, -2.7], [0.52, -4], [0.3, -5.4], [0.06, -6.6]], depth = (o.depth ?? 1) * Math.min(1.5, r / 9 + 0.25), base = pos.length / 3;
  prof.forEach(([k, y], i) => { for (let j = 0; j < segs; j++) { const a = (j / segs) * Math.PI * 2, n = i > 1 ? 1 + (noise(Math.cos(a) * 3.4 + seed + i, Math.sin(a) * 3.4 + i) - 0.5) * 0.4 : 1, d = r * edge(a) * k * n; pos.push(Math.cos(a) * d, y * (i > 1 ? depth : 1), Math.sin(a) * d); if (i < 2) c.copy(g2).multiplyScalar(i ? 0.78 : 1); else c.lerpColors(k1, k2, (i - 2) / 5).multiplyScalar(0.86 + noise(a * 5, i * 2) * 0.3); col.push(c.r, c.g, c.b); } });
  for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < segs; j++) { const a = base + i * segs + j, b = base + i * segs + ((j + 1) % segs), d = a + segs, e = b + segs; idx.push(a, b, d, b, e, d); }
  let g: THREE.BufferGeometry = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); m.receiveShadow = true; m.userData.own = true; m.name = 'ground'; return m;
}
/** Tô đường đi (đoạn thẳng) và vùng tròn lên mặt đảo. */
export const paths = (list: { a: [number, number]; b: [number, number]; w: number; c?: string }[], discs: { x: number; z: number; r: number; c: string }[] = []): Paint => {
  const cs = list.map((l) => new THREE.Color(l.c ?? '#F2DDB0')), ds = discs.map((d) => new THREE.Color(d.c));
  return (x, z, c) => { discs.forEach((d, i) => { const q = Math.hypot(x - d.x, z - d.z); if (q < d.r) c.lerp(ds[i], Math.min(1, (d.r - q) * 1.8 + 0.25)); }); list.forEach((l, i) => { const dx = l.b[0] - l.a[0], dz = l.b[1] - l.a[1], t = THREE.MathUtils.clamp(((x - l.a[0]) * dx + (z - l.a[1]) * dz) / (dx * dx + dz * dz), 0, 1), d = Math.hypot(x - l.a[0] - dx * t, z - l.a[1] - dz * t) + (noise(x, z) - 0.5) * 0.35; if (d < l.w) c.lerp(cs[i], Math.min(1, (l.w - d) * 2.2 + 0.2)); }); };
};
/** Biển mây trôi quanh đảo. */
export function cloudSea(lib: Lib, r: number, y = -7, seed = 3, size = 1) {
  const n = quality.clouds, list = Array.from({ length: n }, (_, i) => { const a = i * 2.399 + seed, d = r * (0.9 + (i % 5) * 0.42); return { x: Math.cos(a) * d, y: y + (hash(i, seed) - 0.5) * 5, z: Math.sin(a) * d, s: (2.6 + hash(i, 7) * 4) * size, r: a }; }), g = new THREE.Group(), white = new THREE.MeshLambertMaterial({ color: '#FFFFFF', emissive: '#8FA8E0', emissiveIntensity: 0.32 });
  for (const [k, part] of [['cloud_big', list.filter((_, i) => i % 2)], ['cloud_small', list.filter((_, i) => !(i % 2))]] as const) { const m = scatter(lib, k, part); m.material = white; m.castShadow = false; m.receiveShadow = false; g.add(m); } return g;
}
let blobTex: THREE.Texture | null = null;
function radial(stops: [number, string][]) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32); stops.forEach(([o, s]) => g.addColorStop(o, s)); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
/** Bóng tròn rẻ tiền dưới chân nhân vật. */
export function blob(r: number) { blobTex ??= radial([[0, 'rgba(40,25,80,.5)'], [0.55, 'rgba(40,25,80,.28)'], [1, 'rgba(40,25,80,0)']]); const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.03; m.renderOrder = 1; return m; }
let glowTex: THREE.Texture | null = null; export const glow = () => (glowTex ??= radial([[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,255,255,.65)'], [1, 'rgba(255,255,255,0)']]));

/** Bảng tên trên đầu, vẽ bằng canvas. */
export function label(text: string, sub = '', color = '#FFFFFF') {
  const c = document.createElement('canvas'), x = c.getContext('2d')!, W = 320, H = 84; c.width = W; c.height = H; x.textAlign = 'center'; x.lineJoin = 'round'; x.strokeStyle = 'rgba(43,33,64,.85)'; x.lineWidth = 8;
  x.font = "700 34px 'Baloo 2 Variable', sans-serif"; x.strokeText(text, W / 2, 38, W - 12); x.fillStyle = color; x.fillText(text, W / 2, 38, W - 12); if (sub) { x.font = "700 24px 'Nunito Variable', sans-serif"; x.lineWidth = 6; x.strokeText(sub, W / 2, 70); x.fillStyle = '#FFE9A8'; x.fillText(sub, W / 2, 70); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.scale.set(2.3, 0.6, 1); s.userData.own = true; s.renderOrder = 5; return s;
}
