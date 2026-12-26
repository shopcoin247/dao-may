import { migrate, openDb } from './db.ts';
try { process.loadEnvFile(); } catch { /* bỏ qua */ }
const db = await openDb(process.env.DATABASE_URL, 'database/.local'), ran = await migrate(db); await db.close();
console.log(ran.length ? `Đã chạy: ${ran.join(', ')}` : 'Database đã mới nhất');
