// Danh mục nội dung game, dùng chung cho server, client và admin. Con số cân bằng nằm ở balance.ts.
export type El = 'kim' | 'moc' | 'thuy' | 'hoa' | 'tho';
export type Slot = 'kiem' | 'khien' | 'mu' | 'ao' | 'quan' | 'giay';
export type Crystal = 'trang' | 'xanh' | 'vang' | 'tim' | 'do';
export type Currency = 'H' | 'XU';
export type StatusKind = 'burn' | 'poison' | 'regen' | 'shield' | 'stun' | 'slow' | 'atkUp' | 'defUp' | 'defDown' | 'weaken';

export const ELS: El[] = ['kim', 'moc', 'thuy', 'hoa', 'tho'];
/** Ngũ hành tương khắc: Kim khắc Mộc, Mộc khắc Thổ, Thổ khắc Thủy, Thủy khắc Hỏa, Hỏa khắc Kim. */
export const BEATS: Record<El, El> = { kim: 'moc', moc: 'tho', tho: 'thuy', thuy: 'hoa', hoa: 'kim' };

export interface Effect { k: StatusKind; v: number; turns: number; self?: boolean; chance?: number }
export interface Skill { id: string; name: string; cost: number; cd: number; mult: number; hits?: number; crit?: number; heal?: number; fx?: Effect[]; anim: string; desc: string; heavy?: boolean }
export interface Hero { id: El; name: string; title: string; color: string; dark: string; about: string; base: { hp: number; atk: number; def: number; spd: number; crit: number }; skills: Skill[]; weapon: string; offhand: string | null }

