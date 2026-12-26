// Thời gian thực: kết nối WebSocket, phòng bản đồ, đồng bộ vị trí, săn tinh thể. Server kiểm tốc độ và khoảng cách.
import type { Server } from 'node:http';
import { randomInt } from 'node:crypto';
import { WebSocketServer, type WebSocket } from 'ws';
import { MAPS, type MapId } from '../../../shared/catalog.ts';
import type { World } from '../core/world.ts';
import { bannedMsg, playerByToken } from '../core/rpc.ts';
import { battleTick, leaveQueue, matchTick } from '../battle/index.ts';
import { expireListings } from '../marketplace/index.ts';
import { give, roll } from '../core/items.ts';

interface Client { ws: WebSocket; pid: number; name: string; look: object; room: Room | null; want: MapId | null; x: number; z: number; r: number; moving: boolean; emote: string; moved: number; dirty: boolean; budget: number; alive: boolean; gather: { id: number; at: number } | null; msgs: number; msgAt: number }
interface Gem { id: number; kind: string; x: number; z: number }
interface Room { id: string; map: MapId; clients: Set<Client>; gems: Map<number, Gem>; windowId: string | null; refill: { kind: string; at: number }[] }
const SPEED = 8.8; let gemSeq = 1;

export function attachRealtime(server: Server, w: World) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 2048 }), clients = new Map<number, Client>(), rooms = new Map<string, Room>();
  const allowed = (process.env.ALLOWED_ORIGINS ?? '').split(',').filter(Boolean);
  server.on('upgrade', (req, socket, head) => { const o = req.headers.origin; if (!req.url?.startsWith('/ws') || (allowed.length && o && !allowed.includes(o))) { socket.destroy(); return; } wss.handleUpgrade(req, socket, head, (ws) => connect(ws)); });
  const send = (c: Client, m: object) => { if (c.ws.readyState === 1 && c.ws.bufferedAmount < 256e3) c.ws.send(JSON.stringify(m)); };
  w.push = (pid, m) => { const c = clients.get(pid); if (c) send(c, m); return !!c; }; w.broadcast = (m) => { const s = JSON.stringify(m); for (const c of clients.values()) if (c.ws.readyState === 1) c.ws.send(s); }; w.online = () => [...clients.keys()]; w.kick = (pid) => clients.get(pid)?.ws.close(4003, 'banned');

  function connect(ws: WebSocket) {
    let c: Client | null = null, authing = false; const timer = setTimeout(() => { if (!c) ws.close(4001, 'auth'); }, 5000); ws.on('error', () => {});
    ws.on('message', (raw) => { void (async () => {
      let m: any; try { m = JSON.parse(String(raw)); } catch { return; }
      if (!c) { if (m.t !== 'auth' || typeof m.token !== 'string' || authing) return; authing = true; const p = await playerByToken(w.db, m.token, w.now()); if (!p || bannedMsg(p, w.now())) { ws.close(4001, 'auth'); return; } clearTimeout(timer); clients.get(p.id)?.ws.close(4002, 'elsewhere'); c = { ws, pid: p.id, name: p.display, look: {}, room: null, want: null, x: 0, z: 0, r: 0, moving: false, emote: '', moved: Date.now(), dirty: false, budget: SPEED, alive: true, gather: null, msgs: 0, msgAt: Date.now() }; clients.set(p.id, c); send(c, { t: 'ready', online: clients.size }); return; }
      const now = Date.now(); if (now - c.msgAt > 1000) { c.msgAt = now; c.msgs = 0; } if (++c.msgs > 40) return;
      await handle(c, m);
    })().catch((e) => console.error('ws', e)); });
    ws.on('pong', () => { if (c) c.alive = true; });
    ws.on('close', () => { clearTimeout(timer); if (!c) return; leave(c); if (clients.get(c.pid) === c) { clients.delete(c.pid); leaveQueue(c.pid); } });
  }
  const pub = (c: Client) => ({ id: c.pid, name: c.name, look: c.look, x: +c.x.toFixed(2), z: +c.z.toFixed(2), r: +c.r.toFixed(2), m: c.moving ? 1 : 0 });
  const toRoom = (r: Room, m: object, except?: Client) => { const s = JSON.stringify(m); for (const c of r.clients) if (c !== except && c.ws.readyState === 1 && c.ws.bufferedAmount < 256e3) c.ws.send(s); };
  function leave(c: Client) { const r = c.room; if (!r) return; r.clients.delete(c); c.room = null; c.gather = null; if (r.clients.size) toRoom(r, { t: 'out', id: c.pid }); else rooms.delete(r.id); }

  async function handle(c: Client, m: any) {
    if (m.t === 'join' && Object.hasOwn(MAPS, m.map)) {
      leave(c); const map = m.map as MapId; c.want = map; const p = await w.db.one('SELECT * FROM players WHERE id = $1', [c.pid]), f = p?.hero ? await w.fighter(w.db, p) : null; if (!p || !f || c.ws.readyState !== 1 || c.want !== map) return; leave(c);
      c.name = p.display; c.look = { hero: p.hero, pet: f.pet?.species ?? null, gear: f.look, level: f.level };
      let r = [...rooms.values()].filter((x) => x.map === map && x.clients.size < MAPS[map].cap).sort((a, b) => b.clients.size - a.clients.size)[0];
      if (!r) { let n = 1; while (rooms.has(`${map}-${n}`)) n++; r = { id: `${map}-${n}`, map, clients: new Set(), gems: new Map(), windowId: null, refill: [] }; rooms.set(r.id, r); }
      const [sx, sz] = MAPS[map].spawn; c.x = sx + (roll() - 0.5) * 8; c.z = sz + (roll() - 0.5) * 5; c.r = Math.PI; c.moved = Date.now(); c.budget = SPEED; c.room = r; r.clients.add(c); send(c, { t: 'room', id: r.id, map, me: pub(c), players: [...r.clients].filter((x) => x !== c).map(pub), gems: [...r.gems.values()], hunt: w.hunt(), online: clients.size }); toRoom(r, { t: 'in', p: pub(c) }, c); if (map === 'hunt') huntRoom(r); return;
    }
    // Lệnh rời của cảnh cũ có thể tới sau lệnh vào cảnh mới, nên phải nói rõ rời bản đồ nào.
    if (m.t === 'leave') { if (c.want === m.map) { c.want = null; leave(c); } return; } const r = c.room; if (!r) return;
    if (m.t === 'move') {
      const x = Number(m.x), z = Number(m.z), rot = Number(m.r); if (![x, z, rot].every(Number.isFinite)) return; const now = Date.now(), d = Math.hypot(x - c.x, z - c.z);
      c.budget = Math.min(SPEED * 1.2, c.budget + ((now - c.moved) / 1000) * SPEED * 1.25); c.moved = now;
      if (d > c.budget + 0.3 || Math.hypot(x, z) > MAPS[r.map].radius + 0.5) { send(c, { t: 'fix', x: c.x, z: c.z }); if (d > SPEED * 2) w.flag(c.pid, 'di-chuyen-bat-thuong', 10, { d: +d.toFixed(1), map: r.map }); return; }
      c.budget -= d; c.x = x; c.z = z; c.r = rot; c.moving = !!m.m; c.dirty = true; if (d > 0.4) c.gather = null; return;
    }
    if (m.t === 'emote' && ['wave', 'dance', 'jump', 'sit', 'heart', 'laugh'].includes(m.e)) return toRoom(r, { t: 'emote', id: c.pid, e: m.e });
    if (m.t === 'gather') { const g = r.gems.get(Number(m.id)); if (g && w.hunt().open && Math.hypot(g.x - c.x, g.z - c.z) <= w.cfg.hunt.reach) { c.gather = { id: g.id, at: Date.now() }; send(c, { t: 'gathering', id: g.id, ms: w.cfg.hunt.gatherMs }); toRoom(r, { t: 'emote', id: c.pid, e: 'gather' }, c); } return; }
    if (m.t === 'gathered') {
      const g = c.gather && r.gems.get(c.gather.id), ok = g && Date.now() - c.gather!.at >= w.cfg.hunt.gatherMs - 60 && Math.hypot(g.x - c.x, g.z - c.z) <= w.cfg.hunt.reach + 0.3; c.gather = null; if (!g || !ok) return; const win = w.hunt(), k = w.cfg.hunt.kinds[g.kind]; if (!win.open) return;
      r.gems.delete(g.id); r.refill.push({ kind: g.kind, at: Date.now() + w.cfg.hunt.respawnSec * 1000 }); toRoom(r, { t: 'gem-', id: g.id, by: c.pid }); const now = w.now(), key = `hunt:${win.id}`;
      const res = await w.db.tx(async (q) => { await q.one('SELECT id FROM players WHERE id = $1 FOR UPDATE', [c.pid]); const n = (await q.one('INSERT INTO counters (player_id, day, metric, n) VALUES ($1,$2,$3,1) ON CONFLICT (player_id, day, metric) DO UPDATE SET n = counters.n + 1 RETURNING n', [c.pid, key, g.kind]))!.n; if (n > k.cap) return false; await give(q, c.pid, `tt-${g.kind}`, 1, 'hunt', now); return true; }); send(c, res ? { t: 'got', item: `tt-${g.kind}` } : { t: 'toast', text: 'Bạn đã nhặt đủ loại này trong khung giờ này' });
    }
  }
  function spawn(r: Room, kind: string) {
    let x = 0, z = 0; do { const a = roll() * Math.PI * 2, d = 6 + Math.sqrt(roll()) * (MAPS.hunt.radius - 9); x = Math.cos(a) * d; z = Math.sin(a) * d; } while (MAPS.hunt.blocks.some(([bx, bz, br]) => Math.hypot(bx - x, bz - z) < br + 1)); const g = { id: gemSeq++, kind, x: +x.toFixed(2), z: +z.toFixed(2) }; r.gems.set(g.id, g); toRoom(r, { t: 'gem+', g }); }
  function huntRoom(r: Room) {
    const win = w.hunt(), id = win.open ? win.id : null, now = Date.now();
    if (id !== r.windowId) { r.windowId = id; r.gems.clear(); r.refill = []; toRoom(r, { t: 'hunt', hunt: win, gems: [] }); if (id) for (const [k, v] of Object.entries(w.cfg.hunt.kinds)) { const n = Math.max(v.min, Math.min(v.max, Math.round(clients.size * v.n))); for (let i = 0; i < n; i++) spawn(r, k); } }
    if (id) { const due = r.refill.filter((x) => x.at <= now); r.refill = r.refill.filter((x) => x.at > now); due.forEach((x) => spawn(r, x.kind)); }
  }
  const timers = [
    setInterval(() => { for (const r of rooms.values()) { const mv = [...r.clients].filter((c) => c.dirty).map((c) => { c.dirty = false; return [c.pid, +c.x.toFixed(2), +c.z.toFixed(2), +c.r.toFixed(2), c.moving ? 1 : 0]; }); if (mv.length) toRoom(r, { t: 'mv', p: mv }); } }, 120),
    setInterval(() => { for (const r of rooms.values()) if (r.map === 'hunt') huntRoom(r); void matchTick(w).catch((e) => console.error('match', e)); void battleTick(w).catch((e) => console.error('battle', e)); }, 1000),
    setInterval(() => { for (const c of clients.values()) { if (!c.alive) { c.ws.terminate(); continue; } c.alive = false; c.ws.ping(); } }, 30e3),
    setInterval(() => { void expireListings(w).catch((e) => console.error('expire', e)); void w.loadEvents().catch(() => {}); if (clients.size) void w.db.run('UPDATE players SET last_seen = $1 WHERE id = ANY($2::bigint[])', [new Date(w.now()), w.online()]).catch(() => {}); }, 60e3)
  ];
  void randomInt; return () => { timers.forEach(clearInterval); for (const c of clients.values()) c.ws.terminate(); wss.close(); };
}
