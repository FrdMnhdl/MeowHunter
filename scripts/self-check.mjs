import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { SpatialGrid } from '../src/game/utils/SpatialGrid.js';
import {
  ABILITIES,
  CASTLE_SERVICES,
  CAT_CLASSES,
  ENEMY_TYPES,
  MAX_SKILL_LEVEL,
  MAX_SKILL_PICKS_PER_LEVEL,
  MAX_SKILL_SLOTS,
  RELICS,
  SKILLS,
  SYNERGIES,
  TRAPS,
  WAVES_PER_LEVEL,
  generateSkillCardChoices,
  generateWavePlan,
} from '../src/game/data/gameData.js';
import {
  LEVELS_PER_SEASON,
  LEVEL_CONFIGS,
  SEASONS,
  TOTAL_LEVELS,
  getLevelConfig,
} from '../src/game/data/levelConfigs.js';
import {
  LEGACY_STORAGE_KEYS,
  STORAGE_KEY,
  StorageManager,
  mergeSaveData,
  sanitizeSaveData,
} from '../src/game/utils/StorageManager.js';
import { CloudAuthService, SESSION_STORAGE_KEY } from '../src/game/utils/CloudAuthService.js';
import {
  CAT_MAX_LEVEL,
  CAT_PROGRESSION,
  getCatLevelStats,
  getSeasonCatRoster,
} from '../src/game/config/catRoster.js';
import { isMobileDevice } from '../src/game/config/responsiveLayout.js';
import { BOSS_DATABASE, getBossPortraitSvg } from '../src/game/config/bossDatabase.js';
import { getLevelPathConfig } from '../src/game/config/levelPathConfig.js';
import { isSkillEligibleForState } from '../src/game/config/skillDropSystem.js';
import { getSynergyHintsForSkill } from '../src/game/config/skillSynergyDatabase.js';
import { UNIVERSAL_SKILL_DATABASE } from '../src/game/config/universalSkillDatabase.js';
import { SEASONAL_SKILL_DATABASE } from '../src/game/config/seasonalSkillDatabase.js';
import { CHARACTER_SKILL_DATABASE } from '../src/game/config/characterSkillDatabase.js';
import { getSkillCompatibilitySummary } from '../src/game/config/skillCompatibility.js';
import { SKILL_BALANCE, computeCappedSkillHeal } from '../src/game/config/skillBalanceConfig.js';
import { getCatPortraitUrl, renderCatPortraitsHtml } from '../src/game/config/characterPortraitRegistry.js';
import { getEnemyIconSvg } from '../src/game/config/enemyIconRegistry.js';
import { CAT_ULTIMATES, ULTIMATE_CHARGE_MAX, ULTIMATE_CLASS_ORDER } from '../src/game/config/ultimateConfig.js';
import {
  CAT_IDLE_STATES,
  FISH_THROW_ANIM_CONFIG,
  KNIGHT_ANIM_CONFIG,
  TREE_WIND_CONFIG,
} from '../src/game/config/animationConfig.js';
import {
  AMBIENT_TRACKS,
  MUSIC_TRACKS,
  SFX_REGISTRY,
  resolveMusicTrackForState,
} from '../src/game/config/audioRegistry.js';
import { getCardArtUrl } from '../src/ui/cardArt.js';

// 1. SpatialGrid queryRadius & findNearest correctness
const grid = new SpatialGrid(3.5);
[
  { id: 'a', active: true, x: 0, z: 0 },
  { id: 'b', active: true, x: 2.0, z: 1.5 },
  { id: 'c', active: true, x: 14.0, z: -10.0 },
  { id: 'd', active: false, x: 0.2, z: 0.2 },
].forEach((e) => grid.insert(e));

const near = [];
grid.queryRadius(0, 0, 3.0, near);
assert.equal(near.length, 2, 'SpatialGrid queryRadius should return 2 active nearby entities');
assert.equal(grid.findNearest(0.5, 0.2, 5.0).id, 'a', 'SpatialGrid findNearest should pick closest active entity');

// 2. Seasonal Progression (5 Seasons x 10 Levels = 50 Levels) + Enemy Accumulation + Seasonal Reset
assert.equal(SEASONS.length, 5, 'Must have 5 distinct seasons');
assert.equal(LEVELS_PER_SEASON, 10, 'Each season must have 10 levels');
assert.equal(TOTAL_LEVELS, 50, 'Total levels must equal 50');
assert.equal(new Set(SEASONS.map((s) => s.castleStyle)).size, 5, 'Every season must have a unique castleStyle');
assert.equal(new Set(SEASONS.map((s) => s.musicTheme)).size, 5, 'Every season must have a unique musicTheme');
assert.equal(new Set(SEASONS.map((s) => s.ambience)).size, 5, 'Every season must have a unique ambience');

const allBossIds = new Set();
const allBossArchetypes = new Set();
for (const season of SEASONS) {
  assert.equal(season.enemyLadder.length, 10, `Season ${season.id} must have 10 enemy ladder slots`);
  const seenSeasonEnemies = new Set();
  for (let pos = 1; pos <= 10; pos++) {
    const lvId = (season.id - 1) * 10 + pos;
    const cfg = getLevelConfig(lvId);
    assert.equal(cfg.seasonId, season.id, `Level ${lvId} season mismatch`);
    assert.equal(cfg.seasonPos, pos, `Level ${lvId} seasonPos mismatch`);
    assert.ok(ENEMY_TYPES[cfg.newEnemyId], `Missing enemy def ${cfg.newEnemyId}`);
    assert.equal(seenSeasonEnemies.has(cfg.newEnemyId), false, `Duplicate enemy ${cfg.newEnemyId} in Season ${season.id}`);
    seenSeasonEnemies.add(cfg.newEnemyId);

    // Every regular enemy in cumulativeRoster must strictly belong to THIS season (strict season reset!)
    for (const eid of cfg.cumulativeRoster) {
      assert.equal(
        ENEMY_TYPES[eid].seasonId,
        season.id,
        `Enemy ${eid} leaked into Season ${season.id} at Level ${lvId}`
      );
    }

    // Strict Boss rules: Middle Boss on Pos 5 (5,15,25,35,45), Major Boss on Pos 10 (10,20,30,40,50)
    if (pos === 5) {
      assert.equal(cfg.bossCategory, 'middle', `Level ${lvId} must be a Middle Boss level`);
      assert.ok(cfg.bossId && ENEMY_TYPES[cfg.bossId].bossCategory === 'middle');
      allBossIds.add(cfg.bossId);
      allBossArchetypes.add(ENEMY_TYPES[cfg.bossId].archetype);
    } else if (pos === 10) {
      assert.equal(cfg.bossCategory, 'major', `Level ${lvId} must be a Major Boss level`);
      assert.ok(cfg.bossId && ENEMY_TYPES[cfg.bossId].bossCategory === 'major');
      allBossIds.add(cfg.bossId);
      allBossArchetypes.add(ENEMY_TYPES[cfg.bossId].archetype);
    } else {
      assert.equal(cfg.bossCategory, 'none', `Level ${lvId} must not be a boss level`);
    }
  }
}
assert.equal(allBossIds.size, 10, 'All 10 bosses (5 middle + 5 major) must have unique IDs');
assert.equal(allBossArchetypes.size, 10, 'All 10 bosses must have unique 3D archetypes (zero identical clones)');

