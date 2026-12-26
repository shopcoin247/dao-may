// Chiến đấu: Tháp vô tận, Đấu Trường (AI điều khiển đội hình người thật, bot), đấu trực tiếp. Server quyết định mọi kết quả.
import { randomInt, randomUUID } from 'node:crypto';
import { ELS, ITEMS, isBoss, PETS, SLOT_IDS, type El } from '../../../shared/catalog.ts';
import { dayKey, heroStats, power, weekKey, type GearLike } from '../../../shared/balance.ts';
import { aiPick, floorFighter, heroFighter, newBattle, resolveRound, type Action, type BattleState, type Ev, type Fighter } from '../../../shared/battle.ts';
import { action, GameError, need, query, z, type Ctx } from '../core/rpc.ts';
import { bump, count, give, heroExp, newGear, pick, roll } from '../core/items.ts';
import { mintXu } from '../economy/ledger.ts';
import type { World } from '../core/world.ts';
import type { Q, Row } from '../core/db.ts';

interface Session { id: string; mode: 'tower' | 'arena' | 'live'; s: BattleState; pids: [number, number | null]; els: [El, El]; floor: number; foeId: number | null; foeRating: number; rated: boolean; touched: number; started: number; pend: [Action | null, Action | null]; busy: boolean }
const sessions = new Map<string, Session>(), byPlayer = new Map<number, string>();
export const battleStats = () => ({ active: sessions.size, queue: queue.size });

const view = (b: Session, side: 0 | 1) => { const s = b.s, v = { id: b.id, mode: b.mode, floor: b.floor, round: s.round, over: s.over, f: side ? [s.f[1], s.f[0]] : s.f, intent: b.mode === 'tower' ? s.intent : null, win: s.over ? s.winner === side : null }; return v; };
const flip = (ev: Ev[]) => ev.map((e) => ({ ...e, s: (e.s ? 0 : 1) as 0 | 1 }));
function start(b: Omit<Session, 'id' | 'touched' | 'started' | 'pend' | 'busy'>, now: number): Session { const old = byPlayer.get(b.pids[0]); if (old) sessions.delete(old); const x: Session = { ...b, id: randomUUID(), touched: now, started: now, pend: [null, null], busy: false }; sessions.set(x.id, x); for (const p of b.pids) if (p) byPlayer.set(p, x.id); return x; }
/** Bỏ trận cũ khi vào trận mới: bỏ ngang Đấu Trường tính thua, đang đấu trực tiếp thì không cho rời. */
async function abandon(c: Ctx) { const b = sessions.get(byPlayer.get(c.pid) ?? ''); if (!b || b.s.over) return; need(b.mode !== 'live', 'Bạn đang trong trận đấu trực tiếp'); drop(b); if (b.mode === 'arena') { b.s.winner = 1; const r = await rate(c.w, c.q, c.pid, b.foeRating, false, b.rated, b.els[0], c.now); await logBattle(c.q, b, c.now, r.delta, r); c.me = (await c.q.one('SELECT * FROM players WHERE id = $1', [c.pid]))!; } }
const mine = async (c: Ctx) => { need(c.me.hero, 'Hãy chọn anh hùng trước'); await abandon(c); const f = await c.w.fighter(c.q, c.me); need(f, 'Không tìm thấy anh hùng'); return f; };
const toFighter = (w: World, name: string, f: NonNullable<Awaited<ReturnType<World['fighter']>>>): Fighter => heroFighter(w.cfg, { name, el: f.el, level: f.level, stats: f.stats, skillLv: f.skillLv, pet: f.pet, look: f.look });

// ───── Tháp ─────
action('tower.start', 'Vào một tầng tháp', z.object({ floor: z.number().int().min(1).max(100) }), async (c, i) => {
  need(i.floor <= c.me.tower_best + 1, 'Hãy vượt tầng trước đã'); const f = await mine(c);
  return view(start({ mode: 'tower', s: newBattle(randomInt(1, 2 ** 31), toFighter(c.w, c.me.display, f), floorFighter(c.cfg, i.floor), c.cfg), pids: [c.pid, null], els: [f.el, 'kim'], floor: i.floor, foeId: null, foeRating: 0, rated: true }, c.now), 0);
}, { state: false });

