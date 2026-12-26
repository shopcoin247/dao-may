// Bộ đăng ký API. Mỗi lệnh khai báo tên, dữ liệu vào (zod) và hàm xử lý, tự có xác thực, khóa người chơi và transaction.
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { z } from 'zod';
import type { Balance } from '../../../shared/balance.ts';
import type { Db, Q, Row } from './db.ts';
import type { World } from './world.ts';

export class GameError extends Error { code: string; status: number; constructor(message: string, code = 'game', status = 400) { super(message); this.code = code; this.status = status; } }
export const need: (c: unknown, msg: string, code?: string) => asserts c = (c, msg, code) => { if (!c) throw new GameError(msg, code); };

export interface Ctx { w: World; q: Q; pid: number; me: Row; cfg: Balance; now: number; ip: string }
export interface AdminCtx { w: World; q: Q; admin: { id: number; username: string; role: Role }; cfg: Balance; now: number; ip: string; audit(action: string, target: unknown, detail?: Row): Promise<void> }
export type Role = 'support' | 'operator' | 'finance' | 'super';
interface Def { name: string; doc: string; schema: z.ZodType; auth: boolean; write: boolean; state: boolean; roles?: Role[]; fn: (c: never, i: never) => Promise<unknown> }
export const registry = new Map<string, Def>(), adminRegistry = new Map<string, Def>();

/** Lệnh thay đổi dữ liệu: khóa hàng người chơi (chống chạy đua), chạy trong transaction, trả kèm trạng thái mới. */
export const action = <S extends z.ZodType>(name: string, doc: string, schema: S, fn: (c: Ctx, i: z.infer<S>) => Promise<unknown>, o: { state?: boolean } = {}) => { registry.set(name, { name, doc, schema, auth: true, write: true, state: o.state ?? true, fn: fn as never }); };
/** Lệnh chỉ đọc. */
export const query = <S extends z.ZodType>(name: string, doc: string, schema: S, fn: (c: Ctx, i: z.infer<S>) => Promise<unknown>) => { registry.set(name, { name, doc, schema, auth: true, write: false, state: false, fn: fn as never }); };
export const open = <S extends z.ZodType>(name: string, doc: string, schema: S, fn: (c: Ctx, i: z.infer<S>) => Promise<unknown>) => { registry.set(name, { name, doc, schema, auth: false, write: true, state: false, fn: fn as never }); };
export const adminRpc = <S extends z.ZodType>(name: string, doc: string, roles: Role[] | null, schema: S, fn: (c: AdminCtx, i: z.infer<S>) => Promise<unknown>) => { adminRegistry.set(name, { name, doc, schema, auth: roles !== null, write: true, state: false, roles: roles ?? undefined, fn: fn as never }); };

const kdf = promisify(scrypt) as (p: string, s: Buffer, n: number) => Promise<Buffer>;
export const hashPass = async (p: string) => { const s = randomBytes(16); return `${s.toString('hex')}:${(await kdf(p, s, 32)).toString('hex')}`; };
export const checkPass = async (p: string, h: string) => { const [s, k] = h.split(':'); return timingSafeEqual(await kdf(p, Buffer.from(s, 'hex'), 32), Buffer.from(k, 'hex')); };
export const newToken = () => randomBytes(32).toString('base64url');
export const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');

/** Giới hạn tần suất dạng xô nước, theo khóa bất kỳ. */
export class Limiter {
  private m = new Map<string, { n: number; t: number }>(); private rate: number; private burst: number;
  constructor(perSec: number, burst: number) { this.rate = perSec; this.burst = burst; }
  ok(key: string, now = Date.now()) { const b = this.m.get(key) ?? { n: this.burst, t: now }; b.n = Math.min(this.burst, b.n + ((now - b.t) / 1000) * this.rate); b.t = now; this.m.set(key, b); if (b.n < 1) return false; b.n--; return true; }
  sweep(now = Date.now()) { for (const [k, b] of this.m) if (now - b.t > 600e3) this.m.delete(k); }
}
export const limits = { api: new Limiter(12, 40), auth: new Limiter(0.2, 10), chat: new Limiter(0.2, 5), visit: new Limiter(1 / 600, 1) };

