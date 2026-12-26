// Engine chiến đấu theo hiệp, thuần tính toán, có hạt giống ngẫu nhiên. Chỉ server chạy để quyết định kết quả.
import { BEATS, HEROES, MOB_SKILLS, PET, floorMonster, isBoss, type El, type Skill, type StatusKind } from './catalog.ts';
import { floorScale, petAtk, type Balance, type PetLike, type Stats } from './balance.ts';

export type Side = 0 | 1;
export type Action = 'attack' | 'guard' | 0 | 1 | 2;
export interface Status { k: StatusKind; v: number; turns: number }
export interface Fighter { name: string; el: El; kind: 'hero' | 'mob'; model: string; level: number; hp: number; stats: Stats; energy: number; cds: number[]; skillLv: number[]; unlocked: number; status: Status[]; pet: { species: string; atk: number; level: number } | null; boss: boolean; look?: Record<string, number> }
export type Ev =
  | { t: 'act'; s: Side; a: Action; name: string; anim: string } | { t: 'dmg'; s: Side; n: number; crit: boolean; el: number; hp: number; src: 'hero' | 'pet' | 'dot'; blocked?: boolean; absorbed?: number }
  | { t: 'heal'; s: Side; n: number; hp: number } | { t: 'fx'; s: Side; k: StatusKind; turns: number } | { t: 'pet'; s: Side; name: string } | { t: 'skip'; s: Side } | { t: 'ko'; s: Side };
export interface BattleState { seed: number; round: number; f: [Fighter, Fighter]; intent: Action | null; over: boolean; winner: Side | null }

export const MAX_ENERGY = 6;
export const skillsOf = (f: Fighter): Skill[] => (f.kind === 'hero' ? HEROES[f.el].skills : f.boss ? MOB_SKILLS : [MOB_SKILLS[0]]);

function rnd(s: BattleState) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const has = (f: Fighter, k: StatusKind) => f.status.find((x) => x.k === k);
const val = (f: Fighter, k: StatusKind) => has(f, k)?.v ?? 0;
const atkOf = (f: Fighter) => f.stats.atk * (1 + val(f, 'atkUp')) * (1 - val(f, 'weaken'));
const defOf = (f: Fighter) => f.stats.def * (1 + val(f, 'defUp')) * (1 - val(f, 'defDown'));
const spdOf = (f: Fighter) => f.stats.spd * (1 - val(f, 'slow'));
export const elementMult = (b: Balance, a: El, d: El) => (BEATS[a] === d ? b.battle.elementAdv : BEATS[d] === a ? b.battle.elementDis : 1);

export function heroFighter(b: Balance, o: { name: string; el: El; level: number; stats: Stats; skillLv?: number[]; pet?: PetLike | null; look?: Record<string, number> }): Fighter {
  return { name: o.name, el: o.el, kind: 'hero', model: o.el, level: o.level, hp: o.stats.hp, stats: o.stats, energy: 3, cds: [0, 0, 0], skillLv: o.skillLv ?? [1, 1, 1], unlocked: b.hero.unlock.filter((l) => o.level >= l).length, status: [], pet: o.pet ? { species: o.pet.species, level: o.pet.level, atk: petAtk(b, o.pet) } : null, boss: false, look: o.look };
}
export function floorFighter(b: Balance, floor: number): Fighter {
  const m = floorMonster(floor), k = floorScale(b, floor), boss = isBoss(floor), t = b.tower;
  return { name: m.name, el: m.el, kind: 'mob', model: m.id, level: floor, hp: Math.round(t.mobHp * k * (boss ? t.bossHp : 1)), stats: { hp: Math.round(t.mobHp * k * (boss ? t.bossHp : 1)), atk: Math.round(t.mobAtk * k * (boss ? t.bossAtk : 1)), def: Math.round(t.mobDef * k), spd: Math.round(t.mobSpd + floor * 0.45), crit: 0.06 }, energy: 1, cds: [0, 0, 0], skillLv: [1, 1, 1], unlocked: boss ? 3 : 1, status: [], pet: null, boss };
}
export function newBattle(seed: number, a: Fighter, c: Fighter, b: Balance): BattleState { const s: BattleState = { seed: seed | 0, round: 1, f: [a, c], intent: null, over: false, winner: null }; s.intent = aiPick(b, s, 1); return s; }

