// Modular Skill Synergy Combination Database (12 Real Mechanical Synergies)
// Includes class combos and Cross-Cat team synergies, each tied to visible VFX & combat rules.

export const SKILL_SYNERGIES = [
  {
    id: 'fire_multishot',
    name: 'Badai Bara Api',
    category: 'attack',
    reqSkills: ['fireArrows', 'multishot'],
    reqText: 'Api Naga + Hujan Panah (atau Pemanah Lv 3)',
    desc: 'Setiap anak panah api memicu ledakan bara area yang membesar mengikuti level skill.',
    color: '#ff7b3b',
    artA: 'magic_fire',
    artB: 'arrow_multi',
    check: (state) => (state.skills.fireArrows || 0) > 0 && ((state.skills.multishot || 0) > 0 || (state.catLevels?.archer || 1) >= 3),
  },
  {
    id: 'lightning_crit',
    name: 'Rantai Petir Kritis',
    category: 'attack',
    reqSkills: ['lightningArrows', 'critMastery'],
    reqText: 'Halilintar + Mata Elang',
    desc: 'Serangan kritis memicu Rantai Petir bertegangan tinggi hingga 5 musuh terdekat.',
    color: '#5ecbff',
    artA: 'magic_lightning',
    artB: 'arrow_crit',
    check: (state) => (state.skills.lightningArrows || 0) > 0 && (state.skills.critMastery || 0) > 0,
  },
  {
    id: 'pierce_speed',
    name: 'Rentetan Tembus Kilat',
    category: 'attack',
    reqSkills: ['piercing', 'attackSpeed'],
    reqText: 'Penembus Baja + Busur Gesit',
    desc: 'Panah penembus melesat 35% lebih cepat dan menembus +1 target ekstra.',
    color: '#ffe26a',
    artA: 'arrow_pierce',
    artB: 'arrow_speed',
    check: (state) => (state.skills.piercing || 0) > 0 && (state.skills.attackSpeed || 0) > 0,
  },
  {
    id: 'ice_explosion',
    name: 'Ledakan Kristal Beku',
    category: 'magic',
    reqSkills: ['iceArrows', 'explosiveArrows'],
    reqText: 'Kristal Es + Ujung Peledak',
    desc: 'Musuh yang membeku meledakkan Nova Es saat terkena ledakan atau tumbang.',
    color: '#88f3ff',
    artA: 'magic_ice',
    artB: 'magic_explode',
    check: (state) => (state.skills.iceArrows || 0) > 0 && (state.skills.explosiveArrows || 0) > 0,
  },
  {
    id: 'ricochet_homing',
    name: 'Cakar Pantul Pelacak',
    category: 'attack',
    reqSkills: ['ricochet', 'homing'],
    reqText: 'Pantulan Cakar + Pelacak Angin',
    desc: 'Panah pantulan otomatis mengejar musuh baru dengan +18% kerusakan ekstra.',
    color: '#d99bff',
    artA: 'arrow_ricochet',
    artB: 'arrow_homing',
    check: (state) => (state.skills.ricochet || 0) > 0 && (state.skills.homing || 0) > 0,
  },
  {
    id: 'pierce_lightning',
    name: 'Tombak Petir Penembus',
    category: 'cross',
    reqSkills: ['piercing', 'lightningArrows'],
    reqText: 'Penembus Baja + Halilintar',
    desc: 'Setiap musuh yang ditembus panah langsung menyambar petir ke musuh terdekat di sampingnya.',
    color: '#6ef2ff',
    artA: 'arrow_pierce',
    artB: 'magic_lightning',
    check: (state) => (state.skills.piercing || 0) > 0 && (state.skills.lightningArrows || 0) > 0,
  },
  {
    id: 'frost_cannon',
    name: 'Artileri Pecah Es',
    category: 'cross',
    reqSkills: ['frostNova', 'clusterBomb'],
    reqText: 'Nova Pembeku / Kristal Es + Bom Gugus / Gelombang Kejut',
    desc: 'Ledakan meriam pada musuh beku memicu pecahan es tambahan yang membekukan area sekitar.',
    color: '#76e8ff',
    artA: 'skill_frost_nova',
    artB: 'skill_cluster_bomb',
    check: (state) =>
      ((state.skills.frostNova || 0) > 0 || (state.skills.iceArrows || 0) > 0) &&
      ((state.skills.clusterBomb || 0) > 0 || (state.skills.shockwaveShell || 0) > 0),
  },
  {
    id: 'bash_thorns',
    name: 'Balasan Perisai Duri',
    category: 'defense',
    reqSkills: ['shieldBash', 'counterThorns'],
    reqText: 'Hantaman Perisai + Balasan Duri Ksatria',
    desc: 'Musuh yang terkena stun perisai langsung dihantam ledakan duri pantulan area.',
    color: '#f5b84c',
    artA: 'skill_shield_bash',
    artB: 'def_thorns',
    check: (state) => (state.skills.shieldBash || 0) > 0 && (state.skills.counterThorns || 0) > 0,
  },
  {
    id: 'meteor_burn',
    name: 'Tanah Hangus Meteor',
    category: 'magic',
    reqSkills: ['arcaneMeteor', 'fireArrows'],
    reqText: 'Meteor Arkan + Api Naga',
    desc: 'Setiap jatuhan meteor meninggalkan kawah tanah terbakar yang membakar musuh selama 4 detik.',
    color: '#ff6e2b',
    artA: 'ability_meteor',
    artB: 'magic_fire',
    check: (state) => (state.skills.arcaneMeteor || 0) > 0 && (state.skills.fireArrows || 0) > 0,
  },
  {
    id: 'guardian_arcane',
    name: 'Berkah Arkan Pelindung',
    category: 'cross',
    reqSkills: ['guardianAura', 'arcaneInfusion'],
    reqText: 'Aura Pelindung + Infusi Arkan',
    desc: 'Unit dalam perlindungan Ksatria memperoleh +22% bonus damage sihir tembus zirah.',
    color: '#7ef6d8',
    artA: 'skill_guardian_aura',
    artB: 'skill_arcane_infusion',
    check: (state) => (state.skills.guardianAura || 0) > 0 && (state.skills.arcaneInfusion || 0) > 0,
  },
  {
    id: 'formation_whirlwind',
    name: 'Badai Formasi Ksatria',
    category: 'cross',
    reqSkills: ['battleFormation', 'whirlwindSlash'],
    reqText: 'Formasi Tempur + Tebasan Pusaran',
    desc: 'Tebasan Pusaran Ksatria melepaskan gelombang semangat yang mempercepat tembakan Pemanah & Meriam.',
    color: '#ffd25a',
    artA: 'skill_formation',
    artB: 'skill_whirlwind',
    check: (state) => (state.skills.battleFormation || 0) > 0 && (state.skills.whirlwindSlash || 0) > 0,
  },
  {
    id: 'elemental_resonance',
    name: 'Simfoni Elemen Tim',
    category: 'cross',
    reqSkills: ['elementalAmmo', 'manaResonance'],
    reqText: 'Amunisi Elemen + Resonansi Mana',
    desc: 'Meriam yang menghantam target bertanda Mana memicu ledakan elemen berantai ke 3 musuh sekitar.',
    color: '#d88aff',
    artA: 'skill_elemental_ammo',
    artB: 'skill_mana_resonance',
    check: (state) => (state.skills.elementalAmmo || 0) > 0 && (state.skills.manaResonance || 0) > 0,
  },
];

// Find synergies that would unlock or relate to a candidate skill given current owned skills
export function getSynergyHintsForSkill(skillId, state) {
  const owned = state?.skills || {};
  const hints = [];
  for (const syn of SKILL_SYNERGIES) {
    if (!syn.reqSkills.includes(skillId)) continue;
    const partners = syn.reqSkills.filter((id) => id !== skillId);
    const hasPartner = partners.some((pid) => (owned[pid] || 0) > 0);
    hints.push({
      synergyId: syn.id,
      synergyName: syn.name,
      color: syn.color,
      readyNow: hasPartner,
      partnerIds: partners,
    });
  }
  // Prioritize synergies that will activate IMMEDIATELY if this card is picked!
  hints.sort((a, b) => Number(b.readyNow) - Number(a.readyNow));
  return hints;
}
