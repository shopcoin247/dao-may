// Kết nối server và trạng thái client. Client chỉ hiển thị: mọi con số lấy từ server.
import { useEffect, useState } from 'preact/hooks';
import { DEFAULTS, type Balance } from '../../../shared/balance.ts';
import type { Crop, El, Fish, Slot } from '../../../shared/catalog.ts';
import { sfx } from './audio.ts';

export interface PetRow { id: number; species: string; nick: string | null; level: number; exp: number; bound: boolean; listed: boolean }
export interface GearRow { id: number; slot: Slot; rarity: number; star: number; by: El | null; listed: boolean }
export interface HeroRow { el: El; level: number; exp: number; skills: number[] }
export interface FarmState { fish: { id: number; species: Fish; born: number; ready: number; fed: boolean }[]; plots: { idx: number; crop: Crop; planted: number; ready: number; watered: boolean }[]; hens: { id: number; fedUntil: number; nest: number; laidMs: number; at: number }[] }
export interface GEvent { id: number; title: string; detail: string; kind: string; mult: number; reward: { xu?: number; items?: Record<string, number> }; starts: number; ends: number }
export interface GState {
  now: number; day: string; me: { id: number; name: string; hero: El | null; petId: number | null; level: number; power: number; stats: { hp: number; atk: number; def: number; spd: number; crit: number } | null; towerBest: number; rating: number; wins: number; losses: number; plots: number; coops: number; pond: number; eggsTotal: number; tradeLocked: boolean; createdAt: number };
  wallet: { H: number; XU: number }; heroes: HeroRow[]; pets: PetRow[]; gear: GearRow[]; items: Record<string, number>; farm: FarmState; island: { id: number; deco: string; x: number; z: number; rot: number }[]; counters: Record<string, number>; claims: string[]; checkin: { day: string | null; streak: number };
  guild: { id: number; name: string; level: number; exp: number; notice: string; role: string; donated: number } | null; friendRequests: number; dmUnread: number; blocked: number[]; likes: number; events: GEvent[]; hunt: { start: number; end: number; open: boolean; id: string };
}
export type Route = 'home' | 'hero' | 'pet' | 'gear' | 'map' | 'farm' | 'tower' | 'market' | 'arena' | 'friends' | 'profile' | 'plaza' | 'hunt' | 'battle' | 'bag' | 'wallet' | 'quests' | 'events' | 'board' | 'guild' | 'tour' | 'visit';
export interface ChatMsg { id: number; ch: string; from: number; to?: number; name: string; text: string; at: number }
export interface ChatAt { ch: 'world' | 'guild' | 'dm'; to?: number; name?: string }
interface Store { token: string | null; s: GState | null; bal: Balance; route: Route; arg: any; toasts: { id: number; text: string; kind: string }[]; online: number; chat: ChatAt | null; guildNew: number; last: (ChatMsg & { seen: number }) | null; live: any; reward: any }

export const store: Store = { token: localStorage.getItem('dm.token'), s: null, bal: DEFAULTS, route: 'home', arg: null, toasts: [], online: 0, chat: null, guildNew: 0, last: null, live: null, reward: null };
const subs = new Set<() => void>(); let drift = 0;
export const now = () => Date.now() + drift;
export const notify = () => subs.forEach((f) => f());
export function useStore() { const [, set] = useState(0); useEffect(() => { const f = () => set((x) => x + 1); subs.add(f); return () => { subs.delete(f); }; }, []); return store; }
/** Vẽ lại mỗi giây cho đồng hồ đếm ngược. */
export function useClock(ms = 1000) { const [, set] = useState(0); useEffect(() => { const t = setInterval(() => set((x) => x + 1), ms); return () => clearInterval(t); }, [ms]); return now(); }
let tid = 0;
export function toast(text: string, kind: 'ok' | 'bad' | 'info' = 'info') { const id = ++tid; store.toasts = [...store.toasts.slice(-2), { id, text, kind }]; notify(); setTimeout(() => { store.toasts = store.toasts.filter((t) => t.id !== id); notify(); }, 2800); }
export function go(route: Route, arg: any = null) { if (store.route === route && store.arg === arg) return; if (store.route !== route) store.chat = null; store.route = route; store.arg = arg; sfx('tap'); notify(); }

/** Mở khung trò chuyện ở bất kỳ màn nào; null để đóng. */
export function openChat(c: ChatAt | null) { store.chat = c; notify(); }