export const HEROES: Record<El, Hero> = {
  kim: { id: 'kim', name: 'Kim', title: 'Kiếm Sĩ Ánh Kim', color: '#FFCF4A', dark: '#A8660C', about: 'Chí mạng cao, đòn sắc và nhanh', base: { hp: 513, atk: 61, def: 40, spd: 58, crit: 0.18 }, weapon: 'sword_1handed', offhand: 'shield_badge_color', skills: [
    { id: 'kim1', name: 'Kim Phong Trảm', cost: 2, cd: 1, mult: 1.55, crit: 0.3, anim: 'chop', desc: 'Chém 155% công, thêm 30% tỉ lệ chí mạng' },
    { id: 'kim2', name: 'Phá Giáp', cost: 3, cd: 3, mult: 1.35, fx: [{ k: 'defDown', v: 0.4, turns: 3 }], anim: 'stab', desc: 'Gây 135% công, giảm 40% thủ trong 3 lượt' },
    { id: 'kim3', name: 'Vạn Kiếm Quy Tông', cost: 5, cd: 5, mult: 0.72, hits: 5, anim: 'spin', heavy: true, desc: '5 nhát liên tiếp, mỗi nhát 72% công' }] },
  moc: { id: 'moc', name: 'Mộc', title: 'Lữ Khách Rừng Xanh', color: '#5CD65F', dark: '#1C7A3C', about: 'Bền bỉ, vừa đánh vừa hồi máu', base: { hp: 578, atk: 54.5, def: 44, spd: 52, crit: 0.1 }, weapon: 'dagger', offhand: 'dagger', skills: [
    { id: 'moc1', name: 'Thanh Đằng Độc', cost: 2, cd: 1, mult: 1.25, fx: [{ k: 'poison', v: 0.13, turns: 3 }], anim: 'stab', desc: 'Gây 125% công và đầu độc 3 lượt' },
    { id: 'moc2', name: 'Hồi Xuân', cost: 3, cd: 3, mult: 0, heal: 0.18, fx: [{ k: 'regen', v: 0.04, turns: 3, self: true }], anim: 'skill', desc: 'Hồi 18% máu và thêm 4% mỗi lượt' },
    { id: 'moc3', name: 'Rừng Thiêng Nổi Giận', cost: 5, cd: 5, mult: 2.7, heal: 0.16, anim: 'spin', heavy: true, desc: 'Gây 270% công, hồi 16% máu' }] },
  thuy: { id: 'thuy', name: 'Thủy', title: 'Sứ Giả Triều Lam', color: '#4FB8FF', dark: '#1B4FA8', about: 'Khống chế, làm địch chậm và đóng băng', base: { hp: 560, atk: 62.5, def: 42, spd: 60, crit: 0.12 }, weapon: 'wand', offhand: 'spellbook_open', skills: [
    { id: 'thuy1', name: 'Thủy Tiễn', cost: 2, cd: 1, mult: 1.4, fx: [{ k: 'slow', v: 0.4, turns: 2 }], anim: 'shoot', desc: 'Gây 140% công, giảm 40% tốc trong 2 lượt' },
    { id: 'thuy2', name: 'Băng Tường', cost: 3, cd: 3, mult: 0, fx: [{ k: 'shield', v: 0.26, turns: 3, self: true }, { k: 'defUp', v: 0.3, turns: 2, self: true }], anim: 'block', desc: 'Khiên băng chặn 26% máu, tăng 30% thủ' },
    { id: 'thuy3', name: 'Hàn Triều', cost: 5, cd: 5, mult: 2.6, fx: [{ k: 'stun', v: 1, turns: 1 }], anim: 'skill', heavy: true, desc: 'Gây 260% công và đóng băng 1 lượt' }] },
  hoa: { id: 'hoa', name: 'Hỏa', title: 'Pháp Sư Lửa Trời', color: '#FF6B45', dark: '#A31E2C', about: 'Sát thương lớn và thiêu đốt', base: { hp: 476, atk: 67.5, def: 34, spd: 55, crit: 0.12 }, weapon: 'staff', offhand: null, skills: [
    { id: 'hoa1', name: 'Hỏa Cầu', cost: 2, cd: 1, mult: 1.5, fx: [{ k: 'burn', v: 0.22, turns: 2 }], anim: 'shoot', desc: 'Gây 150% công và thiêu đốt 2 lượt' },
    { id: 'hoa2', name: 'Nộ Diễm', cost: 3, cd: 4, mult: 0.9, fx: [{ k: 'atkUp', v: 0.4, turns: 3, self: true }], anim: 'skill', desc: 'Gây 90% công, tăng 40% công trong 3 lượt' },
    { id: 'hoa3', name: 'Thiên Hỏa Giáng Thế', cost: 5, cd: 5, mult: 3.1, fx: [{ k: 'burn', v: 0.3, turns: 3 }], anim: 'skill', heavy: true, desc: 'Gây 310% công và thiêu đốt 3 lượt' }] },
  tho: { id: 'tho', name: 'Thổ', title: 'Chiến Binh Núi Đá', color: '#E0A046', dark: '#7A4A1C', about: 'Lì đòn, khiên đá và đòn choáng', base: { hp: 640, atk: 50, def: 52, spd: 44, crit: 0.08 }, weapon: 'axe_2handed', offhand: null, skills: [
    { id: 'tho1', name: 'Địa Chấn', cost: 2, cd: 1, mult: 1.4, fx: [{ k: 'weaken', v: 0.3, turns: 2 }], anim: 'heavy', desc: 'Gây 140% công, giảm 30% công và 60% hồi máu của địch 2 lượt' },
    { id: 'tho2', name: 'Nham Giáp', cost: 3, cd: 3, mult: 0, fx: [{ k: 'shield', v: 0.3, turns: 3, self: true }, { k: 'atkUp', v: 0.2, turns: 3, self: true }], anim: 'block', desc: 'Khiên đá chặn 30% máu, tăng 20% công' },
    { id: 'tho3', name: 'Sơn Băng Địa Liệt', cost: 5, cd: 5, mult: 2.8, fx: [{ k: 'stun', v: 1, turns: 1, chance: 0.7 }], anim: 'heavy', heavy: true, desc: 'Gây 280% công, 70% làm choáng 1 lượt' }] }
};

