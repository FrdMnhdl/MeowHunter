// Modular Weighted-Random Skill Drop & Card Selection Engine
// Enforces:
// - Max 6 unique skill slots (once 6 slots filled, ONLY upgrades of owned skills < maxLevel)
// - Rarity weights (Common > Rare > Epic > Legendary)
// - Prerequisites (required deployed cat class, prerequisite skills, and season exclusivity)
// - Anti-stale variety (penalizes repeating exact previous offer while rewarding synergy discovery)

import { SKILL_CLASS_LABELS, SKILL_DATABASE } from './skillDatabase.js';
import { getSynergyHintsForSkill } from './skillSynergyDatabase.js';

export const RARITY_WEIGHTS = {
  common: 100,
  rare: 74,
  epic: 48,
  legendary: 26,
};

export const RARITY_LABELS = {
  common: 'Umum',
  rare: 'Langka',
  epic: 'Epik',
  legendary: 'Legendaris',
};

export function isSkillEligibleForState(def, state) {
  if (!def) return false;
  const seasonId = state?.seasonId || 1;
  if (def.seasonOnly && def.seasonOnly !== seasonId) return false;

  const counts = state?.catCounts || { archer: 2, knight: 1, mage: 0, cannon: 0 };
  if (def.requiresClass && (counts[def.requiresClass] || 0) <= 0) {
    return false;
  }

  if (def.requiresAny) {
    const ownedSkills = state?.skills || {};
    const classOk = (def.requiresAny.classes || []).some((cid) => (counts[cid] || 0) > 0);
    const skillOk = (def.requiresAny.skills || []).some((sid) => (ownedSkills[sid] || 0) > 0);
    if (!classOk && !skillOk) return false;
  }

  return true;
}

function buildCardModel(def, currentLevel, state) {
  const isUpgrade = currentLevel > 0;
  const nextLevel = currentLevel + 1;
  const hints = getSynergyHintsForSkill(def.id, state);
  const topHint = hints[0] || null;
  let synergyPreview = '';
  let synergyReady = false;
  if (topHint) {
    synergyReady = topHint.readyNow;
    if (topHint.readyNow) {
      synergyPreview = `Aktifkan Sinergi: ${topHint.synergyName}`;
    } else {
      const partnerName = SKILL_DATABASE[topHint.partnerIds[0]]?.name || '';
      synergyPreview = partnerName ? `Sinergi + ${partnerName}` : `Sinergi: ${topHint.synergyName}`;
    }
  }

  return {
    kind: 'skill',
    skillId: def.id,
    name: def.name,
    art: def.art,
    rarity: def.rarity,
    rarityLabel: RARITY_LABELS[def.rarity] || 'Umum',
    catClass: def.catClass || 'all',
    catClassLabel: def.tag || SKILL_CLASS_LABELS[def.catClass] || 'Pasukan',
    isUpgrade,
    currentLevel,
    nextLevel,
    maxLevel: def.maxLevel,
    desc: def.levelEffects[nextLevel] || def.desc,
    synergyPreview,
    synergyReady,
    synergyColor: topHint?.color || null,
  };
}

function weightedPickOne(entries) {
  let total = 0;
  for (let i = 0; i < entries.length; i++) total += entries[i].weight;
  if (total <= 0) return entries[0] || null;
  let roll = Math.random() * total;
  for (let i = 0; i < entries.length; i++) {
    roll -= entries[i].weight;
    if (roll <= 0) return entries[i];
  }
  return entries[entries.length - 1];
}

export function generateWeightedSkillChoices(state, maxSlots = 6, count = 3) {
  const skillSlots = state?.skillSlots || [];
  const ownedIds = skillSlots.map((s) => s.id);
  const ownedSet = new Set(ownedIds);
  const slotsFull = ownedIds.length >= maxSlots;
  const prevOffered = new Set(state?._lastOfferedSkillIds || []);

  // Upgradable owned skills strictly below maxLevel
  const upgradableEntries = [];
  for (const slot of skillSlots) {
    const def = SKILL_DATABASE[slot.id];
    if (!def || slot.level >= def.maxLevel) continue;
    const card = buildCardModel(def, slot.level, state);
    let weight = (RARITY_WEIGHTS[def.rarity] || 60) * 1.15;
    if (prevOffered.has(def.id)) weight *= 0.62;
    if (card.synergyReady) weight *= 1.3;
    upgradableEntries.push({ card, weight });
  }

  // Eligible unowned skills (ONLY when slots < maxSlots!)
  const unownedEntries = [];
  if (!slotsFull) {
    for (const def of Object.values(SKILL_DATABASE)) {
      if (ownedSet.has(def.id)) continue;
      if (!isSkillEligibleForState(def, state)) continue;
      const card = buildCardModel(def, 0, state);
      let weight = RARITY_WEIGHTS[def.rarity] || 60;
      if (def.seasonOnly && def.seasonOnly === (state?.seasonId || 1)) weight *= 1.35;
      if (card.synergyReady) weight *= 1.45;
      if (prevOffered.has(def.id)) weight *= 0.55;
      unownedEntries.push({ card, weight });
    }
  }

  const picked = [];
  const usedIds = new Set();
  const pool = slotsFull ? upgradableEntries.slice() : [...upgradableEntries, ...unownedEntries];

  // If slots not full and player already has >= 2 skills, lightly encourage varied mix (at most 2 upgrades out of 3)
  let upgradeCount = 0;
  let safety = 0;
  while (picked.length < count && pool.length > 0 && safety < 40) {
    safety++;
    const filtered = !slotsFull && upgradeCount >= 2
      ? pool.filter((e) => !e.card.isUpgrade && !usedIds.has(e.card.skillId))
      : pool.filter((e) => !usedIds.has(e.card.skillId));
    const activePool = filtered.length > 0 ? filtered : pool.filter((e) => !usedIds.has(e.card.skillId));
    if (activePool.length === 0) break;
    const chosen = weightedPickOne(activePool);
    if (!chosen) break;
    picked.push(chosen.card);
    usedIds.add(chosen.card.skillId);
    if (chosen.card.isUpgrade) upgradeCount++;
  }

  // Save offered IDs on state to prevent identical consecutive draws
  if (state && typeof state === 'object') {
    state._lastOfferedSkillIds = picked.map((c) => c.skillId);
  }

  // Fallback ONLY when all 6 owned skills have reached maxLevel (never grants a 7th skill!)
  if (picked.length === 0) {
    return [
      {
        kind: 'bonus',
        bonusId: 'royal_chest',
        name: 'Peti Emas Puncak',
        art: 'def_gold',
        rarity: 'legendary',
        rarityLabel: 'Legendaris',
        catClassLabel: 'Bonus Puncak',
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
        rarityLabel: 'Epik',
        catClassLabel: 'Bonus Puncak',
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
        rarityLabel: 'Epik',
        catClassLabel: 'Bonus Puncak',
        isUpgrade: false,
        currentLevel: 0,
        nextLevel: 0,
        maxLevel: 0,
        desc: 'Naikkan Level Kucing Pemanah +1 gratis dan +12% kecepatan serang.',
      },
    ];
  }

  // Shuffle final display order so upgrades aren't always in slot 1
  for (let i = picked.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = picked[i];
    picked[i] = picked[j];
    picked[j] = tmp;
  }

  return picked;
}
