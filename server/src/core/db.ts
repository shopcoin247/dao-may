// Lớp truy cập dữ liệu. PostgreSQL thật khi có DATABASE_URL, PGlite (Postgres nhúng) cho máy lập trình và kiểm thử.
import { readdirSync, readFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createServer, type Server } from 'node:net';
import { join, resolve } from 'node:path';

export type Row = Record<string, any>;
export interface Q { rows<T = Row>(sql: string, p?: unknown[]): Promise<T[]>; one<T = Row>(sql: string, p?: unknown[]): Promise<T | undefined>; run(sql: string, p?: unknown[]): Promise<number> }
export interface Db extends Q { tx<T>(fn: (q: Q) => Promise<T>): Promise<T>; exec(sql: string): Promise<void>; close(): Promise<void>; kind: string }

const enc = (p: unknown[] = []) => p.map((x) => (x !== null && typeof x === 'object' && !(x instanceof Date) && !Array.isArray(x) ? JSON.stringify(x) : x));
type Raw = (sql: string, p: unknown[]) => Promise<{ rows: Row[]; n: number }>;
const wrap = (raw: Raw): Q => ({
  rows: async (s, p) => (await raw(s, enc(p))).rows as never, one: async (s, p) => (await raw(s, enc(p))).rows[0] as never, run: async (s, p) => (await raw(s, enc(p))).n
});

/** Mỗi kho PGlite chỉ một tiến trình được mở, hai tiến trình cùng ghi sẽ làm hỏng kho. Hệ điều hành tự nhả khoá khi tiến trình tắt, kể cả tắt đột ngột. */
async function lockDir(dir: string): Promise<Server> {
  const id = `daomay-${createHash('sha256').update(resolve(dir).toLowerCase()).digest('hex').slice(0, 16)}`, path = process.platform === 'win32' ? `\\\\.\\pipe\\${id}` : process.platform === 'linux' ? `\0${id}` : null;
  const s = createServer((c) => c.destroy()); s.unref(); if (!path) return s;
  await new Promise<void>((ok, no) => { s.once('error', (e: NodeJS.ErrnoException) => no(e.code === 'EADDRINUSE' ? new Error('Kho dữ liệu đang được chương trình khác mở, có thể game đang chạy. Hãy tắt game trước (TatDaoMay.cmd).') : e)); s.listen(path, ok); }); return s;
}
export async function openDb(url: string | undefined, dataDir?: string): Promise<Db> {
  if (url) {
    const { default: pg } = await import('pg');
    pg.types.setTypeParser(20, Number); pg.types.setTypeParser(1700, Number);
    const pool = new pg.Pool({ connectionString: url, max: Number(process.env.DB_POOL ?? 20) });
    pool.on('error', (e) => console.error('Lỗi kết nối database', e.message));
    const of = (c: { query: (s: string, p: unknown[]) => Promise<{ rows: Row[]; rowCount: number | null }> }): Raw => async (s, p) => { const r = await c.query(s, p); return { rows: r.rows, n: r.rowCount ?? 0 }; };
    return {
      ...wrap(of(pool as never)), kind: 'postgres', close: () => pool.end(), exec: async (s) => { await pool.query(s); },
      async tx(fn) {
        for (let attempt = 0; ; attempt++) {
          const c = await pool.connect();
          try { await c.query('BEGIN'); const r = await fn(wrap(of(c as never))); await c.query('COMMIT'); return r; }
          catch (e) { await c.query('ROLLBACK').catch(() => {}); if (['40P01', '40001'].includes((e as { code?: string }).code ?? '') && attempt < 3) continue; throw e; } finally { c.release(); }
        }
      }
    };
  }
  const { PGlite } = await import('@electric-sql/pglite');
  if (dataDir) mkdirSync(dataDir, { recursive: true }); const lock = dataDir ? await lockDir(dataDir) : null;
  const lite = new PGlite({ dataDir, parsers: { 1700: Number, 20: Number } }); await lite.waitReady;
  const of = (c: { query: (s: string, p: unknown[]) => Promise<{ rows: unknown[]; affectedRows?: number }> }): Raw => async (s, p) => { const r = await c.query(s, p); return { rows: r.rows as Row[], n: r.affectedRows || r.rows.length }; };
  return { ...wrap(of(lite as never)), kind: 'pglite', close: async () => { await lite.close(); lock?.close(); }, exec: async (s) => { await lite.exec(s); }, tx: (fn) => lite.transaction((t) => fn(wrap(of(t as never)))) as never };
}

export async function migrate(db: Db, dir = join(import.meta.dirname, '../../../database/migrations')) {
  await db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, at TIMESTAMPTZ NOT NULL DEFAULT now())');
  const done = new Set((await db.rows<{ name: string }>('SELECT name FROM schema_migrations')).map((r) => r.name)), ran: string[] = [];
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) if (!done.has(f)) { await db.exec(`BEGIN;\n${readFileSync(join(dir, f), 'utf8')}\nINSERT INTO schema_migrations (name) VALUES ('${f}');\nCOMMIT;`); ran.push(f); }
  return ran;
}
