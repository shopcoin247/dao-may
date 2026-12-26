// Kho đồ, bộ đếm nhiệm vụ, kinh nghiệm: hàm dùng chung cho mọi module.
import { ITEMS, SLOT_IDS, type El } from '../../../shared/catalog.ts';
import { dayKey, heroExpNeed, petExpNeed, type Balance } from '../../../shared/balance.ts';
import { randomInt } from 'node:crypto';
import type { Q } from './db.ts';
import { GameError, need } from './rpc.ts';

export const roll = () => randomInt(0, 1_000_000) / 1_000_000;
export const pick = <T>(list: [T, number][]): T => { let r = roll() * list.reduce((s, [, w]) => s + w, 0); for (const [v, w] of list) if ((r -= w) < 0) return v; return list[list.length - 1][0]; };

export async function give(q: Q, pid: number, item: string, n: number, reason: string, now: number) {
  need(ITEMS[item], 'Vật phẩm không tồn tại'); if (n <= 0) return;
  await q.run('INSERT INTO inventory (player_id, item, qty) VALUES ($1,$2,$3) ON CONFLICT (player_id, item) DO UPDATE SET qty = inventory.qty + $3', [pid, item, n]);
  await q.run('INSERT INTO item_log (player_id, item, delta, reason, at) VALUES ($1,$2,$3,$4,$5)', [pid, item, n, reason, new Date(now)]);
}
export async function take(q: Q, pid: number, item: string, n: number, reason: string, now: number) {
  need(Number.isInteger(n) && n > 0, 'Số lượng không hợp lệ');
  if (!(await q.run('UPDATE inventory SET qty = qty - $3 WHERE player_id = $1 AND item = $2 AND qty >= $3', [pid, item, n]))) throw new GameError(`Không đủ ${ITEMS[item]?.name ?? 'vật phẩm'}`, 'items');
  await q.run('INSERT INTO item_log (player_id, item, delta, reason, at) VALUES ($1,$2,$3,$4,$5)', [pid, item, -n, reason, new Date(now)]);
}
export const giveMany = async (q: Q, pid: number, items: Record<string, number> = {}, reason: string, now: number) => { for (const [k, n] of Object.entries(items)) await give(q, pid, k, n, reason, now); };

export const bump = (q: Q, pid: number, metric: string, now: number, n = 1) => q.one<{ n: number }>('INSERT INTO counters (player_id, day, metric, n) VALUES ($1,$2,$3,$4) ON CONFLICT (player_id, day, metric) DO UPDATE SET n = counters.n + $4 RETURNING n', [pid, dayKey(now), metric, n]).then((r) => r!.n);
export const count = (q: Q, pid: number, metric: string, now: number) => q.one<{ n: number }>('SELECT n FROM counters WHERE player_id = $1 AND day = $2 AND metric = $3', [pid, dayKey(now), metric]).then((r) => r?.n ?? 0);
export async function claimOnce(q: Q, pid: number, key: string, now: number, msg = 'Bạn đã nhận rồi') { if (!(await q.run('INSERT INTO claims (player_id, key, at) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING RETURNING key', [pid, key, new Date(now)]))) throw new GameError(msg, 'claimed'); }

export function levelUp(level: number, exp: number, gain: number, max: number, needOf: (l: number) => number) { exp += gain; while (level < max && exp >= needOf(level)) { exp -= needOf(level); level++; } if (level >= max) exp = 0; return { level, exp }; }
export async function heroExp(q: Q, b: Balance, pid: number, el: El, gain: number) {
  const h = (await q.one('SELECT level, exp FROM heroes WHERE player_id = $1 AND el = $2', [pid, el]))!, r = levelUp(h.level, h.exp, Math.round(gain), b.hero.maxLevel, (l) => heroExpNeed(b, l));
  await q.run('UPDATE heroes SET level = $3, exp = $4 WHERE player_id = $1 AND el = $2', [pid, el, r.level, r.exp]); return { from: h.level as number, to: r.level };
}
export async function petExp(q: Q, b: Balance, petId: number, gain: number) {
  const p = (await q.one('SELECT level, exp FROM pets WHERE id = $1', [petId]))!, r = levelUp(p.level, p.exp, Math.round(gain), b.pet.maxLevel, (l) => petExpNeed(b, l));
  await q.run('UPDATE pets SET level = $2, exp = $3 WHERE id = $1', [petId, r.level, r.exp]); return { from: p.level as number, to: r.level };
}
export async function newPet(q: Q, b: Balance, pid: number, species: string, now: number, bound = false) {
  const c = await q.one('SELECT COUNT(*)::int AS n FROM pets WHERE player_id = $1', [pid]); need(c!.n < b.pet.bagMax, 'Nhà Pet đã đầy');
  return (await q.one('INSERT INTO pets (player_id, species, bound, created_at) VALUES ($1,$2,$3,$4) RETURNING id, species, level', [pid, species, bound, new Date(now)]))!;
}
export async function newGear(q: Q, b: Balance, pid: number, rarity: number, now: number, slot = SLOT_IDS[randomInt(0, 6)]) {
  const c = await q.one('SELECT COUNT(*)::int AS n FROM equipment WHERE player_id = $1', [pid]); if (c!.n >= b.gear.bagMax) return null;
  return (await q.one('INSERT INTO equipment (player_id, slot, rarity, created_at) VALUES ($1,$2,$3,$4) RETURNING id, slot, rarity, star', [pid, slot, rarity, new Date(now)]))!;
}
