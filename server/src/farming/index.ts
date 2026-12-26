// Nông trại, chăn nuôi, nấu ăn, đảo cá nhân.
import { CROPS, DECOS, FARM_RADIUS, FISH, ITEMS, RECIPES, type Crop, type Fish } from '../../../shared/catalog.ts';
import { dayKey, HOUR } from '../../../shared/balance.ts';
import { action, limits, need, query, z, type Ctx } from '../core/rpc.ts';
import { bump, give, pick, take } from '../core/items.ts';
import { henNow } from '../core/world.ts';
import { mintXu, pay } from '../economy/ledger.ts';

const CropZ = z.enum(CROPS as [Crop, ...Crop[]]), Idx = z.number().int().min(0).max(30);

action('farm.seeds', 'Mua hạt giống bằng Xu', z.object({ crop: CropZ, qty: z.number().int().min(1).max(99) }), async (c, i) => { await pay(c.q, c.pid, 'XU', c.cfg.farm.crops[i.crop].seed * i.qty, 'farm.seeds', c.now, i); await give(c.q, c.pid, `hat-${i.crop}`, i.qty, 'farm.seeds', c.now); });
action('farm.plant', 'Gieo hạt vào các ô trống', z.object({ crop: CropZ, idx: z.array(Idx).min(1).max(12) }), async (c, i) => {
  const f = c.cfg.farm, ids = [...new Set(i.idx)]; need(ids.every((x) => x < c.me.plots), 'Ô đất chưa mở');
  need(!(await c.q.one('SELECT 1 AS x FROM farm_plots WHERE player_id = $1 AND idx = ANY($2::int[])', [c.pid, ids])), 'Ô đất đang có cây'); await take(c.q, c.pid, `hat-${i.crop}`, ids.length, 'farm.plant', c.now);
  // Lần trồng đầu tiên lớn nhanh để người mới học cách thu hoạch.
  const ms = c.me.planted_ever === 0 ? f.firstGrowSec * 1000 : (f.crops[i.crop].hours * HOUR) / c.w.mult('farm');
  for (const x of ids) await c.q.run('INSERT INTO farm_plots (player_id, idx, crop, planted_at, ready_at) VALUES ($1,$2,$3,$4,$5)', [c.pid, x, i.crop, new Date(c.now), new Date(c.now + ms)]);
  await c.q.run('UPDATE players SET planted_ever = planted_ever + $2 WHERE id = $1', [c.pid, ids.length]);
});
action('farm.harvest', 'Thu hoạch mọi ô đã chín (hoặc chỉ các ô chọn)', z.object({ idx: z.array(Idx).max(12).optional() }), async (c, i) => {
  const rows = await c.q.rows('DELETE FROM farm_plots WHERE player_id = $1 AND ready_at <= $2 AND ($3::int[] IS NULL OR idx = ANY($3::int[])) RETURNING idx, crop', [c.pid, new Date(c.now), i.idx ?? null]); need(rows.length, 'Chưa có cây nào chín');
  const got: Record<string, number> = {}; for (const r of rows) { const y = c.cfg.farm.crops[r.crop as Crop].yield; got[r.crop] = (got[r.crop] ?? 0) + pick([[1, y[0]], [2, y[1]], [3, y[2]]]); }
  for (const [k, n] of Object.entries(got)) await give(c.q, c.pid, k, n, 'farm.harvest', c.now); await bump(c.q, c.pid, 'harvest', c.now, rows.length); await c.q.run('UPDATE players SET harvests = harvests + $2 WHERE id = $1', [c.pid, rows.length]); return { got, idx: rows.map((r) => r.idx) };
});
action('farm.plot', 'Mở thêm ô đất', z.object({}), async (c) => { const f = c.cfg.farm; need(c.me.plots < f.maxPlots, 'Đã mở hết ô đất'); await pay(c.q, c.pid, 'XU', f.plotStep * (c.me.plots - f.plots + 1), 'farm.plot', c.now); await c.q.run('UPDATE players SET plots = plots + 1 WHERE id = $1', [c.pid]); });
action('farm.coop', 'Mở thêm chỗ nuôi gà', z.object({}), async (c) => { const f = c.cfg.farm; need(c.me.coops < f.maxCoops, 'Chuồng đã lớn hết cỡ'); await pay(c.q, c.pid, 'XU', f.coopStep * (c.me.coops - f.coops + 1), 'farm.coop', c.now); await c.q.run('UPDATE players SET coops = coops + 1 WHERE id = $1', [c.pid]); });
action('farm.hen', 'Mua gà mái', z.object({}), async (c) => {
  const n = await c.q.one('SELECT COUNT(*)::int AS n FROM hens WHERE player_id = $1', [c.pid]); need(n!.n < c.me.coops, 'Chuồng đã đủ gà'); await pay(c.q, c.pid, 'XU', c.cfg.farm.hen, 'farm.hen', c.now);
  await c.q.run('INSERT INTO hens (player_id, fed_until, counted_at) VALUES ($1,$2,$3)', [c.pid, new Date(c.now + c.cfg.farm.feedHours * HOUR), new Date(c.now)]);
});
/** Chốt trạng thái gà tới hiện tại rồi trả về. */
async function settle(c: Ctx) { const out = []; for (const h of await c.q.rows('SELECT * FROM hens WHERE player_id = $1 ORDER BY id FOR UPDATE', [c.pid])) { const s = henNow(c.cfg, h, c.now); await c.q.run('UPDATE hens SET laid_ms = $2, nest = $3, counted_at = $4 WHERE id = $1', [h.id, s.laidMs, s.nest, new Date(c.now)]); out.push({ id: h.id as number, ...s }); } return out; }
action('farm.feed', 'Cho gà ăn nông sản, mỗi con 1 phần', z.object({ item: CropZ }), async (c, i) => {
  const f = c.cfg.farm, hungry = (await settle(c)).filter((h) => h.fedUntil - c.now < (f.maxFeedHours - f.feedHours) * HOUR); need(hungry.length, 'Đàn gà đang no'); await take(c.q, c.pid, i.item, hungry.length, 'farm.feed', c.now);
  for (const h of hungry) await c.q.run('UPDATE hens SET fed_until = $2 WHERE id = $1', [h.id, new Date(Math.max(c.now, h.fedUntil) + f.feedHours * HOUR)]); return { fed: hungry.length };
});
action('farm.eggs', 'Nhặt trứng trong ổ', z.object({}), async (c) => {
  const n = (await settle(c)).reduce((s, h) => s + h.nest, 0); need(n > 0, 'Chưa có trứng'); await c.q.run('UPDATE hens SET nest = 0 WHERE player_id = $1', [c.pid]);
  await give(c.q, c.pid, 'trung', n, 'farm.eggs', c.now); await bump(c.q, c.pid, 'egg', c.now, n); await c.q.run('UPDATE players SET eggs_total = eggs_total + $2 WHERE id = $1', [c.pid, n]); return { eggs: n };
});
// ───── Ao cá ─────
action('farm.fish', 'Mua cá giống thả vào ao', z.object({ species: z.enum(FISH as [Fish, ...Fish[]]), qty: z.number().int().min(1).max(20) }), async (c, i) => {
  const f = c.cfg.farm, n = (await c.q.one('SELECT COUNT(*)::int AS n FROM fish WHERE player_id = $1', [c.pid]))!.n; need(n + i.qty <= c.me.pond, 'Ao không đủ chỗ'); await pay(c.q, c.pid, 'XU', f.fish[i.species].price * i.qty, 'farm.fish', c.now, i);
  const ms = (f.fish[i.species].hours * HOUR) / c.w.mult('farm'); for (let k = 0; k < i.qty; k++) await c.q.run('INSERT INTO fish (player_id, species, born_at, ready_at) VALUES ($1,$2,$3,$4)', [c.pid, i.species, new Date(c.now), new Date(c.now + ms)]);
});
action('farm.fishfeed', 'Cho cá ăn nông sản, mỗi con 1 phần và 1 lần, rút ngắn thời gian lớn còn lại', z.object({ item: CropZ }), async (c, i) => {
  const rows = await c.q.rows('SELECT id, ready_at FROM fish WHERE player_id = $1 AND NOT fed AND ready_at > $2 FOR UPDATE', [c.pid, new Date(c.now)]); need(rows.length, 'Đàn cá đang no'); await take(c.q, c.pid, i.item, rows.length, 'farm.fishfeed', c.now);
  for (const r of rows) await c.q.run('UPDATE fish SET fed = TRUE, ready_at = $2 WHERE id = $1', [r.id, new Date(c.now + (+new Date(r.ready_at) - c.now) * (1 - c.cfg.farm.fishFeedCut))]); return { fed: rows.length };
});
action('farm.catch', 'Vớt mọi con cá đã lớn', z.object({}), async (c) => {
  const rows = await c.q.rows('DELETE FROM fish WHERE player_id = $1 AND ready_at <= $2 RETURNING species', [c.pid, new Date(c.now)]); need(rows.length, 'Chưa có cá nào lớn'); const got: Record<string, number> = {}; for (const r of rows) got[r.species] = (got[r.species] ?? 0) + 1;
  for (const [k, n] of Object.entries(got)) await give(c.q, c.pid, k, n, 'farm.catch', c.now); return { got };
});
action('farm.pond', 'Mở rộng ao thêm 1 chỗ', z.object({}), async (c) => { const f = c.cfg.farm; need(c.me.pond < f.maxPond, 'Ao đã rộng hết cỡ'); await pay(c.q, c.pid, 'XU', f.pondStep * (c.me.pond - f.pond + 1), 'farm.pond', c.now); await c.q.run('UPDATE players SET pond = pond + 1 WHERE id = $1', [c.pid]); });
action('farm.cook', 'Nấu món ăn cho Pet', z.object({ item: z.string(), qty: z.number().int().min(1).max(20) }), async (c, i) => { const r = RECIPES[i.item]; need(r, 'Chưa biết nấu món này'); for (const [k, n] of Object.entries(r)) await take(c.q, c.pid, k, n * i.qty, 'farm.cook', c.now); await give(c.q, c.pid, i.item, i.qty, 'farm.cook', c.now); });

