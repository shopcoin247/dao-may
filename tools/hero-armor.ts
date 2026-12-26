// Giáp riêng của 5 Anh Hùng, tự dựng trong dự án. Dựng ở tư thế dang tay của bộ xương KayKit, mỗi khối bám 1 xương.
import * as THREE from 'three';
import { ball, caps, cone, gem, leaf, Model, rock, taper, torus, type V3 } from './modeler.ts';

const BONES = ['hips', 'spine', 'chest', 'head', 'upperarm.l', 'upperarm.r', 'lowerarm.l', 'lowerarm.r', 'upperleg.l', 'upperleg.r', 'lowerleg.l', 'lowerleg.r'];
interface Tone { main: string; dark: string; trim: string; gem: string }
const start = (n: string) => { const m = new Model(n); BONES.forEach((b) => m.bone(b, 'root', [0, 0, 0])); return m; };
const R = Math.PI / 180;

/** Sừng cong, thon dần từ gốc tới ngọn. */
const horn = (pts: V3[], r0: number, r1: number, seg = 14) => {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(c, seg, 1, 8), P = g.attributes.position, v = new THREE.Vector3(), o = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) { c.getPointAt(i / seg, o); const r = r0 + (r1 - r0) * (i / seg); for (let j = 0; j <= 8; j++) { const k = i * 9 + j; v.fromBufferAttribute(P, k).sub(o).multiplyScalar(r).add(o); P.setXYZ(k, v.x, v.y, v.z); } } return g;
};
/** Phần chung: cổ giáp, giáp tay, giáp chân, đai lưng có ngọc. */
function base(m: Model, c: Tone, bulk = 1) {
  m.add('chest', torus(0.2), c.trim, { p: [0, 1.22, 0.01], r: [90, 0, 0], s: [0.3, 0.3, 0.32] });
  m.pair('lowerarm.l', 'lowerarm.r', taper, c.main, { p: [0.57, 1.11, 0], r: [0, 0, 90], s: [0.165 * bulk, 0.25, 0.165 * bulk] });
  m.pair('lowerarm.l', 'lowerarm.r', torus(0.22), c.trim, { p: [0.46, 1.11, 0], r: [0, 90, 0], s: 0.155 * bulk }); m.pair('lowerarm.l', 'lowerarm.r', torus(0.2), c.trim, { p: [0.68, 1.11, 0], r: [0, 90, 0], s: 0.125 * bulk });
  m.pair('lowerarm.l', 'lowerarm.r', gem, c.gem, { p: [0.57, 1.11 + 0.15 * bulk, 0], s: [0.07, 0.04, 0.05], ao: 0 });
  m.pair('lowerleg.l', 'lowerleg.r', caps, c.main, { p: [0.17, 0.2, 0.045], s: [0.13 * bulk, 0.075, 0.12 * bulk] }); m.pair('lowerleg.l', 'lowerleg.r', cone, c.trim, { p: [0.17, 0.32, 0.17], r: [35, 0, 0], s: [0.075, 0.2, 0.06] });
  m.pair('lowerleg.l', 'lowerleg.r', torus(0.22), c.trim, { p: [0.17, 0.12, 0.02], r: [90, 0, 0], s: [0.14 * bulk, 0.14 * bulk, 0.12] });
  m.add('hips', torus(0.22), c.dark, { p: [0, 0.6, 0], r: [90, 0, 0], s: [0.35, 0.33, 0.3] }); m.add('hips', ball, c.trim, { p: [0, 0.6, 0.36], s: [0.13, 0.12, 0.06] }); m.add('hips', gem, c.gem, { p: [0, 0.6, 0.41], s: [0.07, 0.08, 0.05], ao: 0 });
}
/** Tà giáp quanh hông. */
const skirt = (m: Model, col: string, trim: string, n = 7, h = 0.33) => { for (let i = 0; i < n; i++) { const a = ((i / (n - 1)) * 250 - 125) * R; m.add('hips', leaf(0.13, h, 0.04), i % 2 ? col : trim, { p: [Math.sin(a) * 0.37, 0.58, Math.cos(a) * 0.35], r: [168, (a / R), 0], ao: 0.3 }); } };

