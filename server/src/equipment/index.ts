// Trang bị: mặc, tháo, nâng sao, phân rã.
import { ELS, RARITY, type El } from '../../../shared/catalog.ts';
import { action, need, z } from '../core/rpc.ts';
import { give, take } from '../core/items.ts';
import { pay } from '../economy/ledger.ts';
import type { Q } from '../core/db.ts';

const Id = z.number().int().positive();
const own = async (q: Q, pid: number, id: number) => { const g = await q.one('SELECT * FROM equipment WHERE id = $1 AND player_id = $2 FOR UPDATE', [id, pid]); need(g, 'Không tìm thấy trang bị'); need(!g.listed, 'Trang bị này đang rao bán'); return g; };

action('gear.equip', 'Mặc trang bị cho anh hùng', z.object({ id: Id, el: z.enum(ELS as [El, ...El[]]) }), async (c, i) => {
  const g = await own(c.q, c.pid, i.id); need(await c.q.one('SELECT 1 AS x FROM heroes WHERE player_id = $1 AND el = $2', [c.pid, i.el]), 'Bạn chưa có anh hùng này');
  await c.q.run('UPDATE equipment SET equipped_by = NULL WHERE player_id = $1 AND equipped_by = $2 AND slot = $3', [c.pid, i.el, g.slot]); await c.q.run('UPDATE equipment SET equipped_by = $2 WHERE id = $1', [i.id, i.el]);
});
action('gear.unequip', 'Tháo trang bị', z.object({ id: Id }), async (c, i) => { await own(c.q, c.pid, i.id); await c.q.run('UPDATE equipment SET equipped_by = NULL WHERE id = $1', [i.id]); });
action('gear.best', 'Tự mặc bộ mạnh nhất', z.object({}), async (c) => {
  need(c.me.hero, 'Hãy chọn anh hùng trước'); const all = await c.q.rows('SELECT id, slot FROM equipment WHERE player_id = $1 AND NOT listed AND (equipped_by IS NULL OR equipped_by = $2) ORDER BY (ARRAY[1,1.7,2.8,4.6,7.2])[rarity] * (1 + 0.18 * star) DESC', [c.pid, c.me.hero]);
  const best = new Map<string, number>(); for (const g of all) if (!best.has(g.slot)) best.set(g.slot, g.id);
  await c.q.run('UPDATE equipment SET equipped_by = NULL WHERE player_id = $1 AND equipped_by = $2', [c.pid, c.me.hero]); for (const id of best.values()) await c.q.run('UPDATE equipment SET equipped_by = $2 WHERE id = $1', [id, c.me.hero]);
});
action('gear.star', 'Nâng 1 sao bằng tinh thể cùng màu và Xu, luôn thành công', z.object({ id: Id }), async (c, i) => {
  const g = await own(c.q, c.pid, i.id), b = c.cfg.gear; need(g.star < b.maxStar, 'Trang bị đã đạt 5 sao');
  await take(c.q, c.pid, `tt-${RARITY[g.rarity - 1].id}`, b.crystalPerStar, 'gear.star', c.now); await pay(c.q, c.pid, 'XU', b.starXu[g.rarity - 1] * (g.star + 1), 'gear.star', c.now, { id: i.id, star: g.star + 1 });
  await c.q.run('UPDATE equipment SET star = star + 1 WHERE id = $1', [i.id]); return { star: g.star + 1 };
});
action('gear.dismantle', 'Phân rã trang bị thành tinh thể', z.object({ ids: z.array(Id).min(1).max(50) }), async (c, i) => {
  const got: Record<string, number> = {};
  for (const id of new Set(i.ids)) { const g = await own(c.q, c.pid, id); need(!g.equipped_by, 'Hãy tháo trang bị trước'); const k = `tt-${RARITY[g.rarity - 1].id}`; got[k] = (got[k] ?? 0) + c.cfg.gear.dismantle + Math.floor(g.star * c.cfg.gear.crystalPerStar * 0.5); await c.q.run('DELETE FROM equipment WHERE id = $1', [id]); }
  for (const [k, n] of Object.entries(got)) await give(c.q, c.pid, k, n, 'gear.dismantle', c.now); return { got };
});
