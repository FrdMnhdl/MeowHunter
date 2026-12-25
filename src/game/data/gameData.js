// Game data, 5-Season 50-Level progression (10 waves/level), Middle Boss (Lv 5/15/25/35/45)
// & Major Boss (Lv 10/20/30/40/50), seasonal cumulative rosters, and 6-Unique-Skill build system in Bahasa Indonesia.

import { LEVEL_CONFIGS, getLevelConfig } from './levelConfigs.js';
import { ENEMY_TYPES } from './enemies.js';

export { ENEMY_TYPES };

export const WAVES_PER_LEVEL = 10;
export const MAX_SKILL_SLOTS = 6;
export const MAX_SKILL_LEVEL = 6;
export const MAX_SKILL_PICKS_PER_LEVEL = 12; // Balanced across 10 waves so players commit to a 6-skill build without maxing everything
export const BOSS_WAVES = [10];
export const ELITE_MILESTONE_WAVES = [5, 10];

export const RARITY = {
  common: { id: 'common', label: 'Umum', color: '#e8e2d5', hex: 0xe8e2d5 },
  rare: { id: 'rare', label: 'Langka', color: '#58b4ff', hex: 0x58b4ff },
  epic: { id: 'epic', label: 'Epik', color: '#c47dff', hex: 0xc47dff },
  legendary: { id: 'legendary', label: 'Legendaris', color: '#ffbe3d', hex: 0xffbe3d },
};

export const STAGE_LEVELS = LEVEL_CONFIGS;

export function getStageConfig(stageLevel) {
  const cfg = getLevelConfig(stageLevel);
  return { ...cfg, level: cfg.id };
}

// Cat defender roster slots on battlements & front courtyard (distinct roles + progressive upgrade economy)
export const CAT_CLASSES = {
  archer: {
    id: 'archer',
    art: 'cat_archer',
    name: 'Kucing Pemanah',
    role: 'Pemanah Presisi',
    desc: 'Unggul dalam serangan tunggal cepat dari atas menara. Pada Level 3 menembakkan 3 panah sebaran seimbang, Level 5 menjadi 4 panah.',
    damageType: 'Fisik / Elemen',
    baseCost: 75,
    upgradeBaseCost: 75,
    costScale: 1.62,
    maxCount: 4,
    baseDamage: 15,
    baseRange: 26,
    baseCooldown: 0.78,
    minCooldown: 0.28,
    slots: [
      { x: -3.8, y: 2.48, z: 12.1 },
      { x: 3.8, y: 2.48, z: 12.1 },
      { x: -7.4, y: 2.48, z: 12.1 },
      { x: 7.4, y: 2.48, z: 12.1 },
    ],
  },
  knight: {
    id: 'knight',
    art: 'cat_knight',
    name: 'Kucing Ksatria',
    role: 'Penjaga Garis Depan',
    desc: 'Menghadang monster darat di jembatan, menebas area dekat, dan memukul mundur penyerbu agar kastil tetap aman.',
    damageType: 'Tebasan Dekat',
    baseCost: 95,
    upgradeBaseCost: 85,
    costScale: 1.64,
    maxCount: 3,
    baseDamage: 26,
    baseRange: 14.5,
    baseCooldown: 1.04,
    minCooldown: 0.42,
    slots: [
      { x: 0, y: 0.08, z: 5.9 },
      { x: -3.6, y: 0.08, z: 5.8 },
      { x: 3.6, y: 0.08, z: 5.8 },
    ],
  },
  mage: {
    id: 'mage',
    art: 'cat_mage',
    name: 'Kucing Penyihir',
    role: 'Ahli Elemen & Zirah',
    desc: 'Melontarkan Komet Rune pelacak yang menembus 80% zirah baja serta memperkuat efek bakar dan beku.',
    damageType: 'Sihir Tembus Zirah',
    baseCost: 125,
    upgradeBaseCost: 100,
    costScale: 1.65,
    maxCount: 2,
    baseDamage: 28,
    baseRange: 25,
    baseCooldown: 1.16,
    minCooldown: 0.46,
    slots: [
      { x: -6.3, y: 3.6, z: 15.7 },
      { x: 6.3, y: 3.6, z: 15.7 },
    ],
  },
  cannon: {
    id: 'cannon',
    art: 'cat_cannon',
    name: 'Kucing Meriam',
    role: 'Artileri Ledakan',
    desc: 'Serangan lambat berdaya ledak area luas untuk membubarkan gerombolan monster darat yang rapat.',
    damageType: 'Ledakan Area',
    baseCost: 155,
    upgradeBaseCost: 115,
    costScale: 1.68,
    maxCount: 2,
    baseDamage: 52,
    baseRange: 23.5,
    baseCooldown: 2.3,
    minCooldown: 0.95,
    slots: [
      { x: -10.9, y: 2.9, z: 12.4 },
      { x: 10.9, y: 2.9, z: 12.4 },
    ],
  },
};