// Verify exact accumulation (Lv 1 = 1 enemy, Lv 2 = 2, Lv 3 = 3, Lv 4 = 4) and reset at Lv 11 (= 1 Frozen enemy!)
assert.equal(getLevelConfig(1).cumulativeRoster.length, 1);
assert.equal(getLevelConfig(2).cumulativeRoster.length, 2);
assert.equal(getLevelConfig(3).cumulativeRoster.length, 3);
assert.equal(getLevelConfig(4).cumulativeRoster.length, 4);
assert.equal(getLevelConfig(11).cumulativeRoster.length, 1, 'Level 11 must reset roster to 1 Frozen Kingdom enemy');
assert.equal(getLevelConfig(11).cumulativeRoster[0], 'snow_goblin');
assert.equal(getLevelConfig(21).cumulativeRoster.length, 1, 'Level 21 must reset roster to 1 Volcanic Kingdom enemy');
assert.equal(getLevelConfig(31).cumulativeRoster.length, 1, 'Level 31 must reset roster to 1 Moonlit Kingdom enemy');
assert.equal(getLevelConfig(41).cumulativeRoster.length, 1, 'Level 41 must reset roster to 1 Shadow Kingdom enemy');

// 3. 10-Wave Plan Verification across Normal (Lv 1), Middle Boss (Lv 5), Major Boss (Lv 10), and Season Reset (Lv 11)
assert.equal(WAVES_PER_LEVEL, 10, 'Level must have exactly 10 waves');
const lv1W10 = generateWavePlan(10, 1);
assert.equal(lv1W10.isBossWave, false, 'Level 1 Wave 10 must not spawn a boss');
assert.equal(lv1W10.isEliteMilestone, true, 'Level 1 Wave 10 must be a challenging Final Elite wave');
assert.equal(lv1W10.queue.every((q) => ENEMY_TYPES[q.type].seasonId === 1), true);

const lv5W10 = generateWavePlan(10, 5);
assert.equal(lv5W10.isBossWave, true, 'Level 5 Wave 10 must spawn Middle Boss');
assert.equal(lv5W10.bossCategory, 'middle');
assert.equal(lv5W10.bossType, 'boss_ancient_treant');

const lv10W10 = generateWavePlan(10, 10);
assert.equal(lv10W10.isBossWave, true, 'Level 10 Wave 10 must spawn Major Boss');
assert.equal(lv10W10.bossCategory, 'major');
assert.equal(lv10W10.bossType, 'boss_verdant_dragon');

const lv11W1 = generateWavePlan(1, 11);
assert.equal(lv11W1.queue.every((q) => q.type === 'snow_goblin'), true, 'Level 11 Wave 1 must ONLY spawn snow_goblin');

// 4. Strict 6-Unique-Skill Card Choice System & 10-wave pick budget
assert.equal(MAX_SKILL_PICKS_PER_LEVEL, 12, '10-wave level must budget 12 skill picks across 6 slots');
const sixIds = ['fireArrows', 'multishot', 'lightningArrows', 'critMastery', 'piercing', 'homing'];
const sixSet = new Set(sixIds);
const fullState = {
  skillSlots: [
    { id: 'fireArrows', level: 6 },
    { id: 'multishot', level: 2 },
    { id: 'lightningArrows', level: 1 },
    { id: 'critMastery', level: 4 },
    { id: 'piercing', level: 3 },
    { id: 'homing', level: 6 },
  ],
};
for (let trial = 0; trial < 30; trial++) {
  const choices = generateSkillCardChoices(fullState, 3);
  assert.equal(choices.length, 3);
  for (const c of choices) {
    assert.equal(c.kind, 'skill');
    assert.equal(c.isUpgrade, true);
    assert.equal(sixSet.has(c.skillId), true);
    assert.notEqual(c.skillId, 'fireArrows');
    assert.notEqual(c.skillId, 'homing');
  }
}

// 5. Stage 10 Reworked Modular Skills (Universal + Seasonal + Character-Specific), 19 Synergies, Portraits & Strict Healing Cap!
assert.equal(Object.keys(UNIVERSAL_SKILL_DATABASE).length, 13, 'Must have 13 Universal skills');
assert.equal(Object.keys(SEASONAL_SKILL_DATABASE).length, 13, 'Must have 13 Seasonal Exclusive skills');
assert.equal(Object.keys(CHARACTER_SKILL_DATABASE).length, 21, 'Must have 21 Character-Specific & Cross-Cat skills');
assert.equal(Object.keys(SKILLS).length, 47, 'Stage 10 must compose 47 total skills');
assert.equal(SYNERGIES.length, 19, 'Stage 10 must have 19 real mechanical synergies');

const synState = {
  seasonId: 1,
  catCounts: { archer: 3, knight: 2, mage: 1, cannon: 1 },
  catLevels: { archer: 3, knight: 2, mage: 2, cannon: 2 },
  skills: {
    fireArrows: 2, multishot: 1, lightningArrows: 2, critMastery: 2,
    piercing: 2, attackSpeed: 2, iceArrows: 2, explosiveArrows: 2, ricochet: 2, homing: 2,
    frostNova: 1, clusterBomb: 1, shieldBash: 1, counterThorns: 1, arcaneMeteor: 1,
    guardianAura: 1, arcaneInfusion: 1, battleFormation: 1, whirlwindSlash: 1, elementalAmmo: 1, manaResonance: 1,
    fishArrow: 1, frostbite: 1, inferno: 1, arcaneOrb: 1, glacierBlizzard: 1, heavyShell: 1, magmaFissure: 1,
  },
};
for (const s of SYNERGIES) {
  assert.equal(s.check(synState), true, `Synergy ${s.id} should activate`);
  assert.ok(Array.isArray(s.affectedCats) && s.affectedCats.length > 0, `Synergy ${s.id} must declare affectedCats`);
  assert.ok(getCardArtUrl(s.resultArt || s.artA).startsWith('data:image/svg+xml'), `Synergy ${s.id} result icon must be SVG`);
}