export class ApiError extends Error { code: string; constructor(m: string, code: string) { super(m); this.code = code; } }
export async function api<T = any>(name: string, body: unknown = {}): Promise<T> {
  let r: Response; try { r = await fetch(`/api/${name}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(store.token ? { authorization: `Bearer ${store.token}` } : {}) }, body: JSON.stringify(body) }); } catch { throw new ApiError('Mất kết nối, kiểm tra mạng nhé', 'network'); }
  const j = await r.json().catch(() => ({})); if (!r.ok) { if (j.code === 'auth' || j.code === 'banned') logout(false); throw new ApiError(j.error ?? 'Có lỗi xảy ra', j.code ?? 'http'); }
  if (j.state) { setState(j.state); } return (name.startsWith('auth.') ? j : j.data) as T;
}
export function setState(s: GState) { store.s = s; drift = s.now - Date.now(); notify(); }
/** Gọi API từ nút bấm: tự báo lỗi, chặn bấm đúp. */
const flying = new Set<string>();
export async function act<T = any>(name: string, body: unknown = {}, ok?: string | ((r: T) => string)): Promise<T | null> {
  const k = name + JSON.stringify(body); if (flying.has(k)) return null; flying.add(k);
  try { const r = await api<T>(name, body); if (ok) { toast(typeof ok === 'string' ? ok : ok(r), 'ok'); sfx('good'); } return r ?? ({} as T); } catch (e) { toast((e as Error).message, 'bad'); sfx('bad'); return null; } finally { flying.delete(k); }
}
export const refresh = () => api('me.state').catch(() => {});
export async function enter(token: string) { store.token = token; localStorage.setItem('dm.token', token); await api('me.state'); store.bal = (await api('config.get')).balance; notify(); connect(); }
export function logout(tell = true) { if (tell && store.token) void api('auth.logout').catch(() => {}); store.token = null; store.s = null; store.route = 'home'; store.chat = null; store.last = null; store.guildNew = 0; localStorage.removeItem('dm.token'); ws?.close(); notify(); }

// ───── WebSocket ─────
let ws: WebSocket | null = null, retry = 0, ready = false; const handlers = new Map<string, Set<(m: any) => void>>();
export const on = (t: string, f: (m: any) => void) => { if (!handlers.has(t)) handlers.set(t, new Set()); handlers.get(t)!.add(f); return () => { handlers.get(t)!.delete(f); }; };
export const send = (m: object) => { if (ws?.readyState === 1 && ready) { ws.send(JSON.stringify(m)); return true; } return false; };
function connect() {
  if (!store.token || (ws && ws.readyState <= 1)) return; ready = false; const s = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`); ws = s;
  s.onopen = () => s.send(JSON.stringify({ t: 'auth', token: store.token }));
  s.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === 'ready') { ready = true; retry = 0; store.online = m.online; notify(); } handlers.get(m.t)?.forEach((f) => f(m)); };
  s.onclose = (e) => { ready = false; if (ws === s) ws = null; handlers.get('down')?.forEach((f) => f({})); if (e.code === 4002) { toast('Tài khoản vừa mở ở thiết bị khác', 'bad'); return; } if (e.code === 4001 || e.code === 4003 || !store.token) return; setTimeout(connect, Math.min(15000, 800 * 2 ** retry++)); };
}
on('toast', (m) => toast(m.text)); on('friend', (m) => { toast(m.text); void refresh(); }); on('sold', (m) => { toast(m.text, 'ok'); void refresh(); }); on('refresh', (m) => { if (m.text) toast(m.text, 'ok'); void refresh(); });
on('config', () => { void api('config.get').then((r) => { store.bal = r.balance; }).then(refresh).catch(() => {}); });
on('chat', (m) => {
  const c = store.chat; if (!store.s || m.from === store.s.me.id || store.s.blocked.includes(m.from)) return; if (m.ch === 'world') { store.last = { ...m, seen: Date.now() }; notify(); } else if (m.ch === 'guild') { if (c?.ch !== 'guild') { store.guildNew++; notify(); } }
  else if (c?.ch !== 'dm' || c.to !== m.from) { toast(`${m.name}: ${m.text.slice(0, 60)}`); sfx('good'); void refresh(); }
});
on('live', (m) => { store.live = m.b; go('battle', m.b); }); on('nomatch', () => toast('Chưa có ai cùng tầm, thử lại sau nhé'));
document.addEventListener('visibilitychange', () => { if (!document.hidden && store.token && store.s) { void refresh(); connect(); } });

export const fmt = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace('.', ',')}Tr` : n >= 1e5 ? `${Math.floor(n / 1e3)}K` : n.toLocaleString('vi-VN'));
export const left = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h}g ${String(m).padStart(2, '0')}p` : m ? `${m}p ${String(s % 60).padStart(2, '0')}s` : `${s}s`; };
export const newKey = () => crypto.randomUUID();
