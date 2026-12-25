// Modular Skill Synergy Combination Database (18 Mechanical Synergies)
// Spans Character + Universal, Character + Seasonal, and Cross-Cat combos.
// Every synergy specifies: reqSkills, artA, artB, resultArt, affectedCats (for Cat Face Portraits!),
// categoryTag, and real gameplay check() + combat/VFX effects.

export const SKILL_SYNERGIES = [
  // =========================================================================
  // ARCHER SYNERGIES (Character + Universal & Character + Seasonal!)
  // =========================================================================
  {
    id: 'fish_multishot',
    name: 'Hujan Ikan Terbang',
    category: 'character_universal',
    categoryLabel: 'Karakter + Universal',
    reqSkills: ['fishArrow', 'multishot'],
    reqText: 'Ikan Terbang + Hujan Panah',
    affectedCats: ['archer'],
    desc: 'Pemanah menembakkan rentetan beberapa Ikan Terbang sekaligus dengan cipratan benturan luas.',
    color: '#4de0ff',
    artA: 'skill_fish_arrow',
    artB: 'arrow_multi',
    resultArt: 'syn_fish_barrage',
    check: (state) => (state.skills.fishArrow || 0) > 0 && ((state.skills.multishot || 0) > 0 || (state.catLevels?.archer || 1) >= 3),
  },
  {
    id: 'fish_frostbite',
    name: 'Ikan Beku Arktik',
    category: 'character_seasonal',
    categoryLabel: 'Karakter + Musim/Es',
    reqSkills: ['fishArrow', 'frostbite'],
    altPartners: ['iceArrows'],
    reqText: 'Ikan Terbang + Gigitan Embun Beku / Infusi Es',
    affectedCats: ['archer'],
    desc: 'Proyektil Ikan Terbang berubah menjadi ikan kristal es yang membekukan dan memperlambat musuh.',
    color: '#8ef6ff',
    artA: 'skill_fish_arrow',
    artB: 'skill_frostbite',
    resultArt: 'magic_ice',
    check: (state) =>
      (state.skills.fishArrow || 0) > 0 &&
      ((state.skills.frostbite || 0) > 0 || (state.skills.iceArrows || 0) > 0),
  },
  {
    id: 'fire_multishot',
    name: 'Badai Bara Api',
    category: 'character_universal',
    categoryLabel: 'Universal + Pemanah',
    reqSkills: ['fireArrows', 'multishot'],
    reqText: 'Infusi Api + Hujan Panah (atau Pemanah Lv 3)',
    affectedCats: ['archer'],
    desc: 'Panah yang ditembakkan menjadi proyektil api yang meledak membara saat mengenai musuh.',
    color: '#ff7b3b',
    artA: 'magic_fire',
    artB: 'arrow_multi',
    resultArt: 'magic_explode',
    check: (state) => (state.skills.fireArrows || 0) > 0 && ((state.skills.multishot || 0) > 0 || (state.catLevels?.archer || 1) >= 3),
  },
  {
    id: 'pierce_speed',
    name: 'Rentetan Tembus Kilat',
    category: 'universal',
    categoryLabel: 'Kombinasi Universal',
    reqSkills: ['piercing', 'attackSpeed'],
    reqText: 'Penembus Baja + Ritme Gesit',
    affectedCats: ['archer'],
    desc: 'Proyektil penembus melesat 30% lebih cepat dan menembus +1 musuh ekstra.',
    color: '#ffe26a',
    artA: 'arrow_pierce',
    artB: 'arrow_speed',
    resultArt: 'arrow_pierce',
    check: (state) => (state.skills.piercing || 0) > 0 && (state.skills.attackSpeed || 0) > 0,
  },
  {
    id: 'ricochet_homing',
    name: 'Cakar Pantul Pelacak',
    category: 'character_universal',
    categoryLabel: 'Karakter + Universal',
    reqSkills: ['ricochet', 'homing'],
    reqText: 'Pantulan Cakar + Pelacak Angin',
    affectedCats: ['archer'],
    desc: 'Proyektil pantulan otomatis mengejar musuh terdekat berikutnya dengan +16% damage.',
    color: '#d99bff',
    artA: 'arrow_ricochet',
    artB: 'arrow_homing',
    resultArt: 'arrow_ricochet',
    check: (state) => (state.skills.ricochet || 0) > 0 && (state.skills.homing || 0) > 0,
  },

  // =========================================================================
  // KNIGHT SYNERGIES (Character + Universal & Character + Seasonal!)
  // =========================================================================
  {
    id: 'whirlwind_crit',
    name: 'Pusaran Pedang Kritis',
    category: 'character_universal',
    categoryLabel: 'Karakter + Universal',
    reqSkills: ['whirlwindSlash', 'critMastery'],
    reqText: 'Pedang Pusaran + Mata Elang',
    affectedCats: ['knight'],
    desc: 'Serangan berputar 360° Ksatria mendapat +18% peluang kritis dan ledakan kilau emas.',
    color: '#ffe26a',
    artA: 'skill_whirlwind',
    artB: 'arrow_crit',
    resultArt: 'skill_whirlwind',
    check: (state) => (state.skills.whirlwindSlash || 0) > 0 && (state.skills.critMastery || 0) > 0,
  },
  {
    id: 'whirlwind_inferno',
    name: 'Lingkaran Api Pusaran',
    category: 'character_seasonal',
    categoryLabel: 'Karakter + Musim/Api',
    reqSkills: ['whirlwindSlash', 'inferno'],
    altPartners: ['fireArrows'],
    reqText: 'Pedang Pusaran + Kobaran Inferno / Infusi Api',
    affectedCats: ['knight'],
    desc: 'Serangan berputar Ksatria meledakkan lingkaran api meluas yang membakar semua musuh di sekitar.',
    color: '#ff641c',
    artA: 'skill_whirlwind',
    artB: 'skill_inferno',
    resultArt: 'syn_fire_whirl',
    check: (state) =>
      (state.skills.whirlwindSlash || 0) > 0 &&
      ((state.skills.inferno || 0) > 0 || (state.skills.fireArrows || 0) > 0),
  },
  {
    id: 'bash_thorns',
    name: 'Balasan Perisai Duri',
    category: 'character',
    categoryLabel: 'Kombinasi Ksatria',
    reqSkills: ['shieldBash', 'counterThorns'],
    reqText: 'Hantaman Perisai + Kuda-Kuda Balasan',
    affectedCats: ['knight'],
    desc: 'Musuh yang terkena stun perisai langsung dihantam ledakan duri pantulan area.',
    color: '#f5b84c',
    artA: 'skill_shield_bash',
    artB: 'def_thorns',
    resultArt: 'skill_shield_bash',
    check: (state) => (state.skills.shieldBash || 0) > 0 && (state.skills.counterThorns || 0) > 0,
  },
  {
    id: 'formation_whirlwind',
    name: 'Badai Formasi Ksatria',
    category: 'cross',
    categoryLabel: 'Lintas Kucing',
    reqSkills: ['battleFormation', 'whirlwindSlash'],
    reqText: 'Formasi Tempur + Pedang Pusaran',
    affectedCats: ['knight', 'archer', 'mage', 'cannon'],
    desc: 'Putaran pedang Ksatria memancarkan gelombang semangat mempercepat tembakan tim.',
    color: '#ffd25a',
    artA: 'skill_formation',
    artB: 'skill_whirlwind',
    resultArt: 'ability_roar',
    check: (state) => (state.skills.battleFormation || 0) > 0 && (state.skills.whirlwindSlash || 0) > 0,
  },

  // =========================================================================
  // MAGE & ELEMENTAL SYNERGIES
  // =========================================================================
  {
    id: 'lightning_crit',
    name: 'Rantai Petir Kritis',
    category: 'universal',
    categoryLabel: 'Kombinasi Universal',
    reqSkills: ['lightningArrows', 'critMastery'],
    reqText: 'Muatan Petir + Mata Elang',
    affectedCats: ['archer', 'mage', 'knight'],
    desc: 'Serangan kritis memicu Rantai Petir bertegangan tinggi hingga 5 musuh terdekat.',
    color: '#5ecbff',
    artA: 'magic_lightning',
    artB: 'arrow_crit',
    resultArt: 'magic_lightning',
    check: (state) => (state.skills.lightningArrows || 0) > 0 && (state.skills.critMastery || 0) > 0,
  },
  {
    id: 'pierce_lightning',
    name: 'Tombak Petir Penembus',
    category: 'cross',
    categoryLabel: 'Universal + Elemen',
    reqSkills: ['piercing', 'lightningArrows'],
    reqText: 'Penembus Baja + Muatan Petir',
    affectedCats: ['archer', 'mage'],
    desc: 'Rantai Petir melompat +2 target ekstra dan setiap tembusan panah menyambar petir.',
    color: '#6ef2ff',
    artA: 'arrow_pierce',
    artB: 'magic_lightning',
    resultArt: 'magic_lightning',
    check: (state) => (state.skills.piercing || 0) > 0 && (state.skills.lightningArrows || 0) > 0,
  },
  {
    id: 'arcane_blizzard',
    name: 'Bola Badai Es',
    category: 'character_seasonal',
    categoryLabel: 'Karakter + Musim/Es',
    reqSkills: ['arcaneOrb', 'glacierBlizzard'],
    altPartners: ['iceArrows', 'frostNova'],
    reqText: 'Bola Arkan Pelacak + Badai Gletser / Infusi Es',
    affectedCats: ['mage'],
    desc: 'Bola Arkan pelacak meledakkan gelombang badai es yang membekukan area saat benturan.',
    color: '#88f3ff',
    artA: 'skill_arcane_orb',
    artB: 'skill_glacier_blizzard',
    resultArt: 'skill_frost_nova',
    check: (state) =>
      (state.skills.arcaneOrb || 0) > 0 &&
      ((state.skills.glacierBlizzard || 0) > 0 || (state.skills.iceArrows || 0) > 0 || (state.skills.frostNova || 0) > 0),
  },
  {
    id: 'ice_explosion',
    name: 'Ledakan Kristal Beku',
    category: 'universal',
    categoryLabel: 'Kombinasi Universal',
    reqSkills: ['iceArrows', 'explosiveArrows'],
    reqText: 'Infusi Es + Ledakan Benturan',
    affectedCats: ['archer', 'mage', 'cannon'],
    desc: 'Musuh yang membeku meledakkan Nova Es saat terkena ledakan atau tumbang.',
    color: '#88f3ff',
    artA: 'magic_ice',
    artB: 'magic_explode',
    resultArt: 'skill_frost_nova',
    check: (state) => (state.skills.iceArrows || 0) > 0 && (state.skills.explosiveArrows || 0) > 0,
  },
  {
    id: 'meteor_burn',
    name: 'Tanah Hangus Meteor',
    category: 'character_universal',
    categoryLabel: 'Karakter + Universal',
    reqSkills: ['arcaneMeteor', 'fireArrows'],
    reqText: 'Meteor Arkan + Infusi Api',
    affectedCats: ['mage'],
    desc: 'Setiap jatuhan meteor meninggalkan kawah tanah terbakar yang membakar musuh selama 4 detik.',
    color: '#ff6e2b',
    artA: 'ability_meteor',
    artB: 'magic_fire',
    resultArt: 'skill_magma_fissure',
    check: (state) => (state.skills.arcaneMeteor || 0) > 0 && (state.skills.fireArrows || 0) > 0,
  },

  // =========================================================================
  // CANNON & CROSS-CAT SYNERGIES
  // =========================================================================
  {
    id: 'cluster_explosive',
    name: 'Gugus Ledakan Ganda',
    category: 'character_universal',
    categoryLabel: 'Karakter + Universal',
    reqSkills: ['clusterBomb', 'explosiveArrows'],
    reqText: 'Meriam Gugus + Ledakan Benturan',
    affectedCats: ['cannon'],
    desc: 'Pecahan bom mini Meriam menghasilkan ledakan gelombang tambahan beradius lebih lebar.',
    color: '#ff9638',
    artA: 'skill_cluster_bomb',
    artB: 'magic_explode',
    resultArt: 'skill_cluster_bomb',
    check: (state) => (state.skills.clusterBomb || 0) > 0 && (state.skills.explosiveArrows || 0) > 0,
  },
  {
    id: 'heavy_magma',
    name: 'Artileri Kawah Magma',
    category: 'character_seasonal',
    categoryLabel: 'Karakter + Musim/Api',
    reqSkills: ['heavyShell', 'magmaFissure'],
    altPartners: ['fireArrows', 'inferno'],
    reqText: 'Peluru Pengepungan + Retakan Magma / Infusi Api',
    affectedCats: ['cannon'],
    desc: 'Peluru Berat Meriam meninggalkan kawah magma luas yang membakar & melelehkan zirah musuh.',
    color: '#ff5e1c',
    artA: 'skill_heavy_shell',
    artB: 'skill_magma_fissure',
    resultArt: 'skill_magma_fissure',
    check: (state) =>
      (state.skills.heavyShell || 0) > 0 &&
      ((state.skills.magmaFissure || 0) > 0 || (state.skills.fireArrows || 0) > 0 || (state.skills.inferno || 0) > 0),
  },
  {
    id: 'frost_cannon',
    name: 'Artileri Pecah Es',
    category: 'cross',
    categoryLabel: 'Lintas Kucing',
    reqSkills: ['frostNova', 'clusterBomb'],
    altPartners: ['iceArrows', 'shockwaveShell'],
    reqText: 'Nova Pembeku / Infusi Es + Meriam Gugus / Gelombang Kejut',
    affectedCats: ['mage', 'cannon'],
    desc: 'Ledakan meriam pada musuh beku memicu pecahan es tambahan yang membekukan area sekitar.',
    color: '#76e8ff',
    artA: 'skill_frost_nova',
    artB: 'skill_cluster_bomb',
    resultArt: 'skill_frost_nova',
    check: (state) =>
      ((state.skills.frostNova || 0) > 0 || (state.skills.iceArrows || 0) > 0) &&
      ((state.skills.clusterBomb || 0) > 0 || (state.skills.shockwaveShell || 0) > 0),
  },
  {
    id: 'guardian_arcane',
    name: 'Berkah Arkan Pelindung',
    category: 'cross',
    categoryLabel: 'Lintas Kucing',
    reqSkills: ['guardianAura', 'arcaneInfusion'],
    reqText: 'Aura Pelindung + Infusi Arkan',
    affectedCats: ['knight', 'archer', 'mage'],
    desc: 'Unit dalam perlindungan Ksatria memperoleh +20% bonus damage sihir tembus zirah.',
    color: '#7ef6d8',
    artA: 'skill_guardian_aura',
    artB: 'skill_arcane_infusion',
    resultArt: 'skill_arcane_infusion',
    check: (state) => (state.skills.guardianAura || 0) > 0 && (state.skills.arcaneInfusion || 0) > 0,
  },
  {
    id: 'elemental_resonance',
    name: 'Simfoni Elemen Tim',
    category: 'cross',
    categoryLabel: 'Lintas Kucing',
    reqSkills: ['elementalAmmo', 'manaResonance'],
    reqText: 'Amunisi Elemen + Resonansi Mana',
    affectedCats: ['cannon', 'mage'],
    desc: 'Meriam yang menghantam target bertanda Mana memicu ledakan elemen berantai ke 3 musuh sekitar.',
    color: '#d88aff',
    artA: 'skill_elemental_ammo',
    artB: 'skill_mana_resonance',
    resultArt: 'skill_mana_resonance',
    check: (state) => (state.skills.elementalAmmo || 0) > 0 && (state.skills.manaResonance || 0) > 0,
  },
];