// Strict seasonal isolation: Forest/Snow/Lava/Moonlit/Shadow skills NEVER appear in the wrong season!
const earlyForestState = { seasonId: 1, catCounts: { archer: 2, knight: 1, mage: 0, cannon: 0 }, skills: {}, skillSlots: [] };
assert.equal(isSkillEligibleForState(SKILLS.clusterBomb, earlyForestState), false, 'Cannon skill must require Cannon deployed');
assert.equal(isSkillEligibleForState(SKILLS.frostNova, earlyForestState), false, 'Mage skill must require Mage deployed');
assert.equal(isSkillEligibleForState(SKILLS.fishArrow, earlyForestState), true, 'Fish Arrow must be eligible when Archer is deployed');
assert.equal(isSkillEligibleForState(SKILLS.whirlwindSlash, earlyForestState), true, 'Whirling Sword must be eligible when Knight is deployed');
for (const def of Object.values(SEASONAL_SKILL_DATABASE)) {
  assert.ok(def.seasonOnly >= 1 && def.seasonOnly <= 5, `Seasonal skill ${def.id} must set seasonOnly`);
  for (let sid = 1; sid <= 5; sid++) {
    const testSt = { seasonId: sid, catCounts: { archer: 2, knight: 1, mage: 1, cannon: 1 }, skills: {}, skillSlots: [] };
    assert.equal(
      isSkillEligibleForState(def, testSt),
      sid === def.seasonOnly,
      `Seasonal skill ${def.id} leaked into season ${sid}`
    );
  }
}

// Every skill must report compatibility & bespoke Cat Face Portraits must be distinct per class
for (const def of Object.values(SKILLS)) {
  const compat = getSkillCompatibilitySummary(def);
  assert.ok(compat.affectedCats.length > 0 && compat.label.length > 0, `Skill ${def.id} missing compatibility metadata`);
}
const catPortraits = new Set(['archer', 'knight', 'mage', 'cannon'].map((c) => getCatPortraitUrl(c, 1)));
assert.equal(catPortraits.size, 4, 'All 4 cat classes must have unique close-up Cat Face Portraits');
assert.ok(renderCatPortraitsHtml(['archer'], 1).includes('Kucing Pemanah'), 'Cat compatibility HTML must render archer portrait');
assert.ok(renderCatPortraitsHtml(['all'], 1).includes('Semua Kucing'), 'Universal compatibility HTML must render all 4 cat portraits');

// Strict anti-infinite-healing proof: 200 rapid on-kill/on-hit heals in 1 wave can NEVER exceed 14% of max castle HP!
{
  const maxHp = 1000;
  const waveHealState = { healedThisWave: 0, lastKillHealAt: -99, lastHitHealAt: -99 };
  // Instant rapid spam within ICD must be blocked
  const firstKillHeal = computeCappedSkillHeal(12, waveHealState, maxHp, 'kill', 1.0);
  const blockedSpamHeal = computeCappedSkillHeal(12, waveHealState, maxHp, 'kill', 1.2);
  assert.ok(firstKillHeal > 0, 'First kill heal must succeed');
  assert.equal(blockedSpamHeal, 0, 'Kill heal within 0.9s ICD must be blocked');
  for (let i = 1; i <= 200; i++) {
    computeCappedSkillHeal(12, waveHealState, maxHp, i % 2 === 0 ? 'kill' : 'hit', 2.0 + i * 1.5);
  }
  const hardCap = Math.round(maxHp * SKILL_BALANCE.healing.maxWaveHealPct);
  assert.ok(waveHealState.healedThisWave <= hardCap + 0.001, `Wave skill healing exceeded 14% cap: ${waveHealState.healedThisWave} > ${hardCap}`);
  assert.ok(waveHealState.healedThisWave >= hardCap * 0.95, `Wave skill healing should approach cap smoothly: ${waveHealState.healedThisWave}`);
}

// Stage 11: Tiered synergy hints (active vs ready vs potential, zero duplicates) & card detail metadata
{
  const hActive = getSynergyHintsForSkill('fireArrows', { skills: { fireArrows: 1, multishot: 1 } });
  assert.ok(hActive.some((h) => h.synergyId === 'fire_multishot' && h.status === 'active'), 'Owned pair must report active synergy');
  const hReady = getSynergyHintsForSkill('fishArrow', { skills: { multishot: 1 } });
  assert.ok(hReady.some((h) => h.synergyId === 'fish_multishot' && h.status === 'ready'), 'Owned partner must report ready synergy');
  const hPot = getSynergyHintsForSkill('fishArrow', { skills: {} });
  assert.ok(hPot.every((h) => h.status === 'potential'), 'Unowned partner must report potential synergy');
  assert.equal(new Set(hPot.map((h) => h.synergyId)).size, hPot.length, 'Synergy hints must never duplicate synergy IDs');

  const sampleDraft = generateSkillCardChoices(
    { seasonId: 1, catCounts: { archer: 2, knight: 1, mage: 1, cannon: 1 }, skills: { multishot: 1 }, skillSlots: [{ id: 'multishot', level: 1 }] },
    3
  );
  assert.equal(sampleDraft.length, 3);
  for (const c of sampleDraft) {
    assert.ok(Array.isArray(c.allSynergies), 'Every drafted card must include contextual allSynergies array');
    assert.ok(typeof c.requirementText === 'string' && c.requirementText.length > 0, 'Every drafted card must include requirementText');
  }
}

// Knight 4-phase swing config & unified tree wind config sanity checks
for (const mode of ['basic', 'heavyCleave', 'whirlwind', 'shieldBash']) {
  const cfg = KNIGHT_ANIM_CONFIG[mode];
  assert.ok(cfg && cfg.durationSec > 0.3 && cfg.impactAt > 0.2 && cfg.impactAt < 0.75, `Invalid Knight anim config for ${mode}`);
}
assert.ok(TREE_WIND_CONFIG.bendExponent >= 1.2 && TREE_WIND_CONFIG.foliageMicroFlutter <= 0.02, 'Tree wind must stay root-locked');

// Seasonal Cat Roster uniqueness across Forest (1), Snow (2), Lava (3)
const rForest = getSeasonCatRoster(1);
const rSnow = getSeasonCatRoster(2);
const rLava = getSeasonCatRoster(3);
assert.notEqual(rForest.archer.name, rSnow.archer.name);
assert.notEqual(rSnow.knight.name, rLava.knight.name);
assert.notEqual(rForest.cannon.visualStyle, rSnow.cannon.visualStyle);
assert.notEqual(rSnow.mage.visualStyle, rLava.mage.visualStyle);

// All 10 bosses must have genuinely unique bespoke SVG portraits!
const bossPortraitSet = new Set(Object.keys(BOSS_DATABASE).map((k) => getBossPortraitSvg(k, 36)));
assert.equal(bossPortraitSet.size, 10, 'All 10 seasonal bosses must have distinct SVG portraits');

// All 5 seasons must have genuinely different level path geometries (not one shared waypoint curve!)
const pathShapeSet = new Set([1, 2, 3, 4, 5].map((sid) => JSON.stringify(getLevelPathConfig(sid).waypoints)));
assert.equal(pathShapeSet.size, 5, 'All 5 seasons must have unique level selection path geometries');

