import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import '@fontsource-variable/baloo-2'; import '@fontsource-variable/nunito'; import './ui/styles.css';
import type { El, Slot } from '../../shared/catalog.ts';
import { connectSaved, go, store, toast, useStore, type GState, type Route } from './core/boot.ts';
import { stage, type View } from './engine/stage.ts';
import { onLoading } from './engine/assets.ts';
import type { Look } from './characters/actor.ts';
import { HomeView, ShowcaseView } from './maps/home.ts';
import { FarmView } from './farming/farmView.ts';
import { WorldView } from './maps/worldView.ts';
import { BattleView } from './battle/battleView.ts';
import { Auth, Bag, Events, Home, Nav, Profile, Quests, Starter } from './ui/home.tsx';
import { GearScreen, HeroScreen, PetScreen } from './characters/heroScreen.tsx';
import { FarmScreen, VisitScreen } from './farming/farmScreen.tsx';
import { ArenaScreen, BattleScreen, TowerScreen } from './battle/battleScreen.tsx';
import { MarketScreen, WalletScreen } from './marketplace/marketScreen.tsx';
import { BoardScreen, FriendsScreen, GuildScreen } from './social/socialScreens.tsx';
import { ChatDock } from './social/chat.tsx';
import { TourScreen } from './social/tour.tsx';
import { MapScreen, WorldScreen } from './maps/mapScreen.tsx';

const lookOf = (s: GState, el: El): Look => Object.fromEntries(s.gear.filter((g) => g.by === el).map((g) => [g.slot as Slot, g.rarity]));
const petOf = (s: GState, id = s.me.petId) => s.pets.find((p) => p.id === id)?.species ?? null;
const NAVLESS: Route[] = ['battle', 'plaza', 'hunt', 'farm', 'visit'];

function App() {
  const { s, token, route, arg, toasts } = useStore(), canvas = useRef<HTMLCanvasElement>(null), [ready, setReady] = useState(''), [busy, setBusy] = useState(true), [pick, setPick] = useState<El>('kim'), [petSel, setPetSel] = useState<number | null>(null), [noGl, setNoGl] = useState(false);
  useEffect(() => { try { stage.init(canvas.current!); } catch { setNoGl(true); } void connectSaved(); return onLoading((n) => setBusy(n > 0)); }, []);
  useEffect(() => { if (s?.me.hero) setPick(s.me.hero); }, [s?.me.hero, route]);
  // Mỗi màn hình ứng với một cảnh 3D; khóa đổi thì dựng cảnh mới.
  const hero = s?.me.hero ?? null, look = s && hero ? lookOf(s, hero) : {};
  const key = !token ? 'auth' : !s || !hero ? `show:${pick}` : route === 'battle' ? `battle:${arg?.id}` : route === 'farm' ? `farm:${hero}` : route === 'visit' ? `visit:${arg?.id}` : route === 'plaza' || route === 'hunt' ? `world:${route}` : route === 'hero' ? `show:${pick}:${JSON.stringify(lookOf(s, pick))}` : route === 'gear' ? `show:${hero}:${JSON.stringify(look)}` : route === 'pet' ? `pet:${petOf(s, petSel ?? s.me.petId) ?? petOf(s)}` : `home:${hero}:${s.me.petId}:${JSON.stringify(look)}`;
  useEffect(() => {
    if (noGl || !canvas.current) return; let v: View; const me = { hero: hero ?? pick, look, pet: s ? petOf(s) : null };
    if (key.startsWith('battle')) v = new BattleView(arg.f, arg.floor); else if (key.startsWith('farm')) v = new FarmView({ farm: s!.farm, plots: s!.me.plots, coops: s!.me.coops, pond: s!.me.pond, mine: true, island: s!.island, me }); else if (key.startsWith('visit')) v = new FarmView({ farm: arg.farm, plots: arg.plots, coops: arg.coops, pond: arg.pond, mine: false, friend: arg.friend, owner: { id: arg.id, name: arg.name, level: arg.level, hero: arg.hero, look: arg.look, pet: arg.pet }, island: arg.island, me }); else if (key.startsWith('world')) v = new WorldView(route as 'plaza'); else if (key === 'auth') v = new ShowcaseView('auth', { hero: 'thuy', look: {}, pet: null }); else if (key.startsWith('pet')) v = new ShowcaseView('pet', { ...me, pet: key.slice(4) }); else if (key.startsWith('show')) v = new ShowcaseView('hero', { hero: route === 'gear' ? hero! : pick, look: s ? lookOf(s, route === 'gear' ? hero! : pick) : {}, pet: null }); else v = new HomeView(me);
    setReady(''); stage.show(v).then((ok) => ok && setReady(key)).catch((e) => { console.error(e); toast('Không tải được cảnh 3D, kiểm tra mạng nhé', 'bad'); setReady(key); });
  }, [key, noGl]);
  if (noGl) return <div class="auth"><div class="card"><h2>Thiết bị chưa hỗ trợ 3D</h2><p>Hãy mở game bằng Chrome hoặc Pi Browser phiên bản mới và bật tăng tốc phần cứng.</p></div></div>;
  const live = ready === key, needScene = ['battle', 'farm', 'visit', 'plaza', 'hunt'].includes(route);
  return <div class={`app r-${route}`}><canvas ref={canvas} aria-label="Cảnh 3D Đảo Mây" />
    {!token ? <Auth /> : !s ? <div class="splash"><div class="logo"><span>Đảo</span><span>Mây</span></div><div class="wait"><i /><i /><i /></div></div> : !hero ? <Starter el={pick} on={setPick} /> : <>
      {route === 'home' && <Home />}{route === 'hero' && <HeroScreen pick={pick} on={setPick} />}{route === 'pet' && <PetScreen sel={petSel} on={setPetSel} cheer={() => (stage.view as ShowcaseView)?.cheer?.()} />}{route === 'gear' && <GearScreen />}{route === 'map' && <MapScreen />}{route === 'tower' && <TowerScreen />}{route === 'arena' && <ArenaScreen />}{route === 'market' && <MarketScreen />}{route === 'wallet' && <WalletScreen />}{route === 'friends' && <FriendsScreen />}{route === 'tour' && <TourScreen />}{route === 'guild' && <GuildScreen />}{route === 'board' && <BoardScreen />}{route === 'quests' && <Quests />}{route === 'events' && <Events />}{route === 'bag' && <Bag />}{route === 'profile' && <Profile />}
      {needScene && !live && <div class="splash veiled"><div class="wait"><i /><i /><i /></div><p>Đang bay tới…</p></div>}{live && route === 'farm' && <FarmScreen />}{live && route === 'visit' && <VisitScreen key={arg?.id} />}{live && (route === 'plaza' || route === 'hunt') && <WorldScreen key={route} />}{live && route === 'battle' && <BattleScreen key={arg?.id} />}{!NAVLESS.includes(route) && <Nav />}<ChatDock /></>}
    {busy && !needScene && <div class="loading" aria-label="Đang tải" />}<div class="toasts" role="status" aria-live="polite">{toasts.map((t) => <div key={t.id} class={t.kind}>{t.text}</div>)}</div></div>;
}
render(<App />, document.getElementById('app')!);
if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) Object.assign(window, { dm: { store, stage, go } });