export type Tier = 'thuong' | 'hiem' | 'su-thi' | 'huyen-thoai' | 'than-thoai';
export const TIER_NAME: Record<Tier, string> = { thuong: 'Thường', hiem: 'Hiếm', 'su-thi': 'Sử thi', 'huyen-thoai': 'Huyền thoại', 'than-thoai': 'Thần thoại' };
export type PetSkill = { name: string; k: StatusKind | 'strike' | 'heal'; v: number; turns?: number };
export interface PetDef { id: string; name: string; animal: string; tier: Tier; el: El; kind: 'giap' | 'than'; price: number; rate: number; trait: string; skill: PetSkill; fly?: boolean }
const P = (id: string, name: string, animal: string, tier: Tier, el: El, price: number, rate: number, trait: string, skill: PetSkill, kind: 'giap' | 'than' = 'giap', fly = false): PetDef => ({ id, name, animal, tier, el, kind, price, rate, trait, skill, fly });
/** Giá (H) và tỉ lệ nở kế thừa bảng số chủ dự án từng dùng. rate = trọng số ra từ Trứng Bí Ẩn. */
export const PETS: PetDef[] = [
  P('ty', 'Tý', 'Chuột', 'thuong', 'thuy', 150, 14, 'Tai thính', { name: 'Cắn Trộm', k: 'strike', v: 0.9 }),
  P('suu', 'Sửu', 'Trâu', 'thuong', 'tho', 150, 12, 'Sừng khỏe', { name: 'Húc Đất', k: 'weaken', v: 0.15, turns: 2 }),
  P('dan', 'Dần', 'Hổ', 'su-thi', 'moc', 1100, 2, 'Vằn hổ', { name: 'Vuốt Hổ', k: 'strike', v: 1.5 }),
  P('mao', 'Mão', 'Mèo', 'thuong', 'moc', 150, 14, 'Lông mây bồng', { name: 'Liếm Vết Thương', k: 'heal', v: 0.05 }),
  P('thin', 'Thìn', 'Rồng', 'huyen-thoai', 'tho', 8000, 1, 'Cánh rồng vàng', { name: 'Hơi Thở Rồng', k: 'burn', v: 0.35, turns: 2 }),
  P('ti', 'Tỵ', 'Rắn', 'su-thi', 'hoa', 1100, 2, 'Vảy ngọc', { name: 'Nọc Ngọc', k: 'poison', v: 0.35, turns: 3 }),
  P('ngo', 'Ngọ', 'Ngựa', 'hiem', 'hoa', 450, 5, 'Bờm gió', { name: 'Phi Nước Đại', k: 'strike', v: 1.2 }),
  P('mui', 'Mùi', 'Dê', 'thuong', 'tho', 150, 12, 'Lông xoăn', { name: 'Áo Bông', k: 'shield', v: 0.06, turns: 2 }),
  P('than', 'Thân', 'Khỉ', 'hiem', 'kim', 450, 5, 'Đuôi dài', { name: 'Ném Chuối', k: 'slow', v: 0.25, turns: 2 }),
  P('dau', 'Dậu', 'Gà', 'thuong', 'kim', 150, 12, 'Mào đỏ', { name: 'Gáy Sáng', k: 'atkUp', v: 0.1, turns: 2 }),
  P('tuat', 'Tuất', 'Chó', 'hiem', 'tho', 450, 5, 'Mũi thính', { name: 'Trung Thành', k: 'defUp', v: 0.2, turns: 2 }),
  P('hoi', 'Hợi', 'Lợn', 'thuong', 'thuy', 150, 12, 'Mũi hồng', { name: 'No Tròn', k: 'heal', v: 0.045 }),
  P('phuong-hoang', 'Phượng Hoàng', 'Phượng', 'than-thoai', 'hoa', 3000, 0, 'Lửa tái sinh', { name: 'Lửa Tái Sinh', k: 'heal', v: 0.09 }, 'than', true),
  P('dai-bang', 'Đại Bàng', 'Đại bàng', 'than-thoai', 'kim', 3000, 0, 'Mắt trời cao', { name: 'Bổ Nhào', k: 'strike', v: 1.9 }, 'than', true),
  P('ky-lan', 'Kỳ Lân', 'Kỳ lân', 'than-thoai', 'moc', 3000, 0, 'Sừng cát tường', { name: 'Cát Tường', k: 'atkUp', v: 0.2, turns: 2 }, 'than'),
  P('kim-quy', 'Kim Quy', 'Rùa thần', 'than-thoai', 'thuy', 3000, 0, 'Mai ngọc xanh', { name: 'Mai Thần', k: 'shield', v: 0.12, turns: 2 }, 'than')
];
export const PET = Object.fromEntries(PETS.map((p) => [p.id, p])) as Record<string, PetDef>;