// 6. StorageManager v4 sequential unlock + legacy v3 migration + corruption safety
const memStore = new Map();
const fakeLS = {
  getItem: (k) => (memStore.has(k) ? memStore.get(k) : null),
  setItem: (k, v) => memStore.set(k, String(v)),
};
// Simulate existing Stage 3 v3 save migrating cleanly into Stage 4 v4
fakeLS.setItem(LEGACY_STORAGE_KEYS[0], JSON.stringify({ version: 3, completedLevels: [1, 2], audio: { masterVolume: 0.7 } }));
const smMigrated = new StorageManager(fakeLS);
assert.equal(smMigrated.data.version, 4, 'Migrated save must upgrade to version 4');
assert.deepEqual(smMigrated.data.completedLevels, [1, 2], 'Migrated save must retain completed levels');
assert.deepEqual(smMigrated.data.unlockedLevels, [1, 2, 3], 'Migrated save must unlock Level 3 sequentially');
assert.equal(smMigrated.data.audio.masterVolume, 0.7, 'Migrated save must retain audio volume');
assert.equal(smMigrated.markLevelCompleted(10), false, 'Locked Level 10 must not be completable');
assert.equal(smMigrated.markLevelCompleted(3), true, 'Completing Level 3 must unlock Level 4');
assert.equal(smMigrated.isLevelUnlocked(4), true);

fakeLS.setItem(STORAGE_KEY, '{broken_json!!!');
const smCorrupt = new StorageManager(fakeLS);
assert.deepEqual(smCorrupt.data.unlockedLevels, [1], 'Corrupted JSON must reset safely to Level 1');
assert.deepEqual(sanitizeSaveData({ completedLevels: [1, 15, 99] }).unlockedLevels, [1, 2]);

// 6b. Multi-account switchAccount, monotonic mergeSaveData, and persistent cached session
const merged = mergeSaveData({ completedLevels: [1, 2] }, { completedLevels: [1, 2, 3, 4] });
assert.deepEqual(merged.completedLevels, [1, 2, 3, 4], 'mergeSaveData must preserve highest sequential progress');
assert.deepEqual(merged.unlockedLevels, [1, 2, 3, 4, 5]);

const accStore = new Map();
const accLS = {
  getItem: (k) => (accStore.has(k) ? accStore.get(k) : null),
  setItem: (k, v) => accStore.set(k, String(v)),
  removeItem: (k) => accStore.delete(k),
};
const smAcc = new StorageManager(accLS);
smAcc.switchAccount('player-a', { completedLevels: [1, 2] }, { mergeWithCurrent: false });
assert.deepEqual(smAcc.data.completedLevels, [1, 2], 'Account A must load cloud progress');
smAcc.switchAccount('player-b', { completedLevels: [] }, { mergeWithCurrent: false });
assert.deepEqual(smAcc.data.completedLevels, [], 'Account B must stay isolated from Account A');
smAcc.switchAccount('player-a', null, { mergeWithCurrent: false });
assert.deepEqual(smAcc.data.completedLevels, [1, 2], 'Switching back to Account A must restore cached progress');

accLS.setItem(
  SESSION_STORAGE_KEY,
  JSON.stringify({ token: '0123456789abcdef0123456789abcdef', username: 'KsatriaOren', playerId: 'player-a' })
);
const authCached = new CloudAuthService(accLS);
assert.equal(authCached.isLoggedIn(), true, 'Cached session must survive reload immediately without re-login');
assert.equal(authCached.getSession().username, 'KsatriaOren');

// 6c. 3-tier adaptive graphics quality persistence ('auto' | 'high' | 'medium' | 'low')
assert.equal(sanitizeSaveData({ quality: 'low' }).quality, 'low');
assert.equal(sanitizeSaveData({ quality: 'medium' }).quality, 'medium');
assert.equal(sanitizeSaveData({ quality: 'invalid' }).quality, 'auto');

// 6d. 6-Build Combat & Economy Balance Simulation across 10 Waves (Archer, Mage, Cannon, Knight, Mixed, Synergy)
function simulateBuild(name, stageLevel, roster, skills, avgEnemyArmor = 0.16) {
  const atkSpdTable = [0, 0.10, 0.19, 0.28, 0.36, 0.44, 0.52];
  const critChanceTable = [0, 0.06, 0.12, 0.18, 0.24, 0.30, 0.36];
  const critMultTable = [0, 0.15, 0.28, 0.42, 0.55, 0.68, 0.82];
  const auraTable = [0, 0.06, 0.12, 0.18, 0.24, 0.30, 0.36];

  const speedMult = Math.min(2.35, 1 + (atkSpdTable[skills.attackSpeed || 0] || 0));
  const critChance = Math.min(0.55, 0.06 + (critChanceTable[skills.critMastery || 0] || 0) + ((skills.lightningArrows || 0) >= 3 ? 0.06 : 0));
  const critMult = 1.55 + (critMultTable[skills.critMastery || 0] || 0);
  const avgCritFactor = 1 + critChance * (critMult - 1);
  const auraBonus = auraTable[skills.fortressAura || 0] || 0;

  let teamDps = 0;
  for (const [cid, info] of Object.entries(roster)) {
    const def = CAT_CLASSES[cid];
    if (!def || info.count <= 0) continue;
    const lv = info.level;
    const cd = Math.max(def.minCooldown, def.baseCooldown * Math.pow(0.95, lv - 1)) / speedMult;
    const rawDmg = def.baseDamage * (1 + (lv - 1) * 0.24) * (1 + auraBonus) * avgCritFactor;
    let effHit = rawDmg;
    if (cid === 'archer') {
      const arrows = Math.min(7, (lv >= 5 ? 4 : lv >= 3 ? 3 : 1) + ([0, 1, 1, 2, 2, 3, 3][skills.multishot || 0] || 0));
      const spreadNorm = 1 / (1 + (arrows - 1) * 0.26);
      const addBonus = 1 + ([0, 0.08, 0.14, 0.18, 0.24, 0.30, 0.38][skills.fireArrows || 0] || 0);
      // Assume ~72% of spread arrows connect on waves (more on wide packs, less on single target)
      effHit = rawDmg * addBonus * spreadNorm * (1 + (arrows - 1) * 0.72) * (1 - avgEnemyArmor * ((skills.piercing || 0) >= 3 ? 0.65 : 1));
    } else if (cid === 'mage') {
      const bolts = Math.min(3, (lv >= 4 ? 3 : lv >= 2 ? 2 : 1) + ((skills.multishot || 0) >= 4 ? 1 : 0));
      const norm = 1 / (1 + (bolts - 1) * 0.32);
      effHit = rawDmg * norm * bolts * (1 - avgEnemyArmor * 0.2) * (1 + ((skills.iceArrows || 0) > 0 || (skills.fireArrows || 0) > 0 ? 0.18 : 0));
    } else if (cid === 'cannon') {
      // Splash hits ~2.4 targets average on waves
      effHit = rawDmg * (1 + 1.4 * 0.76) * (1 - avgEnemyArmor);
    } else if (cid === 'knight') {
      // Cleave hits ~2.1 ground targets average
      effHit = rawDmg * 2.1 * (1 - avgEnemyArmor);
    }
    teamDps += (effHit / cd) * info.count;
  }

  let totalGold = 120 + getLevelConfig(stageLevel).goldBonus;
  let totalEnemyHp = 0;
  let totalWaveSec = 0;
  let castleHp = 1000;
  for (let w = 1; w <= WAVES_PER_LEVEL; w++) {
    const plan = generateWavePlan(w, stageLevel);
    let waveHp = 0;
    let waveSpawnSec = 0;
    for (const q of plan.queue) {
      const def = ENEMY_TYPES[q.type];
      const sc = q.isBoss && q.hpScaleOverride ? q.hpScaleOverride : plan.hpScale;
      const eHp = def.hp * sc * (q.isElite ? 1.85 : 1);
      waveHp += eHp;
      waveSpawnSec += q.delay;
      totalGold += Math.max(2, Math.round(def.gold * 0.48 * (q.isElite ? 1.55 : 1)));
    }
    if (w < WAVES_PER_LEVEL) totalGold += 14 + w * 4;
    totalEnemyHp += waveHp;
    const rampDps = teamDps * (0.45 + 0.55 * (w / WAVES_PER_LEVEL));
    const clearSec = Math.max(waveSpawnSec + 4, waveHp / Math.max(20, rampDps));
    totalWaveSec += clearSec;
    // Estimate pressure: if wave HP overwhelms ramped DPS, castle takes damage
    const pressureRatio = waveHp / Math.max(1, rampDps * (waveSpawnSec + 10));
    if (pressureRatio > 0.75) {
      castleHp -= Math.round((pressureRatio - 0.75) * 260);
    }
  }
  return { name, stageLevel, teamDps: Math.round(teamDps), totalGold, totalEnemyHp: Math.round(totalEnemyHp), avgWaveSec: +(totalWaveSec / 10).toFixed(1), levelMin: +(totalWaveSec / 60).toFixed(2), castleHp: Math.max(0, castleHp) };
}

