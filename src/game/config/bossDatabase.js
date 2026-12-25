// Modular Seasonal Boss Database: 10 Truly Unique Boss Identities & Bespoke SVG Portraits
// Zero recolored clone icons: every Middle Boss (Lv 5/15/25/35/45) and Major Boss (Lv 10/20/30/40/50)
// has its own distinct facial silhouette, emblem theme, HP bar palette, and combat identity.

export const BOSS_DATABASE = {
  treant: {
    id: 'boss_ancient_treant',
    bossKind: 'treant',
    seasonId: 1,
    category: 'middle',
    name: 'Penjaga Treant Purba',
    titleTag: 'BOS RIMBA',
    borderColor: '#5db852',
    badgeBg: '#203b1e',
    barGradient: 'linear-gradient(90deg, #357a34 0%, #7cd957 100%)',
    accentHex: '#7ef26d',
    mechanicHint: 'Memanggil pasukan Goblin & menghentak akar bumi.',
  },
  verdant_dragon: {
    id: 'boss_verdant_dragon',
    bossKind: 'verdant_dragon',
    seasonId: 1,
    category: 'major',
    name: 'Naga Zamrud Purba',
    titleTag: 'BOS UTAMA RIMBA',
    borderColor: '#72f078',
    badgeBg: '#133824',
    barGradient: 'linear-gradient(90deg, #1b7340 0%, #6ef278 100%)',
    accentHex: '#8cff7a',
    mechanicHint: 'Menyembur spora zamrud & memanggil Wyvern Rimba.',
  },
  frost_colossus: {
    id: 'boss_frost_colossus',
    bossKind: 'frost_colossus',
    seasonId: 2,
    category: 'middle',
    name: 'Raksasa Glasier',
    titleTag: 'BOS BEKU',
    borderColor: '#66d6ff',
    badgeBg: '#15344d',
    barGradient: 'linear-gradient(90deg, #2779b0 0%, #7ef2ff 100%)',
    accentHex: '#9ef6ff',
    mechanicHint: 'Perisai gletser tebal & memanggil Serigala Salju.',
  },
  ice_queen: {
    id: 'boss_ice_queen',
    bossKind: 'ice_queen',
    seasonId: 2,
    category: 'major',
    name: 'Ratu Es Abadi',
    titleTag: 'BOS UTAMA BEKU',
    borderColor: '#aef6ff',
    badgeBg: '#132d52',
    barGradient: 'linear-gradient(90deg, #265ea8 0%, #9ef8ff 100%)',
    accentHex: '#c4fcff',
    mechanicHint: 'Melayang di udara menghujani tombak es kristal.',
  },
  magma_behemoth: {
    id: 'boss_magma_behemoth',
    bossKind: 'magma_behemoth',
    seasonId: 3,
    category: 'middle',
    name: 'Behemoth Magma',
    titleTag: 'BOS VULKANIK',
    borderColor: '#ff7b29',
    badgeBg: '#421912',
    barGradient: 'linear-gradient(90deg, #b83214 0%, #ff992b 100%)',
    accentHex: '#ffa842',
    mechanicHint: 'Zirah basalt membara & memanggil Imp Abu.',
  },
  inferno_dragon: {
    id: 'boss_inferno_dragon',
    bossKind: 'inferno_dragon',
    seasonId: 3,
    category: 'major',
    name: 'Naga Neraka Vulkanik',
    titleTag: 'BOS UTAMA VULKANIK',
    borderColor: '#ff9438',
    badgeBg: '#361114',
    barGradient: 'linear-gradient(90deg, #991818 0%, #ff731c 60%, #ffd24c 100%)',
    accentHex: '#ffbe4a',
    mechanicHint: 'Semburan bara neraka 3 fase & kawanan Wyvern Api.',
  },
  lunar_stag: {
    id: 'boss_lunar_stag',
    bossKind: 'lunar_stag',
    seasonId: 4,
    category: 'middle',
    name: 'Rusa Bulan Purba',
    titleTag: 'BOS BULAN',
    borderColor: '#78f2e8',
    badgeBg: '#172c4a',
    barGradient: 'linear-gradient(90deg, #255b82 0%, #7ef7e8 100%)',
    accentHex: '#9cfaf0',
    mechanicHint: 'Laju cepat & memanggil roh Peri Bulan.',
  },
  eclipse_empress: {
    id: 'boss_eclipse_empress',
    bossKind: 'eclipse_empress',
    seasonId: 4,
    category: 'major',
    name: 'Permaisuri Gerhana',
    titleTag: 'BOS UTAMA BULAN',
    borderColor: '#c496ff',
    badgeBg: '#1b1d47',
    barGradient: 'linear-gradient(90deg, #3b3596 0%, #7ef6e8 100%)',
    accentHex: '#d4b8ff',
    mechanicHint: 'Mantra gerhana jarak jauh & kawanan Hantu Burung Hantu.',
  },
  shadow_reaper: {
    id: 'boss_shadow_reaper',
    bossKind: 'shadow_reaper',
    seasonId: 5,
    category: 'middle',
    name: 'Pencabut Bayangan',
    titleTag: 'BOS BAYANGAN',
    borderColor: '#ff52a8',
    badgeBg: '#2b133d',
    barGradient: 'linear-gradient(90deg, #6d1f8a 0%, #ff5ca2 100%)',
    accentHex: '#ff7ec0',
    mechanicHint: 'Sabit bayangan mematikan & gerombolan Gremlin Hampa.',
  },
  shadow_sovereign: {
    id: 'boss_shadow_sovereign',
    bossKind: 'shadow_sovereign',
    seasonId: 5,
    category: 'major',
    name: 'Penguasa Naga Bayangan',
    titleTag: 'BOS UTAMA AKHIR',
    borderColor: '#f5c65b',
    badgeBg: '#240f36',
    barGradient: 'linear-gradient(90deg, #5c168f 0%, #d9388a 60%, #ffbe4a 100%)',
    accentHex: '#ff8cd8',
    mechanicHint: 'Raja terakhir 3 fase dengan badai hampa & Wyvern Jurang.',
  },
};

