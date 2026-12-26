// Game data, 5-Season 50-Level progression (10 waves/level), Middle Boss (Lv 5/15/25/35/45)
// & Major Boss (Lv 10/20/30/40/50), seasonal cumulative rosters, and 6-Unique-Skill build system in Bahasa Indonesia.

import { LEVEL_CONFIGS, getLevelConfig } from './levelConfigs.js';
import { ENEMY_TYPES } from './enemies.js';
import {
  BASE_CAT_SLOTS,
  CAT_MAX_LEVEL,
  CAT_PROGRESSION,
  getCatLevelStats,
  getSeasonCatRoster,
  getSeasonalCatDef,
} from '../config/catRoster.js';
import { MAX_SKILL_LEVEL, SKILL_DATABASE } from '../config/skillDatabase.js';
import { SKILL_SYNERGIES, getSynergyHintsForSkill } from '../config/skillSynergyDatabase.js';
import { generateWeightedSkillChoices } from '../config/skillDropSystem.js';

export {
  CAT_MAX_LEVEL,
  CAT_PROGRESSION,
  ENEMY_TYPES,
  getCatLevelStats,
  getSeasonCatRoster,
  getSeasonalCatDef,
  getSynergyHintsForSkill,
};

export const WAVES_PER_LEVEL = 10;
export const MAX_SKILL_SLOTS = 6;
export { MAX_SKILL_LEVEL };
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

// Default Season 1 Cat Roster (Season 2..5 use getSeasonCatRoster(seasonId) for unique seasonal rosters!)
export const CAT_CLASSES = getSeasonCatRoster(1);

// Enemy definitions live cleanly in ./enemies.js (50 unique seasonal enemies & 10 bosses)

// =========================================================================
// EXPANDED 26-SKILL DATABASE (MAX 6 UNIQUE SLOTS, MAX 6 STARS EACH)
// Includes Archer, Knight, Mage, Cannon, Cross-Cat, and Season-Exclusive Skills
// Acquired strictly via Level-Up or Boss Drops (NEVER purchasable with gold!)
// =========================================================================
export const SKILLS = SKILL_DATABASE;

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

// 12 Mechanical Combat & Cross-Cat Synergies from modular skillSynergyDatabase
export const SYNERGIES = SKILL_SYNERGIES;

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
// WEIGHTED-RANDOM 6-UNIQUE-SKILL CARD GENERATOR (delegates to skillDropSystem)
// =========================================================================
export function generateSkillCardChoices(state, count = 3) {
  return generateWeightedSkillChoices(state, MAX_SKILL_SLOTS, count);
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

  // Varied wave sizes & tactical pressure curve (Stage 17 rebalanced: early game engages, mid/late press strategically!)
  const countTable = [0, 10, 14, 17, 20, 22, 24, 27, 30, 33, 28];
  const baseCount = countTable[clampedWave] || 18;
  const totalCount = isBossWave
    ? Math.round(14 + Math.min(8, stage.seasonPos * 0.65))
    : Math.round(baseCount + Math.min(6, Math.floor((stage.seasonPos - 1) * 0.6)));

  // Smooth escalating 10-wave HP curve (Bosses keep dedicated bossHpScale so they remain thrilling & fair!)
  const baseHpScale = 1 + (clampedWave - 1) * 0.145 + Math.pow(Math.max(0, clampedWave - 4), 1.28) * 0.048;
  const hpScale = +(baseHpScale * stage.hpMult).toFixed(3);
  const bossHpScale = +(stage.hpMult * (stage.bossCategory === 'major' ? 1.08 : 1.02)).toFixed(3);
  const speedScale = Math.min(1.44, +((1 + (clampedWave - 1) * 0.018) * stage.speedMult).toFixed(3));
  const intervalTable = [1.0, 0.88, 0.78, 0.70, 0.62, 0.56, 0.52, 0.46, 0.42, 0.38, 0.46];
  const spawnInterval = intervalTable[clampedWave] || 0.6;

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
    ? Math.min(0.32, 0.08 + (clampedWave - 4) * 0.038 + (stage.seasonId - 1) * 0.02)
    : clampedWave === 3
      ? 0.07
      : 0;

  for (let i = 0; i < totalCount; i++) {
    let chosen = uniquePool[0];
    // Coordinated tactical front-and-back squads on mid/late waves: send heavy tanks right ahead of ranged/fast threats!
    if (clampedWave >= 4 && heavy.length > 0 && (ranged.length > 0 || fast.length > 0) && i % 4 === 0) {
      chosen = heavy[i % heavy.length];
    } else if (clampedWave >= 4 && ranged.length > 0 && i % 4 === 2) {
      chosen = ranged[i % ranged.length];
    } else if (clampedWave >= 6 && flyers.length > 0 && i % 5 === 3) {
      chosen = flyers[i % flyers.length];
    } else {
      let r = Math.random() * totalW;
      for (let j = 0; j < weights.length; j++) {
        r -= weights[j].w;
        if (r <= 0) {
          chosen = weights[j].type;
          break;
        }
      }
    }
    const isElite = isEliteMilestone
      ? (clampedWave === WAVES_PER_LEVEL ? i % 4 === 0 : i % 5 === 0)
      : (clampedWave === 9 ? i % 5 === 0 : clampedWave === 4 ? i === Math.floor(totalCount * 0.55) : i > 2 && Math.random() < eliteChance);
    // Burst-and-breathe tactical squad cadence (clusters of 4 rush together with brief tactical breathing gaps)
    const burstPause = i > 0 && i % 4 === 0 ? spawnInterval * 1.55 : spawnInterval * (0.48 + Math.random() * 0.62);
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
