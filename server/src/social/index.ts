// Cộng đồng: bạn bè, trò chuyện, tố cáo, bang hội, bảng xếp hạng.
import { action, GameError, limits, need, query, z, type Ctx } from '../core/rpc.ts';
import { bump } from '../core/items.ts';
import { pay } from '../economy/ledger.ts';

const Id = z.number().int().positive(), pairKey = (a: number, b: number) => `dm:${Math.min(a, b)}:${Math.max(a, b)}`;

// ───── Bạn bè ─────
query('friends.list', 'Danh sách bạn và lời mời', z.object({}), async (c) => { const on = new Set(c.w.online()); return (await c.q.rows("SELECT p.id, p.display AS name, p.level, p.power, p.hero, p.last_seen, f.status, f.a = $1 AS mine FROM friends f JOIN players p ON p.id = CASE WHEN f.a = $1 THEN f.b ELSE f.a END WHERE f.a = $1 OR f.b = $1 ORDER BY f.status DESC, p.last_seen DESC LIMIT 200", [c.pid])).map((r) => ({ ...r, online: on.has(r.id) })); });
query('friends.search', 'Tìm người chơi theo tên', z.object({ name: z.string().trim().min(2).max(16) }), async (c, i) => c.q.rows('SELECT id, display AS name, level, power, hero FROM players WHERE id <> $1 AND hero IS NOT NULL AND (display ILIKE $2 OR username_key LIKE lower($2)) ORDER BY last_seen DESC LIMIT 20', [c.pid, `${i.name.replace(/[%_\\]/g, '')}%`]));
action('friends.add', 'Gửi lời mời, hoặc đồng ý nếu bên kia đã mời', z.object({ id: Id }), async (c, i) => {
  need(i.id !== c.pid, 'Không thể kết bạn với chính mình'); const p = await c.q.one('SELECT display FROM players WHERE id = $1', [i.id]); need(p, 'Không tìm thấy người chơi');
  if (await c.q.run("UPDATE friends SET status = 'ok' WHERE a = $1 AND b = $2 AND status = 'pending'", [i.id, c.pid])) { c.w.push(i.id, { t: 'friend', text: `${c.me.display} đã đồng ý kết bạn` }); return { status: 'ok' }; }
  need(!(await c.q.one('SELECT 1 AS x FROM friends WHERE (a = $1 AND b = $2) OR (a = $2 AND b = $1)', [c.pid, i.id])), 'Đã gửi lời mời hoặc đã là bạn'); need((await c.q.one('SELECT COUNT(*)::int AS n FROM friends WHERE a = $1 OR b = $1', [c.pid]))!.n < 200, 'Danh sách bạn đã đầy');
  await c.q.run("INSERT INTO friends (a, b, status, at) VALUES ($1,$2,'pending',$3)", [c.pid, i.id, new Date(c.now)]); c.w.push(i.id, { t: 'friend', text: `${c.me.display} muốn kết bạn với bạn` }); return { status: 'sent' };
});
action('friends.remove', 'Hủy bạn hoặc từ chối lời mời', z.object({ id: Id }), async (c, i) => { await c.q.run('DELETE FROM friends WHERE (a = $1 AND b = $2) OR (a = $2 AND b = $1)', [c.pid, i.id]); });

