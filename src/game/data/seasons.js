// Modular 5-Season Configuration Architecture (5 Seasons x 10 Levels = 50 Levels)
// Each season defines unique 3D environment, structural castle architecture, audio identity,
// 10-slot progressive enemy roster (reset per season), Middle Boss (slot 5), and Major Boss (slot 10).

export const LEVELS_PER_SEASON = 10;

export const SEASONS = [
  {
    id: 1,
    key: 'whiskerwood',
    name: 'Kerajaan Rimba',
    englishName: 'Forest Kingdom',
    badge: 'Musim 1',
    art: 'season_1_forest',
    subtitle: 'Padang rumput hangat, hutan ek purba, sungai jernih, dan benteng batu kayu kerajaan kucing.',
    castleStyle: 'kingdom',
    musicTheme: 'whiskerwood',
    middleBossMusic: 'middle_boss',
    majorBossMusic: 'major_boss',
    ambience: 'forest',
    baseHpMult: 1.0,
    baseSpeedMult: 1.0,
    baseGoldBonus: 0,
    // Exact 10-slot ladder: Level 1..10 introduces slot 1..10 (slot 5 = Middle Boss, slot 10 = Major Boss)
    enemyLadder: [
      'forest_goblin',       // Lv 1
      'stone_golem',         // Lv 2
      'poison_mushroom',     // Lv 3
      'forest_archer',       // Lv 4
      'boss_ancient_treant', // Lv 5 (Middle Boss)
      'wild_boar',           // Lv 6
      'giant_spider',        // Lv 7
      'dark_shaman',         // Lv 8
      'forest_wyvern',       // Lv 9
      'boss_verdant_dragon', // Lv 10 (Major Boss)
    ],
    env: {
      skyBg: 0x9ec8e8,
      fogColor: 0xc4dff0,
      fogDensity: 0.0028,
      skyTop: 0x4c88cc,
      skyHorizon: 0xf7dec0,
      skyGround: 0x4a6638,
      sunColor: 0xfff1d6,
      sunIntensity: 2.75,
      hemiSky: 0xbbe0ff,
      hemiGround: 0x5c693d,
      hemiIntensity: 0.75,
      rimColor: 0x8ec5ff,
      rimIntensity: 0.55,
      envIntensity: 0.65,
      terrainPalette: {
        gradTop: '#446b38',
        gradMid: '#558241',
        gradBot: '#4b733b',
        patchWarm: 'rgba(116, 158, 72, 0.22)',
        patchCool: 'rgba(46, 84, 44, 0.24)',
        plazaCore: 'rgba(180, 152, 114, 0.88)',
        plazaMid: 'rgba(156, 130, 96, 0.52)',
        trail: 'rgba(168, 141, 104, 0.42)',
        specks: ['#f6d96b', '#f5f0dc', '#eb96b4', '#94c8f5'],
      },
      moat: {
        shallow: 0x3ba8a6,
        deep: 0x13455c,
        foam: 0xf0f8fc,
        emissiveGlow: 0.0,
      },
      propStyle: 'pine',
      treeTrunk: 0x6b472e,
      treeCrownHsl: [0.32, 0.44, 0.28],
      rockColor: 0x7c827b,
      grassColor: 0x6ea649,
      grassHsl: [0.27, 0.45, 0.39],
      weather: 'pollen',
      weatherColor: 0xffe89c,
      torchColor: 0xff9438,
      torchFlame: 0xffa63d,
    },
  },
  {
    id: 2,
    key: 'frostpaw',
    name: 'Kerajaan Beku',
    englishName: 'Frozen Kingdom',
    badge: 'Musim 2',
    art: 'season_2_frozen',
    subtitle: 'Pegunungan bersalju dingin, sungai es berkilau, menara kristal, dan badai salju utara.',
    castleStyle: 'frost_citadel',
    musicTheme: 'frostpaw',
    middleBossMusic: 'middle_boss',
    majorBossMusic: 'major_boss',
    ambience: 'blizzard',
    baseHpMult: 1.12,
    baseSpeedMult: 1.04,
    baseGoldBonus: 15,
    enemyLadder: [
      'snow_goblin',         // Lv 11
      'frost_golem',         // Lv 12
      'ice_bat',             // Lv 13
      'glacial_slinger',     // Lv 14
      'boss_frost_colossus', // Lv 15 (Middle Boss)
      'frost_wolf',          // Lv 16
      'ice_yeti',            // Lv 17
      'cryo_witch',          // Lv 18
      'frost_drake',         // Lv 19
      'boss_ice_queen',      // Lv 20 (Major Boss)
    ],
    env: {
      skyBg: 0xb8d9ee,
      fogColor: 0xd3e8f6,
      fogDensity: 0.0036,
      skyTop: 0x5c8ec4,
      skyHorizon: 0xe6f4ff,
      skyGround: 0x7e99ad,
      sunColor: 0xe6f4ff,
      sunIntensity: 2.55,
      hemiSky: 0xd9f0ff,
      hemiGround: 0x788ea3,
      hemiIntensity: 0.85,
      rimColor: 0x79e2ff,
      rimIntensity: 0.72,
      envIntensity: 0.74,
      terrainPalette: {
        gradTop: '#c4d8e6',
        gradMid: '#dcebf5',
        gradBot: '#cddfeb',
        patchWarm: 'rgba(240, 249, 255, 0.35)',
        patchCool: 'rgba(130, 168, 196, 0.25)',
        plazaCore: 'rgba(164, 184, 198, 0.88)',
        plazaMid: 'rgba(140, 165, 185, 0.5)',
        trail: 'rgba(155, 178, 196, 0.48)',
        specks: ['#e8f8ff', '#a2e2ff', '#ffffff', '#c7e9ff'],
      },
      moat: {
        shallow: 0x72d8f0,
        deep: 0x1b527a,
        foam: 0xffffff,
        emissiveGlow: 0.08,
      },
      propStyle: 'frost_spruce',
      treeTrunk: 0x4f4648,
      treeCrownHsl: [0.54, 0.32, 0.56],
      rockColor: 0x95b2c7,
      grassColor: 0x9ad4e3,
      grassHsl: [0.54, 0.35, 0.62],
      weather: 'snow',
      weatherColor: 0xeef9ff,
      torchColor: 0x62d9ff,
      torchFlame: 0x8ef2ff,
    },
  },
  {
    id: 3,
    key: 'emberfang',
    name: 'Kerajaan Vulkanik',
    englishName: 'Volcanic Kingdom',
    badge: 'Musim 3',
    art: 'season_3_volcanic',
    subtitle: 'Kawah basalt membara, parit lava menyala, hujan abu vulkanik, dan benteng batu hitam.',
    castleStyle: 'volcano_bastion',
    musicTheme: 'emberfang',
    middleBossMusic: 'middle_boss',
    majorBossMusic: 'major_boss',
    ambience: 'volcano',
    baseHpMult: 1.24,
    baseSpeedMult: 1.08,
    baseGoldBonus: 30,
    enemyLadder: [
      'ash_imp',             // Lv 21
      'basalt_beetle',       // Lv 22
      'cinder_spore',        // Lv 23
      'magma_slinger',       // Lv 24
      'boss_magma_behemoth', // Lv 25 (Middle Boss)
      'lava_hound',          // Lv 26
      'obsidian_brute',      // Lv 27
      'pyro_cultist',        // Lv 28
      'flame_wyvern',        // Lv 29
      'boss_inferno_dragon', // Lv 30 (Major Boss)
    ],
    env: {
      skyBg: 0x452222,
      fogColor: 0x5c2c22,
      fogDensity: 0.0038,
      skyTop: 0x2b1218,
      skyHorizon: 0xc4512b,
      skyGround: 0x2e1b18,
      sunColor: 0xffb36b,
      sunIntensity: 2.6,
      hemiSky: 0xff9d6c,
      hemiGround: 0x3b1f1c,
      hemiIntensity: 0.68,
      rimColor: 0xff6229,
      rimIntensity: 0.85,
      envIntensity: 0.58,
      terrainPalette: {
        gradTop: '#382a28',
        gradMid: '#4a3530',
        gradBot: '#3d2c28',
        patchWarm: 'rgba(196, 84, 38, 0.2)',
        patchCool: 'rgba(26, 18, 18, 0.34)',
        plazaCore: 'rgba(92, 74, 68, 0.88)',
        plazaMid: 'rgba(72, 56, 52, 0.56)',
        trail: 'rgba(116, 72, 54, 0.45)',
        specks: ['#ff7b36', '#ffba4d', '#ff5224', '#ffd078'],
      },
      moat: {
        shallow: 0xff922b,
        deep: 0xb8240c,
        foam: 0xffe478,
        emissiveGlow: 0.68,
      },
      propStyle: 'volcano_spire',
      treeTrunk: 0x2c2224,
      treeCrownHsl: [0.05, 0.45, 0.24],
      rockColor: 0x42383a,
      grassColor: 0xb85228,
      grassHsl: [0.05, 0.68, 0.42],
      weather: 'ash',
      weatherColor: 0xff8a3c,
      torchColor: 0xff5a1f,
      torchFlame: 0xff7b29,
    },
  },
  {
    id: 4,
    key: 'moonveil',
    name: 'Kerajaan Bulan',
    englishName: 'Moonlit Kingdom',
    badge: 'Musim 4',
    art: 'season_4_moonlit',
    subtitle: 'Hutan malam bercahaya perak, jamur bioluminesensi, reruntuhan kuno, dan kubah suci bulan.',
    castleStyle: 'moonveil_sanctuary',
    musicTheme: 'moonveil',
    middleBossMusic: 'middle_boss',
    majorBossMusic: 'major_boss',
    ambience: 'nightforest',
    baseHpMult: 1.36,
    baseSpeedMult: 1.12,
    baseGoldBonus: 45,
    enemyLadder: [
      'lunar_sprite',         // Lv 31
      'moss_sentinel',        // Lv 32
      'glow_shroom',          // Lv 33
      'moon_stalker',         // Lv 34
      'boss_lunar_stag',      // Lv 35 (Middle Boss)
      'night_weaver',         // Lv 36
      'owl_phantom',          // Lv 37
      'astral_mage',          // Lv 38
      'eclipse_drake',        // Lv 39
      'boss_eclipse_empress', // Lv 40 (Major Boss)
    ],
    env: {
      skyBg: 0x1c284a,
      fogColor: 0x263861,
      fogDensity: 0.004,
      skyTop: 0x0f1833,
      skyHorizon: 0x4f6ca8,
      skyGround: 0x1b2d3b,
      sunColor: 0xd9ecff,
      sunIntensity: 2.25,
      hemiSky: 0x8eb8ff,
      hemiGround: 0x233d45,
      hemiIntensity: 0.72,
      rimColor: 0x78f0e8,
      rimIntensity: 0.78,
      envIntensity: 0.6,
      terrainPalette: {
        gradTop: '#1e3b45',
        gradMid: '#264c54',
        gradBot: '#1f3e48',
        patchWarm: 'rgba(84, 198, 186, 0.18)',
        patchCool: 'rgba(20, 34, 58, 0.34)',
        plazaCore: 'rgba(116, 134, 158, 0.84)',
        plazaMid: 'rgba(86, 108, 134, 0.52)',
        trail: 'rgba(112, 138, 166, 0.42)',
        specks: ['#78f5e8', '#c98cff', '#ffe89c', '#82c8ff'],
      },
      moat: {
        shallow: 0x62d9e8,
        deep: 0x1e2c5c,
        foam: 0xc2f6ff,
        emissiveGlow: 0.22,
      },
      propStyle: 'moon_shroom',
      treeTrunk: 0x3b3556,
      treeCrownHsl: [0.52, 0.58, 0.42],
      rockColor: 0x4c5870,
      grassColor: 0x42b8a8,
      grassHsl: [0.48, 0.52, 0.42],
      weather: 'fireflies',
      weatherColor: 0x7ef6e8,
      torchColor: 0x68f0e4,
      torchFlame: 0x9cf7ff,
    },
  },
  {
    id: 5,
    key: 'shadowclaw',
    name: 'Kerajaan Bayangan',
    englishName: 'Shadow Kingdom',
    badge: 'Musim 5',
    art: 'season_5_shadow',
    subtitle: 'Benteng kuno berkabut ungu gelap, kristal hampa, dan legiun bayangan terdalam.',
    castleStyle: 'shadowclaw_keep',
    musicTheme: 'shadowclaw',
    middleBossMusic: 'middle_boss',
    majorBossMusic: 'major_boss',
    ambience: 'fortress',
    baseHpMult: 1.48,
    baseSpeedMult: 1.16,
    baseGoldBonus: 60,
    enemyLadder: [
      'void_gremlin',          // Lv 41
      'dread_knight',          // Lv 42
      'shadow_bat',            // Lv 43
      'curse_archer',          // Lv 44
      'boss_shadow_reaper',    // Lv 45 (Middle Boss)
      'abyss_hound',           // Lv 46
      'gloom_arachnid',        // Lv 47
      'void_warlock',          // Lv 48
      'abyssal_wyvern',        // Lv 49
      'boss_shadow_sovereign', // Lv 50 (Major Boss)
    ],
    env: {
      skyBg: 0x1f162b,
      fogColor: 0x2c1f3d,
      fogDensity: 0.0042,
      skyTop: 0x110b1c,
      skyHorizon: 0x6b325c,
      skyGround: 0x1c1626,
      sunColor: 0xf5d4ff,
      sunIntensity: 2.3,
      hemiSky: 0xb68eff,
      hemiGround: 0x281c36,
      hemiIntensity: 0.68,
      rimColor: 0xff5ca2,
      rimIntensity: 0.82,
      envIntensity: 0.58,
      terrainPalette: {
        gradTop: '#2a2236',
        gradMid: '#372b47',
        gradBot: '#2d233a',
        patchWarm: 'rgba(156, 76, 178, 0.18)',
        patchCool: 'rgba(18, 12, 26, 0.38)',
        plazaCore: 'rgba(104, 92, 122, 0.86)',
        plazaMid: 'rgba(78, 68, 96, 0.54)',
        trail: 'rgba(108, 92, 130, 0.45)',
        specks: ['#d882ff', '#ff64a6', '#ffd46b', '#88a8ff'],
      },
      moat: {
        shallow: 0x9b4de0,
        deep: 0x241042,
        foam: 0xe6b8ff,
        emissiveGlow: 0.34,
      },
      propStyle: 'shadow_monolith',
      treeTrunk: 0x241d2e,
      treeCrownHsl: [0.78, 0.42, 0.28],
      rockColor: 0x453b54,
      grassColor: 0x7b4ca8,
      grassHsl: [0.76, 0.4, 0.38],
      weather: 'wisps',
      weatherColor: 0xd482ff,
      torchColor: 0xe64cff,
      torchFlame: 0xff70d8,
    },
  },
];

export const TOTAL_SEASONS = SEASONS.length;

export function getSeasonConfig(seasonId) {
  const idx = Math.max(1, Math.min(TOTAL_SEASONS, Math.floor(Number(seasonId) || 1))) - 1;
  return SEASONS[idx];
}
