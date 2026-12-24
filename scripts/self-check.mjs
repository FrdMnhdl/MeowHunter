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

// 3. Wave Plan Verification across Normal, Middle Boss (Lv 5, 15), and Major Boss (Lv 10, 20)
assert.equal(WAVES_PER_LEVEL, 30, 'Level must have exactly 30 waves');
const lv1W30 = generateWavePlan(30, 1);
assert.equal(lv1W30.isBossWave, false, 'Level 1 Wave 30 must not spawn a boss');
assert.equal(lv1W30.queue.every((q) => ENEMY_TYPES[q.type].seasonId === 1), true);

const lv5W30 = generateWavePlan(30, 5);
assert.equal(lv5W30.isBossWave, true, 'Level 5 Wave 30 must spawn Middle Boss');
assert.equal(lv5W30.bossCategory, 'middle');
assert.equal(lv5W30.bossType, 'boss_ancient_treant');

const lv10W30 = generateWavePlan(30, 10);
assert.equal(lv10W30.isBossWave, true, 'Level 10 Wave 30 must spawn Major Boss');
assert.equal(lv10W30.bossCategory, 'major');
assert.equal(lv10W30.bossType, 'boss_verdant_dragon');

const lv11W1 = generateWavePlan(1, 11);
assert.equal(lv11W1.queue.every((q) => q.type === 'snow_goblin'), true, 'Level 11 Wave 1 must ONLY spawn snow_goblin');

// 4. Strict 6-Unique-Skill Card Choice System & 30-pick budget
assert.equal(MAX_SKILL_SLOTS * MAX_SKILL_LEVEL - MAX_SKILL_PICKS_PER_LEVEL, 6, '30 picks across 6x6 skills must leave 6 empty stars');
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

// 5. All 5 synergies active check
const synState = {
  catLevels: { archer: 3 },
  skills: {
    fireArrows: 2, multishot: 1, lightningArrows: 2, critMastery: 2,
    piercing: 2, attackSpeed: 2, iceArrows: 2, explosiveArrows: 2, ricochet: 2, homing: 2,
  },
};
for (const s of SYNERGIES) assert.equal(s.check(synState), true, `Synergy ${s.id} should activate`);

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
];
for (const rel of copyFiles) {
  const text = fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
  assert.equal(text.includes('\u2014'), false, `Found forbidden em dash (R-02) in ${rel}`);
}

console.log('SELF-CHECK PASS: 5 Seasons (50 Levels), 10 unique bosses, strict roster accumulation & seasonal reset, v3->v4 save migration, handcrafted SVG art, and zero em dashes verified.');