// Find all unique synergies involving a candidate skill with 3-tier status:
// 'ready' (picking unlocks it now!), 'active' (already running), or 'potential' (can combine later)
export function getSynergyHintsForSkill(skillId, state) {
  const owned = state?.skills || {};
  const hints = [];
  const seen = new Set();
  for (const syn of SKILL_SYNERGIES) {
    if (seen.has(syn.id)) continue;
    const allMentioned = [...syn.reqSkills, ...(syn.altPartners || [])];
    if (!allMentioned.includes(skillId)) continue;
    seen.add(syn.id);

    const isPrimaryA = syn.reqSkills[0] === skillId;
    const partnerIds = isPrimaryA
      ? [syn.reqSkills[1], ...(syn.altPartners || [])]
      : [syn.reqSkills[0]];
    const ownedPartner = partnerIds.find((pid) => (owned[pid] || 0) > 0);
    const isActive = Boolean(state?.skills && syn.check(state));
    const readyNow = !isActive && Boolean(ownedPartner);
    const status = isActive ? 'active' : readyNow ? 'ready' : 'potential';

    hints.push({
      synergyId: syn.id,
      synergyName: syn.name,
      categoryLabel: syn.categoryLabel || '',
      reqText: syn.reqText || '',
      color: syn.color,
      status,
      isActive,
      readyNow,
      partnerId: ownedPartner || partnerIds[0],
      partnerIds,
      artA: syn.artA,
      artB: syn.artB,
      resultArt: syn.resultArt || syn.artA,
      affectedCats: syn.affectedCats || ['all'],
      desc: syn.desc,
    });
  }
  const rank = { ready: 0, active: 1, potential: 2 };
  hints.sort((a, b) => (rank[a.status] ?? 3) - (rank[b.status] ?? 3));
  return hints;
}