// Enemy definitions live cleanly in ./enemies.js (50 unique seasonal enemies & 10 bosses)

// =========================================================================
// 12 UNIQUE SKILLS (MAX 6 SLOTS, MAX 6 STARS EACH -> 36 STARS TOTAL; 30 PICKS/LEVEL)
// Acquired strictly via Level-Up or Boss Drops (NEVER purchasable with gold!)
// =========================================================================
export const SKILLS = {
  fireArrows: {
    id: 'fireArrows',
    art: 'magic_fire',
    category: 'magic',
    name: 'Api Naga',
    shortName: 'Api',
    rarity: 'rare',
    maxLevel: MAX_SKILL_LEVEL,
    tag: 'Api',
    desc: 'Membakar musuh dengan bara api berkelanjutan dan memicu ledakan bara di level tinggi.',
    levelEffects: {
      1: 'Serangan membakar target 3 detik dan +8% kerusakan api.',
      2: 'Kerusakan bakar +25% dan +14% kerusakan serangan api.',
      3: 'Membuka percikan bara area kecil pada benturan panah api!',
      4: 'Radius bara lebih luas dan +24% kerusakan api.',
      5: 'Musuh yang tumbang saat terbakar meledak membakar sekitar!',
      6: 'Puncak Api Naga: +38% kerusakan api dan ledakan bara berantai!',
    },
  },
  lightningArrows: {
    id: 'lightningArrows',
    art: 'magic_lightning',
    category: 'magic',
    name: 'Halilintar',
    shortName: 'Petir',
    rarity: 'epic',
    maxLevel: MAX_SKILL_LEVEL,
    tag: 'Petir',
    desc: 'Menyengat target dengan listrik tembus zirah dan memicu lompatan rantai petir.',
    levelEffects: {
      1: 'Serangan petir tembus zirah dengan peluang 20% menyambar 2 musuh.',
      2: 'Peluang sambaran 28% dan melompat ke 2 musuh terdekat.',
      3: 'Rantai petir menyambar 3 musuh dengan +6% peluang kritis ekstra.',
      4: 'Sambaran 44% memicu kejutan melambat singkat dan +15% daya petir.',
      5: 'Badai Petir: peluang 52% menyambar 4 musuh sekaligus.',
      6: 'Puncak Halilintar: peluang 60% menyambar 4 musuh dengan +30% daya petir!',
    },
  },
  iceArrows: {
    id: 'iceArrows',
    art: 'magic_ice',
    category: 'magic',
    name: 'Kristal Es',
    shortName: 'Es',
    rarity: 'rare',
    maxLevel: MAX_SKILL_LEVEL,
    tag: 'Es',
    desc: 'Membekukan monster, memperlambat langkah mereka, dan membuat mereka rapuh.',
    levelEffects: {
      1: 'Memperlambat gerak musuh 22% selama 2.5 detik.',
      2: 'Memperlambat 30% dan memperpanjang durasi beku menjadi 3.0 detik.',
      3: 'Musuh yang membeku menerima +12% kerusakan dari seluruh pasukan!',
      4: 'Setiap tembakan es memicu percikan beku area di sekitar target.',
      5: 'Beku mendalam 40% dan target beku menerima +22% kerusakan total.',
      6: 'Puncak Glasier: lambat 46% dan target beku menerima +30% kerusakan!',
    },
  },
  explosiveArrows: {
    id: 'explosiveArrows',
    art: 'magic_explode',
    category: 'magic',
    name: 'Ujung Peledak',
    shortName: 'Ledak',
    rarity: 'epic',
    maxLevel: MAX_SKILL_LEVEL,
    tag: 'Ledak',
    desc: 'Setiap benturan proyektil menghasilkan gelombang ledakan area terkendali.',
    levelEffects: {
      1: 'Benturan panah memicu ledakan area radius 1.9m.',
      2: 'Radius ledakan 2.2m dan kerusakan area meningkat +8%.',
      3: 'Ledakan mendorong mundur monster darat menjauhi kastil!',
      4: 'Radius ledakan 2.7m dengan kerusakan area +16%.',
      5: 'Radius ledakan 3.1m dengan gelombang kejut ganda.',
      6: 'Puncak Ledakan: radius 3.4m, dorongan kuat, dan kerusakan area +25%!',
    },
  },
  multishot: {
    id: 'multishot',
    art: 'arrow_multi',
    category: 'attack',
    name: 'Hujan Panah',
    shortName: 'Multishot',
    rarity: 'epic',
    maxLevel: MAX_SKILL_LEVEL,
    tag: 'Multishot',
    desc: 'Menambah jumlah panah sebaran Kucing Pemanah dengan daya per panah yang diseimbangkan.',
    levelEffects: {
      1: 'Menambah +1 panah ekstra per tembakan.',
      2: 'Menambah +1 panah ekstra dan mempercepat laju panah +10%.',
      3: 'Menambah +2 panah ekstra dengan pola sebaran kipas lebih luas!',
      4: 'Menambah +2 panah ekstra dan +8% daya panah sebaran.',
      5: 'Menambah +3 panah ekstra menyapu barisan depan.',
      6: 'Puncak Badai Panah: +3 panah ekstra (maks 7 panah) dan +12% daya sebaran!',
    },
  },
  attackSpeed: {
    id: 'attackSpeed',
    art: 'arrow_speed',
    category: 'attack',
    name: 'Busur Gesit',
    shortName: 'Cepat',
    rarity: 'common',
    maxLevel: MAX_SKILL_LEVEL,
    tag: 'Kecepatan',
    desc: 'Mempercepat ritme serangan seluruh prajurit kucing di benteng secara seimbang.',
    levelEffects: {
      1: 'Kecepatan serang seluruh kucing meningkat +10%.',
      2: 'Kecepatan serang meningkat +19%.',
      3: 'Kecepatan serang +28% dan laju proyektil lebih cepat +12%!',
      4: 'Kecepatan serang meningkat +36%.',
      5: 'Kecepatan serang meningkat +44%.',
      6: 'Puncak Tempo Kilat: +52% kecepatan serang untuk seluruh pasukan!',
    },
  },
  critMastery: {
    id: 'critMastery',
    art: 'arrow_crit',
    category: 'attack',
    name: 'Mata Elang',
    shortName: 'Kritis',
    rarity: 'rare',
    maxLevel: MAX_SKILL_LEVEL,
    tag: 'Kritis',
    desc: 'Meningkatkan peluang serangan kritis dan pengganda kerusakan kritis.',
    levelEffects: {
      1: 'Peluang kritis +6% dan kerusakan kritis +15%.',
      2: 'Peluang kritis +12% dan kerusakan kritis +28%.',
      3: 'Peluang kritis +18% dan kerusakan kritis +42%!',
      4: 'Peluang kritis +24% dan kerusakan kritis +55%.',
      5: 'Peluang kritis +30% dan kerusakan kritis +68%.',
      6: 'Puncak Cakar Kritis: +36% peluang kritis dan +82% kerusakan kritis!',
    },
  },
  piercing: {
    id: 'piercing',
    art: 'arrow_pierce',
    category: 'attack',
    name: 'Penembus Baja',
    shortName: 'Tembus',
    rarity: 'rare',
    maxLevel: MAX_SKILL_LEVEL,
    tag: 'Tembus',
    desc: 'Proyektil menembus barisan musuh dan merobek zirah keras.',
    levelEffects: {
      1: 'Panah menembus +1 musuh tambahan dalam garis lurus.',
      2: 'Panah menembus +2 musuh dan laju terbang +12%.',
      3: 'Menembus +2 musuh dan mengabaikan 30% zirah musuh!',
      4: 'Menembus +3 musuh dengan +8% kerusakan tambahan.',
      5: 'Menembus +4 musuh dan mengabaikan 48% zirah musuh.',
      6: 'Puncak Tombak Berlian: tembus +4 musuh dan abaikan 65% zirah!',
    },
  },
  homing: {
    id: 'homing',
    art: 'arrow_homing',
    category: 'attack',
    name: 'Pelacak Angin',
    shortName: 'Pelacak',
    rarity: 'epic',
    maxLevel: MAX_SKILL_LEVEL,
    tag: 'Pelacak',
    desc: 'Panah melengkung di udara secara otomatis mengunci monster terdekat.',
    levelEffects: {
      1: 'Panah melengkung lembut mengejar musuh di udara.',
      2: 'Belokan pelacak lebih tajam dan kecepatan proyektil +10%.',
      3: 'Panah pelacak memperoleh bonus +10% kerusakan!',
      4: 'Pelacakan presisi tinggi yang langsung mencari target baru.',
      5: 'Kunci target cepat dengan +16% kerusakan proyektil.',
      6: 'Puncak Pemburu Angin: kunci instan dengan +22% kerusakan!',
    },
  },
  ricochet: {
    id: 'ricochet',
    art: 'arrow_ricochet',
    category: 'attack',
    name: 'Pantulan Cakar',
    shortName: 'Pantul',
    rarity: 'epic',
    maxLevel: MAX_SKILL_LEVEL,
    tag: 'Pantul',
    desc: 'Panah memantul dari satu monster ke monster lain setelah benturan.',
    levelEffects: {
      1: 'Panah memantul ke +1 musuh lain di sekitar target.',
      2: 'Panah memantul hingga +2 musuh di sekitarnya.',
      3: 'Memantul +2 musuh dengan daya pantulan lebih kuat!',
      4: 'Memantul hingga +3 musuh dengan jarak pantulan lebih jauh.',
      5: 'Memantul hingga +3 musuh dengan daya pantulan penuh.',
      6: 'Puncak Tarian Pisau: +4 pantulan beruntun berdaya penuh!',
    },
  },
  royalBounty: {
    id: 'royalBounty',
    art: 'def_gold',
    category: 'defense',
    name: 'Lonceng Emas',
    shortName: 'Emas',
    rarity: 'legendary',
    maxLevel: MAX_SKILL_LEVEL,
    tag: 'Ekonomi',
    desc: 'Meningkatkan perolehan emas dari monster dan memulihkan kastil dari setiap kemenangan.',
    levelEffects: {
      1: 'Perolehan emas +10% dari semua monster dan peti harta.',
      2: 'Emas +20% dan memulihkan +2 HP Kastil saat musuh tumbang.',
      3: 'Emas +30% dan peluang 12% jatuhkan koin emas ganda!',
      4: 'Emas +40% dan memulihkan +3 HP Kastil saat musuh tumbang.',
      5: 'Emas +52% dan memulihkan +5 HP Kastil per musuh.',
      6: 'Puncak Kas Kerajaan: +65% emas dan +6 HP Kastil per musuh!',
    },
  },
  fortressAura: {
    id: 'fortressAura',
    art: 'def_wall',
    category: 'defense',
    name: 'Aegis Benteng',
    shortName: 'Aegis',
    rarity: 'legendary',
    maxLevel: MAX_SKILL_LEVEL,
    tag: 'Benteng',
    desc: 'Memperkuat aura pelindung kastil, memantulkan serangan, dan menambah daya serang kucing.',
    levelEffects: {
      1: 'Duri gerbang memantulkan kerusakan dan +6% kerusakan pasukan.',
      2: 'Duri lebih tajam dan +12% kerusakan seluruh prajurit kucing.',
      3: 'Regenerasi +5 HP Kastil/detik dan +18% kerusakan pasukan!',
      4: 'Regenerasi +9 HP Kastil/detik dan +24% kerusakan pasukan.',
      5: 'Regenerasi +13 HP Kastil/detik dan +30% kerusakan pasukan.',
      6: 'Puncak Aegis Abadi: +18 HP/detik dan +36% kerusakan pasukan!',
    },
  },
};

