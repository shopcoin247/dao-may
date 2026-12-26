// Trạng thái chạy của máy chủ: cấu hình hiện hành, sự kiện, đẩy tin thời gian thực, ảnh chụp trạng thái người chơi.
import { DEFAULTS, dayKey, heroStats, huntWindow, power, petAtk, levelOf, type Balance, type GearLike, type PetLike } from '../../../shared/balance.ts';
import type { El } from '../../../shared/catalog.ts';
import type { Db, Q, Row } from './db.ts';
import { balances } from '../economy/ledger.ts';

type Json = Record<string, any>;
export function merge<T>(base: T, over: Json): T { if (!over || typeof over !== 'object') return base; const o: Json = Array.isArray(base) ? [...(base as never as unknown[])] : { ...(base as Json) }; for (const [k, v] of Object.entries(over)) o[k] = v && typeof v === 'object' && !Array.isArray(v) && o[k] && typeof o[k] === 'object' ? merge(o[k], v) : v; return o as T; }

export class World {
  db: Db; cfg: Balance = DEFAULTS; cfgVersion = 0; overrides: Json = {}; events: Row[] = []; test = false; offset = 0;
  /** Gắn bởi lớp realtime: gửi tin tới người chơi đang online. */
  push: (pid: number, msg: Json) => boolean = () => false; broadcast: (msg: Json) => void = () => {}; online: () => number[] = () => []; kick: (pid: number) => void = () => {};
  constructor(db: Db) { this.db = db; }
  now() { return Date.now() + this.offset; }

  async load() {
    const v = await this.db.one('SELECT id, overrides FROM config_versions ORDER BY id DESC LIMIT 1');
    this.overrides = v?.overrides ?? {}; this.cfgVersion = v?.id ?? 0; this.cfg = merge(DEFAULTS, this.overrides);
    await this.loadEvents();
  }
  async loadEvents() { this.events = await this.db.rows('SELECT id, title, detail, kind, mult, reward, starts_at, ends_at FROM events WHERE active AND ends_at > $1 ORDER BY starts_at', [new Date(this.now())]); }
  liveEvents(now = this.now()) { return this.events.filter((e) => +new Date(e.starts_at) <= now && +new Date(e.ends_at) > now); }
  mult(kind: 'drop' | 'exp' | 'farm') { return this.liveEvents().filter((e) => e.kind === kind).reduce((m, e) => m * e.mult, 1); }
  /** Khung săn tinh thể: theo giờ cố định hoặc theo sự kiện săn đang mở. */
  hunt(now = this.now()) { const e = this.liveEvents(now).find((x) => x.kind === 'hunt'); return e ? { start: +new Date(e.starts_at), end: +new Date(e.ends_at), open: true, id: `ev${e.id}` } : huntWindow(this.cfg, now); }

  flag(pid: number, kind: string, score: number, detail: Json = {}) { this.db.run("INSERT INTO fraud_flags (player_id, kind, score, detail, at) SELECT $1,$2,$3,$4,$5 WHERE NOT EXISTS (SELECT 1 FROM fraud_flags WHERE player_id = $1 AND kind = $2 AND status = 'open' AND at > $6)", [pid, kind, score, detail, new Date(this.now()), new Date(this.now() - 3600e3)]).catch((e) => console.error('flag', e.message)); }

  /** Hồ sơ chiến đấu: anh hùng đang dùng, trang bị, Pet, chỉ số. */
  async fighter(q: Q, p: Row, el: El = p.hero) {
    const h = await q.one('SELECT * FROM heroes WHERE player_id = $1 AND el = $2', [p.id, el]); if (!h) return null;
    const gear = await q.rows<GearLike>('SELECT slot, rarity, star FROM equipment WHERE player_id = $1 AND equipped_by = $2', [p.id, el]);
    const pet = p.pet_id ? await q.one<PetLike>('SELECT species, level FROM pets WHERE id = $1 AND player_id = $2', [p.pet_id, p.id]) : undefined;
    const g = await q.one('SELECT g.level FROM guild_members m JOIN guilds g ON g.id = m.guild_id WHERE m.player_id = $1', [p.id]);
    const stats = heroStats(this.cfg, el, h.level, gear, pet ?? null, g?.level ?? 0);
    return { el, level: h.level as number, skillLv: h.skills as number[], gear, pet: pet ?? null, stats, power: power(stats, pet ? petAtk(this.cfg, pet) : 0), look: Object.fromEntries(gear.map((x) => [x.slot, x.rarity])) };
  }

