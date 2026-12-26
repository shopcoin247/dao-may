// Bản đồ thế giới và HUD của khu nhiều người chơi.
import { useEffect, useState } from 'preact/hooks';
import { MAPS, RARITY } from '../../../shared/catalog.ts';
import { go, left, now, openChat, send, store, useClock, useStore, type Route } from '../core/game.ts';
import { stage } from '../engine/stage.ts';
import { sfx } from '../core/audio.ts';
import { Arrow, Btn, Icon, Page } from '../ui/kit.tsx';
import { badges } from '../ui/home.tsx';
import { PlayerCard, visit } from '../social/socialScreens.tsx';
import { waiting } from '../social/chat.tsx';
import type { WorldView } from './worldView.ts';
import { CamBtns, HintBtn, Pad } from './pad.tsx';

export function MapScreen() {
  const { s } = useStore(); useClock(); if (!s) return null; const open = s.hunt.start <= now() && s.hunt.end > now(), b = badges();
  const L: [Route, string, string, string, string, string?][] = [['plaza', 'nav-plaza', 'Quảng Trường Mây', 'Gặp gỡ người chơi khác, trò chuyện, dạo chơi', 'dawn'], ['tour', 'nav-friends', 'Đi Thăm Nhà', 'Ghé đảo của người chơi khác, thả tim, kết bạn', 'sky'], ['hunt', 'item-tt-tim', 'Thung Lũng Tinh Thể', open ? `Đang mở, còn ${left(s.hunt.end - now())}` : `Mở sau ${left(s.hunt.start - now())}, lúc ${store.bal.hunt.hours.join(', ')} giờ`, 'crystal', open ? 'Đang mở' : undefined], ['tower', 'nav-tower', 'Tháp Vô Tận', `100 tầng, bạn đã vượt ${s.me.towerBest}`, 'sky'], ['arena', 'nav-arena', 'Đấu Trường', `${s.me.rating} điểm`, 'ember'], ['farm', 'nav-farm', 'Nông Trại', b.farm ? `${b.farm} ô đã chín` : 'Đảo riêng của bạn', 'forest', b.farm ? 'Thu hoạch' : undefined], ['market', 'nav-market', 'Chợ Mây', 'Mua bán với người chơi khác', 'sand']];
  return <Page title="Bản Đồ Đảo Mây"><div class="maps">{L.map(([r, i, n, d, c, tag]) => <button type="button" class={`place ${c}`} onClick={() => go(r)}><Icon n={i} s={92} /><span><b>{n}</b><small>{d}</small></span>{tag && <em>{tag}</em>}</button>)}</div></Page>;
}
export function WorldScreen() {
  const { route, s, chat } = useStore(); useClock(); const [info, setInfo] = useState<any>({ n: 1, hunt: null, gem: null, gather: 0, guide: null }), [who, setWho] = useState<number | null>(null), [emo, setEmo] = useState(false), v = stage.view as WorldView | null, hunt = route === 'hunt', enter = (to: string) => { if (to.startsWith('visit:')) void visit(+to.slice(6)); else go(to as Route); }, n = waiting();
  useEffect(() => { if (!v?.gather) return; v.onInfo = setInfo; v.onPlayer = (id) => { sfx('tap'); setWho(id); }; v.onSpot = enter; }, [v]);
  const h = info.hunt ?? s?.hunt, open = h && h.start <= now() && h.end > now(), caps = store.bal.hunt.kinds;
  return <><div class="hudtop"><button type="button" class="back" aria-label="Quay lại" onClick={() => go('map')}><Arrow /></button><h1>{MAPS[hunt ? 'hunt' : 'plaza'].name}</h1><span class="tag">{info.n} người</span></div>
    {hunt && <div class={`huntbar ${open ? 'open' : ''}`}>{open ? <>Kết thúc sau <b>{left(h.end - now())}</b></> : <>Tinh thể xuất hiện sau <b>{left(h.start - now())}</b></>}<div class="mini">{RARITY.map((r) => <span class="money"><Icon n={`item-tt-${r.id}`} s={20} />tối đa {caps[r.id].cap}</span>)}</div>{open && info.guide && info.gem === null && <div class="guide"><i style={{ transform: `rotate(${info.guide.a}rad)` }} />Viên gần nhất cách {info.guide.d} mét</div>}</div>}
    <CamBtns /><Pad /><HintBtn off={!!chat || who !== null} act={(id) => (id.startsWith('p:') ? setWho(+id.slice(2)) : enter(id.slice(3)))} />
    <div class="worldbtns">{info.gem !== null && <button type="button" class="gather" onClick={() => v?.gather()} style={{ '--p': `${info.gather * 100}%` }}><Icon n="item-tt-tim" s={44} />{info.gather > 0 ? 'Đang nhặt' : 'Nhặt'}</button>}<button type="button" onClick={() => setEmo(!emo)} aria-expanded={emo}><Icon n="hero-kim" s={34} />Cảm xúc</button><button type="button" onClick={() => { sfx('tap'); openChat({ ch: n ? 'dm' : 'world' }); }} aria-expanded={!!chat}><Icon n="nav-chat" s={34} />{n > 0 && <i class="dot">{n}</i>}Chat</button></div>
    {emo && <div class="emotes">{[['wave', 'Vẫy tay'], ['heart', 'Thả tim'], ['dance', 'Xoay vòng'], ['jump', 'Nhảy'], ['sit', 'Ngồi']].map(([e, n]) => <Btn small kind="plain" on={() => { send({ t: 'emote', e }); setEmo(false); }}>{n}</Btn>)}</div>}{who && <PlayerCard id={who} on={() => setWho(null)} />}</>;
}