async function towerReward(w: World, q: Q, pid: number, el: El, floor: number, now: number) {
  const b = w.cfg.tower, p = (await q.one('SELECT tower_best FROM players WHERE id = $1 FOR UPDATE', [pid]))!, first = floor > p.tower_best, drop = w.mult('drop'), out: Row = { first, items: {}, gear: [], xu: 0, exp: 0 };
  if (first) await q.run('UPDATE players SET tower_best = $2 WHERE id = $1', [pid, floor]);
  const runs = first ? 0 : await bump(q, pid, 'towerruns', now), full = first || runs <= b.rewardRuns;
  out.exp = Math.round(b.exp * Math.pow(b.expGrowth, floor - 1) * (1 + floor * 0.12) * (isBoss(floor) ? 2.5 : 1) * (full ? 1 : 0.25) * w.mult('exp')); out.level = await heroExp(q, w.cfg, pid, el, out.exp); out.runsLeft = first ? null : Math.max(0, b.rewardRuns - runs);
  await bump(q, pid, 'tower', now); if (!full) return out;
  const add = (k: string, n: number) => { if (n > 0) out.items[k] = (out.items[k] ?? 0) + n; };
  for (const [k, [from, base, per]] of Object.entries(b.crystalPct)) if (floor >= from && roll() * 100 < (base + per * (floor - from)) * drop) add(`tt-${k}`, k === 'trang' ? 1 + randomInt(0, 3) : 1);
  if (roll() * 100 < b.foodPct * drop) add(pick([['ca-chua', 4], ['khoai-tay', 3], ['ngo', 2], ['trung', 1]]), 1 + randomInt(0, 2));
  if (first || isBoss(floor) || roll() * 100 < b.gearPct * drop) { const t = floor / 100, g = await newGear(q, w.cfg, pid, pick([[1, Math.max(4, 70 - t * 95)], [2, 24 + t * 14], [3, floor < 10 ? 0 : 5 + t * 26], [4, floor < 30 ? 0 : 1 + t * 13], [5, floor < 60 ? 0 : t * 5]]) as number, now); if (g) out.gear.push(g); }
  if (isBoss(floor)) { add(`tt-${floor >= 70 ? 'do' : floor >= 40 ? 'tim' : floor >= 20 ? 'vang' : 'xanh'}`, first ? 5 : 1); if (first || roll() * 100 < b.bossEggPct * drop) add('trung-bi-an', 1); }
  out.xu = b.xu + (first && isBoss(floor) ? floor / 5 : 0);
  for (const [k, n] of Object.entries(out.items)) await give(q, pid, k, n as number, 'tower', now); await mintXu(q, pid, out.xu, 'tower', now, { floor }); return out;
}