export const SLOTS: Record<Slot, { name: string; stat: Partial<Record<'hp' | 'atk' | 'def' | 'spd' | 'crit', number>> }> = {
  kiem: { name: 'Kiếm', stat: { atk: 13 } }, khien: { name: 'Khiên', stat: { def: 9, hp: 40 } }, mu: { name: 'Mũ', stat: { hp: 60, def: 4 } },
  ao: { name: 'Áo', stat: { hp: 80, def: 6 } }, quan: { name: 'Quần', stat: { def: 7, hp: 30 } }, giay: { name: 'Giày', stat: { spd: 2.2, atk: 3 } }
};
export const SLOT_IDS = Object.keys(SLOTS) as Slot[];
/** 5 phẩm chất, cùng màu với 5 loại tinh thể. */
export const RARITY: { id: Crystal; name: string; prefix: string; color: string }[] = [
  { id: 'trang', name: 'Thường', prefix: 'Tân Binh', color: '#C9D6EE' }, { id: 'xanh', name: 'Tốt', prefix: 'Lục Phong', color: '#3FD07F' }, { id: 'vang', name: 'Hiếm', prefix: 'Hoàng Kim', color: '#FFC02E' },
  { id: 'tim', name: 'Sử thi', prefix: 'Tử Tinh', color: '#A45CFF' }, { id: 'do', name: 'Thần thoại', prefix: 'Xích Long', color: '#FF4A55' }
];
/** Biến thể ngoại hình theo phẩm chất (index 0..4). Áo, quần, giày dùng model riêng nhuộm màu. */
export const GEAR_MODEL: Record<Slot, string[]> = {
  kiem: ['Skeleton_Blade', 'sword_1handed', 'sword_2handed', 'sword_2handed_color', 'sword_2handed_color'], khien: ['shield_round', 'shield_square_color', 'shield_badge_color', 'shield_spikes_color', 'Skeleton_Shield_Large_A'],
  mu: ['helm_hood', 'helm_bear', 'helm_warrior', 'helm_mage', 'helm_knight'], ao: ['ao', 'ao', 'ao', 'ao', 'ao'], quan: ['quan', 'quan', 'quan', 'quan', 'quan'], giay: ['giay', 'giay', 'giay', 'giay', 'giay']
};
export const gearName = (slot: Slot, rarity: number) => `${SLOTS[slot].name} ${RARITY[rarity - 1].prefix}`;

