import test from 'node:test';
import assert from 'node:assert/strict';
import { BEATS, ELS, PETS, SLOT_IDS, type El } from '../shared/catalog.ts';
import { DEFAULTS as B, heroExpNeed, heroStats, huntWindow, power, weekKey, dayKey } from '../shared/balance.ts';
import { aiPick, canUse, elementMult, floorFighter, heroFighter, newBattle, resolveRound } from '../shared/battle.ts';

const gear = (r: number, s: number) => SLOT_IDS.map((slot) => ({ slot, rarity: r, star: s }));
const hero = (el: El, level: number, g = gear(1, 0), pet: string | null = 'mao', pl = 1) => { const p = pet ? { species: pet, level: pl } : null; return heroFighter(B, { name: el, el, level, stats: heroStats(B, el, level, g, p), skillLv: [1, 1, 1], pet: p }); };
const fight = (seed: number, a: ReturnType<typeof hero>, b: ReturnType<typeof hero>) => { const s = newBattle(seed, structuredClone(a), structuredClone(b), B); while (!s.over) resolveRound(B, s, aiPick(B, s, 0), s.intent ?? 'attack'); return s; };
const rate = (n: number, a: () => ReturnType<typeof hero>, b: () => ReturnType<typeof hero>) => { let w = 0; for (let i = 0; i < n; i++) if (fight(i * 7919 + 3, a(), b()).winner === 0) w++; return w / n; };

test('ngũ hành khép kín và nhân đúng hệ số', () => { for (const e of ELS) { let x = e; for (let i = 0; i < 5; i++) x = BEATS[x]; assert.equal(x, e); assert.equal(elementMult(B, e, BEATS[e]), B.battle.elementAdv); assert.equal(elementMult(B, BEATS[e], e), B.battle.elementDis); assert.equal(elementMult(B, e, e), 1); } });
test('cùng hạt giống cho cùng kết quả', () => { const a = fight(42, hero('kim', 20), hero('hoa', 20)), b = fight(42, hero('kim', 20), hero('hoa', 20)); assert.deepEqual(a, b); });
test('không dùng được chiêu chưa mở, thiếu năng lượng hoặc đang hồi', () => { const f = hero('kim', 1); assert.equal(canUse(f, 0), true); assert.equal(canUse(f, 2), false); f.energy = 1; assert.equal(canUse(f, 0), false); f.energy = 6; f.cds[0] = 1; assert.equal(canUse(f, 0), false); });
test('Thủ giảm sát thương thật', () => { let g = 0, n = 0; for (let i = 0; i < 200; i++) for (const act of ['guard', 'attack'] as const) { const s = newBattle(i, hero('moc', 20), hero('hoa', 20), B); const ev = resolveRound(B, s, act, 'attack'), d = ev.filter((e) => e.t === 'dmg' && e.s === 0 && e.src === 'hero').reduce((x, e) => x + (e as { n: number }).n, 0); act === 'guard' ? (g += d) : (n += d); } assert.ok(g < n * 0.5, `${g} so với ${n}`); });
test('trận luôn kết thúc, máu không âm', () => { for (const a of ELS) for (const b of ELS) for (let i = 0; i < 20; i++) { const s = fight(i, hero(a, 50, gear(3, 2)), hero(b, 50, gear(3, 2))); assert.ok(s.over && s.winner !== null && s.f.every((f) => f.hp >= 0 && f.hp <= f.stats.hp)); } });
test('cân bằng 5 anh hùng: không ai thắng dưới 35% hay trên 65% khi gặp cả bảng', () => {
  const out: Record<string, number> = {}; for (const a of ELS) { let w = 0; for (const b of ELS) if (b !== a) w += rate(120, () => hero(a, 40, gear(3, 1)), () => hero(b, 40, gear(3, 1))); out[a] = +(w / 4).toFixed(2); }
  console.log('  tỉ lệ thắng', out); for (const v of Object.values(out)) assert.ok(v > 0.35 && v < 0.65, JSON.stringify(out));
});
test('khắc hệ có lợi rõ nhưng không quyết định tất cả', () => { for (const a of ELS) { const r = rate(150, () => hero(a, 40, gear(3, 1)), () => hero(BEATS[a], 40, gear(3, 1))); console.log(`  ${a} khắc ${BEATS[a]}: ${r.toFixed(2)}`); assert.ok(r > 0.55 && r < 0.93, `${a} ${r}`); } });
test('độ khó tháp: đường cong cấp cần thiết tăng đều tới tầng 100', () => {
  const need: Record<number, number> = {};
  for (const f of [1, 5, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]) { let lv = 1; for (; lv <= 100; lv++) { const r = Math.min(5, 1 + Math.floor(lv / 22)), s = Math.min(5, Math.floor((lv % 22) / 4)); let w = 0; for (const el of ELS) w += rate(12, () => hero(el, lv, lv < 4 ? [{ slot: 'kiem', rarity: 1, star: 0 }] : gear(r, s), 'mao', Math.min(60, 1 + Math.floor(lv / 2))), () => floorFighter(B, f)); if (w / 5 >= 0.6) break; } need[f] = lv; }
  console.log('  cấp cần để thắng 60%', need); assert.equal(need[1], 1); assert.ok(need[10] <= 14); assert.ok(need[100] >= 80 && need[100] <= 100, `tầng 100 cần cấp ${need[100]}`); const v = Object.values(need); for (let i = 1; i < v.length; i++) assert.ok(v[i] >= v[i - 1]);
});
test('khung săn 4, 12, 22 giờ Việt Nam', () => { const at = (s: string) => Date.parse(`${s}+07:00`); assert.equal(huntWindow(B, at('2026-12-26T12:05:00')).open, true); const n = huntWindow(B, at('2026-12-26T12:20:00')); assert.equal(n.open, false); assert.equal(n.start, at('2026-12-26T22:00:00')); assert.equal(huntWindow(B, at('2026-12-26T23:50:00')).start, at('2026-12-27T04:00:00')); });
test('ngày và tuần tính theo giờ Việt Nam', () => { assert.equal(dayKey(Date.parse('2026-12-26T18:00:00Z')), '2026-12-27'); assert.equal(weekKey(Date.parse('2026-12-27T10:00:00Z')), '2026-12-21'); });
test('danh mục đủ 12 con giáp và 4 thần thú', () => { assert.equal(PETS.filter((p) => p.kind === 'giap').length, 12); assert.equal(PETS.filter((p) => p.kind === 'than').length, 4); assert.ok(heroExpNeed(B, 99) > heroExpNeed(B, 1)); assert.ok(power(heroStats(B, 'kim', 100, gear(5, 5), { species: 'thin', level: 60 })) > 5000); });
