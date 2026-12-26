// Game nằm trong một website khác: trang được phép thì chơi được, trang lạ thì trình duyệt chặn.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { start, dir } from './lib.ts';
import { join } from 'node:path';
let game = ''; const html = () => `<!DOCTYPE html><meta charset="utf-8"><body style="margin:0;font-family:sans-serif"><header style="padding:14px;background:#222;color:#fff">Website của tôi</header><script src="${game}/embed.js" data-height="760px"></script>`;
const site = () => new Promise<{ url: string; close(): void }>((r) => { const s = createServer((_q, a) => a.setHeader('content-type', 'text/html').end(html())); s.listen(0, '127.0.0.1', () => r({ url: `http://127.0.0.1:${(s.address() as { port: number }).port}`, close: () => s.close() })); });
const ok = await site(), bad = await site(); process.env.EMBED_ORIGINS = ok.url; const t = await start(); game = t.url;
try {
  const c = await t.chrome.newContext({ viewport: { width: 1100, height: 820 } }), p = await c.newPage(), f = p.frameLocator('iframe'); p.setDefaultTimeout(12000);
  await p.goto(ok.url); await f.getByLabel('Tên người chơi').fill(`web${Math.random().toString(36).slice(2, 8)}`); await f.getByLabel('Mật khẩu').fill('matkhau-thu-nghiem'); await f.getByRole('button', { name: 'Bắt đầu chơi' }).click(); await f.getByRole('button', { name: /^Chọn / }).click(); await f.getByText('Lực chiến').waitFor(); await p.waitForTimeout(1800); await p.screenshot({ path: join(dir, 'gan-website.jpg'), type: 'jpeg', quality: 80 }); await p.reload(); await f.getByText('Lực chiến').waitFor(); console.log('✓ chơi được trong website, tải lại vẫn giữ đăng nhập');
  await p.goto(bad.url); await p.waitForTimeout(1500); assert.equal(await f.getByText('Mây').count(), 0); console.log('✓ website lạ bị chặn'); console.log('GẮN WEBSITE: ĐẠT');
} catch (e) { console.error(e); process.exitCode = 1; } finally { ok.close(); bad.close(); await t.stop(); } process.exit();