// ───── Đảo cá nhân ─────
action('island.place', 'Mua và đặt đồ trang trí', z.object({ deco: z.string(), x: z.number().min(-FARM_RADIUS).max(FARM_RADIUS), z: z.number().min(-FARM_RADIUS).max(FARM_RADIUS), rot: z.number().min(-7).max(7) }), async (c, i) => {
  const d = DECOS[i.deco]; need(d, 'Món đồ không tồn tại'); need(Math.hypot(i.x, i.z) < FARM_RADIUS - 1.5, 'Ngoài rìa đảo'); need((await c.q.one('SELECT COUNT(*)::int AS n FROM island_items WHERE player_id = $1', [c.pid]))!.n < 60, 'Đảo đã đủ 60 món');
  await pay(c.q, c.pid, 'XU', d.price, 'island.place', c.now, { deco: i.deco }); await c.q.run('INSERT INTO island_items (player_id, deco, x, z, rot) VALUES ($1,$2,$3,$4,$5)', [c.pid, i.deco, i.x, i.z, i.rot]);
});
action('island.remove', 'Dỡ đồ trang trí, hoàn nửa giá', z.object({ id: z.number().int() }), async (c, i) => { const r = await c.q.one('DELETE FROM island_items WHERE id = $1 AND player_id = $2 RETURNING deco', [i.id, c.pid]); need(r, 'Không tìm thấy món đồ'); await mintXu(c.q, c.pid, Math.floor(DECOS[r.deco].price / 2), 'island.remove', c.now); });
query('island.visit', 'Thăm đảo của người chơi khác', z.object({ id: z.number().int() }), async (c, i) => {
  const p = await c.q.one('SELECT * FROM players WHERE id = $1', [i.id]); need(p?.hero, 'Không tìm thấy đảo'); need(!(await c.q.one('SELECT 1 AS x FROM blocks WHERE (a = $1 AND b = $2) OR (a = $2 AND b = $1)', [c.pid, i.id])), 'Không vào được đảo này'); const s = await c.w.state(c.q, i.id, c.now), f = await c.q.one("SELECT 1 AS x FROM friends WHERE status = 'ok' AND ((a = $1 AND b = $2) OR (a = $2 AND b = $1))", [c.pid, i.id]), liked = await c.q.one('SELECT 1 AS x FROM island_likes WHERE owner = $1 AND day = $2 AND visitor = $3', [i.id, dayKey(c.now), c.pid]);
  if (i.id !== c.pid && limits.visit.ok(`${c.pid}:${i.id}`)) c.w.push(i.id, { t: 'toast', text: `${c.me.display} đang ghé thăm đảo của bạn` });
  return { id: p.id, name: p.display, level: s.me.level, friend: !!f, likes: s.likes, liked: !!liked, online: c.w.online().includes(p.id), plots: p.plots, coops: p.coops, pond: p.pond, farm: s.farm, island: s.island, hero: p.hero, pet: s.pets.find((x) => x.id === p.pet_id)?.species ?? null, look: Object.fromEntries(s.gear.filter((g) => g.by === p.hero).map((g) => [g.slot, g.rarity])) };
});
const HEARTS = '(SELECT COUNT(*)::int FROM island_likes l WHERE l.owner = p.id)', OPEN = 'p.id <> $1 AND p.hero IS NOT NULL AND (p.banned_until IS NULL OR p.banned_until < $2) AND NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.a = $1 AND b.b = p.id) OR (b.a = p.id AND b.b = $1))', MATE = "EXISTS (SELECT 1 FROM friends f WHERE f.status = 'ok' AND ((f.a = $1 AND f.b = p.id) OR (f.a = p.id AND f.b = $1)))";
query('island.tour', 'Danh sách đảo để ghé thăm: đang chơi, bạn bè, được thả tim nhiều', z.object({ kind: z.enum(['online', 'friends', 'top']).default('online') }), async (c, i) => {
  const on = c.w.online(), set = new Set(on); return (await c.q.rows(`SELECT p.id, p.display AS name, p.level, p.hero, p.last_seen, ${HEARTS} AS likes, ${MATE} AS friend FROM players p WHERE ${OPEN} ${i.kind === 'friends' ? `AND ${MATE}` : ''} ORDER BY ${i.kind === 'top' ? 'likes DESC, p.level DESC' : `(p.id IN (${on.length ? on.map(Number).join(',') : '0'})) DESC, p.last_seen DESC`}, p.id LIMIT 40`, [c.pid, new Date(c.now)])).map((r) => ({ ...r, online: set.has(r.id) }));
});
query('island.random', 'Chọn ngẫu nhiên một đảo của người chơi gần đây', z.object({ not: z.number().int().optional() }), async (c, i) => { const r = await c.q.one(`SELECT id FROM (SELECT p.id FROM players p WHERE ${OPEN} AND p.id <> $3 ORDER BY p.last_seen DESC LIMIT 200) x ORDER BY random() LIMIT 1`, [c.pid, new Date(c.now), i.not ?? 0]); need(r, 'Chưa có đảo nào khác để ghé'); return { id: r.id }; });
action('island.like', 'Thả tim cho đảo, mỗi ngày một lần mỗi đảo', z.object({ id: z.number().int() }), async (c, i) => {
  need(i.id !== c.pid, 'Hãy thả tim cho đảo của người khác'); need(await c.q.one(`SELECT 1 AS x FROM players p WHERE ${OPEN} AND p.id = $3`, [c.pid, new Date(c.now), i.id]), 'Không tìm thấy đảo');
  need(await c.q.run('INSERT INTO island_likes (owner, day, visitor) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [i.id, dayKey(c.now), c.pid]), 'Hôm nay bạn đã thả tim đảo này'); c.w.push(i.id, { t: 'toast', text: `${c.me.display} đã thả tim cho đảo của bạn` }); return { likes: (await c.q.one('SELECT COUNT(*)::int AS n FROM island_likes WHERE owner = $1', [i.id]))!.n };
}, { state: false });
action('island.water', 'Tưới cây giúp bạn bè, rút ngắn thời gian lớn', z.object({ id: z.number().int(), idx: Idx }), async (c, i) => {
  need(i.id !== c.pid, 'Hãy nhờ bạn bè tưới giúp'); need(await c.q.one("SELECT 1 AS x FROM friends WHERE status = 'ok' AND ((a = $1 AND b = $2) OR (a = $2 AND b = $1))", [c.pid, i.id]), 'Chỉ tưới được cho bạn bè'); need((await bump(c.q, c.pid, 'water', c.now)) <= 20, 'Hôm nay bạn đã tưới đủ 20 ô');
  const n = await c.q.run("UPDATE farm_plots SET watered_by = $3, ready_at = ready_at - (ready_at - planted_at) * $4::float8 WHERE player_id = $1 AND idx = $2 AND watered_by IS NULL AND ready_at > $5", [i.id, i.idx, c.pid, c.cfg.farm.waterCut, new Date(c.now)]); need(n, 'Ô này không cần tưới');
  if ((await bump(c.q, c.pid, 'waterxu', c.now)) <= 5) await mintXu(c.q, c.pid, 1, 'island.water', c.now); c.w.push(i.id, { t: 'toast', text: `${c.me.display} vừa tưới cây giúp bạn` });
});
void ITEMS;
