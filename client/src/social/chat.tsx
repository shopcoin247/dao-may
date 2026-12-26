// Trò chuyện dùng chung mọi nơi: khung nổi có Thế giới, Riêng, Bang hội; nút mở nhanh; dòng tin mới lướt qua.
import { useEffect, useRef, useState } from 'preact/hooks';
import { act, api, go, on, openChat, store, useStore, type ChatMsg } from '../core/game.ts';
import { sfx } from '../core/audio.ts';
import { ago, Arrow, Btn, Empty, Icon, Tabs, useLoad, Wait } from '../ui/kit.tsx';
import { PlayerCard, visit } from './socialScreens.tsx';

interface Thread { id: number; name: string; hero: string; level: number; text: string; mine: boolean; at: number; fresh: boolean; online: boolean }
const hhmm = (t: number) => new Date(t).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }), close = () => openChat(null);
export const waiting = () => (store.s?.dmUnread ?? 0) + store.guildNew;

/** Danh sách hội thoại riêng, kèm ô tìm người để nhắn. */
function Threads() {
  const [l, again, err] = useLoad(() => api<Thread[]>('chat.threads'), []), [q, setQ] = useState(''), [res, setRes] = useState<{ id: number; name: string; hero: string; level: number }[] | null>(null); useEffect(() => on('chat', (m) => { if (m.ch === 'dm') again(); }), []);
  return <><form class="search" onSubmit={async (e) => { e.preventDefault(); setRes(await act('friends.search', { name: q })); }}><input type="search" placeholder="Nhắn cho ai? Gõ tên" aria-label="Tìm người để nhắn" value={q} onInput={(e) => { setQ(e.currentTarget.value); if (!e.currentTarget.value) setRes(null); }} /><button type="submit" class="btn gold sm" disabled={q.trim().length < 2}>Tìm</button></form>
    <div class="msgs">{res ? res.length ? res.map((p) => <button type="button" class="row pick" onClick={() => openChat({ ch: 'dm', to: p.id, name: p.name })}><Icon n={`hero-${p.hero}`} s={44} /><div class="grow"><b>{p.name}</b><p>Cấp {p.level}</p></div></button>) : <p class="hint">Không tìm thấy ai tên này.</p>
      : !l ? <Wait err={err} retry={again} /> : l.length ? l.map((t) => <button type="button" class={`row pick thread ${t.fresh ? 'fresh' : ''}`} onClick={() => openChat({ ch: 'dm', to: t.id, name: t.name })}><span class={`face ${t.online ? 'on' : ''}`}><Icon n={`hero-${t.hero}`} s={44} /></span><div class="grow"><b>{t.name}</b><p>{t.mine ? 'Bạn: ' : ''}{t.text}</p></div><small>{ago(t.at)}</small></button>) : <Empty icon="nav-chat">Chưa có cuộc trò chuyện nào. Tìm tên ở trên, hoặc bấm vào tên ai đó trong kênh Thế giới.</Empty>}</div></>;
}
function Talk({ ch, to, name }: { ch: 'world' | 'guild' | 'dm'; to?: number; name?: string }) {
  const { s } = useStore(), [msgs, setMsgs] = useState<ChatMsg[] | null>(null), [text, setText] = useState(''), [who, setWho] = useState<number | null>(null), box = useRef<HTMLDivElement>(null), me = s?.me.id, seen = () => { if (ch === 'dm') void api('chat.read', { id: to }).catch(() => {}); if (ch === 'guild') store.guildNew = 0; };
  useEffect(() => { let live = true; api<ChatMsg[]>('chat.history', { ch, to }).then((m) => { if (live) setMsgs(m); seen(); }).catch(() => live && setMsgs([])); const off = on('chat', (m) => { if (m.ch !== ch || (ch === 'dm' && ![m.from, m.to].includes(to))) return; setMsgs((x) => (x?.some((y) => y.id === m.id) ? x : [...(x ?? []).slice(-80), m])); if (m.from !== me) seen(); }); return () => { live = false; off(); }; }, []);
  useEffect(() => { box.current?.scrollTo({ top: 1e9 }); }, [msgs]);
  const submit = async (e: Event) => { e.preventDefault(); const v = text.trim(); if (!v) return; const m = await act<ChatMsg>('chat.send', { ch, to, text: v }); if (m) { setText(''); setMsgs((x) => (x?.some((y) => y.id === m.id) ? x : [...(x ?? []), m])); } }, list = msgs?.filter((m) => !s?.blocked.includes(m.from));
  return <>{ch === 'dm' && <div class="talkto"><button type="button" class="back" aria-label="Danh sách trò chuyện" onClick={() => openChat({ ch: 'dm' })}><Arrow /></button><button type="button" class="grow" onClick={() => setWho(to!)}><b>{name}</b></button><Btn small kind="mint" on={() => visit(to!)}>Thăm nhà</Btn></div>}
    <div class="msgs" ref={box}>{!list ? <Wait /> : !list.length ? <p class="hint">Chưa có tin nhắn. Gửi lời chào đầu tiên nhé.</p> : list.map((m) => <div class={`msg ${m.from === me ? 'me' : ''}`}>{m.from !== me && ch !== 'dm' && <button type="button" class="link" onClick={() => setWho(m.from)}>{m.name}</button>}<p>{m.text}<small>{hhmm(m.at)}</small></p></div>)}</div>
    <form class="say" onSubmit={submit}><input maxLength={store.bal.chat.maxLen} placeholder={ch === 'world' ? 'Nói với cả thế giới' : ch === 'guild' ? 'Nói với bang' : `Nhắn cho ${name}`} aria-label="Tin nhắn" value={text} onInput={(e) => setText(e.currentTarget.value)} /><button type="submit" class="btn gold sm" disabled={!text.trim()}>Gửi</button></form>{who && <PlayerCard id={who} on={() => setWho(null)} />}</>;
}
export function ChatDock() {
  const { chat, s, route } = useStore(); useEffect(() => { if (!chat) return; const f = (e: KeyboardEvent) => e.key === 'Escape' && close(); addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [!chat]);
  if (!s?.me.hero || route === 'battle') return null; if (!chat) return <Ticker />; const n = s.dmUnread, g = store.guildNew;
  return <section class="chatdock" aria-label="Trò chuyện"><header><Tabs list={[['world', 'Thế giới'], ['dm', n ? `Riêng (${n})` : 'Riêng'], ['guild', g ? `Bang (${g})` : 'Bang']] as const} cur={chat.ch} on={(ch) => openChat({ ch })} /><button type="button" class="x" aria-label="Đóng trò chuyện" onClick={close}>×</button></header>
    {chat.ch === 'dm' && !chat.to ? <Threads /> : chat.ch === 'guild' && !s.guild ? <Empty icon="nav-guild">Bạn chưa vào bang. <button type="button" class="link" onClick={() => { close(); go('guild'); }}>Tìm bang</button></Empty> : <Talk key={`${chat.ch}:${chat.to ?? ''}`} ch={chat.ch} to={chat.to} name={chat.name} />}</section>;
}
/** Tin thế giới mới lướt qua vài giây, bấm để mở kênh. */
function Ticker() {
  const { last, route } = useStore(), [show, setShow] = useState(false); useEffect(() => { if (!last || Date.now() - last.seen > 1500) return; setShow(true); const t = setTimeout(() => setShow(false), 6500); return () => clearTimeout(t); }, [last?.id]);
  return show && last && ['home', 'farm', 'visit', 'plaza', 'hunt'].includes(route) ? <button type="button" class="ticker" onClick={() => { sfx('tap'); openChat({ ch: 'world' }); }}><b>{last.name}</b> {last.text}</button> : null;
}
/** Nút mở trò chuyện nổi trên nông trại và đảo đang thăm. */
export function ChatFab() { const n = (useStore(), waiting()); return <button type="button" class="chatfab" aria-label="Trò chuyện" onClick={() => { sfx('tap'); openChat({ ch: n ? 'dm' : 'world' }); }}><Icon n="nav-chat" s={38} />{n > 0 && <i class="dot">{n}</i>}</button>; }
