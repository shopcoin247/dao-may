// Mọi con số cân bằng mặc định. Admin chỉnh được khi game đang chạy, mỗi lần chỉnh tạo một phiên bản có lịch sử.
import { HEROES, SLOTS, PET, type El, type Slot } from './catalog.ts';

export const HOUR = 3600e3, DAY = 24 * HOUR;
export const DEFAULTS = {
  economy: {
    hPerPi: 100, xuPerH: 1, starterXu: 60,
    withdraw: { min: 100, dailyMax: 5000, maxOpen: 1, minAccountDays: 3, minLevel: 10, enabled: true },
    deposit: { minPi: 1, maxOpen: 3, enabled: true },
    heroPrice: 1000
  },
  hero: { maxLevel: 100, growth: 0.08, expBase: 60, expPow: 1.62, skillMax: 10, skillStep: 0.05, skillXu: 8, unlock: [1, 5, 12] },
  gear: { rarityMult: [1, 1.7, 2.8, 4.6, 7.2], starStep: 0.18, maxStar: 5, crystalPerStar: 20, starXu: [2, 4, 8, 15, 30], dismantle: 4, bagMax: 200 },
  pet: { maxLevel: 60, tierMult: { thuong: 1, hiem: 1.25, 'su-thi': 1.55, 'huyen-thoai': 1.9, 'than-thoai': 2.2 }, baseAtk: 24, growth: 0.09, expBase: 20, expPow: 1.45, bonusBase: 0.03, bonusPerLevel: 0.0015, bagMax: 60 },
  battle: { elementAdv: 1.06, elementDis: 0.95, critMult: 1.7, guardCut: 0.62, variance: 0.2, maxRounds: 40, turnSeconds: 15, power: 1.05 },
  tower: { floors: 100, mobHp: 330, mobAtk: 38, mobDef: 28, mobSpd: 46, growth: 1.008, linear: 0.06, bossHp: 2.1, bossAtk: 1.18, exp: 26, expGrowth: 1.052, rewardRuns: 15, xu: 1, crystalPct: { trang: [1, 90, 0], xanh: [1, 6, 0.6], vang: [10, 2, 0.35], tim: [30, 1, 0.2], do: [50, 0.5, 0.12] } as Record<string, number[]>, gearPct: 14, foodPct: 35, bossEggPct: 20 },
  farm: {
    crops: { 'ca-chua': { seed: 2, hours: 1, yield: [50, 35, 15] }, 'khoai-tay': { seed: 3, hours: 2, yield: [45, 38, 17] }, ngo: { seed: 4, hours: 3, yield: [40, 40, 20] } },
    plots: 4, maxPlots: 12, plotStep: 20, hen: 10, coops: 3, maxCoops: 12, coopStep: 25, feedHours: 12, maxFeedHours: 24, layHours: 8, nest: 3, waterCut: 0.1, firstGrowSec: 30,
    fish: { 'ca-chep': { price: 5, hours: 3 }, 'ca-vang': { price: 9, hours: 6 }, 'ca-koi': { price: 16, hours: 12 } }, pond: 3, maxPond: 8, pondStep: 25, fishFeedCut: 0.25
  },
  hunt: { hours: [4, 12, 22], minutes: 15, reach: 2.6, gatherMs: 1200, respawnSec: 45, kinds: { trang: { n: 1.2, min: 10, max: 60, cap: 8 }, xanh: { n: 0.3, min: 3, max: 15, cap: 2 }, vang: { n: 0.12, min: 2, max: 6, cap: 1 }, tim: { n: 0.05, min: 1, max: 3, cap: 1 }, do: { n: 0.03, min: 1, max: 2, cap: 1 } } as Record<string, { n: number; min: number; max: number; cap: number }> },
  market: { feeH: 0.1, feeXu: 0.1, maxOrders: 10, liveHours: 72, maxQty: 99, priceMin: 0.3, priceMax: 5, minLevel: 5, minRarity: 2, gearBase: [10, 20, 45, 110, 260], maxUnitH: 100000 },
  arena: { start: 1000, k: 28, dailyRated: 10, range: 180, matchWaitSec: 12, winXu: 1, winCrystal: 2 },
  guild: { createXu: 300, maxMembers: 30, maxLevel: 10, expStep: 500, buffPerLevel: 0.01, dailyDonate: 50, joinLevel: 3 },
  chat: { maxLen: 200, perMinute: 12, keep: 60 },
  checkin: { enabled: true }
};
export type Balance = typeof DEFAULTS;