// ───── Trò chuyện ─────
const guildOf = (c: Ctx) => c.q.one('SELECT m.*, g.name, g.level, g.exp, g.owner FROM guild_members m JOIN guilds g ON g.id = m.guild_id WHERE m.player_id = $1', [c.pid]);
const blocked = (c: Ctx, id: number) => c.q.one('SELECT 1 AS x FROM blocks WHERE (a = $1 AND b = $2) OR (a = $2 AND b = $1)', [c.pid, id]);
async function channel(c: Ctx, ch: string, to?: number, sending = false) {
  if (ch === 'world') return { key: 'world', send: (m: object) => c.w.broadcast(m) };
  if (ch === 'guild') { const g = await guildOf(c); need(g, 'Bạn chưa vào bang hội'); const ids = (await c.q.rows('SELECT player_id FROM guild_members WHERE guild_id = $1', [g.guild_id])).map((r) => r.player_id); return { key: `guild:${g.guild_id}`, send: (m: object) => ids.forEach((p) => c.w.push(p, m)) }; }
  need(to && to !== c.pid && (await c.q.one('SELECT 1 AS x FROM players WHERE id = $1 AND hero IS NOT NULL', [to])), 'Không tìm thấy người chơi');
  if (sending) {
    need(!(await blocked(c, to)), 'Không nhắn được cho người này');
    // Ai cũng nhắn riêng được; người lạ thì mỗi ngày mở tối đa 20 hội thoại mới để chặn rải tin.
    if (!(await c.q.one("SELECT 1 AS x FROM friends WHERE status = 'ok' AND ((a = $1 AND b = $2) OR (a = $2 AND b = $1))", [c.pid, to])) && !(await c.q.one('SELECT 1 AS x FROM dm_threads WHERE player_id = $1 AND other = $2', [c.pid, to]))) need((await bump(c.q, c.pid, 'dmnew', c.now)) <= 20, 'Hôm nay bạn đã nhắn cho quá nhiều người lạ');
  }
  return { key: pairKey(c.pid, to), send: (m: object) => { c.w.push(to, m); c.w.push(c.pid, m); } };
}
const Ch = z.object({ ch: z.enum(['world', 'guild', 'dm']), to: Id.optional() });
action('chat.send', 'Gửi tin nhắn', Ch.extend({ text: z.string().trim().min(1).max(400) }), async (c, i) => {
  need(i.text.length <= c.cfg.chat.maxLen, `Tối đa ${c.cfg.chat.maxLen} ký tự`); need(!c.me.muted_until || +new Date(c.me.muted_until) < c.now, 'Bạn đang bị cấm trò chuyện'); if (!c.w.test && !limits.chat.ok(`c${c.pid}`)) throw new GameError('Bạn nhắn nhanh quá', 'rate', 429);
  const ch = await channel(c, i.ch, i.to, true), text = i.text.replace(/\p{Cc}/gu, ' '), r = (await c.q.one('INSERT INTO messages (channel, sender, name, body, at) VALUES ($1,$2,$3,$4,$5) RETURNING id', [ch.key, c.pid, c.me.display, text, new Date(c.now)]))!; await bump(c.q, c.pid, 'chat', c.now);
  // Ghi hai hàng theo thứ tự mã người chơi để hai bên nhắn cùng lúc không khóa chéo.
  if (i.ch === 'dm') { const [a, b] = [Math.min(c.pid, i.to!), Math.max(c.pid, i.to!)]; await c.q.run('INSERT INTO dm_threads (player_id, other, last_id, read_id) VALUES ($1::bigint,$2::bigint,$3::bigint,$4::bigint),($2::bigint,$1::bigint,$3::bigint,$5::bigint) ON CONFLICT (player_id, other) DO UPDATE SET last_id = GREATEST(dm_threads.last_id, EXCLUDED.last_id), read_id = GREATEST(dm_threads.read_id, EXCLUDED.read_id)', [a, b, r.id, a === c.pid ? r.id : 0, b === c.pid ? r.id : 0]); }
  const m = { t: 'chat', ch: i.ch, id: r.id, from: c.pid, to: i.to, name: c.me.display, text, at: c.now }; ch.send(m); return m;
}, { state: false });
query('chat.history', 'Tin nhắn gần đây của kênh', Ch, async (c, i) => { const ch = await channel(c, i.ch, i.to); return (await c.q.rows('SELECT id, sender AS "from", name, body AS text, at FROM messages WHERE channel = $1 AND NOT hidden ORDER BY id DESC LIMIT $2', [ch.key, c.cfg.chat.keep])).reverse().map((m) => ({ ...m, at: +new Date(m.at) })); });
query('chat.threads', 'Danh sách hội thoại riêng, mới nhất trước', z.object({}), async (c) => { const on = new Set(c.w.online()); return (await c.q.rows("SELECT t.other AS id, p.display AS name, p.hero, p.level, CASE WHEN m.hidden THEN 'Tin nhắn đã bị ẩn' ELSE m.body END AS text, m.sender = $1 AS mine, m.at, t.last_id > t.read_id AS fresh FROM dm_threads t JOIN players p ON p.id = t.other JOIN messages m ON m.id = t.last_id WHERE t.player_id = $1 AND NOT EXISTS (SELECT 1 FROM blocks b WHERE b.a = $1 AND b.b = t.other) ORDER BY t.last_id DESC LIMIT 60", [c.pid])).map((r) => ({ ...r, at: +new Date(r.at), online: on.has(r.id) })); });
action('chat.read', 'Đánh dấu đã đọc hội thoại riêng', z.object({ id: Id }), async (c, i) => { await c.q.run('UPDATE dm_threads SET read_id = last_id WHERE player_id = $1 AND other = $2', [c.pid, i.id]); });
action('chat.block', 'Chặn hoặc bỏ chặn một người chơi. Chặn thì hủy luôn kết bạn', z.object({ id: Id, on: z.boolean() }), async (c, i) => {
  need(i.id !== c.pid && (await c.q.one('SELECT 1 AS x FROM players WHERE id = $1', [i.id])), 'Không tìm thấy người chơi'); if (!i.on) { await c.q.run('DELETE FROM blocks WHERE a = $1 AND b = $2', [c.pid, i.id]); return; }
  need((await c.q.one('SELECT COUNT(*)::int AS n FROM blocks WHERE a = $1', [c.pid]))!.n < 200, 'Danh sách chặn đã đầy'); await c.q.run('INSERT INTO blocks (a, b, at) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [c.pid, i.id, new Date(c.now)]); await c.q.run('DELETE FROM friends WHERE (a = $1 AND b = $2) OR (a = $2 AND b = $1)', [c.pid, i.id]);
});
action('chat.report', 'Tố cáo người chơi', z.object({ id: Id, message: Id.optional(), reason: z.string().trim().min(3).max(200) }), async (c, i) => { need((await bump(c.q, c.pid, 'report', c.now)) <= 5, 'Hôm nay bạn đã gửi đủ 5 tố cáo'); await c.q.run('INSERT INTO reports (reporter, target, message_id, reason, at) VALUES ($1,$2,$3,$4,$5)', [c.pid, i.id, i.message ?? null, i.reason, new Date(c.now)]); }, { state: false });

// ───── Bang hội ─────
query('guild.list', 'Danh sách bang hội', z.object({ name: z.string().trim().max(20).default('') }), async (c, i) => c.q.rows("SELECT g.id, g.name, g.level, g.notice, (SELECT COUNT(*)::int FROM guild_members m WHERE m.guild_id = g.id) AS members FROM guilds g WHERE $1 = '' OR g.name ILIKE '%' || $1 || '%' ORDER BY g.level DESC, g.exp DESC LIMIT 30", [i.name.replace(/[%_\\]/g, '')]));
query('guild.members', 'Thành viên bang của tôi', z.object({}), async (c) => { const g = await guildOf(c); need(g, 'Bạn chưa vào bang hội'); const on = new Set(c.w.online()); return (await c.q.rows("SELECT p.id, p.display AS name, p.level, p.power, p.hero, m.role, m.donated FROM guild_members m JOIN players p ON p.id = m.player_id WHERE m.guild_id = $1 ORDER BY array_position(ARRAY['owner','officer','member'], m.role), m.donated DESC", [g.guild_id])).map((r) => ({ ...r, online: on.has(r.id) })); });
action('guild.create', 'Lập bang bằng Xu', z.object({ name: z.string().trim().min(3).max(20) }), async (c, i) => { need(!(await guildOf(c)), 'Bạn đang ở trong một bang'); await pay(c.q, c.pid, 'XU', c.cfg.guild.createXu, 'guild.create', c.now); const g = await c.q.one('INSERT INTO guilds (name, name_key, owner, created_at) VALUES ($1,$2,$3,$4) ON CONFLICT (name_key) DO NOTHING RETURNING id', [i.name, i.name.normalize('NFC').toLowerCase(), c.pid, new Date(c.now)]); need(g, 'Tên bang đã có'); await c.q.run("INSERT INTO guild_members (player_id, guild_id, role, joined_at) VALUES ($1,$2,'owner',$3)", [c.pid, g.id, new Date(c.now)]); });
action('guild.join', 'Vào bang', z.object({ id: Id }), async (c, i) => { need(c.me.level >= c.cfg.guild.joinLevel, `Cần cấp ${c.cfg.guild.joinLevel}`); need(!(await guildOf(c)), 'Bạn đang ở trong một bang'); need(await c.q.one('SELECT id FROM guilds WHERE id = $1 FOR UPDATE', [i.id]), 'Bang không tồn tại'); need((await c.q.one('SELECT COUNT(*)::int AS n FROM guild_members WHERE guild_id = $1', [i.id]))!.n < c.cfg.guild.maxMembers, 'Bang đã đủ người'); await c.q.run('INSERT INTO guild_members (player_id, guild_id, joined_at) VALUES ($1,$2,$3)', [c.pid, i.id, new Date(c.now)]); });
action('guild.leave', 'Rời bang. Bang chủ rời thì chuyển quyền, hết người thì giải tán', z.object({}), async (c) => {
  const g = await guildOf(c); need(g, 'Bạn chưa vào bang hội'); await c.q.one('SELECT id FROM guilds WHERE id = $1 FOR UPDATE', [g.guild_id]); await c.q.run('DELETE FROM guild_members WHERE player_id = $1', [c.pid]); if (g.role !== 'owner') return;
  const n = await c.q.one("SELECT player_id FROM guild_members WHERE guild_id = $1 ORDER BY array_position(ARRAY['officer','member'], role), donated DESC LIMIT 1", [g.guild_id]); if (!n) { await c.q.run('DELETE FROM guilds WHERE id = $1', [g.guild_id]); return; } await c.q.run("UPDATE guild_members SET role = 'owner' WHERE player_id = $1", [n.player_id]); await c.q.run('UPDATE guilds SET owner = $2 WHERE id = $1', [g.guild_id, n.player_id]);
});
action('guild.manage', 'Bang chủ: phong phó bang, hạ chức, mời ra; phó bang: mời thành viên ra', z.object({ id: Id, act: z.enum(['officer', 'member', 'kick']) }), async (c, i) => { const g = await guildOf(c), t = await c.q.one('SELECT * FROM guild_members WHERE player_id = $1', [i.id]); need(g && t && t.guild_id === g.guild_id && i.id !== c.pid, 'Không tìm thấy thành viên'); need(g.role === 'owner' || (g.role === 'officer' && i.act === 'kick' && t.role === 'member'), 'Bạn không có quyền này'); if (i.act === 'kick') await c.q.run('DELETE FROM guild_members WHERE player_id = $1', [i.id]); else await c.q.run('UPDATE guild_members SET role = $2 WHERE player_id = $1', [i.id, i.act]); });
action('guild.notice', 'Sửa thông báo bang', z.object({ text: z.string().trim().max(200) }), async (c, i) => { const g = await guildOf(c); need(g && g.role !== 'member', 'Bạn không có quyền này'); await c.q.run('UPDATE guilds SET notice = $2 WHERE id = $1', [g.guild_id, i.text]); });
action('guild.donate', 'Góp Xu xây bang, tăng cấp bang', z.object({ xu: z.number().int().min(1).max(1000) }), async (c, i) => {
  const g = await guildOf(c); need(g, 'Bạn chưa vào bang hội'); const n = await bump(c.q, c.pid, 'donate', c.now, i.xu); need(n <= c.cfg.guild.dailyDonate, `Mỗi ngày góp tối đa ${c.cfg.guild.dailyDonate} Xu`); await pay(c.q, c.pid, 'XU', i.xu, 'guild.donate', c.now, { guild: g.guild_id });
  const x = (await c.q.one('SELECT level, exp FROM guilds WHERE id = $1 FOR UPDATE', [g.guild_id]))!; let { level, exp } = x; exp += i.xu; while (level < c.cfg.guild.maxLevel && exp >= level * c.cfg.guild.expStep) { exp -= level * c.cfg.guild.expStep; level++; }
  await c.q.run('UPDATE guilds SET level = $2, exp = $3 WHERE id = $1', [g.guild_id, level, exp]); await c.q.run('UPDATE guild_members SET donated = donated + $2 WHERE player_id = $1', [c.pid, i.xu]); return { level };
});

// ───── Bảng xếp hạng ─────
const cache = new Map<string, { at: number; rows: unknown[] }>();
const BOARDS: Record<string, string> = { power: 'power', tower: 'tower_best', arena: 'rating', farm: 'harvests' };
query('board.get', 'Bảng xếp hạng: lực chiến, tháp, đấu trường, nông trại, bang hội', z.object({ kind: z.enum(['power', 'tower', 'arena', 'farm', 'guild']) }), async (c, i) => {
  let hit = cache.get(i.kind); if (!hit || c.now - hit.at > 30e3 || c.w.test) { const rows = i.kind === 'guild' ? await c.q.rows('SELECT g.id, g.name, g.level, g.level AS score, (SELECT COALESCE(SUM(p.power),0)::bigint FROM guild_members m JOIN players p ON p.id = m.player_id WHERE m.guild_id = g.id) AS power FROM guilds g ORDER BY g.level DESC, power DESC LIMIT 50') : await c.q.rows(`SELECT id, display AS name, level, hero, ${BOARDS[i.kind]} AS score FROM players WHERE hero IS NOT NULL AND (banned_until IS NULL OR banned_until < $1) ORDER BY ${BOARDS[i.kind]} DESC, id LIMIT 50`, [new Date(c.now)]); hit = { at: c.now, rows }; cache.set(i.kind, hit); }
  const col = BOARDS[i.kind]; return { rows: hit.rows, mine: col ? { rank: (await c.q.one(`SELECT COUNT(*)::int + 1 AS n FROM players WHERE hero IS NOT NULL AND ${col} > $1`, [c.me[col]]))!.n, score: c.me[col] } : null };
});
