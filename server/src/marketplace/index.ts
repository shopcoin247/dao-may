// Chợ P2P: hàng được giữ hộ khi rao, tiền và hàng đổi chủ trong một transaction.
import { gearName, ITEMS, PET, RARITY, type Currency, type Slot } from '../../../shared/catalog.ts';
import { HOUR } from '../../../shared/balance.ts';
import { action, need, query, z, type Ctx } from '../core/rpc.ts';
import { give, take } from '../core/items.ts';
import { acc, SYS, transfer } from '../economy/ledger.ts';
import type { World } from '../core/world.ts';
import type { Q, Row } from '../core/db.ts';

const Cur = z.enum(['H', 'XU']);
/** Giá tham chiếu để chặn giá ảo dùng chuyển tiền trá hình. Trả về null nếu không giới hạn. */
export function basePrice(c: Pick<Ctx, 'cfg'>, kind: string, r: Row): { base: number; cur: Currency } {
  if (kind === 'item') return { base: ITEMS[r.item].base, cur: ITEMS[r.item].trade! };
  if (kind === 'gear') return { base: c.cfg.market.gearBase[r.rarity - 1] * (1 + r.star * 0.5), cur: 'H' };
  return { base: PET[r.species].price * (1 + (r.level - 1) * 0.05), cur: 'H' };
}
async function canTrade(c: Ctx) { need(!c.me.trade_locked, 'Tài khoản đang bị khóa giao dịch, hãy liên hệ hỗ trợ'); need(c.me.level >= c.cfg.market.minLevel, `Cần anh hùng cấp ${c.cfg.market.minLevel} để dùng Chợ`); }

action('market.sell', 'Rao bán vật phẩm, trang bị hoặc Pet', z.object({ kind: z.enum(['item', 'gear', 'pet']), item: z.string().optional(), id: z.number().int().optional(), qty: z.number().int().min(1).max(999).default(1), price: z.number().int().min(1).max(1e8) }), async (c, i) => {
  await canTrade(c); const m = c.cfg.market; need((await c.q.one("SELECT COUNT(*)::int AS n FROM listings WHERE seller = $1 AND status = 'live'", [c.pid]))!.n < m.maxOrders, `Chỉ được rao ${m.maxOrders} món cùng lúc`);
  let item: string, info: Row = {}, ref: number | null = null, bp: { base: number; cur: Currency }, qty = 1;
  if (i.kind === 'item') { const d = ITEMS[i.item ?? '']; need(d?.trade, 'Món này không bán được'); need(i.qty <= m.maxQty, `Tối đa ${m.maxQty} món mỗi lần`); qty = i.qty; item = d.id; bp = basePrice(c, 'item', { item }); await take(c.q, c.pid, item, qty, 'market.sell', c.now); }
  else if (i.kind === 'gear') { const g = await c.q.one('SELECT * FROM equipment WHERE id = $1 AND player_id = $2 FOR UPDATE', [i.id, c.pid]); need(g && !g.listed, 'Không tìm thấy trang bị'); need(!g.equipped_by, 'Hãy tháo trang bị trước'); need(g.rarity >= m.minRarity, `Chỉ bán được trang bị từ phẩm chất ${RARITY[m.minRarity - 1].name}`); item = gearName(g.slot as Slot, g.rarity); info = { slot: g.slot, rarity: g.rarity, star: g.star }; ref = g.id; bp = basePrice(c, 'gear', g); await c.q.run('UPDATE equipment SET listed = TRUE WHERE id = $1', [g.id]); }
  else { const p = await c.q.one('SELECT * FROM pets WHERE id = $1 AND player_id = $2 FOR UPDATE', [i.id, c.pid]); need(p && !p.listed, 'Không tìm thấy Pet'); need(!p.bound, 'Pet khóa không bán được'); need(p.id !== c.me.pet_id, 'Pet này đang đi cùng bạn'); item = PET[p.species].name; info = { species: p.species, level: p.level }; ref = p.id; bp = basePrice(c, 'pet', p); await c.q.run('UPDATE pets SET listed = TRUE WHERE id = $1', [p.id]); }
  const lo = Math.max(1, Math.ceil(bp.base * m.priceMin)), hi = Math.max(lo, Math.floor(bp.base * m.priceMax)); need(i.price >= lo && i.price <= hi, `Giá mỗi món phải từ ${lo} tới ${hi} ${bp.cur === 'H' ? 'H' : 'Xu'}`);
  return c.q.one('INSERT INTO listings (seller, kind, item, ref_id, qty, price, currency, info, created_at, expires_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id', [c.pid, i.kind, item, ref, qty, i.price, bp.cur, info, new Date(c.now), new Date(c.now + m.liveHours * HOUR)]);
});

async function giveBack(q: Q, l: Row, status: string, now: number) {
  if (l.kind === 'item') await give(q, l.seller, l.item, l.qty, `market.${status}`, now); else await q.run(`UPDATE ${l.kind === 'gear' ? 'equipment' : 'pets'} SET listed = FALSE WHERE id = $1`, [l.ref_id]);
  await q.run('UPDATE listings SET status = $2 WHERE id = $1', [l.id, status]);
}
action('market.cancel', 'Gỡ món đang rao, hàng trả về kho', z.object({ id: z.number().int() }), async (c, i) => { const l = await c.q.one("SELECT * FROM listings WHERE id = $1 AND seller = $2 AND status = 'live' FOR UPDATE", [i.id, c.pid]); need(l, 'Món này không còn trên chợ'); await giveBack(c.q, l, 'cancelled', c.now); });

