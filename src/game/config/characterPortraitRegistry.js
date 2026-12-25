// Stage 14 Redesigned Seasonal Cat Portrait Registry
// Distinct handcrafted silhouettes, headgear, seasonal accessories, fur markings, and expressions
// for Forest (S1), Snow (S2), Lava (S3), Moonlit (S4), and Shadow (S5) - NEVER simple recolors!

const portraitCache = new Map();

export const CAT_PORTRAIT_META = {
  archer: { id: 'archer', name: 'Kucing Pemanah', shortName: 'Pemanah', accent: '#4cd964' },
  knight: { id: 'knight', name: 'Kucing Ksatria', shortName: 'Ksatria', accent: '#6bb8ff' },
  mage: { id: 'mage', name: 'Kucing Penyihir', shortName: 'Penyihir', accent: '#c98aff' },
  cannon: { id: 'cannon', name: 'Kucing Meriam', shortName: 'Meriam', accent: '#ff9d3b' },
};

// Shared expressive feline base helper (proportions consistent across all seasons, unique ear/face details)
function renderFelineFace({ fur, furShade, muzzle, eyeBg, eyeColor, nose, cheekMark = '', brow = '', whiskers = '#52290f' }) {
  return `
    <ellipse cx="32" cy="40" rx="20.5" ry="17.5" fill="${fur}" stroke="#1c1411" stroke-width="2"/>
    <path d="M16 47C21 55 43 55 48 47C43 57 21 57 16 47Z" fill="${furShade}" opacity="0.55"/>
    ${cheekMark}
    <ellipse cx="26.5" cy="46.5" rx="6.8" ry="4.8" fill="${muzzle}"/>
    <ellipse cx="37.5" cy="46.5" rx="6.8" ry="4.8" fill="${muzzle}"/>
    <circle cx="23.2" cy="39" r="5.3" fill="${eyeBg}"/>
    <circle cx="23.2" cy="39" r="3.6" fill="${eyeColor}"/>
    <ellipse cx="23.2" cy="39" rx="1.4" ry="3.2" fill="#120d0c"/>
    <circle cx="21.6" cy="37.2" r="1.5" fill="#ffffff"/>
    <circle cx="40.8" cy="39" r="5.3" fill="${eyeBg}"/>
    <circle cx="40.8" cy="39" r="3.6" fill="${eyeColor}"/>
    <ellipse cx="40.8" cy="39" rx="1.4" ry="3.2" fill="#120d0c"/>
    <circle cx="39.2" cy="37.2" r="1.5" fill="#ffffff"/>
    ${brow}
    <polygon points="29.4,43.4 34.6,43.4 32,46.8" fill="${nose}"/>
    <path d="M27.8 49Q32 51.8 36.2 49" fill="none" stroke="#2c1910" stroke-width="1.7" stroke-linecap="round"/>
    <path d="M9.5 42.5L16.5 43.2M9.5 46.5L16.5 46.2M54.5 42.5L47.5 43.2M54.5 46.5L47.5 46.2" stroke="${whiskers}" stroke-width="1.3" stroke-linecap="round" opacity="0.75"/>
  `;
}

