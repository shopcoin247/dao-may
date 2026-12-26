// Dạo chơi: chọn đảo của người khác để ghé thăm.
import { useState } from 'preact/hooks';
import { act, api, openChat, useStore } from '../core/game.ts';
import { ago, Btn, Empty, Icon, Page, Tabs, useLoad, Wait } from '../ui/kit.tsx';
import { PlayerCard, visit, visitRandom } from './socialScreens.tsx';

interface Isle { id: number; name: string; level: number; hero: string; last_seen?: string; likes?: number; online?: boolean; friend?: boolean }
export function TourScreen() {
  const { s } = useStore(), [t, setT] = useState<'online' | 'friends' | 'top'>('online'), [q, setQ] = useState(''), [res, setRes] = useState<Isle[] | null>(null), [who, setWho] = useState<number | null>(null), [d, again, err] = useLoad(() => api<Isle[]>('island.tour', { kind: t }), [t]), list = res ?? d; if (!s) return null;
  return <Page title="Đi Thăm Nhà" right={<Btn small kind="violet" on={() => visitRandom()}>Nhà ngẫu nhiên</Btn>}>
    <form class="search" onSubmit={async (e) => { e.preventDefault(); setRes(await act('friends.search', { name: q })); }}><input type="search" placeholder="Tìm nhà theo tên người chơi" aria-label="Tìm nhà theo tên người chơi" value={q} onInput={(e) => { setQ(e.currentTarget.value); if (!e.currentTarget.value) setRes(null); }} /><button type="submit" class="btn gold sm" disabled={q.trim().length < 2}>Tìm</button></form>
    {!res && <Tabs list={[['online', 'Đang chơi'], ['friends', 'Bạn bè'], ['top', 'Nhiều tim']] as const} cur={t} on={setT} />}{!list ? <Wait err={err} retry={again} /> : list.length ? <div class="list">{list.map((p) => <div class="row"><button type="button" class={`face ${p.online ? 'on' : ''}`} aria-label={`Xem ${p.name}`} onClick={() => setWho(p.id)}><Icon n={`hero-${p.hero}`} s={50} /></button><div class="grow"><b>{p.name}</b><p>Cấp {p.level}{p.last_seen && `, ${p.online ? 'đang chơi' : ago(p.last_seen)}`}{!!p.likes && `, ${p.likes} tim`}</p></div><Btn small kind="plain" on={() => openChat({ ch: 'dm', to: p.id, name: p.name })}>Nhắn</Btn><Btn small kind="mint" on={() => visit(p.id)}>Thăm</Btn></div>)}</div> : <Empty icon="nav-friends">{res ? 'Không tìm thấy ai tên này.' : t === 'friends' ? 'Chưa có bạn nào. Ghé nhà người khác rồi bấm Kết bạn nhé.' : 'Chưa có đảo nào khác.'}</Empty>}
    <p class="hint">Đảo của bạn đang có {s.likes} tim. Ghé nhà người khác để thả tim, trò chuyện và kết bạn; là bạn bè thì tưới cây giúp nhau được.</p>{who && <PlayerCard id={who} on={() => { setWho(null); again(); }} />}</Page>;
}