export type ItemKind = 'fish' | 'crystal' | 'crop' | 'seed' | 'egg' | 'food' | 'petegg';
export interface ItemDef { id: string; name: string; kind: ItemKind; model: string; trade: Currency | null; base: number; petExp?: number; desc: string }
const I = (id: string, name: string, kind: ItemKind, model: string, trade: Currency | null, base: number, desc: string, petExp?: number): ItemDef => ({ id, name, kind, model, trade, base, desc, petExp });
export const ITEMS: Record<string, ItemDef> = Object.fromEntries([
  I('tt-trang', 'Tinh thể Trắng', 'crystal', 'tinh-the-trang', 'H', 1, 'Nâng sao trang bị Thường'), I('tt-xanh', 'Tinh thể Xanh lá', 'crystal', 'tinh-the-xanh', 'H', 3, 'Nâng sao trang bị Tốt'), I('tt-vang', 'Tinh thể Vàng', 'crystal', 'tinh-the-vang', 'H', 8, 'Nâng sao trang bị Hiếm'), I('tt-tim', 'Tinh thể Tím', 'crystal', 'tinh-the-tim', 'H', 20, 'Nâng sao trang bị Sử thi'), I('tt-do', 'Tinh thể Đỏ', 'crystal', 'tinh-the-do', 'H', 50, 'Nâng sao trang bị Thần thoại'),
  I('ca-chua', 'Cà chua', 'crop', 'qua-ca-chua', 'XU', 2, 'Nông sản, cho gà và Pet ăn', 4), I('khoai-tay', 'Khoai tây', 'crop', 'qua-khoai-tay', 'XU', 2, 'Nông sản, cho gà và Pet ăn', 5), I('ngo', 'Ngô', 'crop', 'qua-ngo', 'XU', 3, 'Nông sản, cho gà và Pet ăn', 6), I('trung', 'Trứng gà', 'egg', 'trung', 'XU', 3, 'Pet rất thích', 12),
  I('hat-ca-chua', 'Hạt cà chua', 'seed', 'hat-ca-chua', null, 2, 'Lớn trong 1 giờ'), I('hat-khoai-tay', 'Hạt khoai tây', 'seed', 'hat-khoai-tay', null, 3, 'Lớn trong 2 giờ'), I('hat-ngo', 'Hạt ngô', 'seed', 'hat-ngo', null, 4, 'Lớn trong 3 giờ'),
  I('ngo-nuong', 'Ngô nướng', 'food', 'ngo-nuong', 'XU', 9, 'Món ăn cho Pet', 26), I('sup-ca-chua', 'Súp cà chua', 'food', 'sup-ca-chua', 'XU', 14, 'Món ăn cho Pet', 42), I('banh-trung', 'Bánh trứng mây', 'food', 'banh-trung', 'XU', 24, 'Món ăn thượng hạng cho Pet', 80),
  I('ca-chep', 'Cá chép mây', 'fish', 'ca-chep', 'XU', 9, 'Cá nuôi trong ao, Pet rất thích', 26), I('ca-vang', 'Cá vàng', 'fish', 'ca-vang', 'XU', 16, 'Cá nuôi trong ao, Pet rất thích', 46), I('ca-koi', 'Cá koi ngũ sắc', 'fish', 'ca-koi', 'XU', 28, 'Cá quý, Pet lớn rất nhanh', 84),
  I('trung-bi-an', 'Trứng Bí Ẩn', 'petegg', 'trung-bi-an', null, 0, 'Ấp ra 1 trong 12 Pet con giáp')
].map((x) => [x.id, x]));
export type Crop = 'ca-chua' | 'khoai-tay' | 'ngo';
export const CROPS: Crop[] = ['ca-chua', 'khoai-tay', 'ngo'];
export type Fish = 'ca-chep' | 'ca-vang' | 'ca-koi';
export const FISH: Fish[] = ['ca-chep', 'ca-vang', 'ca-koi'];
/** Bán kính đảo nông trại. */
export const FARM_RADIUS = 28;
export const RECIPES: Record<string, Record<string, number>> = { 'ngo-nuong': { ngo: 3 }, 'sup-ca-chua': { 'ca-chua': 4, 'khoai-tay': 2 }, 'banh-trung': { trung: 4, ngo: 3 } };