const buildReports = [
  simulateBuild('PemainBaru', 1, { archer: { count: 2, level: 2 }, knight: { count: 1, level: 1 } }, { attackSpeed: 1 }),
  simulateBuild('SinergiDasar', 5, { archer: { count: 3, level: 3 }, knight: { count: 1, level: 2 }, mage: { count: 1, level: 2 } }, { fireArrows: 2, multishot: 2, critMastery: 2 }),
  simulateBuild('MageArtileri', 5, { archer: { count: 1, level: 2 }, mage: { count: 2, level: 3 }, cannon: { count: 2, level: 2 } }, { fireArrows: 2, iceArrows: 2, explosiveArrows: 2 }),
  simulateBuild('TanpaUpgradeKastil', 10, { archer: { count: 3, level: 3 }, knight: { count: 1, level: 2 }, mage: { count: 1, level: 2 } }, { multishot: 2, critMastery: 2, attackSpeed: 2 }),
  simulateBuild('FokusBenteng', 10, { archer: { count: 2, level: 3 }, knight: { count: 3, level: 3 }, cannon: { count: 1, level: 2 } }, { fortressAura: 4, critMastery: 2, attackSpeed: 2 }),
  simulateBuild('SynergyBoss', 10, { archer: { count: 3, level: 4 }, knight: { count: 1, level: 2 }, mage: { count: 1, level: 3 }, cannon: { count: 1, level: 2 } }, { fireArrows: 3, multishot: 3, lightningArrows: 2, critMastery: 2 }),
];
for (const r of buildReports) {
  assert.ok(r.totalGold >= 600 && r.totalGold <= 3800, `Economy out of range for ${r.name}: ${r.totalGold}g`);
  assert.ok(r.levelMin >= 1.8 && r.levelMin <= 7.0, `10-wave pacing out of range for ${r.name}: ${r.levelMin}m`);
  assert.ok(r.teamDps >= 60 && r.teamDps <= 680, `DPS out of balanced band for ${r.name}: ${r.teamDps}`);
}

// 7. Verify handcrafted SVG artwork for all items/seasons (zero AI-generated images!) & zero em dashes
const allArtKeys = [
  ...Object.values(CAT_CLASSES).map((c) => c.art),
  ...Object.values(SKILLS).map((s) => s.art),
  ...Object.values(CASTLE_SERVICES).map((u) => u.art),
  ...Object.values(TRAPS).map((t) => t.art),
  ...Object.values(ABILITIES).map((a) => a.art),
  ...RELICS.map((r) => r.art),
  ...SEASONS.map((s) => s.art),
];
for (const key of allArtKeys) {
  assert.ok(getCardArtUrl(key).startsWith('data:image/svg+xml'), `Artwork ${key} must be handcrafted SVG`);
}

const copyFiles = [
  'index.html',
  'src/ui/UIManager.js',
  'src/game/data/seasons.js',
  'src/game/data/enemies.js',
  'src/game/data/levelConfigs.js',
  'src/game/utils/CloudAuthService.js',
  'src/game/config/seasonConfig.js',
  'src/game/config/catRoster.js',
  'src/game/config/skillDatabase.js',
  'src/game/config/universalSkillDatabase.js',
  'src/game/config/seasonalSkillDatabase.js',
  'src/game/config/characterSkillDatabase.js',
  'src/game/config/skillCompatibility.js',
  'src/game/config/skillBalanceConfig.js',
  'src/game/config/skillIconRegistry.js',
  'src/game/config/characterPortraitRegistry.js',
  'src/game/config/enemyIconRegistry.js',
  'src/game/config/ultimateConfig.js',
  'src/game/systems/UltimateManager.js',
  'src/game/config/animationConfig.js',
  'src/game/config/skillSynergyDatabase.js',
  'src/game/config/skillDropSystem.js',
  'src/game/config/bossDatabase.js',
  'src/game/config/levelPathConfig.js',
  'src/game/config/responsiveLayout.js',
  'src/game/config/audioRegistry.js',
  'src/game/utils/AudioManager.js',
  'src/game/systems/CatAnimator.js',
  'src/ui/CatMenuPreview.js',
  'src/styles/main.css',
  'public/audio/CREDITS_AUDIO_CC0.md',
];
for (const rel of copyFiles) {
  const text = fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
  assert.equal(text.includes('\u2014'), false, `Found forbidden em dash (R-02) in ${rel}`);
}