// ───── Đấu Trường ─────
const elo = (k: number, me: number, foe: number, win: boolean) => Math.round(k * ((win ? 1 : 0) - 1 / (1 + 10 ** ((foe - me) / 400))));
function bot(w: World, rating: number, target: number): { f: Fighter; name: string } {
  const el = ELS[randomInt(0, 5)], names = ['Mây Lang Thang', 'Gió Bấc', 'Trăng Non', 'Hạt Sương', 'Sóng Biếc', 'Nắng Sớm', 'Lá Phong', 'Sao Hôm']; let level = 1, stats = heroStats(w.cfg, el, 1, [], null);
  const gear = (l: number): GearLike[] => (l < 8 ? [] : SLOT_IDS.map((slot) => ({ slot, rarity: Math.min(5, 1 + Math.floor(l / 24)), star: Math.min(5, Math.floor((l % 24) / 5)) }))), pet = { species: PETS[randomInt(0, 12)].id, level: 1 };
  while (level < 100 && power(stats) < target * 0.97) { level++; pet.level = Math.min(60, 1 + Math.floor(level / 2)); stats = heroStats(w.cfg, el, level, gear(level), pet); }
  void rating; const name = names[randomInt(0, names.length)]; return { name, f: heroFighter(w.cfg, { name, el, level, stats, pet, look: Object.fromEntries(gear(level).map((g) => [g.slot, g.rarity])) }) };
}
action('arena.find', 'Ghép đối thủ cùng tầm. Đội hình người thật do AI điều khiển, không có ai thì gặp bot', z.object({}), async (c) => {
  const me = await mine(c), n = await count(c.q, c.pid, 'arenaruns', c.now), r = c.cfg.arena.range;
  const foe = await c.q.one('SELECT * FROM players WHERE id <> $1 AND hero IS NOT NULL AND rating BETWEEN $2 AND $3 AND power BETWEEN $4 AND $5 AND id NOT IN (SELECT b FROM battle_log WHERE a = $1 AND mode = $6 AND b IS NOT NULL AND at > $7) ORDER BY random() LIMIT 1', [c.pid, c.me.rating - r, c.me.rating + r, Math.round(me.power * 0.6), Math.round(me.power * 1.5), 'arena', new Date(c.now - 3600e3)]);
  const ff = foe ? await c.w.fighter(c.q, foe) : null, b = ff ? null : bot(c.w, c.me.rating, me.power), foeF = ff ? toFighter(c.w, foe!.display, ff) : b!.f;
  return view(start({ mode: 'arena', s: newBattle(randomInt(1, 2 ** 31), toFighter(c.w, c.me.display, me), foeF, c.cfg), pids: [c.pid, null], els: [me.el, foeF.el], floor: 0, foeId: foe?.id ?? null, foeRating: foe?.rating ?? c.me.rating, rated: n < c.cfg.arena.dailyRated }, c.now), 0);
}, { state: false });
query('arena.history', 'Lịch sử đấu', z.object({}), async (c) => c.q.rows("SELECT l.id, l.mode, l.winner, l.rounds, l.rating_delta, l.at, l.a, COALESCE(p.display, 'Bot luyện tập') AS foe FROM battle_log l LEFT JOIN players p ON p.id = CASE WHEN l.a = $1 THEN l.b ELSE l.a END WHERE (l.a = $1 OR l.b = $1) AND l.mode IN ('arena','live') ORDER BY l.id DESC LIMIT 20", [c.pid]));

async function rate(w: World, q: Q, pid: number, foeRating: number, win: boolean, rated: boolean, el: El, now: number) {
  const p = (await q.one('SELECT rating, season FROM players WHERE id = $1 FOR UPDATE', [pid]))!, season = weekKey(now), base = p.season === season ? p.rating : Math.round(w.cfg.arena.start + (p.rating - w.cfg.arena.start) * 0.6);
  rated &&= (await bump(q, pid, 'arenaruns', now)) <= w.cfg.arena.dailyRated;
  const d = rated ? Math.max(-base, elo(w.cfg.arena.k, base, foeRating, win)) : 0; await q.run(`UPDATE players SET rating = $2, season = $3, ${win ? 'wins = wins + 1' : 'losses = losses + 1'} WHERE id = $1`, [pid, base + d, season]);
  await bump(q, pid, 'arena', now); const out: Row = { delta: d, rating: base + d, items: {}, xu: 0, exp: Math.round((win ? 40 : 20) * w.mult('exp')) }; out.level = await heroExp(q, w.cfg, pid, el, out.exp);
  if (rated && win) { out.items['tt-trang'] = w.cfg.arena.winCrystal; out.xu = w.cfg.arena.winXu; await give(q, pid, 'tt-trang', out.items['tt-trang'], 'arena', now); await mintXu(q, pid, out.xu, 'arena', now); }
  return out;
}

