// Tài khoản, anh hùng, kỹ năng, nhiệm vụ ngày, điểm danh, quà sự kiện.
import { CHECKIN, ELS, HEROES, QUESTS, type El } from '../../../shared/catalog.ts';
import { DAY, dayKey } from '../../../shared/balance.ts';
import { action, bannedMsg, checkPass, GameError, hashPass, hashToken, need, newToken, open, query, z } from '../core/rpc.ts';
import { bump, claimOnce, count, give, giveMany, newPet } from '../core/items.ts';
import { mintXu, pay } from '../economy/ledger.ts';
import type { Q } from '../core/db.ts';

const Cred = z.object({ username: z.string().trim().min(3).max(16).regex(/^[\p{L}\p{N}_]+$/u), password: z.string().min(8).max(100) });
const El5 = z.enum(ELS as [El, ...El[]]);
const session = async (q: Q, pid: number, ip: string, now: number) => { const token = newToken(); await q.run('INSERT INTO sessions (token_hash, player_id, ip, created_at, expires_at) VALUES ($1,$2,$3,$4,$5)', [hashToken(token), pid, ip, new Date(now), new Date(now + 30 * DAY)]); return token; };

open('auth.register', 'Tạo tài khoản, trả về token phiên', Cred, async (c, i) => {
  const hash = await hashPass(i.password), at = new Date(c.now);
  return c.w.db.tx(async (q) => {
    const same = await q.one('SELECT COUNT(*)::int AS n FROM players WHERE created_ip = $1 AND created_at > $2', [c.ip, new Date(c.now - DAY)]);
    if (!c.w.test && same!.n >= 20) throw new GameError('Mạng này đã tạo quá nhiều tài khoản hôm nay', 'rate');
    const p = await q.one('INSERT INTO players (username, username_key, pass_hash, display, created_at, last_seen, created_ip) VALUES ($1,$2,$3,$1,$4,$4,$5) ON CONFLICT (username_key) DO NOTHING RETURNING id', [i.username, i.username.normalize('NFC').toLowerCase(), hash, at, c.ip]);
    if (!p) throw new GameError('Tên này đã có người dùng', 'taken');
    await mintXu(q, p.id, c.cfg.economy.starterXu, 'starter', c.now); await give(q, p.id, 'hat-ca-chua', 4, 'starter', c.now); await give(q, p.id, 'ngo-nuong', 2, 'starter', c.now);
    if (same!.n >= 4) c.w.flag(p.id, 'nhieu-tai-khoan-cung-mang', 10, { ip: c.ip, n: same!.n + 1 });
    return { token: await session(q, p.id, c.ip, c.now) };
  });
});
open('auth.login', 'Đăng nhập, trả về token phiên', Cred, async (c, i) => {
  const p = await c.q.one('SELECT * FROM players WHERE username_key = $1', [i.username.normalize('NFC').toLowerCase()]);
  if (!p || !(await checkPass(i.password, p.pass_hash))) throw new GameError('Sai tên hoặc mật khẩu', 'login', 401);
  const ban = bannedMsg(p, c.now); if (ban) throw new GameError(ban, 'banned', 403);
  return { token: await session(c.q, p.id, c.ip, c.now) };
});
action('auth.logout', 'Hủy mọi phiên đăng nhập của tài khoản', z.object({}), async (c) => { await c.q.run('DELETE FROM sessions WHERE player_id = $1', [c.pid]); }, { state: false });
query('config.get', 'Bảng số cân bằng hiện hành', z.object({}), async (c) => ({ version: c.w.cfgVersion, balance: c.cfg }));
action('me.state', 'Toàn bộ trạng thái người chơi, ghi nhận đăng nhập ngày', z.object({}), async (c) => { await c.q.run('UPDATE players SET last_seen = $2 WHERE id = $1', [c.pid, new Date(c.now)]); if (!(await count(c.q, c.pid, 'login', c.now))) await bump(c.q, c.pid, 'login', c.now); });
action('me.rename', 'Đổi tên hiển thị', z.object({ name: z.string().trim().min(2).max(16) }), async (c, i) => { await c.q.run('UPDATE players SET display = $2 WHERE id = $1', [c.pid, i.name]); });
query('player.view', 'Hồ sơ công khai của một người chơi', z.object({ id: z.number().int() }), async (c, i) => {
  const p = await c.q.one('SELECT * FROM players WHERE id = $1', [i.id]); need(p, 'Không tìm thấy người chơi'); const f = p.hero ? await c.w.fighter(c.q, p) : null;
  const g = await c.q.one('SELECT g.name FROM guild_members m JOIN guilds g ON g.id = m.guild_id WHERE m.player_id = $1', [i.id]), fr = await c.q.one('SELECT status, a FROM friends WHERE (a = $1 AND b = $2) OR (a = $2 AND b = $1)', [c.pid, i.id]);
  return { id: p.id, name: p.display, level: p.level, power: p.power, towerBest: p.tower_best, rating: p.rating, wins: p.wins, losses: p.losses, hero: p.hero, pet: f?.pet ?? null, look: f?.look ?? {}, stats: f?.stats ?? null, guild: g?.name ?? null, friend: fr ? (fr.status === 'ok' ? 'ok' : fr.a === c.pid ? 'sent' : 'incoming') : null, online: c.w.online().includes(p.id) };
});