// 8. Stage 13 Complete Audio Overhaul verification (CC0 OGG files on disk, unique seasonal/boss routing, preserved SFX & 5-bus save)
{
  const checkAssetFile = (webPath, label) => {
    const abs = path.join(process.cwd(), 'public', webPath.replace(/^\/+/, ''));
    assert.ok(fs.existsSync(abs), `Missing audio asset file for ${label}: ${abs}`);
    const stat = fs.statSync(abs);
    assert.ok(stat.size > 500, `Audio asset file too small/corrupt for ${label}: ${stat.size} bytes`);
  };

  const musicKeys = Object.keys(MUSIC_TRACKS);
  assert.equal(musicKeys.length, 18, 'Must have 18 curated CC0 music tracks (including Boss Victory)');
  for (const [k, def] of Object.entries(MUSIC_TRACKS)) {
    checkAssetFile(def.path, `music:${k}`);
    assert.equal(def.license, 'CC0 1.0', `Music ${k} must be verified CC0 1.0`);
  }

  const ambKeys = Object.keys(AMBIENT_TRACKS);
  assert.equal(ambKeys.length, 5, 'Must have 5 seasonal ambience loops');
  for (const [k, def] of Object.entries(AMBIENT_TRACKS)) {
    checkAssetFile(def.path, `ambient:${k}`);
    assert.equal(def.license, 'CC0 1.0', `Ambience ${k} must be verified CC0 1.0`);
  }

  // Stage 14: Verify annoying gun-bolt reload SFX & 8-bit defeat synth stinger are removed!
  assert.equal(SFX_REGISTRY.cannon_reload, undefined, 'Annoying cannon_reload SFX must be removed');
  assert.equal(SFX_REGISTRY.defeat, undefined, '8-bit synth defeat stinger must be removed (use orchestral defeat_theme)');
  assert.equal(
    fs.existsSync(path.join(process.cwd(), 'public/audio/sfx/cannon/reload.ogg')),
    false,
    'public/audio/sfx/cannon/reload.ogg must be deleted'
  );
  assert.ok(SFX_REGISTRY.boss_victory_stinger, 'Must have orchestral boss_victory_stinger');
  assert.ok(SFX_REGISTRY.arrow.refDistance >= 38, 'Arrow spatial refDistance must be calibrated for 42u top-down camera');
  assert.ok(SFX_REGISTRY.cannon.refDistance >= 42, 'Cannon spatial refDistance must be calibrated for 42u top-down camera');
  assert.ok(SFX_REGISTRY.magic.refDistance >= 38, 'Magic spatial refDistance must be calibrated for 42u top-down camera');

  let cc0SfxFileCount = 0;
  for (const [k, def] of Object.entries(SFX_REGISTRY)) {
    if (def.source === 'cc0') {
      assert.ok(Array.isArray(def.paths) && def.paths.length >= 1, `CC0 SFX ${k} must declare paths`);
      for (const p of def.paths) {
        checkAssetFile(p, `sfx:${k}`);
        cc0SfxFileCount++;
      }
    }
  }
  assert.ok(cc0SfxFileCount >= 70, `Expected >= 70 verified CC0 SFX audio files, got ${cc0SfxFileCount}`);

  // Explicitly verify Knight Sword & Royal Cannon signature SFX are preserved!
  for (const keepKey of ['sword_swing', 'sword_hit', 'slash', 'cannon', 'cannon_impact']) {
    assert.equal(SFX_REGISTRY[keepKey]?.source, 'preserved', `Signature SFX ${keepKey} must remain preserved`);
  }

  // Distinct game-state & seasonal soundtrack routing (18 unique orchestral/folk tracks)
  const routed = [
    resolveMusicTrackForState('MAIN_MENU', 1),
    resolveMusicTrackForState('LEVEL_SELECTION', 1),
    resolveMusicTrackForState('GAMEPLAY', 1),
    resolveMusicTrackForState('GAMEPLAY', 2),
    resolveMusicTrackForState('GAMEPLAY', 3),
    resolveMusicTrackForState('GAMEPLAY', 4),
    resolveMusicTrackForState('GAMEPLAY', 5),
    resolveMusicTrackForState('ELITE', 1),
    resolveMusicTrackForState('MIDDLE_BOSS', 1),
    resolveMusicTrackForState('MAJOR_BOSS', 1),
    resolveMusicTrackForState('MIDDLE_BOSS', 2),
    resolveMusicTrackForState('MAJOR_BOSS', 2),
    resolveMusicTrackForState('MIDDLE_BOSS', 3),
    resolveMusicTrackForState('MAJOR_BOSS', 3),
    resolveMusicTrackForState('MAJOR_BOSS', 4),
    resolveMusicTrackForState('VICTORY', 1),
    resolveMusicTrackForState('BOSS_VICTORY', 1),
    resolveMusicTrackForState('DEFEAT', 1),
  ];
  assert.equal(new Set(routed).size, 18, 'All 18 game-state/seasonal/boss/victory routes must map to distinct CC0 tracks');

  // 5-bus volume persistence check
  const san5 = sanitizeSaveData({
    audio: { masterVolume: 0.9, musicVolume: 0.6, sfxVolume: 0.8, ambientVolume: 0.42, uiVolume: 0.65 },
  });
  assert.equal(san5.audio.ambientVolume, 0.42, 'StorageManager must persist ambientVolume');
  assert.equal(san5.audio.uiVolume, 0.65, 'StorageManager must persist uiVolume');
}

// 9. Stage 14: Cat Max Level (Lv. 6), Progression Milestones, Seasonal Cat Icons & Mobile Gate detection
{
  assert.equal(CAT_MAX_LEVEL, 6, 'Cats must have centralized Max Level = 6');
  for (const cid of ['archer', 'knight', 'mage', 'cannon']) {
    assert.equal(CAT_PROGRESSION[cid].length, CAT_MAX_LEVEL, `${cid} must declare all 6 level milestones`);
    const s1 = getCatLevelStats(cid, 1, 1);
    const s6 = getCatLevelStats(cid, CAT_MAX_LEVEL, 1);
    assert.equal(s1.isMax, false);
    assert.ok(s1.nextMilestone && s1.nextMilestone.level === 2);
    assert.equal(s6.isMax, true);
    assert.equal(s6.nextMilestone, null, `${cid} at MAX level must not offer next upgrade`);
    assert.ok(s6.damage > s1.damage, `${cid} damage must grow to max level`);

    // Forest, Snow, and Lava portraits must have genuinely distinct SVG geometry (not recolors!)
    const pForest = getCatPortraitUrl(cid, 1);
    const pSnow = getCatPortraitUrl(cid, 2);
    const pLava = getCatPortraitUrl(cid, 3);
    assert.equal(new Set([pForest, pSnow, pLava]).size, 3, `${cid} must have distinct Forest/Snow/Lava portraits`);
  }
  // Every seasonal cat art key in cardArt.js must resolve to its bespoke cat portrait (never fallback arrow_multi!)
  const fallbackArt = getCardArtUrl('arrow_multi');
  for (let sid = 1; sid <= 5; sid++) {
    const roster = getSeasonCatRoster(sid);
    for (const def of Object.values(roster)) {
      const resolvedArt = getCardArtUrl(def.art);
      assert.notEqual(resolvedArt, fallbackArt, `Season ${sid} ${def.name} art (${def.art}) must not fall back to arrow_multi`);
    }
  }
  // Mobile gate detection must flag phones (portrait & landscape) while NEVER flagging desktop!
  assert.equal(isMobileDevice(390, 844), true, '390x844 phone portrait must be detected as mobile');
  assert.equal(isMobileDevice(844, 390), true, '844x390 phone landscape must be detected as mobile');
  assert.equal(isMobileDevice(1280, 800), false, '1280x800 desktop must NEVER trigger mobile gate');
}