// Direct Castle Utility Purchases (not consuming the 6 unique skill slots!)
export const CASTLE_SERVICES = {
  castleWall: {
    id: 'castleWall',
    art: 'def_wall',
    category: 'defense',
    name: 'Batu Granit Benteng',
    desc: 'Meningkatkan HP Maksimum Kastil +240 dan langsung memulihkan +240 HP.',
    rarity: 'common',
    baseCost: 95,
    costScale: 1.62,
    maxLevel: 8,
    tag: 'HP Kastil',
  },
  castleRepair: {
    id: 'castleRepair',
    art: 'def_repair',
    category: 'defense',
    name: 'Perbaikan Cepat Tukang',
    desc: 'Memulihkan 32% HP Kastil seketika. Tersedia selama kastil terluka.',
    rarity: 'common',
    baseCost: 80,
    costScale: 1.32,
    maxLevel: 99,
    repeatable: true,
    tag: 'Pulihkan',
  },
  gateThorns: {
    id: 'gateThorns',
    art: 'def_thorns',
    category: 'defense',
    name: 'Duri Gerbang Kerajaan',
    desc: 'Memantulkan kerusakan ke setiap monster yang menyerang tembok kastil.',
    rarity: 'rare',
    baseCost: 110,
    costScale: 1.65,
    maxLevel: 5,
    tag: 'Pantul',
  },
  trapMastery: {
    id: 'trapMastery',
    art: 'trap_spikes',
    category: 'traps',
    name: 'Tempaan Jebakan Baja',
    desc: 'Meningkatkan +30% kerusakan dan efisiensi seluruh jebakan medan perang.',
    rarity: 'rare',
    baseCost: 105,
    costScale: 1.68,
    maxLevel: 5,
    tag: 'Upgrade Jebakan',
  },
};