action('hero.starter', 'Chọn anh hùng đầu tiên (miễn phí, kèm Pet Mão khóa)', z.object({ el: El5 }), async (c, i) => {
  need(!(await c.q.one('SELECT 1 AS x FROM heroes WHERE player_id = $1', [c.pid])), 'Bạn đã chọn anh hùng rồi');
  await c.q.run('INSERT INTO heroes (player_id, el) VALUES ($1,$2)', [c.pid, i.el]); const pet = await newPet(c.q, c.cfg, c.pid, 'mao', c.now, true);
  await c.q.run('UPDATE players SET hero = $2, pet_id = $3 WHERE id = $1', [c.pid, i.el, pet.id]);
  await c.q.run("INSERT INTO equipment (player_id, slot, rarity, equipped_by, created_at) VALUES ($1,'kiem',1,$2,$3)", [c.pid, i.el, new Date(c.now)]);
});
action('hero.buy', 'Mở thêm anh hùng bằng H', z.object({ el: El5 }), async (c, i) => {
  need(c.me.hero, 'Hãy chọn anh hùng đầu tiên'); need(!(await c.q.one('SELECT 1 AS x FROM heroes WHERE player_id = $1 AND el = $2', [c.pid, i.el])), 'Bạn đã có anh hùng này');
  await pay(c.q, c.pid, 'H', c.cfg.economy.heroPrice, 'hero.buy', c.now, { el: i.el }); await c.q.run('INSERT INTO heroes (player_id, el) VALUES ($1,$2)', [c.pid, i.el]);
});
action('hero.select', 'Chọn anh hùng ra trận', z.object({ el: El5 }), async (c, i) => { need(await c.q.one('SELECT 1 AS x FROM heroes WHERE player_id = $1 AND el = $2', [c.pid, i.el]), 'Bạn chưa có anh hùng này'); await c.q.run('UPDATE players SET hero = $2 WHERE id = $1', [c.pid, i.el]); });
action('hero.skill', 'Nâng cấp kỹ năng bằng Xu', z.object({ el: El5, skill: z.number().int().min(0).max(2) }), async (c, i) => {
  const h = await c.q.one('SELECT level, skills FROM heroes WHERE player_id = $1 AND el = $2', [c.pid, i.el]); need(h, 'Bạn chưa có anh hùng này');
  const s = [...h.skills] as number[], lv = s[i.skill]; need(h.level >= c.cfg.hero.unlock[i.skill], `Kỹ năng mở ở cấp ${c.cfg.hero.unlock[i.skill]}`); need(lv < c.cfg.hero.skillMax, 'Kỹ năng đã tối đa'); need(h.level >= lv * 5, `Cần anh hùng cấp ${lv * 5}`);
  await pay(c.q, c.pid, 'XU', c.cfg.hero.skillXu * lv, 'hero.skill', c.now, { el: i.el, skill: HEROES[i.el].skills[i.skill].id, to: lv + 1 }); s[i.skill]++;
  await c.q.run('UPDATE heroes SET skills = $3 WHERE player_id = $1 AND el = $2', [c.pid, i.el, JSON.stringify(s)]);
});

action('quest.claim', 'Nhận thưởng nhiệm vụ ngày', z.object({ id: z.string() }), async (c, i) => {
  const k = QUESTS.find((x) => x.id === i.id); need(k, 'Nhiệm vụ không tồn tại'); need((await count(c.q, c.pid, k.metric, c.now)) >= k.goal, 'Bạn chưa hoàn thành nhiệm vụ');
  await claimOnce(c.q, c.pid, `q:${dayKey(c.now)}:${k.id}`, c.now); await mintXu(c.q, c.pid, k.xu, 'quest', c.now, { id: k.id }); await giveMany(c.q, c.pid, k.items, 'quest', c.now);
});
action('checkin.claim', 'Điểm danh 7 ngày', z.object({}), async (c) => {
  need(c.cfg.checkin.enabled, 'Điểm danh đang tạm đóng'); const today = dayKey(c.now); need(c.me.checkin_day !== today, 'Hôm nay bạn đã điểm danh');
  const streak = c.me.checkin_day === dayKey(c.now - DAY) ? (c.me.checkin_streak % 7) + 1 : 1, r = CHECKIN[streak - 1];
  await c.q.run('UPDATE players SET checkin_day = $2, checkin_streak = $3 WHERE id = $1', [c.pid, today, streak]);
  if (r.xu) await mintXu(c.q, c.pid, r.xu, 'checkin', c.now); await giveMany(c.q, c.pid, r.items, 'checkin', c.now); return { streak, reward: r };
});
action('event.claim', 'Nhận quà sự kiện', z.object({ id: z.number().int() }), async (c, i) => {
  const e = c.w.liveEvents(c.now).find((x) => x.id === i.id && x.kind === 'gift'); need(e, 'Sự kiện đã kết thúc'); need(c.me.hero, 'Hãy chọn anh hùng trước');
  await claimOnce(c.q, c.pid, `ev:${e.id}`, c.now); if (e.reward.xu) await mintXu(c.q, c.pid, e.reward.xu, 'event', c.now, { id: e.id }); await giveMany(c.q, c.pid, e.reward.items, 'event', c.now); return { reward: e.reward };
});
