// Pet: chọn đi cùng, cho ăn, đặt tên, ấp trứng, mua thẳng.
import { ITEMS, PET, PETS } from '../../../shared/catalog.ts';
import { action, need, z } from '../core/rpc.ts';
import { bump, newPet, petExp, pick, take } from '../core/items.ts';
import { pay } from '../economy/ledger.ts';
import type { Q } from '../core/db.ts';

const Id = z.number().int().positive();
const own = async (q: Q, pid: number, id: number) => { const p = await q.one('SELECT * FROM pets WHERE id = $1 AND player_id = $2 FOR UPDATE', [id, pid]); need(p, 'Không tìm thấy Pet'); need(!p.listed, 'Pet này đang rao bán'); return p; };

action('pet.select', 'Chọn Pet đi cùng', z.object({ id: Id }), async (c, i) => { await own(c.q, c.pid, i.id); await c.q.run('UPDATE players SET pet_id = $2 WHERE id = $1', [c.pid, i.id]); });
action('pet.rename', 'Đặt tên cho Pet', z.object({ id: Id, name: z.string().trim().min(1).max(12) }), async (c, i) => { await own(c.q, c.pid, i.id); await c.q.run('UPDATE pets SET nick = $2 WHERE id = $1', [i.id, i.name]); });
action('pet.feed', 'Cho Pet ăn để lên cấp', z.object({ id: Id, item: z.string(), qty: z.number().int().min(1).max(50) }), async (c, i) => {
  const p = await own(c.q, c.pid, i.id), it = ITEMS[i.item]; need(it?.petExp, 'Pet không ăn món này'); need(p.level < c.cfg.pet.maxLevel, 'Pet đã đạt cấp tối đa');
  await take(c.q, c.pid, i.item, i.qty, 'pet.feed', c.now); await bump(c.q, c.pid, 'petfeed', c.now); return petExp(c.q, c.cfg, i.id, it.petExp * i.qty * c.w.mult('exp'));
});
action('pet.hatch', 'Ấp Trứng Bí Ẩn, ra 1 trong 12 Pet con giáp', z.object({}), async (c) => { await take(c.q, c.pid, 'trung-bi-an', 1, 'pet.hatch', c.now); return newPet(c.q, c.cfg, c.pid, pick(PETS.filter((p) => p.rate > 0).map((p) => [p.id, p.rate])), c.now); });
action('pet.buy', 'Mua thẳng Pet bằng H, không ngẫu nhiên', z.object({ species: z.string() }), async (c, i) => { const d = PET[i.species]; need(d, 'Pet không tồn tại'); await pay(c.q, c.pid, 'H', d.price, 'pet.buy', c.now, { species: d.id }); return newPet(c.q, c.cfg, c.pid, d.id, c.now); });
