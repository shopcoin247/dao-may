// Đo tải lần đầu, số lần vẽ và tốc độ khung hình khi CPU bị hãm 6 lần, có 25 người trong Quảng Trường.
import { WebSocket } from 'ws';
import { ELS, PETS } from '../../shared/catalog.ts';
import { newPet } from '../../server/src/core/items.ts';
import { start } from './lib.ts';
const t = await start();
try {
  const me = await t.player('kim', 20), bots: WebSocket[] = [], lag: number[] = [];
  for (let i = 0; i < 25; i++) { const b = await t.player(ELS[i % 5], 10); await t.db.tx((q) => newPet(q, t.w.cfg, b.id, PETS[i % 16].id, t.w.now())); const pets = (await b.state()).pets; await b.call('pet.select', { id: pets.at(-1).id }); const s = new WebSocket(`${t.url.replace('http', 'ws')}/ws`); s.on('open', () => s.send(JSON.stringify({ t: 'auth', token: b.token }))); let x = 0, z = 7, a = i; s.on('message', (m) => { const d = JSON.parse(String(m)); if (d.t === 'ready') s.send(JSON.stringify({ t: 'join', map: 'plaza' })); if (d.t === 'room') { x = d.me.x; z = d.me.z; } if (d.t === 'fix') { x = d.x; z = d.z; } }); setInterval(() => { a += 0.12; x += Math.cos(a) * 0.4; z += Math.sin(a) * 0.4; if (s.readyState === 1) s.send(JSON.stringify({ t: 'move', x, z, r: a, m: 1 })); }, 120); bots.push(s); }
  setInterval(() => { const n = performance.now(); setImmediate(() => lag.push(performance.now() - n)); }, 100);
  for (const level of ['low', 'mid', 'high']) {
    const c = await t.chrome.newContext({ viewport: { width: 412, height: 892 }, deviceScaleFactor: 2.6, hasTouch: true, isMobile: true }); await c.addInitScript(`localStorage.setItem('dm.quality','${level}');localStorage.setItem('dm.token','${me.token}')`); const p = await c.newPage(), cdp = await c.newCDPSession(p); let bytes = 0, n = 0; await cdp.send('Network.enable'); cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; n++; }); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 }); const s = Date.now(); await p.goto(`${t.url}/?debug`); await p.getByText('Lực chiến').waitFor(); await p.waitForFunction(() => (window as any).dm.stage.view, null, { timeout: 30000 }); const first = Date.now() - s; await p.waitForTimeout(1500); const kb = Math.round(bytes / 1024), files = n;
    const fps = async () => p.evaluate(async () => { const st = (window as any).dm.stage; let f = 0, max = 0, last = performance.now(); const end = last + 5000; await new Promise<void>((r) => { const k = (x: number) => { f++; max = Math.max(max, x - last); last = x; if (x < end) requestAnimationFrame(k); else r(); }; requestAnimationFrame(k); }); const i = st.renderer.info.render; return `${(f / 5).toFixed(0)} hình/giây, khung lâu nhất ${max.toFixed(0)}ms, ${i.calls} lần vẽ, ${(i.triangles / 1000).toFixed(0)}k tam giác, ratio ${st.ratio?.toFixed(2)}`; });
    const home = await fps(); await t.go(p, 'plaza', null, 5000); if (level === 'mid') await t.shot(p, 'quang-truong-dong'); console.log(`[${level}] vào game ${first}ms, tải ${kb} KB / ${files} tệp\n   đảo chính: ${home}\n   quảng trường 26 người: ${await fps()}`); await c.close();
  }
  lag.sort((a, b) => a - b); console.log(`độ trễ vòng lặp server p99 ${lag[Math.floor(lag.length * 0.99)].toFixed(1)}ms`);
} catch (e) { console.error(e); process.exitCode = 1; } finally { console.log([...new Set(t.errors)].join('\n')); await t.stop(); } process.exit();