export function normalizeBossKey(idOrKind) {
  if (!idOrKind) return 'treant';
  const clean = String(idOrKind).replace(/^boss_/, '').replace(/^ancient_/, '');
  if (BOSS_DATABASE[clean]) return clean;
  if (clean.includes('treant')) return 'treant';
  if (clean.includes('verdant')) return 'verdant_dragon';
  if (clean.includes('colossus')) return 'frost_colossus';
  if (clean.includes('queen')) return 'ice_queen';
  if (clean.includes('behemoth')) return 'magma_behemoth';
  if (clean.includes('inferno')) return 'inferno_dragon';
  if (clean.includes('stag')) return 'lunar_stag';
  if (clean.includes('empress')) return 'eclipse_empress';
  if (clean.includes('reaper')) return 'shadow_reaper';
  if (clean.includes('sovereign')) return 'shadow_sovereign';
  return 'treant';
}

export function getBossMeta(idOrKind) {
  return BOSS_DATABASE[normalizeBossKey(idOrKind)] || BOSS_DATABASE.treant;
}

// 10 Distinct Bespoke SVG Boss Portraits (completely different head shapes, horns, crowns, eyes & motifs!)
export function getBossPortraitSvg(idOrKind, size = 32) {
  const key = normalizeBossKey(idOrKind);
  const w = size;
  const h = size;

  switch (key) {
    case 'treant':
      // Ancient Treant: Gnarled tree-bark crown, leafy canopy tufts, mossy beard & glowing emerald eyes
      return `<svg viewBox="0 0 36 36" width="${w}" height="${h}" fill="none">
        <path d="M8 12L4 5L11 9L14 3L18 8L22 3L25 9L32 5L28 12Z" fill="#3c8a3b" stroke="#1b3d1a" stroke-width="1.3" stroke-linejoin="round"/>
        <path d="M9 12H27L29 22L24 31L18 33L12 31L7 22Z" fill="#6b4426" stroke="#2c1a0d" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M12 13V28M24 13V28M18 11V17" stroke="#452915" stroke-width="1.3" stroke-linecap="round"/>
        <path d="M10 18L15 19.5L11.5 21.5Z" fill="#7dff6b"/>
        <path d="M26 18L21 19.5L24.5 21.5Z" fill="#7dff6b"/>
        <path d="M13 26Q18 23.5 23 26L21 31L18 29L15 31Z" fill="#4aa644"/>
      </svg>`;

    case 'verdant_dragon':
      // Verdant Dragon: Swept emerald horns, leafy cheek frills, snout ridge, golden eyes & fangs
      return `<svg viewBox="0 0 36 36" width="${w}" height="${h}" fill="none">
        <path d="M10 10L4 3L13 8M26 10L32 3L23 8" fill="#d9c06c" stroke="#42320e" stroke-width="1.3" stroke-linejoin="round"/>
        <path d="M4 17L10 13L11 23Z M32 17L26 13L25 23Z" fill="#46b554" stroke="#143b1d" stroke-width="1.2"/>
        <path d="M10 9L18 6L26 9L28 19L23 29L18 32L13 29L8 19Z" fill="#1d663b" stroke="#7ef27c" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M15 9L18 14L21 9" stroke="#7ef27c" stroke-width="1.4"/>
        <polygon points="11,17 16,19 12,21" fill="#ffe66b"/>
        <polygon points="25,17 20,19 24,21" fill="#ffe66b"/>
        <path d="M13 26L15 29L17 26L19 26L21 29L23 26" stroke="#f6f2d8" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`;

    case 'frost_colossus':
      // Frost Colossus: Blocky monolithic jagged ice crystals, glowing cyan horizontal visor slit
      return `<svg viewBox="0 0 36 36" width="${w}" height="${h}" fill="none">
        <polygon points="11,12 14,3 18,9 22,3 25,12" fill="#b8f7ff" stroke="#245c85" stroke-width="1.3" stroke-linejoin="round"/>
        <polygon points="7,11 18,8 29,11 31,24 24,32 12,32 5,24" fill="#428fc4" stroke="#b8f7ff" stroke-width="1.6" stroke-linejoin="round"/>
        <polygon points="10,12 18,10 26,12 24,29 12,29" fill="#296494"/>
        <path d="M10 18.5H26L23 21.5H13Z" fill="#9efaff"/>
        <path d="M13 26H23M16 24V28M20 24V28" stroke="#9efaff" stroke-width="1.3"/>
      </svg>`;

    case 'ice_queen':
      // Glacial Ice Queen: Tall crystalline icicle tiara, slender face & frosted icy veil
      return `<svg viewBox="0 0 36 36" width="${w}" height="${h}" fill="none">
        <path d="M7 18L5 31L13 33H23L31 31L29 18Z" fill="#23578a" stroke="#8ef2ff" stroke-width="1.3"/>
        <polygon points="9,14 11,6 15,12 18,2 21,12 25,6 27,14" fill="#c7fcff" stroke="#286699" stroke-width="1.3" stroke-linejoin="round"/>
        <path d="M11 14H25L24 25L18 31L12 25Z" fill="#e6f7ff" stroke="#5cc4f0" stroke-width="1.4" stroke-linejoin="round"/>
        <circle cx="14.5" cy="20" r="2.1" fill="#2494e8"/><circle cx="14.5" cy="20" r="0.8" fill="#ffffff"/>
        <circle cx="21.5" cy="20" r="2.1" fill="#2494e8"/><circle cx="21.5" cy="20" r="0.8" fill="#ffffff"/>
        <path d="M15.5 25.5Q18 27 20.5 25.5" stroke="#4ea6db" stroke-width="1.4" stroke-linecap="round"/>
      </svg>`;

    case 'magma_behemoth':
      // Magma Behemoth: Heavy curved volcanic bull horns, cracked obsidian skull & glowing orange lava seams
      return `<svg viewBox="0 0 36 36" width="${w}" height="${h}" fill="none">
        <path d="M9 13C4 11 3 5 8 4C7 8 10 9 12 10Z" fill="#ff7d29" stroke="#2e130e" stroke-width="1.3"/>
        <path d="M27 13C32 11 33 5 28 4C29 8 26 9 24 10Z" fill="#ff7d29" stroke="#2e130e" stroke-width="1.3"/>
        <polygon points="8,11 18,7 28,11 30,23 25,31 11,31 6,23" fill="#2e1f20" stroke="#ff7324" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M18 8L16 15L20 15L18 22" stroke="#ff9429" stroke-width="1.6" stroke-linecap="round"/>
        <polygon points="10,17 16,19.5 11,21" fill="#ffcf42"/>
        <polygon points="26,17 20,19.5 25,21" fill="#ffcf42"/>
        <path d="M12 26H24L22 29H14Z" fill="#ff641c"/>
      </svg>`;

    case 'inferno_dragon':
      // Inferno Dragon: Swept black-obsidian quad horns, fierce blazing ember crest & fiery maw
      return `<svg viewBox="0 0 36 36" width="${w}" height="${h}" fill="none">
        <path d="M10 11L3 2L14 7M26 11L33 2L22 7" fill="#3a191a" stroke="#ff8224" stroke-width="1.4" stroke-linejoin="round"/>
        <path d="M15 7L18 2L21 7" fill="#ffaa2b"/>
        <path d="M8 12L18 7L28 12L31 20L24 31L18 33L12 31L5 20Z" fill="#241316" stroke="#ff661c" stroke-width="1.6" stroke-linejoin="round"/>
        <polygon points="10,16 16.5,19 11.5,21.5" fill="#ff4e1c"/>
        <polygon points="26,16 19.5,19 24.5,21.5" fill="#ff4e1c"/>
        <circle cx="13.2" cy="18.8" r="1.2" fill="#fff29c"/>
        <circle cx="22.8" cy="18.8" r="1.2" fill="#fff29c"/>
        <path d="M12 25L15 29L18 25L21 29L24 25" fill="#ffaa2b" stroke="#fff09c" stroke-width="1.2" stroke-linejoin="round"/>
      </svg>`;

    case 'lunar_stag':
      // Lunar Stag: Tall branching glowing cyan antlers, noble white-blue face & crescent forehead gem
      return `<svg viewBox="0 0 36 36" width="${w}" height="${h}" fill="none">
        <path d="M13 12L8 4M10 7L5 8M11 9L13 4" stroke="#7ef6e8" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M23 12L28 4M26 7L31 8M25 9L23 4" stroke="#7ef6e8" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M11 12H25L27 21L21 32H15L9 21Z" fill="#2b456e" stroke="#9cfaf0" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M15.5 14A3 3 0 1 0 20.5 14A2.2 2.2 0 1 1 15.5 14Z" fill="#ffe89c"/>
        <circle cx="13.5" cy="21" r="2.1" fill="#7ef6e8"/>
        <circle cx="22.5" cy="21" r="2.1" fill="#7ef6e8"/>
        <path d="M16 28L18 30L20 28" stroke="#9cfaf0" stroke-width="1.5" stroke-linecap="round"/>
      </svg>`;

    case 'eclipse_empress':
      // Eclipse Empress: Radiant solar-eclipse ring halo behind a serene veiled dark crown
      return `<svg viewBox="0 0 36 36" width="${w}" height="${h}" fill="none">
        <circle cx="18" cy="12" r="9" fill="#111633" stroke="#9ef7ff" stroke-width="1.8"/>
        <circle cx="18" cy="12" r="6" fill="#0d1129" stroke="#ffe484" stroke-width="1.2"/>
        <path d="M10 15L18 11L26 15L27 26L18 33L9 26Z" fill="#1e2a59" stroke="#c496ff" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M12 20L16 21.5L12.5 23Z" fill="#9ef7ff"/>
        <path d="M24 20L20 21.5L23.5 23Z" fill="#9ef7ff"/>
        <polygon points="18,14 20,17 18,20 16,17" fill="#ffe89c"/>
      </svg>`;

    case 'shadow_reaper':
      // Shadow Reaper: Pointed void hood cowl, dark face void & glowing twin magenta eyes + grin
      return `<svg viewBox="0 0 36 36" width="${w}" height="${h}" fill="none">
        <path d="M18 3L30 14L31 30L18 33L5 30L6 14Z" fill="#2a1542" stroke="#d47dff" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M11 15L18 9L25 15L24 27L18 30L12 27Z" fill="#0d0714"/>
        <polygon points="12.5,18 17,20 13.5,21.5" fill="#ff4fa0"/>
        <polygon points="23.5,18 19,20 22.5,21.5" fill="#ff4fa0"/>
        <path d="M13 25L15.5 27L18 25L20.5 27L23 25" stroke="#e68aff" stroke-width="1.4" stroke-linecap="round"/>
      </svg>`;

    case 'shadow_sovereign':
    default:
      // Shadow Sovereign: Crowned abyssal dragon king with gold-violet spikes & neon magenta eyes
      return `<svg viewBox="0 0 36 36" width="${w}" height="${h}" fill="none">
        <path d="M8 10L11 3L15 8L18 2L21 8L25 3L28 10Z" fill="#f5c65b" stroke="#3b194d" stroke-width="1.2" stroke-linejoin="round"/>
        <path d="M8 11L3 7L6 19L12 31L18 34L24 31L30 19L33 7L28 11Z" fill="#211033" stroke="#ff5ca2" stroke-width="1.6" stroke-linejoin="round"/>
        <polygon points="11,17 16.5,19.5 12,22" fill="#ff4ca8"/>
        <polygon points="25,17 19.5,19.5 24,22" fill="#ff4ca8"/>
        <polygon points="18,12 20,16 18,19 16,16" fill="#d882ff"/>
        <path d="M13 26L15.5 29L18 26.5L20.5 29L23 26" stroke="#ffd875" stroke-width="1.5" stroke-linecap="round"/>
      </svg>`;
  }
}
