// Modular Weighted-Random Skill Draft & Card Selection Engine (Stage 10)
// Combines Universal, Seasonal (strictly season-locked!), and Character-Specific skills
// with max 6 unique slots, rarity + category weights, compatibility portraits, and visual synergy previews.

import { SKILL_CLASS_LABELS, SKILL_DATABASE } from './skillDatabase.js';
import { getSynergyHintsForSkill } from './skillSynergyDatabase.js';
import { getSkillCompatibilitySummary } from './skillCompatibility.js';
import { SKILL_BALANCE } from './skillBalanceConfig.js';

export const RARITY_WEIGHTS = SKILL_BALANCE.draft.rarityWeights;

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

const SEASON_NAMES = {
  1: 'Kerajaan Rimba',
  2: 'Kerajaan Beku',
  3: 'Kerajaan Vulkanik',
  4: 'Kerajaan Bulan',
  5: 'Kerajaan Bayangan',
};

const CLASS_REQ_NAMES = {
  archer: 'Kucing Pemanah',
  knight: 'Kucing Ksatria',
  mage: 'Kucing Penyihir',
  cannon: 'Kucing Meriam',
};

function buildRequirementText(def) {
  const parts = [];
  if (def.seasonOnly) parts.push(`Eksklusif ${SEASON_NAMES[def.seasonOnly] || `Musim ${def.seasonOnly}`}`);
  if (def.requiresClass) parts.push(`Pasukan ${CLASS_REQ_NAMES[def.requiresClass] || def.requiresClass}`);
  return parts.length > 0 ? parts.join(' · ') : 'Tersedia di semua musim';
}