// Legacy alias kept for compatibility with UI tabs
export const UPGRADES = { ...SKILLS, ...CASTLE_SERVICES };

// 5 Combat Synergies — scale dynamically with owned skill levels!
export const SYNERGIES = [
  {
    id: 'fire_multishot',
    name: 'Badai Bara Api',
    reqText: 'Api Naga + Hujan Panah (atau Pemanah Lv 3)',
    desc: 'Setiap panah api memicu ledakan bara area yang membesar mengikuti level skill!',
    color: '#ff7b3b',
    check: (state) => state.skills.fireArrows > 0 && (state.skills.multishot > 0 || state.catLevels.archer >= 3),
  },
  {
    id: 'lightning_crit',
    name: 'Rantai Petir Kritis',
    reqText: 'Halilintar + Mata Elang',
    desc: 'Serangan kritis memicu Rantai Petir berdaya tinggi hingga 5 musuh terdekat.',
    color: '#5ecbff',
    check: (state) => state.skills.lightningArrows > 0 && state.skills.critMastery > 0,
  },
  {
    id: 'pierce_speed',
    name: 'Rentetan Tembus Kilat',
    reqText: 'Penembus Baja + Busur Gesit',
    desc: 'Panah penembus melesat 40% lebih cepat dan menembus +2 target ekstra.',
    color: '#ffe26a',
    check: (state) => state.skills.piercing > 0 && state.skills.attackSpeed > 0,
  },
  {
    id: 'ice_explosion',
    name: 'Ledakan Kristal Beku',
    reqText: 'Kristal Es + Ujung Peledak',
    desc: 'Musuh yang membeku memicu Nova Es saat terkena ledakan atau tumbang.',
    color: '#88f3ff',
    check: (state) => state.skills.iceArrows > 0 && state.skills.explosiveArrows > 0,
  },
  {
    id: 'ricochet_homing',
    name: 'Cakar Pantul Pelacak',
    reqText: 'Pantulan Cakar + Pelacak Angin',
    desc: 'Panah pantulan otomatis mengejar musuh baru dengan +30% kerusakan ekstra.',
    color: '#d99bff',
    check: (state) => state.skills.ricochet > 0 && state.skills.homing > 0,
  },
];

