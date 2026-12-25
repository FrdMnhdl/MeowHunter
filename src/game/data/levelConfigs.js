// Modular 50-Level Configuration Generator derived cleanly from SEASONS (5 Seasons x 10 Levels).
// Strictly enforces:
// - One NEW enemy introduced every single level within a season
// - Cumulative enemy roster within the current season (1..k)
// - Full roster RESET whenever entering a new season (Levels 11, 21, 31, 41)
// - Middle Boss strictly at Levels 5, 15, 25, 35, 45
// - Major Boss strictly at Levels 10, 20, 30, 40, 50

import { LEVELS_PER_SEASON, SEASONS, getSeasonConfig } from './seasons.js';
import { ENEMY_TYPES } from './enemies.js';

function buildLevelConfigs() {
  const levels = [];
  for (let sIdx = 0; sIdx < SEASONS.length; sIdx++) {
    const season = SEASONS[sIdx];
    const ladder = season.enemyLadder;
    for (let pos = 1; pos <= LEVELS_PER_SEASON; pos++) {
      const id = sIdx * LEVELS_PER_SEASON + pos;
      const newEnemyId = ladder[pos - 1];
      const newEnemyDef = ENEMY_TYPES[newEnemyId];

      // Cumulative non-boss enemies unlocked up to this level in THIS season only!
      const unlockedSlice = ladder.slice(0, pos);
      const regularRoster = unlockedSlice.filter((eid) => !ENEMY_TYPES[eid]?.isBoss);

      const isMiddleBoss = pos === 5;
      const isMajorBoss = pos === 10;
      const bossCategory = isMajorBoss ? 'major' : isMiddleBoss ? 'middle' : 'none';
      const bossId = isMiddleBoss || isMajorBoss ? newEnemyId : null;
      const bossDef = bossId ? ENEMY_TYPES[bossId] : null;

      // Progressive per-level stat curve within each season (fair, non-spongey climb)
      const hpMult = +(season.baseHpMult * (1 + (pos - 1) * 0.045)).toFixed(3);
      const speedMult = +(season.baseSpeedMult + (pos - 1) * 0.008).toFixed(3);
      const goldBonus = Math.round(season.baseGoldBonus + (pos - 1) * 5);

      const levelTitle = isMajorBoss
        ? `Tahta ${season.name}`
        : isMiddleBoss
          ? `Gerbang ${season.name}`
          : `${season.name} ${pos}`;

      const subtitle = isMajorBoss
        ? `Pertarungan Bos Utama: ${bossDef.name}. Seluruh pasukan ${season.name} dikerahkan!`
        : isMiddleBoss
          ? `Ujian Bos Menengah: ${bossDef.name} memimpin serbuan pertengahan musim.`
          : `Memperkenalkan ${newEnemyDef.name} (${newEnemyDef.role}) ke barisan musuh ${season.name}.`;

      levels.push({
        id,
        seasonId: season.id,
        seasonPos: pos,
        seasonKey: season.key,
        seasonName: season.name,
        seasonBadge: season.badge,
        key: `${season.key}_${pos}`,
        art: season.art,
        name: levelTitle,
        badge: isMajorBoss ? 'Bos Utama' : isMiddleBoss ? 'Bos Menengah' : `Lv. ${id}`,
        subtitle,
        hpMult,
        speedMult,
        goldBonus,
        castleStyle: season.castleStyle,
        musicTheme: season.musicTheme,
        middleBossMusic: season.middleBossMusic,
        majorBossMusic: season.majorBossMusic,
        ambience: season.ambience,
        env: season.env,
        newEnemyId,
        newEnemyName: newEnemyDef ? newEnemyDef.name : newEnemyId,
        newEnemyRole: newEnemyDef ? newEnemyDef.role : '',
        cumulativeRoster: regularRoster,
        unlockedLadder: unlockedSlice,
        bossCategory, // 'none' | 'middle' | 'major'
        bossId,
        bossName: bossDef ? bossDef.name : null,
        isSeasonFinale: pos === LEVELS_PER_SEASON,
      });
    }
  }
  return levels;
}

export const LEVEL_CONFIGS = buildLevelConfigs();
export const TOTAL_LEVELS = LEVEL_CONFIGS.length;

export function getLevelConfig(levelId) {
  const idx = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(Number(levelId) || 1))) - 1;
  return LEVEL_CONFIGS[idx];
}

export function getSeasonLevels(seasonId) {
  const sid = getSeasonConfig(seasonId).id;
  return LEVEL_CONFIGS.filter((lv) => lv.seasonId === sid);
}

export { SEASONS, LEVELS_PER_SEASON, getSeasonConfig };