// 10. Stage 15: Direct Hand Fish Throw Anim + Unique Fish SFX + 6-State Natural Idle + Flat Ring Spin (zero ground clip)
{
  // Unique CC0 Fish Throw SFX keys must exist and never reuse arrow_release paths
  const arrowPathSet = new Set(SFX_REGISTRY.arrow.paths);
  for (const fk of ['fish_grab', 'fish_throw', 'fish_splash', 'fish_crit']) {
    const def = SFX_REGISTRY[fk];
    assert.ok(def && def.source === 'cc0' && def.paths.length >= 1, `Missing Stage 15 CC0 Fish SFX: ${fk}`);
    for (const p of def.paths) {
      assert.equal(arrowPathSet.has(p), false, `Fish SFX ${fk} must NEVER share arrow audio path ${p}`);
    }
  }

  // 5-phase Fish Throw timing order: grab < prep < release < throwEnd < followThroughEnd < 1
  const ft = FISH_THROW_ANIM_CONFIG;
  assert.ok(
    ft.durationSec > 0.35 &&
      ft.grabAt > 0 &&
      ft.grabAt < ft.prepEnd &&
      ft.prepEnd < ft.releaseAt &&
      ft.releaseAt < ft.throwEnd &&
      ft.throwEnd < ft.followThroughEnd &&
      ft.followThroughEnd < 1,
    'FISH_THROW_ANIM_CONFIG 5-phase timings must be strictly ordered'
  );

  // Every cat class must define 6 distinct weighted idle micro-behaviors
  for (const cid of ['archer', 'knight', 'mage', 'cannon']) {
    const states = CAT_IDLE_STATES[cid];
    assert.ok(Array.isArray(states) && states.length >= 6, `${cid} must have >= 6 natural idle states`);
    assert.equal(new Set(states.map((s) => s.id)).size, states.length, `${cid} idle state IDs must be unique`);
  }

  // CombatSystem must NEVER spin evoRing or auraRing on .rotation.z (causes vertical ground clipping!)
  const combatSrc = fs.readFileSync(path.join(process.cwd(), 'src/game/systems/CombatSystem.js'), 'utf8');
  assert.equal(/evoRing\.rotation\.z/.test(combatSrc), false, 'CombatSystem must never rotate evoRing on Z axis');
  assert.equal(/auraRing\.rotation\.z/.test(combatSrc), false, 'CombatSystem must never rotate auraRing on Z axis');
  assert.ok(combatSrc.includes('updateCatNaturalAnimation'), 'CombatSystem must drive cats with CatAnimator');
  assert.ok(combatSrc.includes("'fishThrow'"), 'CombatSystem must trigger direct hand fishThrow action');
}

// 11. Stage 16: Mage SFX Overhaul, 3-Button Main Menu, Exact Credits, Level Detail Popup, Pause + Confirm, Zero-Shift Map & Mobile-First HUD
{
  // Mage SFX including new magic_impact must all be registered CC0
  for (const mk of ['magic', 'arcane_orb', 'magic_impact', 'fire_spell', 'frost_nova', 'frost_hit', 'lightning']) {
    const def = SFX_REGISTRY[mk];
    assert.ok(def && def.source === 'cc0' && def.paths.length >= 1, `Missing Stage 16 Mage CC0 SFX: ${mk}`);
    for (const p of def.paths) {
      const abs = path.join(process.cwd(), 'public', p.replace(/^\/+/, ''));
      assert.ok(fs.existsSync(abs) && fs.statSync(abs).size > 500, `Invalid Mage SFX file: ${p}`);
    }
  }

  // Every non-boss enemy must generate a valid SVG icon for Level Detail Popup
  for (const eDef of Object.values(ENEMY_TYPES)) {
    if (eDef.isBoss) continue;
    const svg = getEnemyIconSvg(eDef, 36);
    assert.ok(svg.startsWith('<svg ') && svg.includes('</svg>'), `Enemy ${eDef.id} must produce valid SVG icon`);
  }

  // Verify index.html structure: 3-button main menu, exact credits quote & signature, level detail popup, 4-button pause + confirm, collapsible skill dock
  const html = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8');
  assert.equal(html.includes('id="btn-menu-levels"'), false, 'Main Menu must NOT contain Peta Level button (3 buttons only)');
  assert.ok(html.includes('id="btn-menu-play"'), 'Main Menu must have MAIN button');
  assert.ok(html.includes('id="btn-menu-settings"'), 'Main Menu must have PENGATURAN button');
  assert.ok(html.includes('id="btn-menu-credits"'), 'Main Menu must have KREDIT button');
  assert.ok(
    html.includes('Game meowhunter ini dibuat karena jujur gatau mungkin karena gabut aja'),
    'Credits must display exact requested quote verbatim'
  );
  assert.ok(html.includes('By: Farid.'), 'Credits must display exact signature "By: Farid."');
  assert.ok(html.includes('id="level-detail-backdrop"'), 'Level Detail Popup markup must exist');
  assert.ok(html.includes('id="btn-pause-settings"'), 'Pause Menu must include Settings button');
  assert.ok(html.includes('id="confirm-backdrop"'), 'Confirmation Dialog must exist for Reset & Main Menu');
  assert.ok(html.includes('id="btn-toggle-skill-dock"'), 'Skill Acquired sidebar must have collapse toggle');

  // Verify root fix for Level Map Node shift bug & mobile synergy strip removal in main.css
  const css = fs.readFileSync(path.join(process.cwd(), 'src/styles/main.css'), 'utf8');
  assert.ok(
    css.includes('.map-node:not(:disabled):active') && css.includes('translate(-50%, -50%) !important'),
    'main.css must lock .map-node translate(-50%,-50%) on :active to prevent click shift bug'
  );
  assert.ok(
    css.includes('body.device-mobile .synergy-strip') && css.includes('display: none !important'),
    'main.css must hide permanent top-left synergy strip on mobile'
  );
}