export interface MonsterDef { id: string; name: string; model: string; scale: number; el: El; weapon?: string; offhand?: string; rig: 'human' | 'own' }
export const MONSTERS: Record<string, MonsterDef> = Object.fromEntries(([
  ['slime-may', 'Slime Mây', 'slime-may', 1.5, 'thuy', 'own'], ['nam-doc', 'Nấm Độc', 'nam-doc', 1.6, 'moc', 'own'], ['linh-xuong', 'Lính Xương', 'linh-xuong', 1, 'kim', 'human', 'Skeleton_Blade'], ['thich-khach', 'Thích Khách Bóng Đêm', 'thich-khach-xuong', 1, 'hoa', 'human', 'dagger', 'dagger'], ['nguoi-da', 'Người Đá', 'nguoi-da', 1.7, 'tho', 'own'], ['phap-su', 'Pháp Sư Xương', 'phap-su-xuong', 1, 'hoa', 'human', 'Skeleton_Staff'], ['chien-binh', 'Chiến Binh Xương', 'chien-binh-xuong', 1.08, 'kim', 'human', 'Skeleton_Axe', 'Skeleton_Shield_Large_A'], ['ca-voi-bao', 'Cá Voi Bão', 'ca-voi-bao', 1.7, 'thuy', 'own'],
  ['boss-nam', 'Nấm Chúa Mê Hoặc', 'nam-doc', 2.7, 'moc', 'own'], ['boss-da', 'Vua Người Đá', 'nguoi-da', 2.6, 'tho', 'own'], ['boss-xuong', 'Đại Tướng Xương', 'chien-binh-xuong', 1.75, 'kim', 'human', 'Skeleton_Axe', 'Skeleton_Shield_Large_A'], ['boss-voi', 'Cá Voi Bão Tố', 'ca-voi-bao', 2.5, 'thuy', 'own'], ['boss-rong', 'Rồng Hắc Vân', 'rong-hac-van', 2.9, 'hoa', 'own']
] as const).map(([id, name, model, scale, el, rig, weapon, offhand]) => [id, { id, name, model, scale, el: el as El, rig: rig as 'human' | 'own', weapon, offhand }]));
const MOB_CYCLE = ['slime-may', 'nam-doc', 'linh-xuong', 'nguoi-da', 'thich-khach', 'ca-voi-bao', 'phap-su', 'chien-binh'], BOSS_CYCLE = ['boss-nam', 'boss-da', 'boss-xuong', 'boss-voi', 'boss-rong'];
export const isBoss = (floor: number) => floor % 10 === 0;
export const floorMonster = (floor: number) => MONSTERS[isBoss(floor) ? BOSS_CYCLE[(floor / 10 - 1) % 5] : MOB_CYCLE[(floor - 1 + Math.floor(floor / 10)) % MOB_CYCLE.length]];
export const MOB_SKILLS: Skill[] = [
  { id: 'mob1', name: 'Cú Đánh Mạnh', cost: 3, cd: 2, mult: 1.6, anim: 'chop', heavy: true, desc: 'Đòn nặng, nên Thủ' },
  { id: 'boss1', name: 'Gào Thét', cost: 3, cd: 4, mult: 0.7, fx: [{ k: 'atkUp', v: 0.25, turns: 3, self: true }], anim: 'cheer', desc: 'Tăng công' },
  { id: 'boss2', name: 'Đòn Hủy Diệt', cost: 5, cd: 4, mult: 2.5, anim: 'heavy', heavy: true, desc: 'Đòn cực nặng, phải Thủ' }
];

export const DECOS: Record<string, { name: string; model: string; src: 'kit' | 'items'; price: number; scale: number; size: number }> = {
  'khom-hoa': { name: 'Khóm hoa', model: 'khom-hoa', src: 'items', price: 15, scale: 1.4, size: 1 }, 'den-long': { name: 'Đèn lồng', model: 'den-long', src: 'items', price: 25, scale: 1.5, size: 1 }, 'cay-thong': { name: 'Cây mây xanh', model: 'tree_single_A', src: 'kit', price: 20, scale: 2.4, size: 1 }, 'cay-tron': { name: 'Cây tán tròn', model: 'tree_single_B', src: 'kit', price: 20, scale: 2.4, size: 1 },
  'hang-rao': { name: 'Hàng rào', model: 'fence_wood_straight', src: 'kit', price: 12, scale: 1.3, size: 1 }, 'gieng': { name: 'Giếng nước', model: 'building_well_blue', src: 'kit', price: 80, scale: 2.2, size: 1 }, 'leu': { name: 'Lều nghỉ', model: 'tent', src: 'kit', price: 120, scale: 2.6, size: 2 }, 'dai-phun': { name: 'Đài phun nước', model: 'dai-phun', src: 'items', price: 200, scale: 1, size: 2 }, 'coi-xay': { name: 'Cối xay gió', model: 'building_windmill_red', src: 'kit', price: 350, scale: 2.4, size: 2 }, 'co-xanh': { name: 'Cờ xanh', model: 'flag_blue', src: 'kit', price: 18, scale: 2.4, size: 1 }
};