// Free-placement battlefield traps (progressive cost scaling per trap type)
export const TRAPS = {
  spikes: {
    id: 'spikes',
    art: 'trap_spikes',
    name: 'Jebakan Duri Baja',
    desc: 'Menusuk monster darat yang melintas dengan duri pegas setiap 1.25 detik.',
    cost: 75,
    costScale: 1.24,
    radius: 2.3,
    damage: 34,
    cooldown: 1.25,
    rarity: 'common',
    color: 0xd0d8e0,
  },
  fireMine: {
    id: 'fireMine',
    art: 'trap_mine',
    name: 'Ranjau Bara Api',
    desc: 'Meledak saat diinjak monster, membakar semua musuh di sekitarnya. Terisi ulang setiap 5.2 detik.',
    cost: 110,
    costScale: 1.26,
    radius: 3.2,
    damage: 85,
    cooldown: 5.2,
    rarity: 'rare',
    color: 0xff6229,
  },
  frostRune: {
    id: 'frostRune',
    art: 'trap_frost',
    name: 'Rune Pembeku',
    desc: 'Lingkaran sihir es yang memperlambat monster darat 48% dan memberi kerusakan dingin.',
    cost: 95,
    costScale: 1.25,
    radius: 3.1,
    damage: 16,
    cooldown: 1.45,
    rarity: 'rare',
    color: 0x52dcff,
  },
};

// Active special abilities (keys 1-3)
export const ABILITIES = {
  arrowRain: {
    id: 'arrowRain',
    art: 'arrow_multi',
    key: '1',
    name: 'Hujan Panah Kerajaan',
    desc: 'Menghujani kerumunan musuh terpadat dengan 22 anak panah tajam dari langit.',
    cooldown: 20,
    rarity: 'rare',
  },
  fireMeteor: {
    id: 'fireMeteor',
    art: 'ability_meteor',
    key: '2',
    name: 'Meteor Cakar Api',
    desc: 'Menjatuhkan meteor raksasa ke target terkuat, menghasilkan ledakan api area.',
    cooldown: 28,
    rarity: 'epic',
  },
  lionRoar: {
    id: 'lionRoar',
    art: 'ability_roar',
    key: '3',
    name: 'Auman Singa Emas',
    desc: 'Mempercepat serangan semua kucing +40% selama 7 detik dan memulihkan +110 HP Kastil.',
    cooldown: 32,
    rarity: 'legendary',
  },
};

