// Dò chỉ số gốc để 5 anh hùng cân nhau: chỉnh công và máu theo tỉ lệ thắng, in ra số gợi ý. Chạy: node tools/tune-heroes.ts
import { BEATS, ELS, HEROES, SLOT_IDS, type El } from '../shared/catalog.ts';
import { DEFAULTS as B, heroStats } from '../shared/balance.ts';
import { aiPick, heroFighter, newBattle, resolveRound } from '../shared/battle.ts';
const LV = [15, 40, 80], N = 60;
const mk = (el: El, lv: number) => { const r = Math.min(5, 1 + Math.floor(lv / 22)), g = SLOT_IDS.map((slot) => ({ slot, rarity: r, star: 1 })), p = { species: 'mao', level: Math.max(1, Math.floor(lv / 2)) }; return heroFighter(B, { name: el, el, level: lv, stats: heroStats(B, el, lv, g, p), pet: p }); };
const wr = (a: El, b: El) => { let w = 0; for (const lv of LV) for (let i = 0; i < N; i++) { const s = newBattle(i * 7919 + lv, mk(a, lv), mk(b, lv), B); while (!s.over) resolveRound(B, s, aiPick(B, s, 0), aiPick(B, s, 1)); if (s.winner === 0) w++; } return w / (N * LV.length); };
for (let it = 0; it < 14; it++) {
  const m = Object.fromEntries(ELS.map((a) => [a, Object.fromEntries(ELS.filter((b) => b !== a).map((b) => [b, wr(a, b)]))])), avg = Object.fromEntries(ELS.map((a) => [a, Object.values(m[a]).reduce((x, y) => x + y, 0) / 4]));
  console.log(it, ELS.map((a) => `${a} ${avg[a].toFixed(2)} (khắc ${m[a][BEATS[a]].toFixed(2)}) hp${HEROES[a].base.hp.toFixed(0)} atk${HEROES[a].base.atk.toFixed(1)}`).join(' | '));
  for (const a of ELS) { const d = (0.5 - avg[a]) * 0.14; HEROES[a].base.atk *= 1 + d; HEROES[a].base.hp *= 1 + d; }
}