export const QUESTS: { id: string; name: string; metric: string; goal: number; xu: number; items?: Record<string, number>; go: string }[] = [
  { id: 'q-login', name: 'Ghé thăm Đảo Mây', metric: 'login', goal: 1, xu: 2, go: 'home' }, { id: 'q-harvest', name: 'Thu hoạch 4 ô ruộng', metric: 'harvest', goal: 4, xu: 4, items: { 'hat-ca-chua': 2 }, go: 'farm' }, { id: 'q-egg', name: 'Nhặt 2 quả trứng', metric: 'egg', goal: 2, xu: 3, go: 'farm' },
  { id: 'q-tower', name: 'Thắng 5 trận trong Tháp', metric: 'tower', goal: 5, xu: 5, items: { 'tt-trang': 5 }, go: 'tower' }, { id: 'q-arena', name: 'Đấu 3 trận Đấu Trường', metric: 'arena', goal: 3, xu: 5, items: { 'tt-xanh': 1 }, go: 'arena' }, { id: 'q-pet', name: 'Cho Pet ăn 3 lần', metric: 'petfeed', goal: 3, xu: 3, go: 'pet' }, { id: 'q-chat', name: 'Chào hỏi mọi người', metric: 'chat', goal: 1, xu: 2, go: 'plaza' }
];
export const CHECKIN: { xu?: number; items?: Record<string, number> }[] = [{ xu: 5 }, { items: { 'hat-ngo': 4 } }, { items: { 'tt-trang': 10 } }, { xu: 10 }, { items: { 'tt-xanh': 3 } }, { items: { 'banh-trung': 2 } }, { items: { 'trung-bi-an': 1 } }];

/** Kích thước vùng đi lại (bán kính), điểm xuất hiện và vật cản [x, z, bán kính] của từng bản đồ. */
export const MAPS = { plaza: { name: 'Quảng Trường Mây', radius: 47, cap: 30, spawn: [0, 13], blocks: [] }, hunt: { name: 'Thung Lũng Tinh Thể', radius: 67, cap: 30, spawn: [0, 54], blocks: [[-46, -29, 8.2], [44, -33, 8.6], [9, -54, 8.2], [-31, 29, 5.4], [34, 25, 5.4], [-52, 9, 5.4], [53, 3, 5.4], [-19, -33, 5], [25, -12, 5], [0, 0, 3.6]] } } as const;
export type MapId = keyof typeof MAPS;

/** Tên tiếng Việt của loại giao dịch trong sổ cái, dùng ở Ví và trang quản trị. */
export const LEDGER_KIND: Record<string, string> = { starter: 'Quà tân thủ', tower: 'Leo tháp', arena: 'Đấu Trường', quest: 'Nhiệm vụ', checkin: 'Điểm danh', event: 'Sự kiện', swap: 'Đổi H sang Xu', deposit: 'Nạp H', 'withdraw.hold': 'Đặt lệnh rút', 'withdraw.refund': 'Hoàn lệnh rút', 'market.trade': 'Chợ Mây', 'admin.adjust': 'Quản trị điều chỉnh', 'farm.seeds': 'Mua hạt giống', 'farm.hen': 'Mua gà', 'farm.plot': 'Mở ô đất', 'farm.coop': 'Mở chuồng', 'farm.fish': 'Mua cá giống', 'farm.pond': 'Mở rộng ao', 'gear.star': 'Nâng sao', 'hero.skill': 'Nâng kỹ năng', 'hero.buy': 'Mở Anh Hùng', 'pet.buy': 'Mua Pet', 'island.place': 'Trang trí đảo', 'island.remove': 'Dỡ trang trí', 'island.water': 'Tưới cây giúp bạn', 'guild.create': 'Lập bang', 'guild.donate': 'Góp bang', 'withdraw.paid': 'Rút hoàn tất' };