  async state(q: Q, pid: number, now: number) {
    const p = (await q.one('SELECT * FROM players WHERE id = $1', [pid]))!, day = dayKey(now);
    const heroes = await q.rows('SELECT el, level, exp, skills FROM heroes WHERE player_id = $1 ORDER BY el', [pid]);
    const fi = p.hero ? await this.fighter(q, p) : null, level = levelOf(heroes as { level: number }[]), pw = fi?.power ?? 0;
    if (pw !== p.power || level !== p.level) await q.run('UPDATE players SET power = $2, level = $3 WHERE id = $1', [pid, pw, level]);
    const counters = Object.fromEntries((await q.rows('SELECT metric, n FROM counters WHERE player_id = $1 AND day = $2', [pid, day])).map((r) => [r.metric, r.n]));
    const claims = (await q.rows('SELECT key FROM claims WHERE player_id = $1 AND (key LIKE $2 OR key LIKE $3)', [pid, `q:${day}:%`, 'ev:%'])).map((r) => r.key);
    const guild = await q.one('SELECT g.id, g.name, g.level, g.exp, g.notice, m.role, m.donated FROM guild_members m JOIN guilds g ON g.id = m.guild_id WHERE m.player_id = $1', [pid]);
    const fr = await q.one("SELECT COUNT(*)::int AS n FROM friends WHERE b = $1 AND status = 'pending'", [pid]);
    return {
      now, day, cfgVersion: this.cfgVersion,
      me: { id: p.id, name: p.display, hero: p.hero, petId: p.pet_id, level, power: pw, stats: fi?.stats ?? null, towerBest: p.tower_best, rating: p.rating, wins: p.wins, losses: p.losses, plots: p.plots, coops: p.coops, pond: p.pond, eggsTotal: p.eggs_total, tradeLocked: p.trade_locked, createdAt: +new Date(p.created_at) },
      wallet: await balances(q, pid), heroes,
      pets: await q.rows('SELECT id, species, nick, level, exp, bound, listed FROM pets WHERE player_id = $1 ORDER BY level DESC, id', [pid]),
      gear: await q.rows('SELECT id, slot, rarity, star, equipped_by AS by, listed FROM equipment WHERE player_id = $1 ORDER BY rarity DESC, star DESC, id', [pid]),
      items: Object.fromEntries((await q.rows('SELECT item, qty FROM inventory WHERE player_id = $1 AND qty > 0', [pid])).map((r) => [r.item, r.qty])),
      farm: { fish: (await q.rows('SELECT id, species, born_at, ready_at, fed FROM fish WHERE player_id = $1 ORDER BY id', [pid])).map((r) => ({ id: r.id, species: r.species, born: +new Date(r.born_at), ready: +new Date(r.ready_at), fed: r.fed })), plots: (await q.rows('SELECT idx, crop, planted_at, ready_at, watered_by FROM farm_plots WHERE player_id = $1 ORDER BY idx', [pid])).map((r) => ({ idx: r.idx, crop: r.crop, planted: +new Date(r.planted_at), ready: +new Date(r.ready_at), watered: !!r.watered_by })), hens: (await q.rows('SELECT * FROM hens WHERE player_id = $1 ORDER BY id', [pid])).map((h) => { const s = henNow(this.cfg, h, now); return { id: h.id, fedUntil: s.fedUntil, nest: s.nest, laidMs: s.laidMs, at: now }; }) },
      island: await q.rows('SELECT id, deco, x, z, rot FROM island_items WHERE player_id = $1 ORDER BY id', [pid]),
      dmUnread: (await q.one('SELECT COUNT(*)::int AS n FROM dm_threads t WHERE player_id = $1 AND last_id > read_id AND NOT EXISTS (SELECT 1 FROM blocks b WHERE b.a = $1 AND b.b = t.other)', [pid]))!.n, blocked: (await q.rows('SELECT b FROM blocks WHERE a = $1', [pid])).map((r) => r.b), likes: (await q.one('SELECT COUNT(*)::int AS n FROM island_likes WHERE owner = $1', [pid]))!.n,
      counters, claims, checkin: { day: p.checkin_day, streak: p.checkin_streak }, guild: guild ?? null, friendRequests: fr?.n ?? 0,
      events: this.events.map((e) => ({ id: e.id, title: e.title, detail: e.detail, kind: e.kind, mult: e.mult, reward: e.reward, starts: +new Date(e.starts_at), ends: +new Date(e.ends_at) })), hunt: this.hunt(now)
    };
  }
}

/** Trạng thái gà tại thời điểm now: chỉ tích giờ đẻ khi còn no và ổ chưa đầy. */
export function henNow(b: Balance, h: Row, now: number) {
  const fedUntil = +new Date(h.fed_until), from = +new Date(h.counted_at), lay = b.farm.layHours * 3600e3, active = Math.max(0, Math.min(now, fedUntil) - from);
  let laidMs = h.laid_ms + active, nest = h.nest as number; const add = Math.floor(laidMs / lay);
  if (nest + add >= b.farm.nest) { nest = b.farm.nest; laidMs = 0; } else { nest += add; laidMs -= add * lay; }
  return { nest, laidMs, fedUntil };
}
