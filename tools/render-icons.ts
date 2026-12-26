// Chụp toàn bộ icon từ model 3D: mở xưởng icon trong Chrome có sẵn trên máy, lưu ra client/public/icons.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import sharp from 'sharp';
const root = join(import.meta.dirname, '..'), dir = join(root, 'client/public/icons'), vite = await createServer({ configFile: join(root, 'vite.config.ts'), server: { port: 5199 }, logLevel: 'warn' }); await vite.listen();
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('console', (m) => m.type() === 'error' && console.log(m.text()));
try {
  await p.goto('http://localhost:5199/icons-dev.html'); await p.waitForFunction('window.icons || window.iconError', null, { timeout: 90000 }); const err = await p.evaluate('window.iconError'); if (err) throw new Error(String(err));
  const icons = (await p.evaluate('window.icons')) as Record<string, string>; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true }); let bytes = 0; const list = Object.entries(icons).map(([k, v]) => [k.includes('.') ? k : `${k}.webp`, Buffer.from(v.split(',')[1], 'base64')] as const); for (const [k, v] of list) { writeFileSync(join(dir, k), v); bytes += v.length; } console.log(`${list.length} icon, ${(bytes / 1024).toFixed(0)} KB`);
  const N = 14, C = 96, sheet = await Promise.all(list.filter(([k]) => k.endsWith('webp')).map(async ([, v], i) => ({ input: await sharp(v).resize(C, C).toBuffer(), left: (i % N) * C, top: Math.floor(i / N) * C }))); await sharp({ create: { width: N * C, height: Math.ceil(sheet.length / N) * C, channels: 4, background: '#EDE6FA' } }).composite(sheet).png().toFile(process.argv[2] ?? join(root, 'docs/screenshots/icons.png'));
} finally { await b.close(); await vite.close(); }