export function canUse(f: Fighter, a: Action): boolean { if (a === 'attack' || a === 'guard') return true; const sk = skillsOf(f)[a]; return !!sk && a < f.unlocked && f.cds[a] === 0 && f.energy >= sk.cost; }

/** AI chọn đòn: ưu tiên chiêu mạnh, biết hồi máu và biết thủ khi đối phương tích đủ chiêu cuối. */
export function aiPick(b: Balance, s: BattleState, side: Side): Action {
  const me = s.f[side], foe = s.f[side ? 0 : 1], sk = skillsOf(me), low = me.hp / me.stats.hp < 0.45;
  if (me.kind === 'hero') {
    const heal = sk.findIndex((x, i) => canUse(me, i as Action) && x.mult === 0);
    if (heal >= 0 && low && rnd(s) < 0.8) return heal as Action;
    if (foe.kind === 'hero' && canUse(foe, 2) && !canUse(me, 2) && rnd(s) < 0.35) return 'guard';
  }
  for (let i = sk.length - 1; i >= 0; i--) if (canUse(me, i as Action) && !(sk[i].mult === 0 && !low) && rnd(s) < 0.85) return i as Action;
  void b; return 'attack';
}

function hurt(b: Balance, s: BattleState, ev: Ev[], to: Side, raw: number, o: { crit?: boolean; el?: number; src: 'hero' | 'pet' | 'dot'; guard?: boolean }) {
  const f = s.f[to]; let n = Math.max(1, Math.round(raw * (o.guard ? 1 - b.battle.guardCut : 1))), absorbed = 0;
  const sh = has(f, 'shield'); if (sh && o.src !== 'dot') { absorbed = Math.min(sh.v, n); sh.v -= absorbed; n -= absorbed; if (sh.v <= 0) f.status = f.status.filter((x) => x !== sh); }
  f.hp = Math.max(0, f.hp - n); ev.push({ t: 'dmg', s: to, n, crit: !!o.crit, el: o.el ?? 1, hp: f.hp, src: o.src, blocked: o.guard, absorbed });
  if (f.hp === 0 && !s.over) { s.over = true; s.winner = to ? 0 : 1; ev.push({ t: 'ko', s: to }); }
}
function heal(s: BattleState, ev: Ev[], to: Side, n: number) { const f = s.f[to]; n = Math.min(Math.round(n * (1 - Math.min(0.9, val(f, 'weaken') * 2))), /* suy yếu làm giảm cả hồi máu */ f.stats.hp - f.hp); if (n <= 0) return; f.hp += n; ev.push({ t: 'heal', s: to, n, hp: f.hp }); }
function apply(s: BattleState, ev: Ev[], to: Side, k: StatusKind, v: number, turns: number) { const f = s.f[to]; if (k === 'stun' && f.boss && rnd(s) < 0.5) return; f.status = f.status.filter((x) => x.k !== k); f.status.push({ k, v, turns }); ev.push({ t: 'fx', s: to, k, turns }); }

function strike(b: Balance, s: BattleState, ev: Ev[], from: Side, mult: number, crit: number, guarded: boolean) {
  const me = s.f[from], foe = s.f[from ? 0 : 1], el = elementMult(b, me.el, foe.el), A = atkOf(me), D = defOf(foe), c = rnd(s) < me.stats.crit + crit, v = 1 + (rnd(s) * 2 - 1) * b.battle.variance;
  hurt(b, s, ev, from ? 0 : 1, A * mult * (A / (A + D)) * 1.6 * b.battle.power * el * (c ? b.battle.critMult : 1) * v, { crit: c, el, src: 'hero', guard: guarded });
}