function buildCardModel(def, currentLevel, state) {
  const isUpgrade = currentLevel > 0;
  const nextLevel = currentLevel + 1;
  const compat = getSkillCompatibilitySummary(def);
  const hints = getSynergyHintsForSkill(def.id, state);
  const topHint = hints[0] || null;

  const allSynergies = hints.map((h) => {
    const partnerDef = SKILL_DATABASE[h.partnerId];
    return {
      synergyId: h.synergyId,
      synergyName: h.synergyName,
      status: h.status,
      isActive: h.isActive,
      readyNow: h.readyNow,
      artSelf: def.art,
      artPartner: partnerDef?.art || (h.artA === def.art ? h.artB : h.artA),
      artResult: h.resultArt || def.art,
      partnerName: partnerDef?.name || '',
      affectedCats: h.affectedCats || ['all'],
      desc: h.desc,
      reqText: h.reqText,
      color: h.color,
    };
  });

  let synergyPreview = '';
  let synergyReady = false;
  let synergyStatus = null;
  let synergyStatusLabel = '';
  let synergyFormula = null;
  if (topHint) {
    synergyStatus = topHint.status;
    synergyReady = topHint.readyNow;
    const partnerDef = SKILL_DATABASE[topHint.partnerId];
    const partnerName = partnerDef?.name || '';
    if (topHint.status === 'ready') {
      synergyStatusLabel = 'Membuka sinergi';
      synergyPreview = `Membuka: ${topHint.synergyName}`;
    } else if (topHint.status === 'active') {
      synergyStatusLabel = 'Sinergi aktif';
      synergyPreview = `Aktif: ${topHint.synergyName}`;
    } else {
      synergyStatusLabel = 'Sinergi tersedia';
      synergyPreview = partnerName ? `+ ${partnerName} = ${topHint.synergyName}` : topHint.synergyName;
    }
    synergyFormula = allSynergies[0] || null;
  }

  return {
    kind: 'skill',
    skillId: def.id,
    name: def.name,
    art: def.art,
    rarity: def.rarity,
    rarityLabel: RARITY_LABELS[def.rarity] || 'Umum',
    skillGroup: compat.group,
    catClass: def.catClass || 'all',
    catClassLabel: def.tag || SKILL_CLASS_LABELS[def.catClass] || 'Universal',
    affectedCats: compat.affectedCats,
    affectedLabel: compat.label,
    isAllCats: compat.isAllCats,
    transformText: compat.transformText,
    requirementText: buildRequirementText(def),
    isUpgrade,
    currentLevel,
    nextLevel,
    maxLevel: def.maxLevel,
    desc: def.levelEffects[nextLevel] || def.desc,
    baseDesc: def.desc,
    currentLevelDesc: currentLevel > 0 ? def.levelEffects[currentLevel] || def.desc : '',
    synergyPreview,
    synergyReady,
    synergyStatus,
    synergyStatusLabel,
    synergyColor: topHint?.color || null,
    synergyFormula,
    allSynergies,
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
  const draftCfg = SKILL_BALANCE.draft;
  const skillSlots = state?.skillSlots || [];
  const ownedIds = skillSlots.map((s) => s.id);
  const ownedSet = new Set(ownedIds);
  const slotsFull = ownedIds.length >= maxSlots;
  const prevOffered = new Set(state?._lastOfferedSkillIds || []);

  // 1. Upgradable owned skills strictly below maxLevel
  const upgradableEntries = [];
  for (const slot of skillSlots) {
    const def = SKILL_DATABASE[slot.id];
    if (!def || slot.level >= def.maxLevel) continue;
    const card = buildCardModel(def, slot.level, state);
    let weight = (RARITY_WEIGHTS[def.rarity] || 60) * draftCfg.upgradeBias;
    if (prevOffered.has(def.id)) weight *= draftCfg.repeatPenalty;
    if (card.synergyReady) weight *= 1.22;
    upgradableEntries.push({ card, weight });
  }

  // 2. Eligible unowned skills across Universal + Seasonal + Character-Specific (ONLY when slots < maxSlots!)
  const unownedEntries = [];
  if (!slotsFull) {
    for (const def of Object.values(SKILL_DATABASE)) {
      if (ownedSet.has(def.id)) continue;
      if (!isSkillEligibleForState(def, state)) continue;
      const card = buildCardModel(def, 0, state);
      const groupMult = draftCfg.categoryWeights[card.skillGroup] || 1.0;
      let weight = (RARITY_WEIGHTS[def.rarity] || 60) * groupMult;
      if (card.synergyReady) weight *= draftCfg.synergyReadyBonus;
      if (prevOffered.has(def.id)) weight *= draftCfg.repeatPenalty;
      unownedEntries.push({ card, weight });
    }
  }

  const picked = [];
  const usedIds = new Set();
  const usedGroups = new Set();
  const pool = slotsFull ? upgradableEntries.slice() : [...upgradableEntries, ...unownedEntries];

  let upgradeCount = 0;
  let safety = 0;
  while (picked.length < count && pool.length > 0 && safety < 50) {
    safety++;
    let candidates = pool.filter((e) => !usedIds.has(e.card.skillId));
    if (!slotsFull && upgradeCount >= draftCfg.maxUpgradesWhenNotFull) {
      const freshOnly = candidates.filter((e) => !e.card.isUpgrade);
      if (freshOnly.length > 0) candidates = freshOnly;
    }
    // Encourage category diversity across the 3 cards (e.g. avoid 3 identical Universal stat cards when Seasonal/Character exist!)
    if (!slotsFull && picked.length === 2 && usedGroups.size === 1) {
      const diverse = candidates.filter((e) => !usedGroups.has(e.card.skillGroup));
      if (diverse.length > 0) candidates = diverse;
    }
    if (candidates.length === 0) break;
    const chosen = weightedPickOne(candidates);
    if (!chosen) break;
    picked.push(chosen.card);
    usedIds.add(chosen.card.skillId);
    usedGroups.add(chosen.card.skillGroup);
    if (chosen.card.isUpgrade) upgradeCount++;
  }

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
        affectedCats: ['all'],
        affectedLabel: 'Semua Kucing',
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
        affectedCats: ['all'],
        affectedLabel: 'Semua Kucing',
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
        affectedCats: ['archer'],
        affectedLabel: 'Kucing Pemanah',
        isUpgrade: false,
        currentLevel: 0,
        nextLevel: 0,
        maxLevel: 0,
        desc: 'Naikkan Level Kucing Pemanah +1 gratis dan +12% kecepatan serang.',
      },
    ];
  }

  // Shuffle final display order so upgrades & new skills stay genuinely randomized
  for (let i = picked.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = picked[i];
    picked[i] = picked[j];
    picked[j] = tmp;
  }

  return picked;
}