// Boss / Elite Relics (rare royal artifacts with unique gameplay twists)
export const RELICS = [
  {
    id: 'crown_thunder',
    art: 'magic_lightning',
    name: 'Mahkota Cakar Petir',
    rarity: 'legendary',
    desc: 'Setiap tembakan ke-5 dari Kucing Pemanah otomatis menyambar Rantai Petir gratis ke 3 musuh.',
    effect: 'freeChainEvery5',
  },
  {
    id: 'chalice_ember',
    art: 'magic_fire',
    name: 'Cawan Bara Abadi',
    rarity: 'legendary',
    desc: 'Musuh yang mati dalam kondisi terbakar langsung meledak dan membakar monster di dekatnya.',
    effect: 'burnExplodeOnDeath',
  },
  {
    id: 'orb_glacier',
    art: 'magic_ice',
    name: 'Batu Es Gema',
    rarity: 'epic',
    desc: 'Monster yang membeku menerima +35% kerusakan dari seluruh pasukan kucing.',
    effect: 'frozenBonusDamage',
  },
  {
    id: 'bell_royal',
    art: 'def_gold',
    name: 'Lonceng Emas Kerajaan',
    rarity: 'epic',
    desc: 'Setiap musuh yang tumbang berpeluang 18% menjatuhkan koin emas ganda dan memulihkan +4 HP Kastil.',
    effect: 'goldenBell',
  },
  {
    id: 'quiver_wind',
    art: 'arrow_speed',
    name: 'Tabung Panah Badai',
    rarity: 'rare',
    desc: 'Semua proyektil melesat 25% lebih cepat dan peluang kritis bertambah +10%.',
    effect: 'windQuiver',
  },
  {
    id: 'anvil_cat',
    art: 'cat_knight',
    name: 'Paron Ksatria Kucing',
    rarity: 'rare',
    desc: 'Serangan Kucing Ksatria dan Meriam bertambah +30% kerusakan dan radius ledakan +20%.',
    effect: 'heavyAnvil',
  },
];

