// Bespoke illustrated SVG icons matching every enemy's actual 3D archetype & color palette
// Used inside the Stage 16 Level Detail Popup so players immediately recognize incoming threats.

const _iconCache = new Map();

function hex(num, fallback = '#7b8a6b') {
  if (typeof num !== 'number' || !Number.isFinite(num)) return fallback;
  return '#' + (num & 0xffffff).toString(16).padStart(6, '0');
}

function buildArchetypeSvg(archetype, body, accent) {
  const stroke = '#1a1410';
  switch (archetype) {
    case 'goblin':
    case 'goblin_slinger':
      return `
        <path d="M12 22L4 15L14 16Z M36 22L44 15L34 16Z" fill="${body}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
        <ellipse cx="24" cy="24" rx="12" ry="11" fill="${body}" stroke="${stroke}" stroke-width="2"/>
        <path d="M14 34L24 38L34 34L32 42H16Z" fill="${accent}" stroke="${stroke}" stroke-width="1.8" stroke-linejoin="round"/>
        <circle cx="19" cy="23" r="2.6" fill="#ffe45c" stroke="${stroke}" stroke-width="1.2"/>
        <circle cx="29" cy="23" r="2.6" fill="#ffe45c" stroke="${stroke}" stroke-width="1.2"/>
        <path d="M19 29H29" stroke="${stroke}" stroke-width="2" stroke-linecap="round"/>
        <path d="M21 29L22.5 26.8L24 29M25 29L26.5 26.8L28 29" fill="#f8f2e4"/>
      `;
    case 'golem':
    case 'ice_golem':
      return `
        <polygon points="10,16 18,9 30,9 38,16 39,34 32,41 16,41 9,34" fill="${body}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M14 14L22 18L28 13L35 20" stroke="${accent}" stroke-width="2.4" fill="none" stroke-linecap="round"/>
        <rect x="15" y="21" width="6" height="4" rx="1.2" fill="${accent}" stroke="${stroke}" stroke-width="1.2"/>
        <rect x="27" y="21" width="6" height="4" rx="1.2" fill="${accent}" stroke="${stroke}" stroke-width="1.2"/>
        <path d="M16 31H32" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round"/>
      `;
    case 'mushroom':
      return `
        <path d="M17 25H31V39C31 41 28 42 24 42C20 42 17 41 17 39V25Z" fill="#e6dcc6" stroke="${stroke}" stroke-width="2"/>
        <path d="M7 25C7 14 14 8 24 8C34 8 41 14 41 25Z" fill="${body}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>
        <circle cx="16" cy="17" r="3" fill="${accent}"/>
        <circle cx="26" cy="13" r="3.4" fill="${accent}"/>
        <circle cx="33" cy="19" r="2.5" fill="${accent}"/>
        <circle cx="21" cy="31" r="1.8" fill="${stroke}"/>
        <circle cx="27" cy="31" r="1.8" fill="${stroke}"/>
      `;
    case 'archer':
    case 'ranged':
      return `
        <path d="M12 22C12 13 17 9 24 9C31 9 36 13 36 22L38 28H10Z" fill="${body}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="24" cy="25" r="8.5" fill="#e8cfa8" stroke="${stroke}" stroke-width="1.8"/>
        <path d="M14 19H34" stroke="${accent}" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="21" cy="25" r="1.7" fill="${stroke}"/>
        <circle cx="27" cy="25" r="1.7" fill="${stroke}"/>
        <path d="M36 12C42 18 42 30 36 37" stroke="${accent}" stroke-width="2.4" fill="none" stroke-linecap="round"/>
        <line x1="36" y1="12" x2="36" y2="37" stroke="#f2e6cf" stroke-width="1.2"/>
      `;
    case 'boar':
      return `
        <ellipse cx="24" cy="26" rx="14" ry="11" fill="${body}" stroke="${stroke}" stroke-width="2.2"/>
        <path d="M12 18L15 11L20 16M36 18L33 11L28 16" fill="${body}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
        <ellipse cx="24" cy="30" rx="6" ry="4" fill="#a8795d" stroke="${stroke}" stroke-width="1.6"/>
        <circle cx="22" cy="30" r="1.2" fill="${stroke}"/>
        <circle cx="26" cy="30" r="1.2" fill="${stroke}"/>
        <path d="M13 32C10 28 11 24 14 25M35 32C38 28 37 24 34 25" stroke="${accent}" stroke-width="2.8" fill="none" stroke-linecap="round"/>
        <circle cx="18" cy="23" r="2" fill="#ffcf54"/>
        <circle cx="30" cy="23" r="2" fill="#ffcf54"/>
      `;
    case 'spider':
      return `
        <path d="M12 20L5 14M11 25L4 25M12 30L6 36M36 20L43 14M37 25L44 25M36 30L42 36" stroke="${stroke}" stroke-width="2.4" stroke-linecap="round"/>
        <circle cx="24" cy="26" r="11" fill="${body}" stroke="${stroke}" stroke-width="2.2"/>
        <circle cx="19" cy="23" r="2.2" fill="${accent}"/>
        <circle cx="24" cy="22" r="2.5" fill="${accent}"/>
        <circle cx="29" cy="23" r="2.2" fill="${accent}"/>
        <path d="M20 31L22 35M28 31L26 35" stroke="${accent}" stroke-width="2" stroke-linecap="round"/>
      `;
    case 'shaman':
      return `
        <path d="M13 38L16 17L24 11L32 17L35 38Z" fill="${body}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
        <path d="M16 13L11 6M32 13L37 6M24 11V5" stroke="${accent}" stroke-width="2.5" stroke-linecap="round"/>
        <ellipse cx="24" cy="24" rx="7.5" ry="6.5" fill="#231c24" stroke="${stroke}" stroke-width="1.6"/>
        <circle cx="21" cy="24" r="2.1" fill="${accent}"/>
        <circle cx="27" cy="24" r="2.1" fill="${accent}"/>
        <path d="M19 32H29" stroke="${accent}" stroke-width="2" stroke-linecap="round"/>
      `;
    case 'bat':
    case 'wyvern':
      return `
        <path d="M24 23L5 13L9 28L17 25L24 31L31 25L39 28L43 13Z" fill="${body}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="24" cy="24" r="7.5" fill="${body}" stroke="${stroke}" stroke-width="2"/>
        <path d="M19 18L17 11L22 16M29 18L31 11L26 16" fill="${body}" stroke="${stroke}" stroke-width="1.8" stroke-linejoin="round"/>
        <circle cx="21.5" cy="23.5" r="2" fill="${accent}"/>
        <circle cx="26.5" cy="23.5" r="2" fill="${accent}"/>
      `;
    case 'frost_wolf':
      return `
        <path d="M12 19L10 8L19 14H29L38 8L36 19L39 30L24 39L9 30Z" fill="${body}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
        <polygon points="17,27 24,35 31,27 24,25" fill="#eaf5ff" stroke="${stroke}" stroke-width="1.4"/>
        <circle cx="18.5" cy="22" r="2.2" fill="${accent}"/>
        <circle cx="29.5" cy="22" r="2.2" fill="${accent}"/>
        <polygon points="22,29 26,29 24,32" fill="${stroke}"/>
      `;
    case 'yeti':
    case 'orc':
      return `
        <path d="M11 22C11 13 17 9 24 9C31 9 37 13 37 22V36C37 39 31 41 24 41C17 41 11 39 11 36Z" fill="${body}" stroke="${stroke}" stroke-width="2.2"/>
        <path d="M14 14L9 9M34 14L39 9" stroke="${accent}" stroke-width="3" stroke-linecap="round"/>
        <circle cx="19" cy="22" r="2.3" fill="${accent}" stroke="${stroke}" stroke-width="1.1"/>
        <circle cx="29" cy="22" r="2.3" fill="${accent}" stroke="${stroke}" stroke-width="1.1"/>
        <path d="M17 31H31" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M18 31L20 27L22 31M26 31L28 27L30 31" fill="#fff7e6"/>
      `;
    case 'magma_imp':
      return `
        <path d="M16 16L10 6L21 13M32 16L38 6L27 13" fill="${accent}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="24" cy="25" r="12" fill="${body}" stroke="${stroke}" stroke-width="2.2"/>
        <polygon points="17,22 22,24 18,26" fill="${accent}"/>
        <polygon points="31,22 26,24 30,26" fill="${accent}"/>
        <path d="M18 31Q24 35 30 31" stroke="${accent}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      `;
    case 'beetle':
      return `
        <ellipse cx="24" cy="27" rx="13" ry="12" fill="${body}" stroke="${stroke}" stroke-width="2.2"/>
        <path d="M24 15V39" stroke="${stroke}" stroke-width="2"/>
        <path d="M18 16L13 8M30 16L35 8" stroke="${accent}" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="19" cy="22" r="2" fill="${accent}"/>
        <circle cx="29" cy="22" r="2" fill="${accent}"/>
      `;
    case 'shadow_wraith':
      return `
        <path d="M24 7C15 7 11 15 11 26L14 40L19 36L24 41L29 36L34 40L37 26C37 15 33 7 24 7Z" fill="${body}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>
        <ellipse cx="24" cy="22" rx="7" ry="5.5" fill="#0d0a12"/>
        <circle cx="21" cy="22" r="2.2" fill="${accent}"/>
        <circle cx="27" cy="22" r="2.2" fill="${accent}"/>
      `;
    case 'dark_knight':
      return `
        <path d="M13 18C13 11 18 8 24 8C30 8 35 11 35 18V33L24 41L13 33Z" fill="${body}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M16 21H32V25H16Z" fill="#120f14"/>
        <circle cx="20" cy="23" r="1.9" fill="${accent}"/>
        <circle cx="28" cy="23" r="1.9" fill="${accent}"/>
        <path d="M24 8V38" stroke="${accent}" stroke-width="1.6" opacity="0.7"/>
      `;
    case 'slime':
    default:
      return `
        <path d="M9 32C9 19 15 12 24 12C33 12 39 19 39 32C39 37 33 40 24 40C15 40 9 37 9 32Z" fill="${body}" stroke="${stroke}" stroke-width="2.2"/>
        <ellipse cx="18" cy="20" rx="3.5" ry="2" fill="${accent}" opacity="0.65"/>
        <circle cx="19" cy="27" r="2.2" fill="${stroke}"/>
        <circle cx="29" cy="27" r="2.2" fill="${stroke}"/>
        <path d="M21 32Q24 34.5 27 32" stroke="${stroke}" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      `;
  }
}

export function getEnemyIconSvg(enemyDef, size = 34) {
  if (!enemyDef) return '';
  const key = `${enemyDef.id}_${size}`;
  if (_iconCache.has(key)) return _iconCache.get(key);
  const body = hex(enemyDef.color, '#6e8c58');
  const accent = hex(enemyDef.accent, '#f2c65b');
  const inner = buildArchetypeSvg(enemyDef.archetype, body, accent);
  const svg = `<svg viewBox="0 0 48 48" width="${size}" height="${size}" fill="none" aria-hidden="true">${inner}</svg>`;
  _iconCache.set(key, svg);
  return svg;
}