const parse = (d: Def, input: unknown) => { const r = d.schema.safeParse(input ?? {}); if (!r.success) throw new GameError('Dữ liệu gửi lên không hợp lệ', 'invalid'); return r.data; };
export async function playerByToken(db: Q, token: string | undefined, now: number) {
  if (!token) return undefined;
  return db.one('SELECT p.* FROM sessions s JOIN players p ON p.id = s.player_id WHERE s.token_hash = $1 AND s.expires_at > $2', [hashToken(token), new Date(now)]);
}
export const bannedMsg = (p: Row, now: number) => (p.banned_until && +new Date(p.banned_until) > now ? `Tài khoản đang bị khóa. Lý do: ${p.ban_reason ?? 'vi phạm luật chơi'}` : null);

export async function callRpc(w: World, name: string, input: unknown, token: string | undefined, ip: string): Promise<unknown> {
  const d = registry.get(name); if (!d) throw new GameError('Không có lệnh này', 'notfound', 404);
  const now = w.now(), db: Db = w.db;
  if (!d.auth) { if (!w.test && !limits.auth.ok(`${ip}:${name}`)) throw new GameError('Thử lại sau ít phút nhé', 'rate', 429); return d.fn({ w, q: db, pid: 0, me: {}, cfg: w.cfg, now, ip } as never, parse(d, input) as never); }
  const p = await playerByToken(db, token, now); if (!p) throw new GameError('Phiên đăng nhập đã hết hạn', 'auth', 401);
  const ban = bannedMsg(p, now); if (ban) throw new GameError(ban, 'banned', 403);
  if (!w.test && !limits.api.ok(`p${p.id}`)) { w.flag(p.id, 'spam-api', 5, { name }); throw new GameError('Thao tác nhanh quá, chờ một chút nhé', 'rate', 429); }
  const i = parse(d, input), base = { w, pid: p.id as number, cfg: w.cfg, now, ip };
  if (!d.write) return { data: await d.fn({ ...base, q: db, me: p } as never, i as never) };
  const after: (() => void)[] = [];
  const out = await db.tx(async (q) => {
    const me = (await q.one('SELECT * FROM players WHERE id = $1 FOR UPDATE', [p.id]))!;
    const data = await d.fn({ ...base, q, me } as never, i as never);
    return { data, state: d.state ? await w.state(q, p.id, now) : undefined };
  });
  after.forEach((f) => f()); return out;
}

export async function callAdmin(w: World, name: string, input: unknown, token: string | undefined, ip: string): Promise<unknown> {
  const d = adminRegistry.get(name); if (!d) throw new GameError('Không có lệnh này', 'notfound', 404);
  const now = w.now(); let admin: Row | undefined;
  if (d.auth) {
    admin = token ? await w.db.one('SELECT a.id, a.username, a.role FROM admin_sessions s JOIN admins a ON a.id = s.admin_id WHERE s.token_hash = $1 AND s.expires_at > $2 AND a.active', [hashToken(token), new Date(now)]) : undefined;
    if (!admin) throw new GameError('Cần đăng nhập quản trị', 'auth', 401);
    if (admin.role !== 'super' && !d.roles!.includes(admin.role)) throw new GameError('Vai trò của bạn không có quyền này', 'forbidden', 403);
  } else if (!w.test && !limits.auth.ok(`adm:${ip}`)) throw new GameError('Thử lại sau ít phút', 'rate', 429);
  const i = parse(d, input);
  return { data: await w.db.tx(async (q) => d.fn({ w, q, admin, cfg: w.cfg, now, ip, audit: async (a: string, target: unknown, detail: Row = {}) => { await q.run('INSERT INTO audit_log (admin_id, action, target, detail, ip, at) VALUES ($1,$2,$3,$4,$5,$6)', [admin!.id, a, target === null ? null : String(target), detail, ip, new Date(now)]); } } as never, i as never)) };
}
export { z };
