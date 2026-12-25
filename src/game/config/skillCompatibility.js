// Skill Compatibility Resolver (Stage 10)
// Answers cleanly for any skill or synergy: Which Cat Class(es) receive this effect,
// what category badge it belongs to (Universal / Seasonal / Character), and what visibly changes?

import { CAT_PORTRAIT_META } from './characterPortraitRegistry.js';

export const SKILL_GROUP_LABELS = {
  universal: 'Universal',
  seasonal: 'Musiman',
  character: 'Khusus Kucing',
};

export function getSkillAffectedCats(skillDef) {
  if (!skillDef) return ['all'];
  if (Array.isArray(skillDef.affectedCats) && skillDef.affectedCats.length > 0) {
    return skillDef.affectedCats;
  }
  if (skillDef.requiresClass && CAT_PORTRAIT_META[skillDef.requiresClass]) {
    return [skillDef.requiresClass];
  }
  if (skillDef.catClass && CAT_PORTRAIT_META[skillDef.catClass]) {
    return [skillDef.catClass];
  }
  return ['all'];
}

export function getSkillCompatibilitySummary(skillDef) {
  const cats = getSkillAffectedCats(skillDef);
  const isUniversalAll = cats.includes('all') || cats.length >= 4;
  const label = isUniversalAll
    ? 'Semua Kucing'
    : cats.map((c) => CAT_PORTRAIT_META[c]?.name || c).join(' + ');

  return {
    affectedCats: isUniversalAll ? ['all'] : cats,
    isAllCats: isUniversalAll,
    label,
    group: skillDef?.skillGroup || (skillDef?.seasonOnly ? 'seasonal' : 'universal'),
    groupLabel: skillDef?.tag || SKILL_GROUP_LABELS[skillDef?.skillGroup] || 'Universal',
    transformText: skillDef?.transformText || skillDef?.desc || '',
  };
}

export function doesCatBenefitFromSkill(classId, skillDef) {
  const cats = getSkillAffectedCats(skillDef);
  return cats.includes('all') || cats.includes(classId);
}
