// Dedicated Simple, Purpose-Crafted Skill Icon Registry (Stage 10)
// Clean bold foreground silhouette, consistent 200x140 framing, instant readability at small sizes.
// Every single skill icon visually depicts its exact gameplay effect (ZERO generic unrelated icons!).

const iconCache = new Map();

function wrapIcon(bgDefs, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 140" width="200" height="140">
    <defs>
      ${bgDefs}
      <radialGradient id="vg" cx="50%" cy="46%" r="70%">
        <stop offset="56%" stop-color="#000" stop-opacity="0"/>
        <stop offset="100%" stop-color="#080605" stop-opacity="0.52"/>
      </radialGradient>
    </defs>
    ${body}
    <rect width="200" height="140" fill="url(#vg)"/>
  </svg>`;
}

export const STAGE10_SKILL_ICONS = {
  // ARCHER CHARACTER-SPECIFIC: Fish Arrow (leaping stylized fish with arrow fletching & motion streaks!)
  skill_fish_arrow: () => wrapIcon(
    `<radialGradient id="bg" cx="50%" cy="48%" r="72%"><stop offset="0%" stop-color="#1e6a87"/><stop offset="100%" stop-color="#0d2536"/></radialGradient>
     <linearGradient id="fish" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#7ef2ff"/><stop offset="55%" stop-color="#38a6d6"/><stop offset="100%" stop-color="#ff9d42"/></linearGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <!-- Swift air streak lines -->
     <path d="M16 54H58M12 72H48M18 90H62" stroke="#9ef6ff" stroke-width="3.5" stroke-linecap="round" opacity="0.65"/>
     <!-- Arrow shaft & golden feather fletching through tail -->
     <line x1="26" y1="72" x2="64" y2="72" stroke="#f5d27a" stroke-width="5" stroke-linecap="round"/>
     <polygon points="34,72 20,58 46,66" fill="#ffe680"/><polygon points="34,72 20,86 46,78" fill="#ffe680"/>
     <!-- Forked fish tail fin -->
     <polygon points="56,72 38,44 76,62 76,82 38,100" fill="#ff9638" stroke="#fff4cc" stroke-width="2.5" stroke-linejoin="round"/>
     <!-- Plump streamlined flying fish body -->
     <path d="M64 72C76 38 142 36 176 72C142 108 76 106 64 72Z" fill="url(#fish)" stroke="#ffffff" stroke-width="3"/>
     <!-- Dorsal & pectoral fins -->
     <path d="M98 44L122 24L130 46Z" fill="#ffae42" stroke="#fff3c4" stroke-width="2"/>
     <path d="M104 82L122 108L130 84Z" fill="#ffae42" stroke="#fff3c4" stroke-width="2"/>
     <!-- Gill curve, scales & bright fish eye -->
     <path d="M138 54Q130 72 138 90" fill="none" stroke="#d9fbff" stroke-width="3" stroke-linecap="round"/>
     <circle cx="152" cy="66" r="7" fill="#ffffff"/><circle cx="154" cy="66" r="4" fill="#101a26"/><circle cx="155" cy="64" r="1.6" fill="#fff"/>`
  ),

  // KNIGHT CHARACTER-SPECIFIC: Heavy Cleave (broad greatsword sweeping heavy downward arc)
  skill_heavy_cleave: () => wrapIcon(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#6e3622"/><stop offset="100%" stop-color="#1e100d"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <path d="M36 96C66 24 134 20 166 96" fill="none" stroke="#ff9d3b" stroke-width="14" stroke-linecap="round" opacity="0.45"/>
     <path d="M36 96C66 24 134 20 166 96" fill="none" stroke="#fff0b3" stroke-width="5" stroke-linecap="round"/>
     <g transform="rotate(34 100 74)">
       <polygon points="90,14 110,14 114,88 86,88" fill="#dfe8f5" stroke="#475466" stroke-width="2.5"/>
       <line x1="100" y1="22" x2="100" y2="82" stroke="#ffffff" stroke-width="3"/>
       <rect x="74" y="86" width="52" height="10" rx="4" fill="#f0be4a" stroke="#6b440c" stroke-width="2"/>
       <rect x="94" y="96" width="12" height="24" rx="3" fill="#6b3d1e"/>
     </g>`
  ),

  // KNIGHT CHARACTER-SPECIFIC: Whirling Sword (crystal-clear curved spin arrows around bright blade!)
  skill_whirlwind: () => wrapIcon(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#6e381e"/><stop offset="100%" stop-color="#1f120d"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <path d="M40 76A60 36 0 1 1 158 64" fill="none" stroke="#ffe478" stroke-width="8" stroke-linecap="round"/>
     <polygon points="164,74 146,56 170,50" fill="#ffe478"/>
     <path d="M160 66A60 36 0 1 1 42 78" fill="none" stroke="#ff8f33" stroke-width="6" stroke-linecap="round"/>
     <polygon points="36,68 54,84 30,90" fill="#ff8f33"/>
     <polygon points="100,16 110,72 100,98 90,72" fill="#eef6ff" stroke="#4a586b" stroke-width="2.5"/>
     <rect x="82" y="94" width="36" height="8" rx="3" fill="#f0be4a"/>
     <rect x="96" y="102" width="8" height="18" rx="2" fill="#6b3d1e"/>`
  ),

  // MAGE CHARACTER-SPECIFIC: Arcane Orb (glowing homing magic orb + orbiting sparkles + tracking trail)
  skill_arcane_orb: () => wrapIcon(
    `<radialGradient id="bg" cx="55%" cy="48%" r="72%"><stop offset="0%" stop-color="#3c2678"/><stop offset="100%" stop-color="#120d26"/></radialGradient>
     <radialGradient id="orb" cx="40%" cy="35%" r="60%"><stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="#7ef6ff"/><stop offset="100%" stop-color="#9e4dff"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <path d="M22 108C52 106 78 88 108 66" fill="none" stroke="#b978ff" stroke-width="14" stroke-linecap="round" opacity="0.35"/>
     <path d="M22 108C52 106 78 88 108 66" fill="none" stroke="#8ef6ff" stroke-width="5" stroke-linecap="round"/>
     <ellipse cx="122" cy="62" rx="46" ry="18" fill="none" stroke="#7ef6ff" stroke-width="3" transform="rotate(-24 122 62)"/>
     <circle cx="122" cy="62" r="28" fill="url(#orb)" stroke="#ffffff" stroke-width="2.5"/>
     <circle cx="158" cy="36" r="6" fill="#ffe678"/><circle cx="84" cy="40" r="5" fill="#7ef6ff"/>`
  ),

  // CANNON CHARACTER-SPECIFIC: Ricochet Cannonball (heavy cannonball bouncing between two impact points!)
  skill_ricochet_cannon: () => wrapIcon(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#5c3926"/><stop offset="100%" stop-color="#1b1210"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <path d="M26 98Q64 26 98 98Q132 32 164 62" fill="none" stroke="#ffb84c" stroke-width="6" stroke-dasharray="10 6" stroke-linecap="round"/>
     <ellipse cx="98" cy="104" rx="22" ry="7" fill="#ff7d29" opacity="0.72"/>
     <circle cx="42" cy="76" r="14" fill="#323742" stroke="#8a96a8" stroke-width="2.5" opacity="0.65"/>
     <circle cx="154" cy="58" r="22" fill="#2c313d" stroke="#f0be4a" stroke-width="4"/>
     <circle cx="146" cy="50" r="5" fill="#7a889c"/>
     <polygon points="172,38 184,42 174,52" fill="#ffe478"/>`
  ),

  // CANNON CHARACTER-SPECIFIC: Heavy Siege Shell (reinforced spiked siege bomb + huge shock blast)
  skill_heavy_shell: () => wrapIcon(
    `<radialGradient id="bg" cx="50%" cy="52%" r="72%"><stop offset="0%" stop-color="#78301a"/><stop offset="100%" stop-color="#1f0f0d"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <circle cx="100" cy="76" r="54" fill="#ff6a24" opacity="0.22"/>
     <circle cx="100" cy="78" r="38" fill="#292d38" stroke="#f0be4a" stroke-width="5"/>
     <rect x="64" y="72" width="72" height="12" rx="4" fill="#e6b042"/>
     <rect x="90" y="30" width="20" height="14" rx="4" fill="#464d5c" stroke="#f0be4a" stroke-width="2.5"/>
     <polygon points="100,10 107,26 122,22 110,32 100,34 90,32 78,22 93,26" fill="#ffe66b"/>`
  ),

  // UNIVERSAL: Poison Coating (dripping emerald venom flask & coated blade tip)
  skill_poison_coating: () => wrapIcon(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#29662d"/><stop offset="100%" stop-color="#0f2112"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <path d="M88 24H112V46L138 92C142 104 134 118 120 118H80C66 118 58 104 62 92L88 46Z" fill="#2a362c" stroke="#a6ff70" stroke-width="4" stroke-linejoin="round"/>
     <path d="M70 86H130L135 96C138 104 131 114 120 114H80C69 114 62 104 65 96Z" fill="#5ce639"/>
     <circle cx="92" cy="98" r="5" fill="#d4ff9c"/><circle cx="110" cy="102" r="4" fill="#d4ff9c"/>
     <path d="M148 50C156 64 156 76 148 76C140 76 140 64 148 50Z" fill="#7dff4a"/>`
  ),

  // UNIVERSAL: Emergency Barrier (golden dome shield guarding the castle)
  skill_emergency_barrier: () => wrapIcon(
    `<radialGradient id="bg" cx="50%" cy="54%" r="72%"><stop offset="0%" stop-color="#295c78"/><stop offset="100%" stop-color="#0f1e2e"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <path d="M36 114A64 64 0 0 1 164 114Z" fill="#63dcff" opacity="0.24" stroke="#9ef6ff" stroke-width="5"/>
     <path d="M72 114V76H84V86H94V72L100 62L106 72V86H116V76H128V114Z" fill="#f0c85b" stroke="#241c14" stroke-width="2.5"/>
     <path d="M48 114A52 52 0 0 1 152 114" fill="none" stroke="#ffe680" stroke-width="2.5" stroke-dasharray="8 6"/>`
  ),

  // FOREST SEASONAL: Thorn Arrow (emerald vine-wrapped barbed arrow)
  skill_thorn_arrow: () => wrapIcon(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#2b6b38"/><stop offset="100%" stop-color="#102416"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <line x1="26" y1="108" x2="156" y2="34" stroke="#80e85c" stroke-width="7" stroke-linecap="round"/>
     <polygon points="176,22 140,28 156,48" fill="#c9ff8a" stroke="#2b6b33" stroke-width="2"/>
     <polygon points="64,86 58,64 78,76" fill="#a6ff6b"/><polygon points="104,64 122,74 102,82" fill="#a6ff6b"/>
     <polygon points="122,52 116,32 134,44" fill="#a6ff6b"/>`
  ),

  // FOREST SEASONAL: Wild Regeneration (glowing leaf sprout + emerald healing cross)
  skill_wild_regen: () => wrapIcon(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#256b48"/><stop offset="100%" stop-color="#0e241a"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <path d="M100 118V62" stroke="#5ce888" stroke-width="7" stroke-linecap="round"/>
     <path d="M100 76C64 72 52 44 64 30C88 32 100 50 100 76Z" fill="#6bf296" stroke="#e2ffec" stroke-width="2.5"/>
     <path d="M100 66C136 62 148 34 136 20C112 22 100 40 100 66Z" fill="#46d475" stroke="#e2ffec" stroke-width="2.5"/>
     <rect x="138" y="84" width="12" height="32" rx="3" fill="#ffe678"/><rect x="128" y="94" width="32" height="12" rx="3" fill="#ffe678"/>`
  ),

  // SNOW SEASONAL: Frostbite (cracked ice fang crystal with biting chill aura)
  skill_frostbite: () => wrapIcon(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#1e648c"/><stop offset="100%" stop-color="#0c1f33"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <polygon points="56,28 74,72 90,34 100,82 110,34 126,72 144,28 134,112 100,124 66,112" fill="#8ef6ff" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round"/>
     <polygon points="74,98 100,68 126,98 100,114" fill="#2a8fc4"/>`
  ),

  // SNOW SEASONAL: Frozen Armor (crystalline ice shield plate)
  skill_frozen_armor: () => wrapIcon(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#225f8a"/><stop offset="100%" stop-color="#0d1d30"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <polygon points="100,16 146,38 140,94 100,124 60,94 54,38" fill="#6fd6fa" stroke="#ffffff" stroke-width="4" stroke-linejoin="round"/>
     <polygon points="100,34 126,48 122,84 100,104 78,84 74,48" fill="#bdf8ff" opacity="0.65"/>
     <line x1="100" y1="34" x2="100" y2="104" stroke="#ffffff" stroke-width="3"/>`
  ),

  // LAVA SEASONAL: Inferno (blazing vortex flame pillar)
  skill_inferno: () => wrapIcon(
    `<radialGradient id="bg" cx="50%" cy="55%" r="72%"><stop offset="0%" stop-color="#962b14"/><stop offset="100%" stop-color="#240b09"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <ellipse cx="100" cy="112" rx="68" ry="16" fill="none" stroke="#ff7d29" stroke-width="5"/>
     <path d="M100 14C138 48 150 80 134 108C122 122 78 122 66 108C50 80 62 48 100 14Z" fill="#ff571a"/>
     <path d="M100 38C122 62 128 84 116 104C108 114 92 114 84 104C72 84 78 62 100 38Z" fill="#ffc942"/>
     <circle cx="100" cy="90" r="14" fill="#fff7cc"/>`
  ),

  // LAVA SEASONAL: Molten Core (cracked basalt core glowing with lava veins)
  skill_molten_core: () => wrapIcon(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#802a16"/><stop offset="100%" stop-color="#1d0c0b"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <circle cx="100" cy="70" r="44" fill="#2d1e1f" stroke="#ff7a24" stroke-width="5"/>
     <polyline points="72,44 96,66 84,96" fill="none" stroke="#ffae33" stroke-width="5" stroke-linecap="round"/>
     <polyline points="128,46 104,70 124,96" fill="none" stroke="#ff661c" stroke-width="5" stroke-linecap="round"/>
     <circle cx="100" cy="70" r="14" fill="#ffe66b"/>`
  ),

  // MOONLIT SEASONAL: Starfall Pulse
  skill_starfall_pulse: () => wrapIcon(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#1d3c73"/><stop offset="100%" stop-color="#0b132b"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <polygon points="100,18 112,56 152,70 112,84 100,122 88,84 48,70 88,56" fill="#9ef8ff" stroke="#ffffff" stroke-width="2.5"/>
     <circle cx="100" cy="70" r="46" fill="none" stroke="#7ef6e8" stroke-width="3" stroke-dasharray="10 8"/>`
  ),

  // SHADOW SEASONAL: Umbral Mark
  skill_umbral_mark: () => wrapIcon(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#4e1d70"/><stop offset="100%" stop-color="#130820"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <path d="M40 70Q100 22 160 70Q100 118 40 70Z" fill="#240f3b" stroke="#e07dff" stroke-width="4.5"/>
     <circle cx="100" cy="70" r="18" fill="#ff4fa0"/><ellipse cx="100" cy="70" rx="5" ry="14" fill="#14071f"/>`
  ),

  // SYNERGY RESULT ICONS (Visual Outcome Badges for [Skill A] + [Skill B] = [Result]!)
  syn_fish_barrage: () => wrapIcon(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#1c6e8c"/><stop offset="100%" stop-color="#0c2436"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <g stroke="#fff" stroke-width="2">
       <path d="M44 44C62 28 112 28 134 44C112 60 62 60 44 44Z" fill="#5ce0ff"/>
       <path d="M62 72C82 54 136 54 162 72C136 90 82 90 62 72Z" fill="#ff9d3b"/>
       <path d="M44 100C62 84 112 84 134 100C112 116 62 116 44 100Z" fill="#5ce0ff"/>
     </g>`
  ),
  syn_fire_whirl: () => wrapIcon(
    `<radialGradient id="bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#962c14"/><stop offset="100%" stop-color="#210b09"/></radialGradient>`,
    `<rect width="200" height="140" fill="url(#bg)"/>
     <ellipse cx="100" cy="74" rx="64" ry="34" fill="none" stroke="#ff661c" stroke-width="11"/>
     <ellipse cx="100" cy="74" rx="58" ry="30" fill="none" stroke="#ffe478" stroke-width="4" stroke-dasharray="18 10"/>
     <polygon points="100,18 108,74 100,104 92,74" fill="#fff4d6"/>`
  ),
};

export function hasStage10SkillIcon(key) {
  return Boolean(STAGE10_SKILL_ICONS[key]);
}

export function getSkillIconUrl(key, fallbackFn = null) {
  if (STAGE10_SKILL_ICONS[key]) {
    if (iconCache.has(key)) return iconCache.get(key);
    const svg = STAGE10_SKILL_ICONS[key]();
    const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    iconCache.set(key, url);
    return url;
  }
  return fallbackFn ? fallbackFn(key) : '';
}