/** Kim: hiệp sĩ hoàng kim, mũ cánh vàng, ngù đỏ, vai giáp ba lớp. */
function kim() {
  const m = start('giap'), c: Tone = { main: '#EEF2FF', dark: '#8A4B12', trim: '#FFC93A', gem: '#FF4056' }; base(m, c, 1.05); skirt(m, '#E9EEFF', '#FFC93A');
  for (const [i, col] of [[0, '#FFC93A'], [1, '#F4F7FF'], [2, '#FFD65E']] as const) m.pair('chest', 'chest', ball, col, { p: [0.4 + i * 0.035, 1.12 + i * 0.075, 0], r: [0, 0, -24], s: [0.25 - i * 0.03, 0.115, 0.27 - i * 0.035] });
  m.pair('chest', 'chest', cone, '#FFD65E', { p: [0.55, 1.4, 0], r: [0, 0, -30], s: [0.065, 0.26, 0.065] }); m.pair('chest', 'chest', gem, c.gem, { p: [0.47, 1.23, 0.21], s: [0.05, 0.06, 0.04], ao: 0 });
  m.add('chest', leaf(0.17, 0.34, 0.05), '#FFC93A', { p: [0, 0.8, 0.36], r: [-6, 0, 0] }); m.pair('chest', 'chest', leaf(0.1, 0.3, 0.04), '#FFD65E', { p: [0.03, 0.88, 0.36], r: [-4, 14, -52] }); m.add('chest', gem, c.gem, { p: [0, 1.0, 0.42], s: [0.07, 0.09, 0.05], ao: 0 });
  // Ngù lông đỏ chạy dọc đỉnh mũ, cánh vàng hai bên.
  for (let i = 0; i < 9; i++) { const a = (28 - i * 19) * R, y = 1.78 + Math.cos(a) * 0.66, z = Math.sin(a) * 0.64; m.add('head', leaf(0.12, 0.42 - Math.abs(i - 3.5) * 0.025, 0.11), i % 2 ? '#FF4B4B' : '#D9203A', { p: [0, y, z], r: [a / R - 22, 90, 0], ao: 0.3 }); m.add('head', ball, '#FFC93A', { p: [0, y - 0.02, z], s: [0.085, 0.07, 0.11] }); }
  for (let i = 0; i < 4; i++) m.pair('head', 'head', leaf(0.12, 0.72 - i * 0.12, 0.05), i % 2 ? '#FFF3C4' : '#FFC93A', { p: [0.55, 1.72 - i * 0.05, -0.02 - i * 0.05], r: [-26 - i * 21, 12, -20], ao: 0.25 }); m.pair('head', 'head', ball, '#FFC93A', { p: [0.56, 1.72, 0], s: [0.07, 0.14, 0.14] }); m.pair('head', 'head', gem, c.gem, { p: [0.63, 1.72, 0.02], s: [0.04, 0.07, 0.07], ao: 0 });
  return m;
}
/** Mộc: chúa rừng, gạc hươu, vai lá xếp lớp, khiên lá trên lưng. */
function moc() {
  const m = start('giap'), c: Tone = { main: '#7A4C2A', dark: '#4A2C18', trim: '#E8C04A', gem: '#5CFF9A' }; base(m, c); skirt(m, '#3FBF5E', '#1E8A4C', 9, 0.38);
  for (let i = 0; i < 6; i++) m.pair('chest', 'chest', leaf(0.13, 0.44 - (i % 3) * 0.05, 0.05), ['#2FA858', '#5FD66A', '#A6EE6A'][i % 3], { p: [0.27 + (i % 3) * 0.055, 1.17 + (i % 3) * 0.06, i < 3 ? 0.09 : -0.09], r: [i < 3 ? 26 : -26, 0, -82 + (i % 3) * 20] }); m.pair('chest', 'chest', ball, '#E8C04A', { p: [0.3, 1.2, 0], s: [0.11, 0.09, 0.15] }); m.pair('chest', 'chest', gem, c.gem, { p: [0.33, 1.27, 0.09], s: 0.055, ao: 0 });
  m.add('chest', leaf(0.16, 0.36, 0.05), '#E8C04A', { p: [0, 1.16, 0.36], r: [176, 0, 0] }); m.add('chest', gem, c.gem, { p: [0, 0.99, 0.41], s: [0.075, 0.1, 0.05], ao: 0 });
  // Vòng trán và gạc hươu.
  m.add('head', torus(0.09), '#E8C04A', { p: [0, 1.93, 0.02], r: [84, 0, 0], s: [0.555, 0.54, 0.55] }); m.add('head', gem, c.gem, { p: [0, 1.95, 0.59], s: [0.09, 0.13, 0.06], ao: 0 }); for (let i = 0; i < 3; i++) m.pair('head', 'head', leaf(0.09, 0.28, 0.04), i % 2 ? '#A6EE6A' : '#3FBF5E', { p: [0.17 + i * 0.14, 1.96, 0.52 - i * 0.13], r: [-8, 22 + i * 26, -22 - i * 12] });
  const antler = (pts: V3[], r: number) => m.add('head', horn(pts, r, r * 0.3), '#F1DDB0', { ao: 0.35 }); for (const s of [1, -1]) { antler([[0.3 * s, 2.02, 0.05], [0.48 * s, 2.34, 0], [0.58 * s, 2.68, -0.02], [0.5 * s, 3.0, 0.06]], 0.08); antler([[0.46 * s, 2.3, 0], [0.68 * s, 2.42, 0.08], [0.82 * s, 2.64, 0.14]], 0.06); antler([[0.57 * s, 2.6, -0.02], [0.76 * s, 2.76, -0.04], [0.84 * s, 2.96, -0.02]], 0.05); }
  return m;
}
/** Thủy: vương miện băng, vai vỏ sóng, tinh thể mọc sau lưng. */
function thuy() {
  const m = start('giap'), c: Tone = { main: '#DDF1FF', dark: '#1D3F94', trim: '#9FE4FF', gem: '#38C6FF' }; base(m, c); skirt(m, '#2F86E8', '#BFEBFF', 7, 0.4);
  for (let i = 0; i < 3; i++) m.pair('chest', 'chest', ball, ['#1F5FD0', '#4FB4FF', '#D6F4FF'][i], { p: [0.38 + i * 0.02, 1.12 + i * 0.075, 0], r: [0, 0, -20], s: [0.25 - i * 0.04, 0.11, 0.26 - i * 0.04] }); for (let i = 0; i < 4; i++) m.pair('chest', 'chest', gem, i % 2 ? '#7FE0FF' : '#E4FBFF', { p: [0.4 + i * 0.055, 1.38 - i * 0.05, -0.12 + i * 0.08], r: [i * 9 - 14, 0, -18 - i * 14], s: [0.055, 0.2 - i * 0.02, 0.055], ao: 0.1 });
  m.add('chest', ball, '#BFEBFF', { p: [0, 1.0, 0.34], s: [0.15, 0.17, 0.07] }); m.add('chest', gem, c.gem, { p: [0, 1.0, 0.41], s: [0.085, 0.12, 0.05], ao: 0 }); m.pair('chest', 'chest', leaf(0.08, 0.3, 0.04), '#D6F4FF', { p: [0.07, 1.02, 0.35], r: [0, 16, -66] });
  m.add('head', torus(0.1), '#E9F7FF', { p: [0, 1.93, 0], r: [80, 0, 0], s: [0.59, 0.61, 0.6] }); for (let i = 0; i < 9; i++) { const a = (i - 4) * 27 * R, h = 0.4 - Math.abs(i - 4) * 0.055; m.add('head', gem, i % 2 ? '#8CE2FF' : '#E9FBFF', { p: [Math.sin(a) * 0.58, 2.02 + h * 0.5 - (1 - Math.cos(a)) * 0.05, Math.cos(a) * 0.58], r: [Math.cos(a) * 10, 0, -Math.sin(a) * 14], s: [0.075, h, 0.075], ao: 0.12 }); } m.add('head', gem, c.gem, { p: [0, 1.95, 0.66], s: [0.1, 0.13, 0.06], ao: 0 });
  for (const [x, h, z] of [[0, 0.52, 0], [0.2, 0.42, 14], [0.36, 0.3, 30]] as const) for (const s of x ? [1, -1] : [1]) m.add('chest', gem, x === 0.2 ? '#7FE0FF' : '#CDF5FF', { p: [x * s, 1.12 + h * 0.4, -0.4], r: [-22, 0, -z * s], s: [0.08, h, 0.07], ao: 0.15 });
  return m;
}
/** Hỏa: hỏa vương, sừng rồng, bờm lửa, đôi cánh lửa sau lưng. */
function hoa() {
  const m = start('giap'), c: Tone = { main: '#5A1530', dark: '#2E0B1E', trim: '#FFB52E', gem: '#FFE45C' }, F = ['#FF3B2A', '#FF7A22', '#FFC83A']; base(m, c); skirt(m, '#D92B2B', '#FFB52E', 7, 0.42);
  m.pair('chest', 'chest', ball, '#5A1530', { p: [0.39, 1.14, 0], r: [0, 0, -20], s: [0.25, 0.14, 0.26] }); m.pair('chest', 'chest', torus(0.13), '#FFB52E', { p: [0.4, 1.12, 0], r: [90, 0, 0], s: [0.25, 0.26, 0.22] }); for (let i = 0; i < 5; i++) m.pair('chest', 'chest', leaf(0.1, 0.42 - Math.abs(i - 2) * 0.06, 0.06), F[i % 3], { p: [0.42, 1.18, -0.17 + i * 0.085], r: [(i - 2) * 13, 0, -34 - (i % 2) * 14], ao: 0.05 });
  m.add('chest', leaf(0.16, 0.36, 0.05), '#FFB52E', { p: [0, 0.82, 0.37] }); m.add('chest', leaf(0.1, 0.25, 0.06), '#FF4A2A', { p: [0, 0.86, 0.4] }); m.add('chest', gem, c.gem, { p: [0, 0.96, 0.44], s: [0.05, 0.07, 0.04], ao: 0 });
  // Vương miện sừng và bờm lửa.
  m.add('head', torus(0.12), '#FFB52E', { p: [0, 1.9, 0.02], r: [82, 0, 0], s: [0.555, 0.55, 0.55] }); m.add('head', gem, '#FF3B2A', { p: [0, 1.95, 0.61], s: [0.09, 0.14, 0.06], ao: 0 }); for (const s of [1, -1]) { m.add('head', horn([[0.4 * s, 1.98, 0.16], [0.72 * s, 2.08, 0.1], [0.94 * s, 2.36, 0.04], [0.9 * s, 2.72, 0.08], [0.7 * s, 3.02, 0.2]], 0.16, 0.012, 16), '#3A1426', { ao: 0.1 }); for (const [x, y, z, k] of [[0.6, 2.02, 0.12, 0.155], [0.84, 2.2, 0.07, 0.13], [0.95, 2.46, 0.04, 0.1]] as const) m.add('head', torus(0.22), '#FFB52E', { p: [x * s, y, z], r: [90 - (y - 2) * 40, 0, (62 - (y - 2) * 120) * s], s: k }); }
  for (let i = 0; i < 7; i++) { const a = (34 - i * 23) * R; m.add('head', leaf(0.17, 0.56 - Math.abs(i - 2.5) * 0.045, 0.12), F[i % 3], { p: [0, 1.68 + Math.cos(a) * 0.48, Math.sin(a) * 0.46], r: [a / R - 16, 90, 0], ao: 0.05 }); if (i < 6) m.pair('head', 'head', leaf(0.13, 0.42, 0.08), F[(i + 1) % 3], { p: [0.2, 1.68 + Math.cos(a) * 0.42, Math.sin(a) * 0.44], r: [a / R - 22, 90, 0], ao: 0.05 }); }
  for (let i = 0; i < 5; i++) m.pair('chest', 'chest', leaf(0.13, 0.98 - i * 0.13, 0.05), F[i % 3], { p: [0.13, 1.12 - i * 0.045, -0.4], r: [-14, 14, -34 - i * 19], ao: 0.05 });
  return m;
}
/** Thổ: chiến binh núi, vai đá mọc tinh thể, sừng lớn, tay đá. */
function tho() {
  const m = start('giap'), c: Tone = { main: '#8E6A4A', dark: '#4A2F1E', trim: '#F0A93A', gem: '#FFC24A' }, A = rock(3), B = rock(8); base(m, c, 1.28); skirt(m, '#7A4A28', '#C98A3A', 7, 0.34);
  m.pair('chest', 'chest', A, '#9A7A5C', { p: [0.46, 1.2, 0], r: [10, 20, -18], s: [0.31, 0.23, 0.31] }); m.pair('chest', 'chest', B, '#7A5C44', { p: [0.56, 1.06, 0.04], r: [0, 60, -10], s: [0.22, 0.17, 0.27] }); for (let i = 0; i < 3; i++) m.pair('chest', 'chest', gem, i % 2 ? '#FFE08A' : '#FFB03A', { p: [0.42 + i * 0.1, 1.42 - i * 0.05, -0.12 + i * 0.11], r: [i * 12 - 12, 0, -12 - i * 20], s: [0.075, 0.23 - i * 0.03, 0.075], ao: 0.1 });
  m.add('chest', B, '#8E6A4A', { p: [0, 1.0, 0.3], s: [0.24, 0.21, 0.11] }); m.add('chest', gem, '#FFB03A', { p: [0, 1.0, 0.42], s: [0.09, 0.12, 0.05], ao: 0 }); m.pair('lowerarm.l', 'lowerarm.r', A, '#8E6A4A', { p: [0.6, 1.17, 0], s: [0.17, 0.13, 0.19] }); m.pair('lowerarm.l', 'lowerarm.r', cone, '#F0A93A', { p: [0.56, 1.33, 0], s: [0.055, 0.2, 0.055] });
  for (const s of [1, -1]) { m.add('head', horn([[0.4 * s, 1.96, 0.12], [0.78 * s, 2.02, 0.14], [1.04 * s, 2.24, 0.26], [1.06 * s, 2.54, 0.46], [0.9 * s, 2.78, 0.62]], 0.19, 0.015, 16), '#F3E6C8', { ao: 0.1 }); m.add('head', torus(0.25), '#F0A93A', { p: [0.52 * s, 1.99, 0.13], r: [0, 90, 8 * s], s: 0.2 }); }
  return m;
}
export const ARMOR: Record<string, () => Model> = { kim, moc, thuy, hoa, tho };
