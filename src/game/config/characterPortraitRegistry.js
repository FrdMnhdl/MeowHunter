// Dedicated Handcrafted Close-Up Cat Face Portrait Registry (Stage 10)
// Every cat class has a distinct, expressive feline face portrait (ZERO generic icons!).
// Used on Skill Cards, Compatibility Badges, Synergy Formulas, and Synergy Discovery Toasts.

const portraitCache = new Map();

export const CAT_PORTRAIT_META = {
  archer: { id: 'archer', name: 'Kucing Pemanah', shortName: 'Pemanah', accent: '#4cd964' },
  knight: { id: 'knight', name: 'Kucing Ksatria', shortName: 'Ksatria', accent: '#6bb8ff' },
  mage: { id: 'mage', name: 'Kucing Penyihir', shortName: 'Penyihir', accent: '#c98aff' },
  cannon: { id: 'cannon', name: 'Kucing Meriam', shortName: 'Meriam', accent: '#ff9d3b' },
};

function buildCatFaceSvg(classId, seasonId = 1) {
  const sid = Math.max(1, Math.min(5, Math.floor(Number(seasonId) || 1)));

  if (classId === 'archer') {
    const bg = sid === 2 ? '#1f4f73' : sid === 3 ? '#6b2416' : '#264f33';
    const hood = sid === 2 ? '#2b6794' : sid === 3 ? '#3b1b18' : '#2c7a45';
    const trim = sid === 2 ? '#c7f6ff' : sid === 3 ? '#ff842b' : '#f2c85b';
    const fur = sid === 2 ? '#edf4fa' : sid === 3 ? '#e37b3b' : '#f2a44c';
    const eye = sid === 2 ? '#5ce8ff' : sid === 3 ? '#ffd24c' : '#4cd964';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
      <rect width="64" height="64" rx="14" fill="${bg}"/>
      <path d="M10 34L14 10L28 22Z" fill="${fur}" stroke="#4a260c" stroke-width="2" stroke-linejoin="round"/>
      <path d="M14 29L16 16L24 23Z" fill="#f7a8b8"/>
      <path d="M54 34L50 10L36 22Z" fill="${fur}" stroke="#4a260c" stroke-width="2" stroke-linejoin="round"/>
      <path d="M50 29L48 16L40 23Z" fill="#f7a8b8"/>
      <ellipse cx="32" cy="39" rx="22" ry="19" fill="${fur}" stroke="#4a260c" stroke-width="2"/>
      <path d="M11 31C18 14 46 14 53 31C44 25 20 25 11 31Z" fill="${hood}" stroke="${trim}" stroke-width="2"/>
      <path d="M44 20C50 10 58 9 60 14C54 18 49 21 44 20Z" fill="${trim}"/>
      <ellipse cx="26" cy="46" rx="7" ry="5" fill="#fff5e6"/><ellipse cx="38" cy="46" rx="7" ry="5" fill="#fff5e6"/>
      <circle cx="23" cy="38" r="5.5" fill="#181210"/><circle cx="23" cy="38" r="3.6" fill="${eye}"/><circle cx="21.5" cy="36.2" r="1.5" fill="#fff"/>
      <circle cx="41" cy="38" r="5.5" fill="#181210"/><circle cx="41" cy="38" r="3.6" fill="${eye}"/><circle cx="39.5" cy="36.2" r="1.5" fill="#fff"/>
      <polygon points="29,43 35,43 32,47" fill="#f28098"/>
      <path d="M28 49Q32 52 36 49" fill="none" stroke="#5c2d10" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M8 42H16M8 46H16M48 42H56M48 46H56" stroke="#5c2d10" stroke-width="1.4" stroke-linecap="round"/>
    </svg>`;
  }

  if (classId === 'knight') {
    const bg = sid === 2 ? '#1a4a73' : sid === 3 ? '#691e14' : '#3d2229';
    const helm = sid === 2 ? '#8edcf7' : sid === 3 ? '#302226' : '#d5dfe9';
    const trim = sid === 2 ? '#ffffff' : sid === 3 ? '#ff7d29' : '#f2c85b';
    const plume = sid === 2 ? '#7ef6ff' : sid === 3 ? '#ff591c' : '#d62839';
    const fur = sid === 2 ? '#f2f8fc' : sid === 3 ? '#6b4e4c' : '#f5f7fa';
    const eye = sid === 2 ? '#6ef2ff' : sid === 3 ? '#ffae38' : '#429eff';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
      <rect width="64" height="64" rx="14" fill="${bg}"/>
      <path d="M29 4C42 3 49 12 45 21H28Z" fill="${plume}" stroke="#2b0d12" stroke-width="1.6"/>
      <path d="M12 32L14 13L26 23Z" fill="${fur}" stroke="#4e5a6b" stroke-width="2"/>
      <path d="M52 32L50 13L38 23Z" fill="${fur}" stroke="#4e5a6b" stroke-width="2"/>
      <ellipse cx="32" cy="40" rx="21" ry="18" fill="${fur}" stroke="#4e5a6b" stroke-width="2"/>
      <path d="M10 34C14 14 50 14 54 34C44 29 20 29 10 34Z" fill="${helm}" stroke="#3b4454" stroke-width="2"/>
      <rect x="29.5" y="16" width="5" height="15" rx="2" fill="${trim}"/>
      <circle cx="23.5" cy="39" r="5.3" fill="#14131c"/><circle cx="23.5" cy="39" r="3.4" fill="${eye}"/><circle cx="22" cy="37.2" r="1.4" fill="#fff"/>
      <circle cx="40.5" cy="39" r="5.3" fill="#14131c"/><circle cx="40.5" cy="39" r="3.4" fill="${eye}"/><circle cx="39" cy="37.2" r="1.4" fill="#fff"/>
      <polygon points="29,44 35,44 32,48" fill="#f28fa3"/>
      <path d="M27 50Q32 53 37 50" fill="none" stroke="#4a4042" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M11 35V46L17 44V35Z" fill="${helm}" stroke="#3b4454" stroke-width="1.4"/>
      <path d="M53 35V46L47 44V35Z" fill="${helm}" stroke="#3b4454" stroke-width="1.4"/>
    </svg>`;
  }

  if (classId === 'mage') {
    const bg = sid === 2 ? '#163c61' : sid === 3 ? '#611c12' : '#2a1d54';
    const hat = sid === 2 ? '#78e8ff' : sid === 3 ? '#ff661c' : '#2c2869';
    const trim = sid === 2 ? '#ffffff' : sid === 3 ? '#ffe066' : '#f2c85b';
    const fur = sid === 2 ? '#dcebf7' : sid === 3 ? '#3b2b2e' : '#35374c';
    const eye = sid === 2 ? '#6ef2ff' : sid === 3 ? '#ffd24c' : '#ffd24c';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
      <rect width="64" height="64" rx="14" fill="${bg}"/>
      <ellipse cx="32" cy="43" rx="20" ry="17" fill="${fur}" stroke="#161624" stroke-width="2"/>
      <ellipse cx="32" cy="49" rx="11" ry="7" fill="#f5efe6"/>
      <ellipse cx="32" cy="30" rx="28" ry="6.5" fill="${hat}" stroke="${trim}" stroke-width="2"/>
      <path d="M13 29L32 5L51 29Z" fill="${hat}" stroke="${trim}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M20 25Q32 28 44 25" fill="none" stroke="${trim}" stroke-width="3.2"/>
      <circle cx="24" cy="41" r="5" fill="#110f1a"/><circle cx="24" cy="41" r="3.4" fill="${eye}"/><circle cx="22.5" cy="39.4" r="1.4" fill="#fff"/>
      <circle cx="40" cy="41" r="5" fill="#110f1a"/><circle cx="40" cy="41" r="3.4" fill="${eye}"/><circle cx="38.5" cy="39.4" r="1.4" fill="#fff"/>
      <polygon points="29.5,46 34.5,46 32,49.5" fill="#f28fa3"/>
      <path d="M28 52Q32 54.5 36 52" fill="none" stroke="#302b3d" stroke-width="1.6" stroke-linecap="round"/>
    </svg>`;
  }

  // Cannon Cat (Engineer Goggles + Calico Ears)
  const bg = sid === 2 ? '#234c6b' : sid === 3 ? '#5e2012' : '#4a311e';
  const fur = sid === 2 ? '#d9e8f5' : sid === 3 ? '#94563b' : '#e6c093';
  const ear2 = sid === 2 ? '#6ca8cf' : sid === 3 ? '#3b1d18' : '#784826';
  const lens = sid === 2 ? '#8ef6ff' : sid === 3 ? '#ff8a2b' : '#5ed4ff';
  const rim = sid === 2 ? '#e8f9ff' : sid === 3 ? '#ffd24c' : '#e6b042';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
    <rect width="64" height="64" rx="14" fill="${bg}"/>
    <path d="M12 32L12 10L27 22Z" fill="${fur}" stroke="#4a2b14" stroke-width="2" stroke-linejoin="round"/>
    <path d="M52 32L52 10L37 22Z" fill="${ear2}" stroke="#3b200e" stroke-width="2" stroke-linejoin="round"/>
    <ellipse cx="32" cy="40" rx="21" ry="18" fill="${fur}" stroke="#4a2b14" stroke-width="2"/>
    <path d="M12 29Q32 14 52 29Z" fill="#5e391f" stroke="${rim}" stroke-width="1.8"/>
    <circle cx="22" cy="28" r="8" fill="${lens}" stroke="${rim}" stroke-width="3"/>
    <circle cx="42" cy="28" r="8" fill="${lens}" stroke="${rim}" stroke-width="3"/>
    <line x1="30" y1="28" x2="34" y2="28" stroke="${rim}" stroke-width="3"/>
    <circle cx="24" cy="42" r="4.8" fill="#181210"/><circle cx="24" cy="42" r="3" fill="#e87a2e"/><circle cx="22.8" cy="40.6" r="1.3" fill="#fff"/>
    <circle cx="40" cy="42" r="4.8" fill="#181210"/><circle cx="40" cy="42" r="3" fill="#e87a2e"/><circle cx="38.8" cy="40.6" r="1.3" fill="#fff"/>
    <polygon points="29.5,46.5 34.5,46.5 32,50" fill="#f28598"/>
    <path d="M27.5 52Q32 55 36.5 52" fill="none" stroke="#4a2b14" stroke-width="1.7" stroke-linecap="round"/>
  </svg>`;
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
