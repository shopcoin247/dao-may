// Lắp ráp máy chủ: HTTP, API, tệp tĩnh, WebSocket.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import Fastify from 'fastify';
import compress from '@fastify/compress';
import fastifyStatic from '@fastify/static';
import { migrate, openDb } from './core/db.ts';
import { World } from './core/world.ts';
import { callAdmin, callRpc, GameError, limits } from './core/rpc.ts';
import { attachRealtime } from './maps/realtime.ts';
import './characters/index.ts'; import './pets/index.ts'; import './equipment/index.ts'; import './farming/index.ts'; import './battle/index.ts';
import './marketplace/index.ts'; import './economy/index.ts'; import './social/index.ts'; import './admin/index.ts';

export async function createApp(o: { url?: string; dataDir?: string; test?: boolean } = {}) {
  const db = await openDb(o.url, o.dataDir); await migrate(db); const w = new World(db); w.test = !!o.test; await w.load();
  const app = Fastify({ logger: false, bodyLimit: 64 * 1024, trustProxy: process.env.TRUST_PROXY === '1', routerOptions: { maxParamLength: 80 } });
  await app.register(compress, { global: true, threshold: 1024 });
  // Chỉ website được khai báo mới được đặt game trong khung.
  const frame = `frame-ancestors 'self' ${(process.env.EMBED_ORIGINS ?? '').split(',').map((x) => x.trim()).filter((x) => /^https?:\/\/[\w.:*-]+$/.test(x)).join(' ')}`.trim();
  app.addHook('onSend', async (req, rep) => { rep.header('X-Content-Type-Options', 'nosniff').header('Referrer-Policy', 'same-origin'); if (req.url.startsWith('/admin')) rep.header('X-Frame-Options', 'DENY').header('Content-Security-Policy', "frame-ancestors 'none'"); else rep.header('Content-Security-Policy', frame); if (req.url.startsWith('/api')) rep.header('Cache-Control', 'no-store'); });
  app.setErrorHandler((e: Error & { statusCode?: number; code?: string }, req, rep) => {
    if (e instanceof GameError) return rep.code(e.status).send({ error: e.message, code: e.code });
    if (e.code === '23505') return rep.code(409).send({ error: 'Yêu cầu này đã được xử lý', code: 'duplicate' });
    if (e.statusCode && e.statusCode < 500) return rep.code(e.statusCode).send({ error: 'Yêu cầu không hợp lệ', code: 'bad' });
    console.error(req.url, e); return rep.code(500).send({ error: 'Máy chủ gặp lỗi, thử lại sau', code: 'server' });
  });
  const token = (h: string | undefined) => (h?.startsWith('Bearer ') ? h.slice(7) : undefined);
  app.post<{ Params: { name: string } }>('/api/admin/:name', (req) => callAdmin(w, req.params.name, req.body, token(req.headers.authorization), req.ip));
  app.post<{ Params: { name: string } }>('/api/:name', (req) => callRpc(w, req.params.name, req.body, token(req.headers.authorization), req.ip));
  app.get('/healthz', async () => { await db.one('SELECT 1 AS ok'); return { ok: true, db: db.kind, online: w.online().length }; });
  const dist = process.env.GAME_DIST ?? join(import.meta.dirname, '../../dist');
  if (existsSync(dist)) {
    await app.register(fastifyStatic, { root: dist, setHeaders: (res, p) => { res.header('Cache-Control', /[\\/]assets[\\/]/.test(p) ? 'public, max-age=31536000, immutable' : /[\\/](models|icons)[\\/]/.test(p) ? 'public, max-age=86400' : 'no-cache'); } });
    app.get('/admin', (_q, r) => r.sendFile('admin.html'));
  }
  const stopRt = attachRealtime(app.server, w), sweep = setInterval(() => { for (const l of Object.values(limits)) l.sweep(); void db.run('DELETE FROM sessions WHERE expires_at < $1', [new Date(w.now())]).catch(() => {}); }, 600e3);
  return { app, w, db, close: async () => { clearInterval(sweep); stopRt(); await app.close(); await db.close(); } };
}
