// Modular Season Configuration Registry (re-exports & extends data/seasons.js)
// Keeps seasonal metadata, UI accent identities, and exclusive skill links in one clean module.

import { LEVELS_PER_SEASON, SEASONS, TOTAL_SEASONS, getSeasonConfig } from '../data/seasons.js';

export { LEVELS_PER_SEASON, SEASONS, TOTAL_SEASONS, getSeasonConfig };

export const SEASON_THEMES = {
  1: {
    id: 1,
    shortName: 'Rimba',
    accent: '#6dc45a',
    accentDark: '#264d2b',
    badgeBg: '#244d33',
    exclusiveSkillId: 'forestThorns',
    rosterLabel: 'Pasukan Kerajaan Rimba',
  },
  2: {
    id: 2,
    shortName: 'Beku',
    accent: '#76e0ff',
    accentDark: '#1c4d73',
    badgeBg: '#1c4a6e',
    exclusiveSkillId: 'glacierBlizzard',
    rosterLabel: 'Pasukan Kerajaan Beku',
  },
  3: {
    id: 3,
    shortName: 'Vulkanik',
    accent: '#ff7d38',
    accentDark: '#6b2214',
    badgeBg: '#662414',
    exclusiveSkillId: 'magmaFissure',
    rosterLabel: 'Pasukan Kerajaan Vulkanik',
  },
  4: {
    id: 4,
    shortName: 'Bulan',
    accent: '#7ef5e8',
    accentDark: '#1c3c5c',
    badgeBg: '#1d3b5c',
    exclusiveSkillId: 'lunarEclipse',
    rosterLabel: 'Pasukan Kerajaan Bulan',
  },
  5: {
    id: 5,
    shortName: 'Bayangan',
    accent: '#d87dff',
    accentDark: '#3b1954',
    badgeBg: '#3c1b54',
    exclusiveSkillId: 'voidRift',
    rosterLabel: 'Pasukan Kerajaan Bayangan',
  },
};

export function getSeasonTheme(seasonId) {
  const id = Math.max(1, Math.min(TOTAL_SEASONS, Math.floor(Number(seasonId) || 1)));
  return SEASON_THEMES[id] || SEASON_THEMES[1];
}
