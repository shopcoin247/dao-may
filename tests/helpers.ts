import { createApp } from '../server/src/app.ts';
import { hashPass } from '../server/src/core/rpc.ts';
import { acc, SYS, transfer } from '../server/src/economy/ledger.ts';

export type Any = any;
/** Máy chủ thử nghiệm. Mặc định PGlite trong bộ nhớ; đặt TEST_DATABASE_URL để chạy trên PostgreSQL thật. */
export async function boot() {
  const a = await createApp({ test: true, url: process.env.TEST_DATABASE_URL });
  const post = async (path: string, body: unknown, token?: string) => { const r = await a.app.inject({ method: 'POST', url: `/api/${path}`, payload: body as object, headers: token ? { authorization: `Bearer ${token}` } : {} }); return { status: r.statusCode, body: r.json() as Any }; };
  const tag = Math.random().toString(36).slice(2, 7); let n = 0;
  const player = async (el = 'kim', level = 1) => {
    const username = `p${tag}${++n}`, r = await post('auth.register', { username, password: 'matkhau-thu-1' }); if (r.status !== 200) throw new Error(JSON.stringify(r.body));
    const token = r.body.token, call = async (name: string, body: unknown = {}) => { const x = await post(name, body, token); if (x.status !== 200) throw Object.assign(new Error(x.body.error), { code: x.body.code, status: x.status }); return x.body as Any; };
    const st = (await call('hero.starter', { el })).state, id = st.me.id as number;
    if (level > 1) { await a.db.run('UPDATE heroes SET level = $2 WHERE player_id = $1', [id, level]); await call('me.state'); }
    return { id, token, username, call, state: async () => (await call('me.state')).state as Any, fail: async (name: string, body: unknown = {}) => { try { await call(name, body); } catch (e) { return e as Error & { code: string }; } throw new Error(`${name} đáng lẽ phải bị từ chối`); } };
  };
  const fund = (id: number, cur: 'H' | 'XU', amount: number) => a.db.tx((q) => transfer(q, [{ from: SYS.admin, to: acc(id), cur, n: amount }], { kind: 'test', pid: id, now: a.w.now() }));
  const admin = async (role = 'super') => { const username = `a${tag}${++n}`; await a.db.run('INSERT INTO admins (username, pass_hash, role, created_at) VALUES ($1,$2,$3,now())', [username, await hashPass('mat-khau-quan-tri'), role]); const t = (await post('admin/login', { username, password: 'mat-khau-quan-tri' })).body.data.token; return async (name: string, body: unknown = {}) => { const x = await post(`admin/${name}`, body, t); if (x.status !== 200) throw Object.assign(new Error(x.body.error), { code: x.body.code }); return x.body.data as Any; }; };
  return { ...a, post, player, fund, admin, skip: (ms: number) => { a.w.offset += ms; } };
}
export type Boot = Awaited<ReturnType<typeof boot>>;