// =========================================================================
// STRICT 6-UNIQUE-SKILL CARD GENERATOR
// =========================================================================
function shuffle(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function generateSkillCardChoices(state, count = 3) {
  const ownedIds = state.skillSlots.map((s) => s.id);
  const ownedSet = new Set(ownedIds);
  const slotsFull = ownedIds.length >= MAX_SKILL_SLOTS;

  // Upgradable skills already owned (strictly < maxLevel)
  const upgradable = state.skillSlots
    .filter((slot) => {
      const def = SKILLS[slot.id];
      return def && slot.level < def.maxLevel;
    })
    .map((slot) => {
      const def = SKILLS[slot.id];
      const nextLv = slot.level + 1;
      return {
        kind: 'skill',
        skillId: def.id,
        name: def.name,
        art: def.art,
        rarity: def.rarity,
        isUpgrade: true,
        currentLevel: slot.level,
        nextLevel: nextLv,
        maxLevel: def.maxLevel,
        desc: def.levelEffects[nextLv] || def.desc,
      };
    });

  // Unowned skills (ONLY eligible while slots < 6!)
  const unowned = slotsFull
    ? []
    : Object.values(SKILLS)
        .filter((def) => !ownedSet.has(def.id))
        .map((def) => ({
          kind: 'skill',
          skillId: def.id,
          name: def.name,
          art: def.art,
          rarity: def.rarity,
          isUpgrade: false,
          currentLevel: 0,
          nextLevel: 1,
          maxLevel: def.maxLevel,
          desc: def.levelEffects[1] || def.desc,
        }));

  const picked = [];
  const usedIds = new Set();

  if (slotsFull) {
    // STRICT RULE: When all 6 slots are filled, ONLY offer upgrades of owned skills below maxLevel.
    const pool = shuffle(upgradable);
    for (const card of pool) {
      if (picked.length >= count) break;
      picked.push(card);
      usedIds.add(card.skillId);
    }
  } else {
    // Balanced mix before 6 slots are full: avoid always offering 3 new skills when upgrades exist
    const shUp = shuffle(upgradable);
    const shNew = shuffle(unowned);

    if (shUp.length > 0 && shNew.length > 0) {
      // Pick 1-2 upgrades + 1-2 new skills randomly so builds grow naturally
      const wantUpgrades = Math.min(shUp.length, Math.random() < 0.55 ? 2 : 1);
      for (let i = 0; i < wantUpgrades && picked.length < count; i++) {
        picked.push(shUp[i]);
        usedIds.add(shUp[i].skillId);
      }
      for (let i = 0; i < shNew.length && picked.length < count; i++) {
        if (!usedIds.has(shNew[i].skillId)) {
          picked.push(shNew[i]);
          usedIds.add(shNew[i].skillId);
        }
      }
      for (let i = 0; i < shUp.length && picked.length < count; i++) {
        if (!usedIds.has(shUp[i].skillId)) {
          picked.push(shUp[i]);
          usedIds.add(shUp[i].skillId);
        }
      }
    } else {
      const combined = shuffle([...shUp, ...shNew]);
      for (const card of combined) {
        if (picked.length >= count) break;
        picked.push(card);
      }
    }
  }

  // Fallback ONLY when all 6 owned skills have reached maxLevel (never offers a 7th skill!)
  if (picked.length === 0) {
    return [
      {
        kind: 'bonus',
        bonusId: 'royal_chest',
        name: 'Peti Emas Puncak',
        art: 'def_gold',
        rarity: 'legendary',
        isUpgrade: false,
        currentLevel: 0,
        nextLevel: 0,
        maxLevel: 0,
        desc: 'Semua 6 skill sudah maksimal! Terima +260 Emas dan +15% kerusakan seluruh pasukan.',
      },
      {
        kind: 'bonus',
        bonusId: 'fortress_blessing',
        name: 'Berkah Benteng Abadi',
        art: 'def_wall',
        rarity: 'epic',
        isUpgrade: false,
        currentLevel: 0,
        nextLevel: 0,
        maxLevel: 0,
        desc: 'Tambah +350 HP Maksimum Kastil dan pulihkan +450 HP seketika.',
      },
      {
        kind: 'bonus',
        bonusId: 'archer_mastery',
        name: 'Latihan Pemanah Agung',
        art: 'cat_archer',
        rarity: 'epic',
        isUpgrade: false,
        currentLevel: 0,
        nextLevel: 0,
        maxLevel: 0,
        desc: 'Naikkan Level Kucing Pemanah +1 gratis dan +12% kecepatan serang.',
      },
    ];
  }

  return shuffle(picked);
}

// =========================================================================
// SEASONAL 10-WAVE DIRECTOR (Cumulative Roster + Middle Boss Lv 5/15/25/35/45 + Major Boss Lv 10/20/30/40/50)
// Pacing: W1-3 intro, W4-6 tactical escalation (W5 elite squad), W7-8 heavy pressure, W9 gauntlet, W10 Boss / Final Elite!
// =========================================================================
export function generateWavePlan(waveNumber, stageLevel = 1) {
  const stage = getStageConfig(stageLevel);
  const clampedWave = Math.max(1, Math.min(WAVES_PER_LEVEL, waveNumber));

  // Middle Boss appears on Lv 5/15/25/35/45 (Wave 10), Major Boss on Lv 10/20/30/40/50 (Wave 10)
  const hasLevelBoss = stage.bossCategory !== 'none' && !!stage.bossId;
  const isBossWave = hasLevelBoss && clampedWave === WAVES_PER_LEVEL;
  const isEliteMilestone = clampedWave === 5 || (!hasLevelBoss && clampedWave === WAVES_PER_LEVEL);

  // Varied wave sizes & pacing (not uniform!)
  const countTable = [0, 8, 11, 13, 15, 16, 18, 20, 22, 24, 22];
  const baseCount = countTable[clampedWave] || 16;
  const totalCount = isBossWave
    ? Math.round(12 + Math.min(6, stage.seasonPos * 0.5))
    : Math.round(baseCount + Math.min(5, Math.floor((stage.seasonPos - 1) * 0.5)));

  // Smooth non-spongey 10-wave HP curve (Bosses use dedicated bossHpScale so they don't double-multiply!)
  const baseHpScale = 1 + (clampedWave - 1) * 0.12 + Math.pow(Math.max(0, clampedWave - 5), 1.25) * 0.04;
  const hpScale = +(baseHpScale * stage.hpMult).toFixed(3);
  const bossHpScale = +(stage.hpMult * (stage.bossCategory === 'major' ? 1.05 : 1.0)).toFixed(3);
  const speedScale = Math.min(1.42, +((1 + (clampedWave - 1) * 0.016) * stage.speedMult).toFixed(3));
  const intervalTable = [1.0, 1.02, 0.9, 0.82, 0.72, 0.68, 0.62, 0.56, 0.5, 0.46, 0.54];
  const spawnInterval = intervalTable[clampedWave] || 0.65;

  // Strictly use ONLY this level's cumulative seasonal roster (never mixes previous seasons!)
  const pool = stage.cumulativeRoster && stage.cumulativeRoster.length > 0
    ? stage.cumulativeRoster
    : ['forest_goblin'];
  const featured = !ENEMY_TYPES[stage.newEnemyId]?.isBoss ? stage.newEnemyId : pool[pool.length - 1];

  const flyers = pool.filter((id) => ENEMY_TYPES[id]?.flying);
  const ranged = pool.filter((id) => ENEMY_TYPES[id]?.behavior === 'ranged');
  const heavy = pool.filter((id) => (ENEMY_TYPES[id]?.armor || 0) >= 0.22 || (ENEMY_TYPES[id]?.hp || 0) >= 120);
  const fast = pool.filter((id) => (ENEMY_TYPES[id]?.speed || 0) >= 4.2 && !ENEMY_TYPES[id]?.flying);

  // Select a focused tactical subset per wave matching the 10-wave pacing arc
  let wavePool = [];
  let themeName = `Serbuan ${stage.seasonName} ${clampedWave}`;

  if (isBossWave) {
    wavePool = pool.slice(-Math.min(4, pool.length));
    const prefix = stage.bossCategory === 'major' ? 'Bos Utama' : 'Bos Menengah';
    themeName = `${prefix}: ${stage.bossName}`;
  } else if (clampedWave === 1) {
    wavePool = [featured, pool[0]];
    themeName = `Garda Pembuka: ${ENEMY_TYPES[featured]?.name || stage.name}`;
  } else if (clampedWave === 2) {
    wavePool = [pool[0], featured];
    themeName = `Gelombang Pengintai ${stage.seasonName}`;
  } else if (clampedWave === 3) {
    wavePool = fast.length > 0 ? [fast[0], featured] : [featured, pool[0]];
    themeName = 'Serbuan Awal Garis Depan';
  } else if (clampedWave === 4) {
    wavePool = ranged.length > 0 ? [pool[0], ranged[0], featured] : [featured, pool[Math.min(1, pool.length - 1)]];
    themeName = ranged.length > 0 ? 'Tekanan Pasukan Jarak Jauh' : 'Barisan Penyerbu Cepat';
  } else if (clampedWave === 5) {
    wavePool = pool.slice(-Math.min(3, pool.length));
    themeName = 'Garda Elit Pertengahan';
  } else if (clampedWave === 6) {
    wavePool = flyers.length > 0 ? [flyers[0], pool[0], featured] : heavy.length > 0 ? [heavy[0], featured, pool[0]] : pool.slice(-3);
    themeName = flyers.length > 0 ? 'Serangan Udara dari Langit' : 'Formasi Perisai Berat';
  } else if (clampedWave === 7) {
    const picked = new Set([featured, pool[0]]);
    if (heavy.length > 0) picked.add(heavy[0]);
    if (ranged.length > 0) picked.add(ranged[ranged.length - 1]);
    wavePool = Array.from(picked);
    themeName = 'Gempuran Gabungan Zirah';
  } else if (clampedWave === 8) {
    const picked = new Set([featured]);
    if (fast.length > 0) picked.add(fast[fast.length - 1]);
    if (flyers.length > 0) picked.add(flyers[flyers.length - 1]);
    if (ranged.length > 0) picked.add(ranged[0]);
    if (picked.size < 2) picked.add(pool[0]);
    wavePool = Array.from(picked);
    themeName = 'Kepungan Cepat & Udara';
  } else if (clampedWave === 9) {
    wavePool = pool.slice(-Math.min(4, pool.length));
    themeName = hasLevelBoss ? 'Garda Pengawal Sebelum Bos' : 'Gelombang Persiapan Puncak';
  } else {
    // Non-boss Wave 10: Challenging Final Elite Encounter (NO forced boss!)
    wavePool = pool.slice(-Math.min(4, pool.length));
    themeName = `Serbuan Elit Puncak ${stage.name}`;
  }

  // Deduplicate & weight featured new enemy prominently so each level feels distinct
  const uniquePool = Array.from(new Set(wavePool));
  const weights = uniquePool.map((type) => ({
    type,
    w: type === featured ? 36 : 22,
  }));
  const totalW = weights.reduce((s, item) => s + item.w, 0);

  const queue = [];
  const eliteChance = clampedWave >= 4
    ? Math.min(0.28, 0.06 + (clampedWave - 4) * 0.032 + (stage.seasonId - 1) * 0.02)
    : clampedWave === 3
      ? 0.05
      : 0;

  for (let i = 0; i < totalCount; i++) {
    let r = Math.random() * totalW;
    let chosen = uniquePool[0];
    for (let j = 0; j < weights.length; j++) {
      r -= weights[j].w;
      if (r <= 0) {
        chosen = weights[j].type;
        break;
      }
    }
    const isElite = isEliteMilestone
      ? (clampedWave === WAVES_PER_LEVEL ? i % 5 === 0 : i % 6 === 0)
      : (clampedWave === 9 ? i % 6 === 0 : i > 2 && Math.random() < eliteChance);
    // Burst-and-breathe spawn cadence so waves feel organic, not metronomic
    const burstPause = i > 0 && i % 5 === 0 ? spawnInterval * 1.65 : spawnInterval * (0.52 + Math.random() * 0.68);
    queue.push({ type: chosen, isElite, delay: burstPause });
  }

  let bossType = null;
  let bossTitle = null;
  let bossCategory = 'none';
  if (isBossWave) {
    bossType = stage.bossId;
    bossTitle = stage.bossName;
    bossCategory = stage.bossCategory;
    const bossIndex = Math.floor(queue.length * 0.25);
    queue.splice(bossIndex, 0, {
      type: bossType,
      isElite: false,
      isBoss: true,
      bossCategory,
      bossTitle,
      hpScaleOverride: bossHpScale,
      delay: 1.6,
    });
  }

  return {
    stageLevel,
    seasonId: stage.seasonId,
    waveNumber: clampedWave,
    themeName,
    isBossWave,
    isEliteMilestone,
    bossCategory,
    bossType,
    bossTitle,
    hpScale,
    bossHpScale,
    speedScale,
    queue,
  };
}