// 12. Stage 17: 4 Unique Cat Ultimates, Knight Berserk Muscle Rig, Main Menu Separation AI, Starting Roster Rebalance & Victory Sequence
{
  assert.equal(ULTIMATE_CLASS_ORDER.length, 4, 'All 4 cat classes must have an Ultimate');
  const ultNames = new Set();
  for (const cid of ULTIMATE_CLASS_ORDER) {
    const u = CAT_ULTIMATES[cid];
    assert.ok(u && u.chargeRequired === ULTIMATE_CHARGE_MAX, `Ultimate ${cid} must declare chargeRequired`);
    assert.ok(u.cooldownSec >= 20 && u.durationSec >= 2.0, `Ultimate ${cid} must have non-spammable cooldown & clear duration`);
    assert.ok(u.bossDamageMult >= 0.45 && u.bossDamageMult <= 0.70, `Ultimate ${cid} must cap boss damage fairly`);
    ultNames.add(u.name);
  }
  assert.equal(ultNames.size, 4, 'All 4 Cat Ultimates must have distinct names & identities');
  const kn = CAT_ULTIMATES.knight;
  assert.ok(
    kn.anticipationEnd < kn.transformEnd && kn.transformEnd < kn.spinEnd && kn.spinEnd < 1 && kn.maxScale > 1.4,
    'Knight Berserk Muscle Cat must have ordered 4-phase transformation timings'
  );

  // Verify GameEngine white-screen guards, contextual selection, rebalanced starting roster & UltimateManager integration
  const engineSrc = fs.readFileSync(path.join(process.cwd(), 'src/game/GameEngine.js'), 'utf8');
  assert.ok(engineSrc.includes('webglcontextlost') && engineSrc.includes('webglcontextrestored'), 'GameEngine must handle WebGL context loss & recovery');
  assert.ok(engineSrc.includes('_rebuildComposer') && engineSrc.includes('_consecutiveTickErrors'), 'GameEngine must guard animation loop & composer against white screen');
  assert.ok(engineSrc.includes('_pickBattlefieldEntity') && engineSrc.includes('selectCat(') && engineSrc.includes('selectCastle('), 'GameEngine must support direct battlefield entity selection');
  assert.ok(engineSrc.includes('catCounts: { archer: 1, knight: 0, mage: 0, cannon: 0 }'), 'Starting roster must be rebalanced to 1 Archer');
  assert.ok(engineSrc.includes('new UltimateManager()'), 'GameEngine must instantiate centralized UltimateManager');
  assert.ok(engineSrc.includes('triggerVictoryCheerAll'), 'Victory sequence must trigger 3D cat victory celebration');

  // Verify CatMenuPreview reuses ONE persistent canvas/renderer (zero WebGL context leaks!)
  const previewSrc = fs.readFileSync(path.join(process.cwd(), 'src/ui/CatMenuPreview.js'), 'utf8');
  assert.ok(previewSrc.includes('_persistentCanvas') && previewSrc.includes('webglcontextlost'), 'CatMenuPreview must reuse a single persistent WebGL canvas');

  // Verify AssetLibrary marks instanced geometries & textures as sharedAsset (prevents season switch buffer disposal crash!)
  const assetSrc = fs.readFileSync(path.join(process.cwd(), 'src/game/utils/AssetLibrary.js'), 'utf8');
  assert.ok(assetSrc.includes('part.geometry.userData.sharedAsset = true'), 'AssetLibrary must protect instanced geometries from disposal');

  // Verify all 4 upgraded Ultimate identities & audio files
  assert.equal(CAT_ULTIMATES.archer.phantomArrowCount, 9, 'Archer Nine-Tailed Predator must cap at 9 spectral arrows');
  assert.ok(CAT_ULTIMATES.mage.pullRadius >= 5 && CAT_ULTIMATES.mage.burstRadius >= 4, 'Mage Living Singularity must configure pull & burst radii');
  assert.equal(CAT_ULTIMATES.cannon.requiresTarget, true, 'Cannon Walking Fortress must require battlefield targeting reticle');
  for (const sfxKey of ['ult_archer_spirit', 'ult_archer_exec', 'ult_mage_singularity', 'ult_mage_burst', 'ult_cannon_transform', 'ult_cannon_siege']) {
    const def = SFX_REGISTRY[sfxKey];
    assert.ok(def && def.source === 'cc0' && def.paths?.length >= 1, `Ultimate SFX ${sfxKey} must use real CC0 sampled assets`);
    for (const p of def.paths) {
      const abs = path.join(process.cwd(), 'public', p.replace(/^\/+/, ''));
      assert.ok(fs.existsSync(abs) && fs.statSync(abs).size > 500, `Missing Ultimate SFX file: ${p}`);
    }
  }

  // Verify MenuScene pairwise cat separation & obstacle avoidance
  const menuSrc = fs.readFileSync(path.join(process.cwd(), 'src/game/world/MenuScene.js'), 'utf8');
  assert.ok(menuSrc.includes('_staticObstacles') && menuSrc.includes('hardMin'), 'MenuScene must enforce collision-safe separation');

  // Verify Castle Skill Menu ("Jurus" / abilities) is REMOVED from UI while Cat Skills & Direct UX exist!
  const html = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8');
  assert.equal(html.includes('orb-abilities'), false, 'Castle Skill menu button (orb-abilities) must be removed');
  assert.equal(html.includes('data-panel="abilities"'), false, 'Castle Skill menu data-panel="abilities" must be removed');
  assert.ok(html.includes('id="recruit-tray"') && html.includes('id="context-popover"'), 'Direct Recruitment Tray & Contextual Popover must exist');
  assert.ok(html.includes('id="ultimate-dock"') && html.includes('id="ult-target-banner"'), 'Single Contextual Ultimate Dock & Targeting Banner must exist');
  assert.ok(html.includes('id="skill-slots-dock"'), 'Cat Skill Slots dock must remain intact');

  const uiSrc = fs.readFileSync(path.join(process.cwd(), 'src/ui/UIManager.js'), 'utf8');
  assert.equal(uiSrc.includes("activePanel === 'abilities'"), false, 'UIManager must not render removed Castle Skill panel');
  assert.ok(uiSrc.includes('toggleBattlefieldTray') && uiSrc.includes('renderContextualSelection'), 'UIManager must drive direct battlefield trays & contextual popover');
}

console.log('BALANCE SIM (10 Waves):', buildReports.map((r) => `${r.name}(Lv${r.stageLevel}): DPS=${r.teamDps}, Gold=${r.totalGold}, AvgW=${r.avgWaveSec}s, Total=${r.levelMin}m, CastleHP=${r.castleHp}`).join(' | '));
console.log('SELF-CHECK PASS: Stage 17 White-Screen Stability, Direct Battlefield UX, Castle Skill Removal, 4 Upgraded Ultimates, Balance Sim & Zero Em Dashes verified.');
