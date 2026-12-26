// Tạo quản trị viên đầu tiên: npm run admin:create -- <tên> [vai trò]. Mật khẩu ngẫu nhiên ghi vào .admin-credentials (không commit).
// Máy chủ dùng PGlite phải tắt trước khi chạy lệnh này; dùng PostgreSQL thì không cần.
import { randomBytes } from 'node:crypto';
import { appendFileSync } from 'node:fs';
import { migrate, openDb } from '../core/db.ts';
import { hashPass } from '../core/rpc.ts';
try { process.loadEnvFile(); } catch { /* bỏ qua */ }
const [name = 'admin', role = 'super'] = process.argv.slice(2), pass = randomBytes(15).toString('base64url');
const db = await openDb(process.env.DATABASE_URL, 'database/.local'); await migrate(db);
await db.run('INSERT INTO admins (username, pass_hash, role, created_at) VALUES ($1,$2,$3,now()) ON CONFLICT (username) DO UPDATE SET pass_hash = $2, role = $3, active = TRUE', [name, await hashPass(pass), role]);
appendFileSync('.admin-credentials', `${new Date().toISOString()} ${name} (${role}) ${pass}\n`); await db.close();
console.log(`Đã tạo quản trị viên "${name}" (${role}). Mật khẩu nằm trong tệp .admin-credentials`);
