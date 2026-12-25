// Aggregated Skill Database (Stage 10 Modular Architecture)
// Composes Universal Skills, Seasonal Exclusive Skills, and Character-Specific Skills
// into one unified SKILL_DATABASE while keeping each category independently maintainable.

import { MAX_SKILL_LEVEL, UNIVERSAL_SKILL_DATABASE } from './universalSkillDatabase.js';
import { SEASONAL_SKILL_DATABASE } from './seasonalSkillDatabase.js';
import { CHARACTER_SKILL_DATABASE } from './characterSkillDatabase.js';

export { MAX_SKILL_LEVEL, UNIVERSAL_SKILL_DATABASE, SEASONAL_SKILL_DATABASE, CHARACTER_SKILL_DATABASE };

export const SKILL_CLASS_LABELS = {
  archer: 'Kucing Pemanah',
  knight: 'Kucing Ksatria',
  mage: 'Kucing Penyihir',
  cannon: 'Kucing Meriam',
  cross: 'Lintas Kucing',
  all: 'Semua Kucing',
  season: 'Eksklusif Musim',
};

export const SKILL_DATABASE = {
  ...UNIVERSAL_SKILL_DATABASE,
  ...SEASONAL_SKILL_DATABASE,
  ...CHARACTER_SKILL_DATABASE,
};