action('market.buy', 'Mua món đang rao', z.object({ id: z.number().int(), qty: z.number().int().min(1).max(999).default(1), price: z.number().int() }), async (c, i) => {
  await canTrade(c); const l = await c.q.one("SELECT * FROM listings WHERE id = $1 AND status = 'live' FOR UPDATE", [i.id]); need(l && +new Date(l.expires_at) > c.now, 'Món này vừa được bán hoặc đã hết hạn', 'gone'); need(l.seller !== c.pid, 'Đây là món bạn đang bán'); need(l.price === i.price, 'Giá đã thay đổi'); const n = l.kind === 'item' ? i.qty : 1; need(n <= l.qty, 'Không đủ số lượng');
  const total = l.price * n, fee = Math.min(total, Math.ceil(total * (l.currency === 'H' ? c.cfg.market.feeH : c.cfg.market.feeXu)));
  await transfer(c.q, [{ from: acc(c.pid), to: acc(l.seller), cur: l.currency, n: total }, { from: acc(l.seller), to: SYS.fee, cur: l.currency, n: fee }], { kind: 'market.trade', pid: c.pid, now: c.now, meta: { listing: l.id, seller: l.seller, item: l.item, qty: n, total, fee } });
  if (l.kind === 'item') await give(c.q, c.pid, l.item, n, 'market.buy', c.now); else await c.q.run(`UPDATE ${l.kind === 'gear' ? 'equipment' : 'pets'} SET player_id = $2, listed = FALSE WHERE id = $1`, [l.ref_id, c.pid]);
  await c.q.run("UPDATE listings SET qty = qty - $2, status = CASE WHEN qty - $2 = 0 THEN 'sold' ELSE status END WHERE id = $1", [l.id, n]);
  await c.q.run('INSERT INTO trades (listing_id, seller, buyer, kind, item, qty, total, fee, currency, at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)', [l.id, l.seller, c.pid, l.kind, l.item, n, total, fee, l.currency, new Date(c.now)]);
  const s = await c.q.one('SELECT created_ip FROM players WHERE id = $1', [l.seller]), pair = await c.q.one('SELECT COUNT(*)::int AS n FROM trades WHERE buyer = $1 AND seller = $2 AND at > $3', [c.pid, l.seller, new Date(c.now - 24 * HOUR)]);
  if (l.currency === 'H' && s!.created_ip === c.me.created_ip) c.w.flag(c.pid, 'mua-ban-cung-mang', 20, { seller: l.seller, total }); if (pair!.n >= 6) c.w.flag(c.pid, 'mua-ban-lap-lai', 15, { seller: l.seller, n: pair!.n });
  c.w.push(l.seller, { t: 'sold', text: `${ITEMS[l.item]?.name ?? l.item} x${n} đã bán được ${total - fee} ${l.currency === 'H' ? 'H' : 'Xu'}` }); return { total, fee };
});

query('market.list', 'Xem hàng trên chợ', z.object({ kind: z.enum(['all', 'item', 'gear', 'pet', 'mine']).default('all'), sort: z.enum(['new', 'cheap', 'dear']).default('new'), search: z.string().trim().max(30).default(''), before: z.number().int().default(0) }), async (c, i) => {
  const order = { new: 'l.id DESC', cheap: 'l.price ASC, l.id DESC', dear: 'l.price DESC, l.id DESC' }[i.sort], names = i.search ? Object.values(ITEMS).filter((x) => x.name.toLowerCase().includes(i.search.toLowerCase())).map((x) => x.id) : [];
  const rows = await c.q.rows(`SELECT l.id, l.kind, l.item, l.ref_id, l.qty, l.price, l.currency, l.info, l.seller, l.expires_at, p.display AS seller_name FROM listings l JOIN players p ON p.id = l.seller WHERE l.status = 'live' AND l.expires_at > $1 AND ($2 = 'all' OR ($2 = 'mine' AND l.seller = $3) OR l.kind = $2) AND ($4 = '' OR l.item ILIKE '%' || $4 || '%' OR l.item = ANY($5::text[])) ORDER BY ${order} LIMIT 31 OFFSET $6`, [new Date(c.now), i.kind, c.pid, i.search.replace(/[%_\\]/g, ''), names, i.before]);
  return { rows: rows.slice(0, 30), more: rows.length > 30, feeH: c.cfg.market.feeH, feeXu: c.cfg.market.feeXu };
});
query('market.history', 'Lịch sử mua bán của tôi', z.object({}), async (c) => c.q.rows('SELECT t.id, t.kind, t.item, t.qty, t.total, t.fee, t.currency, t.at, t.seller = $1 AS sold, p.display AS other FROM trades t JOIN players p ON p.id = CASE WHEN t.seller = $1 THEN t.buyer ELSE t.seller END WHERE t.seller = $1 OR t.buyer = $1 ORDER BY t.id DESC LIMIT 30', [c.pid]));

export async function expireListings(w: World) {
  const now = w.now(); for (const { id } of await w.db.rows("SELECT id FROM listings WHERE status = 'live' AND expires_at <= $1 LIMIT 100", [new Date(now)])) await w.db.tx(async (q) => { const l = await q.one("SELECT * FROM listings WHERE id = $1 AND status = 'live' FOR UPDATE", [id]); if (l) await giveBack(q, l, 'expired', now); });
}
