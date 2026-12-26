import { createApp } from './app.ts';
try { process.loadEnvFile(); } catch { /* không có .env thì dùng mặc định */ }
if (process.env.NODE_ENV === 'production' && !process.env.DATABASE_URL) throw new Error('Bản production bắt buộc có DATABASE_URL (PostgreSQL)');
const { app, db, close } = await createApp({ url: process.env.DATABASE_URL, dataDir: 'database/.local' }).catch((e: Error) => { console.error(e.message); process.exit(1); });
const port = Number(process.env.PORT ?? 8800), host = process.env.HOST ?? '127.0.0.1';
await app.listen({ port, host });
console.log(`Đảo Mây chạy tại http://localhost:${port}  (database: ${db.kind})\nTrang quản trị: http://localhost:${port}/admin`);
for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => void close().finally(() => process.exit(0)));