const drop = (b: Session) => { sessions.delete(b.id); for (const p of b.pids) if (p && byPlayer.get(p) === b.id) byPlayer.delete(p); };
const logBattle = (q: Q, b: Session, now: number, delta: number, reward: Row) => q.run('INSERT INTO battle_log (mode, a, b, floor, winner, rounds, rating_delta, reward, at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)', [b.mode, b.pids[0], b.pids[1] ?? b.foeId, b.floor || null, b.s.winner, b.s.round - 1, delta, reward, new Date(now)]);

action('battle.act', 'Ra đòn trong trận hiện tại', z.object({ id: z.string(), action: z.union([z.literal('attack'), z.literal('guard'), z.literal(0), z.literal(1), z.literal(2)]), auto: z.boolean().optional() }), async (c, i) => {
  const b = sessions.get(i.id); need(b && !b.s.over, 'Trận đấu đã kết thúc', 'ended'); const side = b.pids[0] === c.pid ? 0 : b.pids[1] === c.pid ? 1 : -1; need(side >= 0, 'Đây không phải trận của bạn');
  if (b.mode === 'live') { need(b.pend[side as 0 | 1] === null, 'Đang chờ đối thủ'); b.pend[side as 0 | 1] = i.auto ? aiPick(c.cfg, b.s, side as 0 | 1) : i.action; if (b.pend[0] !== null && b.pend[1] !== null) setImmediate(() => void liveRound(c.w, b).catch((e) => console.error('live', e))); return { waiting: true }; }
  need(!b.busy, 'Chờ một nhịp nhé'); b.busy = true; const before = structuredClone(b.s);
  try {
    b.touched = c.now; const ev = resolveRound(c.cfg, b.s, i.auto ? aiPick(c.cfg, b.s, 0) : i.action, b.s.intent ?? 'attack'); let reward: Row | null = null;
    if (b.s.over) { const win = b.s.winner === 0; if (b.mode === 'tower') reward = win ? await towerReward(c.w, c.q, c.pid, b.els[0], b.floor, c.now) : { exp: 0, items: {}, gear: [], xu: 0 }; else reward = await rate(c.w, c.q, c.pid, b.foeRating, win, b.rated, b.els[0], c.now); await logBattle(c.q, b, c.now, reward?.delta ?? 0, reward ?? {}); }
    const out = { ...view(b, 0), ev, reward }; if (b.s.over) drop(b); return out;
  } catch (e) { b.s = before; throw e; // lỗi ghi dữ liệu thì trả trận về hiệp trước, không mất thưởng
  } finally { b.busy = false; }
});
action('battle.quit', 'Bỏ cuộc (đấu trường tính thua)', z.object({ id: z.string() }), async (c, i) => {
  const b = sessions.get(i.id); if (!b || !b.pids.includes(c.pid)) return; if (b.mode === 'live') { b.s.over = true; b.s.winner = b.pids[0] === c.pid ? 1 : 0; setImmediate(() => void liveEnd(c.w, b, []).catch((e) => console.error('live', e))); return; }
  b.s.over = true; b.s.winner = 1; drop(b); if (b.mode === 'arena') { const r = await rate(c.w, c.q, c.pid, b.foeRating, false, b.rated, b.els[0], c.now); await logBattle(c.q, b, c.now, r.delta, r); }
});