export interface Stats { hp: number; atk: number; def: number; spd: number; crit: number }
export interface GearLike { slot: Slot; rarity: number; star: number }
export interface PetLike { species: string; level: number }

export const heroExpNeed = (b: Balance, level: number) => Math.round(b.hero.expBase * Math.pow(level, b.hero.expPow));
export const petExpNeed = (b: Balance, level: number) => Math.round(b.pet.expBase * Math.pow(level, b.pet.expPow));
export const gearStats = (b: Balance, g: GearLike): Partial<Stats> => { const m = b.gear.rarityMult[g.rarity - 1] * (1 + b.gear.starStep * g.star); return Object.fromEntries(Object.entries(SLOTS[g.slot].stat).map(([k, v]) => [k, Math.round(v! * (k === 'spd' ? Math.sqrt(m) : m) * 10) / 10])); };
export const petAtk = (b: Balance, p: PetLike) => Math.round(b.pet.baseAtk * b.pet.tierMult[PET[p.species].tier] * (1 + b.pet.growth * (p.level - 1)));
export const petBonus = (b: Balance, p: PetLike) => (b.pet.bonusBase + b.pet.bonusPerLevel * p.level) * b.pet.tierMult[PET[p.species].tier];

export function heroStats(b: Balance, el: El, level: number, gear: GearLike[], pet: PetLike | null, guildLevel = 0): Stats {
  const h = HEROES[el].base, g = 1 + b.hero.growth * (level - 1), s: Stats = { hp: h.hp * g, atk: h.atk * g, def: h.def * g, spd: h.spd + level * 0.4, crit: h.crit };
  for (const it of gear) for (const [k, v] of Object.entries(gearStats(b, it))) s[k as keyof Stats] += v as number;
  const m = 1 + (pet ? petBonus(b, pet) : 0) + guildLevel * b.guild.buffPerLevel;
  return { hp: Math.round(s.hp * m), atk: Math.round(s.atk * m), def: Math.round(s.def * m), spd: Math.round(s.spd), crit: Math.min(0.75, s.crit) };
}
export const power = (s: Stats, petAttack = 0) => Math.round(s.atk * 4 * (1 + s.crit * 0.6) + s.def * 2.5 + s.hp * 0.45 + s.spd * 2 + petAttack * 1.5);
export const floorScale = (b: Balance, f: number) => Math.pow(b.tower.growth, f - 1) * (1 + b.tower.linear * (f - 1));
/** Khóa ngày theo giờ Việt Nam (UTC+7). */
export const dayKey = (t: number) => new Date(t + 7 * HOUR).toISOString().slice(0, 10);
export const weekKey = (t: number) => { const d = new Date(t + 7 * HOUR), wd = (d.getUTCDay() + 6) % 7; return new Date(d.getTime() - wd * DAY).toISOString().slice(0, 10); };
/** Khung săn đang mở hoặc sắp mở. */
export function huntWindow(b: Balance, t: number) {
  const local = t + 7 * HOUR, day0 = Math.floor(local / DAY) * DAY, all = [...b.hunt.hours.map((h) => day0 + h * HOUR), day0 + DAY + b.hunt.hours[0] * HOUR];
  for (const s of all) { const a = s - 7 * HOUR, e = a + b.hunt.minutes * 60e3; if (t < e) return { start: a, end: e, open: t >= a, id: new Date(a).toISOString().slice(0, 13) }; }
  throw new Error('unreachable');
}
export const levelOf = (heroes: { level: number }[]) => heroes.reduce((m, h) => Math.max(m, h.level), 0);