/** Chạy trọn 1 hiệp với hành động của hai bên. Trả về danh sách sự kiện để client diễn hoạt. */
export function resolveRound(b: Balance, s: BattleState, a0: Action, a1: Action): Ev[] {
  const ev: Ev[] = [], acts: [Action, Action] = [canUse(s.f[0], a0) ? a0 : 'attack', canUse(s.f[1], a1) ? a1 : 'attack'];
  const stunned = s.f.map((f) => !!has(f, 'stun')), guard = [0, 1].map((i) => acts[i] === 'guard' && !stunned[i]);
  const s0 = spdOf(s.f[0]), s1 = spdOf(s.f[1]), order: Side[] = s0 === s1 ? (rnd(s) < 0.5 ? [0, 1] : [1, 0]) : s0 > s1 ? [0, 1] : [1, 0];
  for (const i of order) if (guard[i]) { ev.push({ t: 'act', s: i, a: 'guard', name: 'Thủ', anim: 'block' }); s.f[i].energy = Math.min(MAX_ENERGY, s.f[i].energy + 1); }
  for (const i of order) {
    if (s.over) break;
    const me = s.f[i], j = (i ? 0 : 1) as Side, a = acts[i];
    if (stunned[i]) { ev.push({ t: 'skip', s: i }); continue; }
    if (a === 'guard') continue;
    if (a === 'attack') { ev.push({ t: 'act', s: i, a, name: 'Đánh thường', anim: 'attack' }); me.energy = Math.min(MAX_ENERGY, me.energy + 1); strike(b, s, ev, i, 1, 0, guard[j]); }
    else {
      const k = skillsOf(me)[a], lv = 1 + b.hero.skillStep * (me.skillLv[a] - 1); me.energy -= k.cost; me.cds[a] = k.cd + 1; ev.push({ t: 'act', s: i, a, name: k.name, anim: k.anim });
      if (k.mult) for (let h = 0; h < (k.hits ?? 1) && !s.over; h++) strike(b, s, ev, i, k.mult * lv, k.crit ?? 0, guard[j]);
      if (k.heal) heal(s, ev, i, me.stats.hp * k.heal * lv);
      for (const e of k.fx ?? []) { if (s.over) break; if (e.chance && rnd(s) > e.chance) continue; const scaled = e.k === 'shield' ? me.stats.hp * e.v * lv : e.k === 'burn' || e.k === 'poison' ? atkOf(me) * e.v * lv : e.k === 'regen' ? me.stats.hp * e.v : e.v; apply(s, ev, e.self ? i : j, e.k, scaled, e.turns); }
    }
  }
  // Pet hỗ trợ: đánh nhẹ mỗi hiệp, cứ 3 hiệp dùng chiêu riêng.
  for (const i of order) {
    const p = s.f[i].pet; if (!p || s.over || s.f[i].hp <= 0) continue;
    const def = PET[p.species], j = (i ? 0 : 1) as Side, foe = s.f[j], el = elementMult(b, def.el, foe.el), hit = (m: number) => hurt(b, s, ev, j, p.atk * m * (p.atk / (p.atk + defOf(foe) * 0.5)) * el, { el, src: 'pet', guard: guard[j] });
    if (s.round % 3 === 0) {
      ev.push({ t: 'pet', s: i, name: def.skill.name }); const k = def.skill;
      if (k.k === 'strike') hit(k.v * 1.6); else if (k.k === 'heal') heal(s, ev, i, s.f[i].stats.hp * k.v);
      else { const good = ['shield', 'atkUp', 'defUp', 'regen'].includes(k.k); apply(s, ev, good ? i : j, k.k, k.k === 'shield' ? s.f[i].stats.hp * k.v : k.k === 'burn' || k.k === 'poison' ? p.atk * k.v : k.v, k.turns ?? 2); }
    } else { ev.push({ t: 'pet', s: i, name: def.name }); hit(0.8); }
  }
  for (const i of order) {
    const f = s.f[i];
    if (!s.over) { const dot = val(f, 'burn') + val(f, 'poison'); if (dot) hurt(b, s, ev, i, dot, { src: 'dot' }); }
    if (!s.over && f.hp > 0 && val(f, 'regen')) heal(s, ev, i, val(f, 'regen'));
    f.status = f.status.map((x) => ({ ...x, turns: x.turns - 1 })).filter((x) => x.turns > 0); f.cds = f.cds.map((c) => Math.max(0, c - 1)); f.energy = Math.min(MAX_ENERGY, f.energy + 1);
  }
  s.round++;
  if (!s.over && s.round > b.battle.maxRounds) { s.over = true; const r = s.f.map((f) => f.hp / f.stats.hp); s.winner = r[0] > r[1] && s.f[1].kind === 'hero' ? 0 : 1; }
  s.intent = s.over ? null : aiPick(b, s, 1);
  return ev;
}