// ───── Đấu trực tiếp: cả hai ra đòn cùng lúc, hết giờ thì AI đánh thay ─────
const queue = new Map<number, { rating: number; at: number }>();
action('live.queue', 'Vào hàng chờ đấu trực tiếp', z.object({ on: z.boolean() }), async (c, i) => { if (i.on) { await mine(c); queue.set(c.pid, { rating: c.me.rating, at: c.now }); } else queue.delete(c.pid); return { waiting: queue.size }; }, { state: false });
export const leaveQueue = (pid: number) => { queue.delete(pid); };
export async function matchTick(w: World) {
  const now = w.now(), list = [...queue].sort((a, b) => a[1].at - b[1].at);
  for (const [a, qa] of list) {
    if (!queue.has(a)) continue; const range = w.cfg.arena.range + ((now - qa.at) / 1000) * 25, m = list.find(([x, qx]) => x !== a && queue.has(x) && Math.abs(qx.rating - qa.rating) <= range);
    if (!m) { if (now - qa.at > w.cfg.arena.matchWaitSec * 1000) { queue.delete(a); w.push(a, { t: 'nomatch' }); } continue; }
    queue.delete(a); queue.delete(m[0]); const [pa, pb] = await Promise.all([a, m[0]].map((id) => w.db.one('SELECT * FROM players WHERE id = $1', [id]))), [fa, fb] = await Promise.all([pa!, pb!].map((p) => w.fighter(w.db, p))); if (!fa || !fb) continue;
    const met = await w.db.one("SELECT COUNT(*)::int AS n FROM battle_log WHERE mode = 'live' AND ((a = $1 AND b = $2) OR (a = $2 AND b = $1)) AND at > $3", [a, m[0], new Date(now - 86400e3)]);
    if (met!.n >= 5) w.flag(a, 'dau-lap-lai', 15, { foe: m[0], n: met!.n });
    const b = start({ mode: 'live', s: newBattle(randomInt(1, 2 ** 31), toFighter(w, pa!.display, fa), toFighter(w, pb!.display, fb), w.cfg), pids: [a, m[0]], els: [fa.el, fb.el], floor: 0, foeId: null, foeRating: 0, rated: met!.n < 3 }, now);
    w.push(a, { t: 'live', b: view(b, 0) }); w.push(m[0], { t: 'live', b: view(b, 1) });
  }
}
async function liveRound(w: World, b: Session) { if (b.busy || b.s.over) return; b.busy = true; try { const ev = resolveRound(w.cfg, b.s, b.pend[0] ?? aiPick(w.cfg, b.s, 0), b.pend[1] ?? aiPick(w.cfg, b.s, 1)); b.pend = [null, null]; b.touched = w.now(); if (b.s.over) await liveEnd(w, b, ev); else { w.push(b.pids[0], { t: 'round', b: view(b, 0), ev }); w.push(b.pids[1]!, { t: 'round', b: view(b, 1), ev: flip(ev) }); } } finally { b.busy = false; } }
async function liveEnd(w: World, b: Session, ev: Ev[]) {
  if (!sessions.has(b.id)) return; drop(b); const now = w.now(), [x, y] = b.pids as [number, number];
  const rs = await w.db.tx(async (q) => { const ps = await q.rows('SELECT id, rating FROM players WHERE id = ANY($1::bigint[]) ORDER BY id FOR UPDATE', [[x, y]]), ra = ps.find((p) => p.id === x)!.rating, rb = ps.find((p) => p.id === y)!.rating; const r0 = await rate(w, q, x, rb, b.s.winner === 0, b.rated, b.els[0], now), r1 = await rate(w, q, y, ra, b.s.winner === 1, b.rated, b.els[1], now); await logBattle(q, b, now, r0.delta, {}); return [r0, r1]; });
  w.push(x, { t: 'round', b: view(b, 0), ev, reward: rs[0] }); w.push(y, { t: 'round', b: view(b, 1), ev: flip(ev), reward: rs[1] });
}
export async function battleTick(w: World) {
  const now = w.now(); for (const b of sessions.values()) if (b.mode === 'live') { if (now - b.touched > w.cfg.battle.turnSeconds * 1000) await liveRound(w, b); } else if (now - b.touched > 15 * 60e3) { drop(b); if (b.mode === 'arena') { b.s.winner = 1; await w.db.tx(async (q) => { const r = await rate(w, q, b.pids[0], b.foeRating, false, b.rated, b.els[0], now); await logBattle(q, b, now, r.delta, r); }); } }
}
void GameError; void dayKey; void ITEMS;
