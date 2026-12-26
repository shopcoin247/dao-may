// Khung chạy game thật trong Chrome cỡ điện thoại: máy chủ thử trong bộ nhớ + bản build trong dist.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Page } from 'playwright-core';
import { boot } from '../helpers.ts';
export const dir = join(import.meta.dirname, '../../docs/screenshots'); mkdirSync(dir, { recursive: true });
export async function start() {
  const b = await boot(), url = await b.app.listen({ port: 0, host: '127.0.0.1' }), chrome = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] }), errors: string[] = [];
  const page = async (token?: string, size = { width: 412, height: 892 }, level = 'mid') => { const c = await chrome.newContext({ viewport: size, deviceScaleFactor: 1.5, hasTouch: true, isMobile: true, locale: 'vi-VN' }); await c.addInitScript(`if(!localStorage.getItem('dm.quality'))localStorage.setItem('dm.quality','${level}');${token ? `localStorage.setItem('dm.token','${token}');` : ''}`); const p = await c.newPage(); p.on('pageerror', (e) => errors.push(`pageerror ${e.message}\n${e.stack?.split('\n').slice(1, 4).join('\n')}`)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text())); p.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()} ${r.request().postData()?.slice(0, 80) ?? ''}`)); await p.goto(`${url}/?debug`); return p; };
  const go = async (p: Page, route: string, arg: unknown = null, ms = 900) => { await p.evaluate(([r, a]) => (window as any).dm.go(r, a), [route, arg] as const); await p.waitForTimeout(ms); };
  const shot = (p: Page, name: string) => p.screenshot({ path: join(dir, `${name}.jpg`), type: 'jpeg', quality: 80 });
  const perf = (p: Page) => p.evaluate(() => { const s = (window as any).dm.stage, i = s.renderer.info; return { fps: Math.round(s.fps), calls: i.render.calls, tris: i.render.triangles, tex: i.memory.textures, geo: i.memory.geometries }; });
  return { ...b, url, chrome, errors, page, go, shot, perf, stop: async () => { await chrome.close(); await b.close(); } };
}