// =========================================================================
// SEASON 1: FOREST KINGDOM (Woodland Leaves, Oak Trim, Antler Twigs, Acorn Brass)
// =========================================================================
function buildForestCat(classId) {
  if (classId === 'archer') {
    // Woodland Ranger Cat: Oak-leaf cowl, twin forest leaves, warm tabby stripes
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
      <defs>
        <radialGradient id="g" cx="50%" cy="35%" r="72%"><stop offset="0%" stop-color="#3c6e41"/><stop offset="100%" stop-color="#172d1c"/></radialGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="url(#g)"/>
      <path d="M11 33L13 11L27 22Z" fill="#ef9e46" stroke="#3b1e0a" stroke-width="2" stroke-linejoin="round"/>
      <path d="M14.5 28L16 17L23.5 23Z" fill="#f7a8b8"/>
      <path d="M53 33L51 11L37 22Z" fill="#ef9e46" stroke="#3b1e0a" stroke-width="2" stroke-linejoin="round"/>
      <path d="M49.5 28L48 17L40.5 23Z" fill="#f7a8b8"/>
      ${renderFelineFace({
        fur: '#f2a44c', furShade: '#c46c1d', muzzle: '#fff5e6', eyeBg: '#16110e', eyeColor: '#48db62', nose: '#ee7b94',
        cheekMark: `<path d="M15 36L20 37M49 36L44 37" stroke="#9e4d12" stroke-width="2" stroke-linecap="round"/>`,
      })}
      <path d="M10 32C15 15 49 15 54 32C45 25 19 25 10 32Z" fill="#256b3d" stroke="#e8bd54" stroke-width="2"/>
      <path d="M32 18L36 25L32 28L28 25Z" fill="#f0c85a" stroke="#5c3d0c" stroke-width="1.2"/>
      <path d="M43 22C49 9 58 8 60 15C54 20 48 23 43 22Z" fill="#63d46a" stroke="#1b4f26" stroke-width="1.5"/>
      <path d="M45 20L56 13" stroke="#d8ff9e" stroke-width="1.2" stroke-linecap="round"/>
      <path d="M12 53C18 48 24 52 26 57H10Z" fill="#2b7544" stroke="#163b22" stroke-width="1.4"/>
      <path d="M52 53C46 48 40 52 38 57H54Z" fill="#2b7544" stroke="#163b22" stroke-width="1.4"/>
    </svg>`;
  }
  if (classId === 'knight') {
    // Forest Guardian Knight: Steel oak-crested helm, emerald leaf plume, wooden-gold brow guard
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
      <defs>
        <radialGradient id="g" cx="50%" cy="35%" r="72%"><stop offset="0%" stop-color="#4e302c"/><stop offset="100%" stop-color="#1d1414"/></radialGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="url(#g)"/>
      <path d="M29 5C42 3 50 11 45 21H27Z" fill="#d93240" stroke="#4d0d14" stroke-width="1.6"/>
      <path d="M12 31L14 13L26 23Z" fill="#eef3f8" stroke="#465263" stroke-width="2"/>
      <path d="M52 31L50 13L38 23Z" fill="#eef3f8" stroke="#465263" stroke-width="2"/>
      ${renderFelineFace({
        fur: '#f5f8fc', furShade: '#c8d3e0', muzzle: '#ffffff', eyeBg: '#14131c', eyeColor: '#429eff', nose: '#f28fa3',
        brow: `<path d="M18 33L28 35M46 33L36 35" stroke="#465263" stroke-width="1.8" stroke-linecap="round"/>`,
      })}
      <path d="M10 34C14 14 50 14 54 34C44 28 20 28 10 34Z" fill="#cfdbe8" stroke="#3c4757" stroke-width="2"/>
      <path d="M29 16H35V30L32 33L29 30Z" fill="#f0c351" stroke="#6e4a10" stroke-width="1.2"/>
      <path d="M10 35V47L17 44V35Z" fill="#b8c6d6" stroke="#3c4757" stroke-width="1.5"/>
      <path d="M54 35V47L47 44V35Z" fill="#b8c6d6" stroke="#3c4757" stroke-width="1.5"/>
      <path d="M16 25C20 19 25 21 25 26C21 27 18 27 16 25Z" fill="#52c462" stroke="#1d4d25" stroke-width="1.1"/>
      <path d="M48 25C44 19 39 21 39 26C43 27 46 27 48 25Z" fill="#52c462" stroke="#1d4d25" stroke-width="1.1"/>
    </svg>`;
  }
  if (classId === 'mage') {
    // Woodland Druid Mage: Pointed mossy hat with wooden antler twigs & glowing emerald rune stone
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
      <defs>
        <radialGradient id="g" cx="50%" cy="35%" r="72%"><stop offset="0%" stop-color="#352a6b"/><stop offset="100%" stop-color="#141129"/></radialGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="url(#g)"/>
      <path d="M12 22L6 10M10 15L14 11M52 22L58 10M54 15L50 11" stroke="#996438" stroke-width="2.4" stroke-linecap="round"/>
      ${renderFelineFace({
        fur: '#3a3c54', furShade: '#222436', muzzle: '#f5efe6', eyeBg: '#100e18', eyeColor: '#ffd44c', nose: '#f28fa3',
        whiskers: '#d8d2e6',
      })}
      <ellipse cx="32" cy="30" rx="28" ry="6.5" fill="#264a42" stroke="#f0c351" stroke-width="2"/>
      <path d="M13 29L31 5L51 29Z" fill="#2a574d" stroke="#f0c351" stroke-width="2" stroke-linejoin="round"/>
      <path d="M20 25Q32 29 44 25" fill="none" stroke="#f0c351" stroke-width="3"/>
      <polygon points="32,16 36,22 32,27 28,22" fill="#70ffbe" stroke="#164234" stroke-width="1.2"/>
    </svg>`;
  }
  // Forest Cannon Cat: Timber-trimmed brass goggles + oak leaf badge + warm calico ears
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
    <defs>
      <radialGradient id="g" cx="50%" cy="35%" r="72%"><stop offset="0%" stop-color="#694628"/><stop offset="100%" stop-color="#24170f"/></radialGradient>
    </defs>
    <rect width="64" height="64" rx="14" fill="url(#g)"/>
    <path d="M12 32L12 10L27 22Z" fill="#e8c190" stroke="#4a2b14" stroke-width="2" stroke-linejoin="round"/>
    <path d="M52 32L52 10L37 22Z" fill="#7c4b26" stroke="#3b200e" stroke-width="2" stroke-linejoin="round"/>
    ${renderFelineFace({
      fur: '#e8c190', furShade: '#b58352', muzzle: '#fff5e8', eyeBg: '#181210', eyeColor: '#e87a2e', nose: '#f28598',
    })}
    <path d="M12 29Q32 13 52 29Z" fill="#5e391f" stroke="#e6b042" stroke-width="1.8"/>
    <circle cx="22" cy="27" r="7.8" fill="#5ed4ff" stroke="#e8b848" stroke-width="3"/>
    <circle cx="42" cy="27" r="7.8" fill="#5ed4ff" stroke="#e8b848" stroke-width="3"/>
    <path d="M18 24L22 22M38 24L42 22" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" opacity="0.8"/>
    <line x1="29.8" y1="27" x2="34.2" y2="27" stroke="#e8b848" stroke-width="3"/>
  </svg>`;
}

// =========================================================================
// SEASON 2: SNOW KINGDOM (Fur-Trimmed Parkas, Ice Antlers, Crystal Tiara, Snow Goggles)
// =========================================================================
function buildSnowCat(classId) {
  if (classId === 'archer') {
    // Snow Ranger Cat: Fluffy white fur-trimmed winter parka hood, blue crystal brooch, arctic lynx ear tufts
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
      <defs>
        <radialGradient id="g" cx="50%" cy="32%" r="74%"><stop offset="0%" stop-color="#2c6b96"/><stop offset="100%" stop-color="#102940"/></radialGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="url(#g)"/>
      <circle cx="11" cy="11" r="1.5" fill="#dffaff" opacity="0.7"/><circle cx="53" cy="13" r="1.8" fill="#dffaff" opacity="0.7"/>
      <path d="M8 58C8 24 14 10 32 10C50 10 56 24 56 58Z" fill="#23577d" stroke="#8de8ff" stroke-width="2"/>
      <path d="M11 40C10 22 18 14 32 14C46 14 54 22 53 40C51 31 44 26 32 26C20 26 13 31 11 40Z" fill="#eef9ff" stroke="#9ac9e0" stroke-width="1.6"/>
      <path d="M16 26L14 12L25 22Z" fill="#dce9f2" stroke="#4f6d85" stroke-width="1.8"/>
      <path d="M48 26L50 12L39 22Z" fill="#dce9f2" stroke="#4f6d85" stroke-width="1.8"/>
      <path d="M14 12L11 8M50 12L53 8" stroke="#8ea9bf" stroke-width="2" stroke-linecap="round"/>
      ${renderFelineFace({
        fur: '#edf5fa', furShade: '#b8cde0', muzzle: '#ffffff', eyeBg: '#0f1c29', eyeColor: '#4fe8ff', nose: '#eb8ca4',
        whiskers: '#6888a6',
      })}
      <polygon points="32,16 36,22 32,27 28,22" fill="#7ef4ff" stroke="#ffffff" stroke-width="1.4"/>
      <path d="M14 53Q32 59 50 53L48 60H16Z" fill="#e6f7ff" stroke="#7dc8e6" stroke-width="1.4"/>
    </svg>`;
  }
  if (classId === 'knight') {
    // Frost Guardian Cat: Sweeping twin ice-crystal horns, hexagonal glacial crown helm, thick winter fur mane
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
      <defs>
        <radialGradient id="g" cx="50%" cy="32%" r="74%"><stop offset="0%" stop-color="#1e5c8a"/><stop offset="100%" stop-color="#0c2036"/></radialGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="url(#g)"/>
      <path d="M15 24C7 17 6 9 13 5C14 11 17 15 22 19Z" fill="#9ef7ff" stroke="#ffffff" stroke-width="1.5"/>
      <path d="M49 24C57 17 58 9 51 5C50 11 47 15 42 19Z" fill="#9ef7ff" stroke="#ffffff" stroke-width="1.5"/>
      <path d="M10 46L15 58H49L54 46C46 53 18 53 10 46Z" fill="#e8f7ff" stroke="#6eb3d4" stroke-width="1.6"/>
      ${renderFelineFace({
        fur: '#f0f7fc', furShade: '#abc6de', muzzle: '#ffffff', eyeBg: '#0c1a26', eyeColor: '#66f2ff', nose: '#eb8fa5',
        brow: `<path d="M18 33L28 35.5M46 33L36 35.5" stroke="#2c5d82" stroke-width="2" stroke-linecap="round"/>`,
        whiskers: '#5d83a3',
      })}
      <path d="M11 33L16 17L32 12L48 17L53 33L43 29L32 34L21 29Z" fill="#74d4f2" stroke="#1c4a6b" stroke-width="2" stroke-linejoin="round"/>
      <polygon points="32,14 36,22 32,31 28,22" fill="#e6ffff" stroke="#28688f" stroke-width="1.2"/>
    </svg>`;
  }
  if (classId === 'mage') {
    // Ice Mage Cat: Tall faceted ice-crystal tiara + glowing snowflake halo + frost-blue cat ears
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
      <defs>
        <radialGradient id="g" cx="50%" cy="32%" r="74%"><stop offset="0%" stop-color="#194b7a"/><stop offset="100%" stop-color="#0a1a30"/></radialGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="url(#g)"/>
      <circle cx="32" cy="24" r="21" fill="none" stroke="#8ef6ff" stroke-width="1.4" stroke-dasharray="3 4" opacity="0.65"/>
      <path d="M13 33L13 13L26 23Z" fill="#cbe0f2" stroke="#315a80" stroke-width="1.8"/>
      <path d="M51 33L51 13L38 23Z" fill="#cbe0f2" stroke="#315a80" stroke-width="1.8"/>
      ${renderFelineFace({
        fur: '#d8e9f7', furShade: '#97b8d6', muzzle: '#f7fcff', eyeBg: '#0c1829', eyeColor: '#7cf7ff', nose: '#ed94ab',
        cheekMark: `<circle cx="17" cy="43" r="1.6" fill="#7cf7ff"/><circle cx="47" cy="43" r="1.6" fill="#7cf7ff"/>`,
        whiskers: '#668eb5',
      })}
      <polygon points="32,4 37,22 32,27 27,22" fill="#d9ffff" stroke="#2c75a6" stroke-width="1.5"/>
      <polygon points="21,11 27,24 22,26 17,22" fill="#92eeff" stroke="#2c75a6" stroke-width="1.3"/>
      <polygon points="43,11 37,24 42,26 47,22" fill="#92eeff" stroke="#2c75a6" stroke-width="1.3"/>
      <path d="M18 26Q32 30 46 26" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/>
    </svg>`;
  }
  // Glacier Artillery Cat: Furred arctic trapper ear-flaps + crystal-rimmed snow visor goggles
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
    <defs>
      <radialGradient id="g" cx="50%" cy="32%" r="74%"><stop offset="0%" stop-color="#28597d"/><stop offset="100%" stop-color="#112538"/></radialGradient>
    </defs>
    <rect width="64" height="64" rx="14" fill="url(#g)"/>
    <path d="M9 30V51C9 54 14 54 16 50V32Z" fill="#e6f5ff" stroke="#477294" stroke-width="1.8"/>
    <path d="M55 30V51C55 54 50 54 48 50V32Z" fill="#e6f5ff" stroke="#477294" stroke-width="1.8"/>
    <path d="M14 27L16 11L27 21Z" fill="#c7dced" stroke="#3c5a73" stroke-width="1.8"/>
    <path d="M50 27L48 11L37 21Z" fill="#82a5c2" stroke="#3c5a73" stroke-width="1.8"/>
    ${renderFelineFace({
      fur: '#d4e4f0', furShade: '#97b5cc', muzzle: '#f7fcff', eyeBg: '#101d29', eyeColor: '#56dcff', nose: '#ed8fa5',
      whiskers: '#54738c',
    })}
    <path d="M12 29C17 15 47 15 52 29Z" fill="#2c5373" stroke="#e0f6ff" stroke-width="2"/>
    <rect x="13" y="22" width="38" height="11" rx="5.5" fill="#7ef4ff" stroke="#e8fbff" stroke-width="2.6"/>
    <line x1="32" y1="22" x2="32" y2="33" stroke="#2c5373" stroke-width="2.6"/>
    <path d="M18 26H27M37 26H46" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" opacity="0.85"/>
  </svg>`;
}

// =========================================================================
// SEASON 3: LAVA KINGDOM (Obsidian Horns, Magma Cracks, Flame Crown, Forge Visor)
// =========================================================================
function buildLavaCat(classId) {
  if (classId === 'archer') {
    // Flame Ranger Cat: Pointed obsidian dragon-scale cowl with glowing magma veins & fiery gold eyes
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
      <defs>
        <radialGradient id="g" cx="50%" cy="35%" r="74%"><stop offset="0%" stop-color="#872b16"/><stop offset="100%" stop-color="#210c0a"/></radialGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="url(#g)"/>
      <path d="M10 34L12 10L27 22Z" fill="#d96b2b" stroke="#36110a" stroke-width="2"/>
      <path d="M54 34L52 10L37 22Z" fill="#d96b2b" stroke="#36110a" stroke-width="2"/>
      ${renderFelineFace({
        fur: '#e07a34', furShade: '#9e3e14', muzzle: '#ffe7cc', eyeBg: '#1c0c0a', eyeColor: '#ffda47', nose: '#ff6e6e',
        cheekMark: `<path d="M14 38L20 39M50 38L44 39" stroke="#ff5a1c" stroke-width="2.2" stroke-linecap="round"/>`,
        brow: `<path d="M18 33L28 36M46 33L36 36" stroke="#4f160c" stroke-width="2" stroke-linecap="round"/>`,
        whiskers: '#4f180e',
      })}
      <path d="M9 32L18 14L32 22L46 14L55 32L44 27L32 32L20 27Z" fill="#2c1c1e" stroke="#ff7a24" stroke-width="2" stroke-linejoin="round"/>
      <path d="M22 20L27 25M42 20L37 25" stroke="#ffae38" stroke-width="1.8" stroke-linecap="round"/>
      <polygon points="32,12 35,21 32,26 29,21" fill="#ff9e2b"/>
    </svg>`;
  }
  if (classId === 'knight') {
    // Ember Guardian / Magma Berserker: Spiked volcanic basalt war-helm, blazing fire mane, fierce amber gaze
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
      <defs>
        <radialGradient id="g" cx="50%" cy="35%" r="74%"><stop offset="0%" stop-color="#8c2312"/><stop offset="100%" stop-color="#1f0a09"/></radialGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="url(#g)"/>
      <path d="M24 19C24 6 33 3 34 11C39 4 46 10 41 21Z" fill="#ff621c" stroke="#ffe066" stroke-width="1.4"/>
      <path d="M12 24L5 12L19 18Z" fill="#2e2124" stroke="#ff8229" stroke-width="1.6"/>
      <path d="M52 24L59 12L45 18Z" fill="#2e2124" stroke="#ff8229" stroke-width="1.6"/>
      ${renderFelineFace({
        fur: '#594142', furShade: '#2e1e20', muzzle: '#d9c2ba', eyeBg: '#170a09', eyeColor: '#ffae33', nose: '#d96b6b',
        brow: `<path d="M17 32L28 36M47 32L36 36" stroke="#1f0e0e" stroke-width="2.2" stroke-linecap="round"/>`,
        whiskers: '#ff8a36',
      })}
      <path d="M10 34C14 15 50 15 54 34L45 30L32 35L19 30Z" fill="#302226" stroke="#ff8229" stroke-width="2"/>
      <path d="M10 35V48L18 44V35Z" fill="#302226" stroke="#ff7a24" stroke-width="1.5"/>
      <path d="M54 35V48L46 44V35Z" fill="#302226" stroke="#ff7a24" stroke-width="1.5"/>
      <polygon points="32,19 35,28 32,33 29,28" fill="#ffd24c"/>
    </svg>`;
  }
  if (classId === 'mage') {
    // Magma Mage Cat: Floating volcanic obsidian crown + blazing solar fire crest + soot fur with ember eyes
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
      <defs>
        <radialGradient id="g" cx="50%" cy="35%" r="74%"><stop offset="0%" stop-color="#7d1f14"/><stop offset="100%" stop-color="#1c080a"/></radialGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="url(#g)"/>
      <path d="M14 33L13 13L26 23Z" fill="#332629" stroke="#ff7a24" stroke-width="1.8"/>
      <path d="M50 33L51 13L38 23Z" fill="#332629" stroke="#ff7a24" stroke-width="1.8"/>
      ${renderFelineFace({
        fur: '#3a2b2e', furShade: '#1f1517', muzzle: '#f2dfd3', eyeBg: '#170a09', eyeColor: '#ffcf38', nose: '#ff7066',
        cheekMark: `<path d="M29 31L32 27L35 31L32 35Z" fill="#ff942b"/>`,
        whiskers: '#ff9c42',
      })}
      <path d="M16 24L22 10L28 21L32 5L36 21L42 10L48 24Z" fill="#ff661c" stroke="#ffe270" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M16 25Q32 29 48 25" fill="none" stroke="#302022" stroke-width="3.5" stroke-linecap="round"/>
      <circle cx="32" cy="18" r="3" fill="#fff2a6"/>
    </svg>`;
  }
  // Volcanic Cannon Cat: Heat-shield bronze forge helmet + glowing magma-tinted blast goggles + scorched ginger fur
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
    <defs>
      <radialGradient id="g" cx="50%" cy="35%" r="74%"><stop offset="0%" stop-color="#7a2a14"/><stop offset="100%" stop-color="#1f0d0a"/></radialGradient>
    </defs>
    <rect width="64" height="64" rx="14" fill="url(#g)"/>
    <path d="M12 31L13 11L26 22Z" fill="#a85e3c" stroke="#2e1610" stroke-width="2"/>
    <path d="M52 31L51 11L38 22Z" fill="#42221c" stroke="#24100d" stroke-width="2"/>
    ${renderFelineFace({
      fur: '#b56c45', furShade: '#6e361e', muzzle: '#f7dec8', eyeBg: '#1a0c09', eyeColor: '#ffaa33', nose: '#f07878',
      whiskers: '#421d12',
    })}
    <path d="M11 29L18 15H46L53 29Z" fill="#332322" stroke="#ff9436" stroke-width="2" stroke-linejoin="round"/>
    <polygon points="15,27 21,21 29,21 29,32 21,32" fill="#ff7d24" stroke="#ffd24c" stroke-width="2.4"/>
    <polygon points="49,27 43,21 35,21 35,32 43,32" fill="#ff7d24" stroke="#ffd24c" stroke-width="2.4"/>
    <line x1="29" y1="26" x2="35" y2="26" stroke="#ffd24c" stroke-width="3"/>
  </svg>`;
}

// =========================================================================
// SEASON 4 (MOONLIT) & SEASON 5 (SHADOW): Bespoke Silver-Crescent & Gothic Silhouettes
// =========================================================================
function buildNightCat(classId, isShadow) {
  const bg0 = isShadow ? '#471b4f' : '#1e396b';
  const bg1 = isShadow ? '#120817' : '#0b1329';
  const trim = isShadow ? '#e07dff' : '#a8e8ff';
  const fur = isShadow ? '#2f2638' : '#d2dceb';
  const furShade = isShadow ? '#1a1321' : '#94a7c4';
  const eye = isShadow ? '#ff5ca8' : '#7ef4ff';
  const crown = isShadow
    ? `<path d="M14 28L10 10L24 21L32 7L40 21L54 10L50 28Z" fill="#24142e" stroke="${trim}" stroke-width="1.8" stroke-linejoin="round"/>`
    : `<path d="M36 9A11 11 0 1 0 36 25A8 8 0 1 1 36 9Z" fill="#e6f8ff" stroke="${trim}" stroke-width="1.4"/>`;
  const classMark =
    classId === 'archer'
      ? `<path d="M11 32C17 16 47 16 53 32C44 26 20 26 11 32Z" fill="${isShadow ? '#2e163b' : '#1c335c'}" stroke="${trim}" stroke-width="2"/>`
      : classId === 'knight'
        ? `<path d="M10 34C14 15 50 15 54 34L44 29L32 34L20 29Z" fill="${isShadow ? '#291c33' : '#7b94b8'}" stroke="${trim}" stroke-width="2"/>`
        : classId === 'mage'
          ? `<ellipse cx="32" cy="30" rx="27" ry="6" fill="${isShadow ? '#281236' : '#1b2b59'}" stroke="${trim}" stroke-width="2"/><path d="M14 29L32 6L50 29Z" fill="${isShadow ? '#321745' : '#223873'}" stroke="${trim}" stroke-width="2"/>`
          : `<circle cx="22" cy="27" r="7.5" fill="${eye}" stroke="${trim}" stroke-width="2.6"/><circle cx="42" cy="27" r="7.5" fill="${eye}" stroke="${trim}" stroke-width="2.6"/><line x1="29.5" y1="27" x2="34.5" y2="27" stroke="${trim}" stroke-width="2.6"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
    <defs><radialGradient id="g" cx="50%" cy="35%" r="74%"><stop offset="0%" stop-color="${bg0}"/><stop offset="100%" stop-color="${bg1}"/></radialGradient></defs>
    <rect width="64" height="64" rx="14" fill="url(#g)"/>
    <path d="M12 33L13 12L26 22Z" fill="${fur}" stroke="#16111c" stroke-width="2"/>
    <path d="M52 33L51 12L38 22Z" fill="${fur}" stroke="#16111c" stroke-width="2"/>
    ${renderFelineFace({
      fur, furShade, muzzle: isShadow ? '#dfd3eb' : '#f7fbff', eyeBg: '#0d0914', eyeColor: eye, nose: '#f28aa6',
      whiskers: trim,
    })}
    ${classMark}
    ${crown}
  </svg>`;
}

function buildCatFaceSvg(classId, seasonId = 1) {
  const sid = Math.max(1, Math.min(5, Math.floor(Number(seasonId) || 1)));
  if (sid === 1) return buildForestCat(classId);
  if (sid === 2) return buildSnowCat(classId);
  if (sid === 3) return buildLavaCat(classId);
  return buildNightCat(classId, sid === 5);
}

export function getCatPortraitUrl(classId, seasonId = 1) {
  const cid = CAT_PORTRAIT_META[classId] ? classId : 'archer';
  const sid = Math.max(1, Math.min(5, Math.floor(Number(seasonId) || 1)));
  const key = `${cid}_${sid}`;
  if (portraitCache.has(key)) return portraitCache.get(key);
  const svg = buildCatFaceSvg(cid, sid);
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  portraitCache.set(key, url);
  return url;
}

// Render compact HTML chip(s) displaying exact Cat Face Portrait(s) receiving a skill or synergy!
export function renderCatPortraitsHtml(affectedCats = ['all'], seasonId = 1, { compact = false, showLabel = true } = {}) {
  const list = Array.isArray(affectedCats) && affectedCats.length > 0 ? affectedCats : ['all'];
  const isAll = list.includes('all') || list.length >= 4;
  const classes = isAll ? ['archer', 'knight', 'mage', 'cannon'] : list.filter((c) => CAT_PORTRAIT_META[c]);
  const size = compact ? 20 : 26;

  const imgs = classes
    .map((cid) => {
      const meta = CAT_PORTRAIT_META[cid];
      return `<img class="cat-face-portrait ${compact ? 'sm' : ''}" src="${getCatPortraitUrl(cid, seasonId)}" width="${size}" height="${size}" alt="${meta.name}" title="${meta.name}" />`;
    })
    .join('');

  if (!showLabel) {
    return `<span class="cat-compat-faces ${isAll ? 'is-all' : ''}">${imgs}</span>`;
  }
  const label = isAll
    ? 'Semua Kucing'
    : classes.length === 1
      ? CAT_PORTRAIT_META[classes[0]].name
      : classes.map((c) => CAT_PORTRAIT_META[c].shortName).join(' & ');

  return `<span class="cat-compat-row ${compact ? 'compact' : ''}">
    <span class="cat-compat-faces ${isAll ? 'is-all' : ''}">${imgs}</span>
    <span class="cat-compat-label">${label}</span>
  </span>`;
}
