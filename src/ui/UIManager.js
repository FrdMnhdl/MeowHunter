import {
  ABILITIES,
  CASTLE_SERVICES,
  CAT_CLASSES,
  ENEMY_TYPES,
  MAX_SKILL_SLOTS,
  SKILLS,
  SYNERGIES,
  TRAPS,
  WAVES_PER_LEVEL,
} from '../game/data/gameData.js';
import {
  SEASONS,
  TOTAL_LEVELS,
  getLevelConfig,
  getSeasonConfig,
  getSeasonLevels,
} from '../game/data/levelConfigs.js';
import { getCardArtUrl } from './cardArt.js';

// Crafted Bahasa Indonesia UI Controller:
// - Full-screen Living 3D Main Menu (floating title + bottom game action bar)
// - Interactive Winding Expedition World Map for 5 Seasons x 10 Levels (NO generic 10-card grid!)
// - Restored 3 Chibi Boss Face markers on the 30-wave HUD track
// - Dark Royal Oak & Brass upgrade/reward modals with original stylized SVG artwork

const PANEL_META = {
  cats: { title: 'Pasukan Kucing' },
  defense: { title: 'Pertahanan Benteng' },
  traps: { title: 'Jebakan' },
  abilities: { title: 'Jurus Khusus' },
};

// Gentle, scenic winding S-curve nestled cleanly across the realm terrain (never spiking into empty sky!)
const MAP_WAYPOINTS = [
  { x: 9, y: 72 },  // Pos 1 (near Cat Castle)
  { x: 18, y: 56 }, // Pos 2
  { x: 27, y: 44 }, // Pos 3
  { x: 37, y: 55 }, // Pos 4
  { x: 47, y: 71 }, // Pos 5 (Middle Boss Bastion!)
  { x: 57, y: 57 }, // Pos 6
  { x: 66, y: 43 }, // Pos 7
  { x: 75, y: 56 }, // Pos 8
  { x: 83, y: 70 }, // Pos 9
  { x: 91, y: 46 }, // Pos 10 (Major Boss Citadel!)
];

function renderStarsHtml(filledCount, maxCount, highlightNewIndex = -1) {
  let out = '';
  for (let i = 0; i < maxCount; i++) {
    const isNew = i === highlightNewIndex;
    const isOn = i < filledCount;
    const cls = isNew ? 'star star-next' : isOn ? 'star star-on' : 'star star-off';
    out += `<span class="${cls}" aria-hidden="true">★</span>`;
  }
  return out;
}

function getBossFaceSvg(bossKind, size = 28, bossCategory = 'middle') {
  const isMajor = bossCategory === 'major';
  const stroke = isMajor ? '#f5c65b' : '#eb7a44';
  const fill = isMajor ? '#2c1738' : '#332838';
  const eye = isMajor ? '#ff5978' : '#ffe066';
  if (isMajor) {
    return `<svg viewBox="0 0 28 28" width="${size}" height="${size}" fill="none">
      <path d="M7 8L9.5 2.5L14 5.8L18.5 2.5L21 8Z" fill="#f5c65b" stroke="#4a2e08" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M5 11L3 5.5L8.5 9H19.5L25 5.5L23 11V18.5C23 22.2 19 25 14 25C9 25 5 22.2 5 18.5V11Z" fill="${fill}" stroke="${stroke}" stroke-width="1.8" stroke-linejoin="round"/>
      <circle cx="10.5" cy="15.2" r="2.3" fill="${eye}"/>
      <circle cx="17.5" cy="15.2" r="2.3" fill="${eye}"/>
      <path d="M10 20L12 21.6L14 20L16 21.6L18 20" stroke="#ffe484" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
  }
  return `<svg viewBox="0 0 28 28" width="${size}" height="${size}" fill="none">
    <path d="M5.5 10.5L3.5 4.5L9.5 8H18.5L24.5 4.5L22.5 10.5V18.5C22.5 22 18.8 24.5 14 24.5C9.2 24.5 5.5 22 5.5 18.5V10.5Z" fill="${fill}" stroke="${stroke}" stroke-width="1.9" stroke-linejoin="round"/>
    <path d="M11 8L14 11.5L17 8" stroke="${stroke}" stroke-width="1.5" stroke-linecap="round"/>
    <circle cx="10.5" cy="15" r="2.2" fill="${eye}"/>
    <circle cx="17.5" cy="15" r="2.2" fill="${eye}"/>
    <path d="M10.5 19.5H17.5" stroke="${stroke}" stroke-width="2" stroke-linecap="round"/>
  </svg>`;
}

function getFinalWaveFlagSvg(size = 18) {
  return `<svg viewBox="0 0 22 22" width="${size}" height="${size}" fill="none">
    <path d="M5 19V4" stroke="#f5c65b" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M5 4.5H17.5L14.5 8.8L17.5 13H5V4.5Z" fill="#e0a32e" stroke="#24180d" stroke-width="1.3" stroke-linejoin="round"/>
  </svg>`;
}

function getCatPawBadgeSvg(size = 28) {
  return `<svg viewBox="0 0 28 28" width="${size}" height="${size}" fill="none">
    <ellipse cx="14" cy="18.2" rx="6.2" ry="5.2" fill="#f5c65b" stroke="#1e1916" stroke-width="1.6"/>
    <circle cx="7.4" cy="12.2" r="2.5" fill="#f5c65b" stroke="#1e1916" stroke-width="1.5"/>
    <circle cx="11.8" cy="8.8" r="2.6" fill="#f5c65b" stroke="#1e1916" stroke-width="1.5"/>
    <circle cx="16.2" cy="8.8" r="2.6" fill="#f5c65b" stroke="#1e1916" stroke-width="1.5"/>
    <circle cx="20.6" cy="12.2" r="2.5" fill="#f5c65b" stroke="#1e1916" stroke-width="1.5"/>
  </svg>`;
}

// Handcrafted full-bleed scenic fantasy realm map SVG backdrops per Season (zero generic boxes!)
function getSeasonMapBackdropSvg(seasonId) {
  if (seasonId === 2) {
    // Frozen Kingdom Map: snowy mountain ridges, icy river, evergreen frost pines & aurora sky
    return `<svg viewBox="0 0 1000 460" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="m2bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1d395c"/><stop offset="45%" stop-color="#3b6e99"/><stop offset="100%" stop-color="#2a4c6e"/></linearGradient>
        <linearGradient id="aurora" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#5cf2ff" stop-opacity="0"/><stop offset="50%" stop-color="#7ef6d8" stop-opacity="0.28"/><stop offset="100%" stop-color="#7a9cff" stop-opacity="0"/></linearGradient>
      </defs>
      <rect width="1000" height="460" fill="url(#m2bg)"/>
      <path d="M0 78Q280 18 520 72Q780 120 1000 46V128Q740 165 480 108Q240 62 0 116Z" fill="url(#aurora)"/>
      <polygon points="-20,240 120,68 260,240" fill="#5e8db3"/><polygon points="120,68 162,126 78,126" fill="#e6f5ff"/>
      <polygon points="210,250 380,54 550,250" fill="#4f7ea6"/><polygon points="380,54 426,118 334,118" fill="#eef9ff"/>
      <polygon points="520,245 710,48 890,245" fill="#5b8bb3"/><polygon points="710,48 758,116 662,116" fill="#e6f5ff"/>
      <polygon points="790,245 940,74 1060,245" fill="#467399"/><polygon points="940,74 978,128 902,128" fill="#eef9ff"/>
      <path d="M0 198Q240 164 500 194Q760 224 1000 182V460H0Z" fill="#7aa6c4"/>
      <path d="M0 296Q260 258 530 298Q780 330 1000 282V460H0Z" fill="#6994b5"/>
      <path d="M0 365Q280 315 510 370Q750 420 1000 356V404Q750 456 500 408Q260 360 0 402Z" fill="#4ec7e8" opacity="0.48"/>
      <g fill="#2c5978" opacity="0.72">
        <polygon points="62,285 78,238 94,285"/><polygon points="124,410 142,358 160,410"/><polygon points="315,212 332,164 349,212"/>
        <polygon points="535,232 552,184 569,232"/><polygon points="810,224 828,174 846,224"/><polygon points="916,386 934,334 952,386"/>
      </g>
    </svg>`;
  }
  if (seasonId === 3) {
    // Volcanic Kingdom Map: caldera mountains, glowing lava rivers & dark basalt plains
    return `<svg viewBox="0 0 1000 460" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="m3bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#210d12"/><stop offset="48%" stop-color="#591f17"/><stop offset="100%" stop-color="#291716"/></linearGradient>
      </defs>
      <rect width="1000" height="460" fill="url(#m3bg)"/>
      <circle cx="840" cy="86" r="56" fill="#ff7a2b" opacity="0.24"/>
      <polygon points="-20,248 150,72 320,248" fill="#2e191a"/><polygon points="132,96 150,72 168,96 158,136 142,136" fill="#ff6e24"/>
      <polygon points="410,244 610,54 810,244" fill="#261416"/><polygon points="586,80 610,54 634,80 620,132 600,132" fill="#ff7b29"/>
      <polygon points="760,248 920,88 1060,248" fill="#331c1c"/>
      <path d="M0 198Q260 172 520 202Q780 228 1000 186V460H0Z" fill="#3a2422"/>
      <path d="M0 302Q280 264 540 304Q790 338 1000 288V460H0Z" fill="#2e1c1b"/>
      <path d="M148 228Q240 280 320 356Q420 426 540 388Q680 342 820 412" fill="none" stroke="#ff621c" stroke-width="26" stroke-linecap="round" opacity="0.72"/>
      <path d="M148 228Q240 280 320 356Q420 426 540 388Q680 342 820 412" fill="none" stroke="#ffcf54" stroke-width="8" stroke-linecap="round" opacity="0.85"/>
    </svg>`;
  }
  if (seasonId === 4) {
    // Moonlit Kingdom Map: full silver moon, starry indigo sky, bioluminescent cyan forest & glowing river
    return `<svg viewBox="0 0 1000 460" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="m4bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0d1630"/><stop offset="50%" stop-color="#1b3259"/><stop offset="100%" stop-color="#15323d"/></linearGradient>
      </defs>
      <rect width="1000" height="460" fill="url(#m4bg)"/>
      <circle cx="835" cy="76" r="40" fill="#e6f7ff" opacity="0.92"/>
      <circle cx="835" cy="76" r="68" fill="#7ef6e8" opacity="0.16"/>
      <path d="M0 194Q240 156 500 188Q760 220 1000 178V460H0Z" fill="#183847"/>
      <path d="M0 294Q270 256 540 296Q790 330 1000 282V460H0Z" fill="#132c38"/>
      <path d="M0 368Q250 322 500 374Q740 422 1000 358V398Q740 448 500 402Q250 356 0 398Z" fill="#46d4d8" opacity="0.34"/>
      <g opacity="0.82">
        <ellipse cx="122" cy="242" rx="28" ry="12" fill="#4ce3d4"/><rect x="117" y="248" width="10" height="22" fill="#3b3d63"/>
        <ellipse cx="430" cy="212" rx="24" ry="10" fill="#b47dff"/><rect x="426" y="218" width="8" height="20" fill="#3b3d63"/>
        <ellipse cx="786" cy="248" rx="30" ry="13" fill="#4ce3d4"/><rect x="781" y="255" width="10" height="24" fill="#3b3d63"/>
        <ellipse cx="290" cy="396" rx="26" ry="11" fill="#b47dff"/><rect x="286" y="402" width="8" height="20" fill="#3b3d63"/>
      </g>
    </svg>`;
  }
  if (seasonId === 5) {
    // Shadow Kingdom Map: gothic dark peaks, violet mist canyon, glowing magenta runes & monoliths
    return `<svg viewBox="0 0 1000 460" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="m5bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#12091f"/><stop offset="50%" stop-color="#33164d"/><stop offset="100%" stop-color="#1b1229"/></linearGradient>
      </defs>
      <rect width="1000" height="460" fill="url(#m5bg)"/>
      <circle cx="500" cy="96" r="88" fill="#ff4fa0" opacity="0.16"/>
      <polygon points="-20,248 110,68 230,248" fill="#1c112b"/>
      <polygon points="270,242 420,58 570,242" fill="#231436"/>
      <polygon points="620,246 790,62 960,246" fill="#1c112b"/>
      <path d="M0 198Q260 166 520 196Q770 226 1000 184V460H0Z" fill="#261938"/>
      <path d="M0 298Q270 264 530 302Q780 336 1000 286V460H0Z" fill="#1e132d"/>
      <path d="M0 374Q270 330 510 382Q750 428 1000 364V402Q750 454 510 410Q270 364 0 404Z" fill="#9b42e0" opacity="0.38"/>
      <g fill="#c964ff" opacity="0.65">
        <polygon points="154,234 166,184 178,234"/><polygon points="524,218 536,166 548,218"/><polygon points="848,232 860,178 872,232"/>
      </g>
    </svg>`;
  }
  // Default Season 1: Forest Kingdom Map (sunlit distant peaks, fluffy clouds, cozy cat castle on left, pine groves & winding river)
  return `<svg viewBox="0 0 1000 460" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="m1bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#3a74b5"/><stop offset="38%" stop-color="#9ad0e8"/><stop offset="56%" stop-color="#f2dfb8"/><stop offset="100%" stop-color="#356130"/></linearGradient>
      <radialGradient id="sunGlow" cx="86%" cy="16%" r="24%"><stop offset="0%" stop-color="#fff8d6" stop-opacity="0.95"/><stop offset="45%" stop-color="#ffe08c" stop-opacity="0.32"/><stop offset="100%" stop-color="#ffe08c" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="1000" height="460" fill="url(#m1bg)"/>
    <rect width="1000" height="460" fill="url(#sunGlow)"/>
    <circle cx="860" cy="72" r="28" fill="#fff7d4"/>
    <!-- Fluffy layered clouds -->
    <g fill="#fffaf0" opacity="0.82">
      <ellipse cx="180" cy="64" rx="46" ry="15"/><ellipse cx="152" cy="70" rx="28" ry="12"/><ellipse cx="212" cy="70" rx="30" ry="11"/>
      <ellipse cx="540" cy="54" rx="54" ry="16"/><ellipse cx="504" cy="60" rx="32" ry="12"/><ellipse cx="578" cy="60" rx="34" ry="12"/>
      <ellipse cx="730" cy="86" rx="34" ry="11"/><ellipse cx="755" cy="90" rx="22" ry="9"/>
    </g>
    <!-- Distant blue-green mountain range -->
    <polygon points="-30,210 120,104 270,210" fill="#5e879c" opacity="0.72"/>
    <polygon points="180,215 360,92 540,215" fill="#527c91" opacity="0.68"/>
    <polygon points="460,215 660,86 860,215" fill="#5e879c" opacity="0.72"/>
    <polygon points="730,215 910,98 1060,215" fill="#4f758a" opacity="0.76"/>
    <!-- Rolling sunlit meadow hills -->
    <path d="M0 172Q220 124 440 166Q700 122 1000 162V460H0Z" fill="#4f8541"/>
    <path d="M0 248Q260 206 520 244Q780 280 1000 228V460H0Z" fill="#3f7236"/>
    <path d="M0 330Q260 292 520 338Q780 378 1000 322V460H0Z" fill="#315e2c"/>
    <!-- Winding kingdom river with soft banks & wooden bridge -->
    <path d="M0 386Q240 342 490 392Q740 440 1000 378V422Q740 472 490 426Q240 380 0 422Z" fill="#2d8e99"/>
    <path d="M0 396Q240 354 490 404Q740 450 1000 390" fill="none" stroke="#8ef0f5" stroke-width="4" opacity="0.45"/>
    <!-- Cozy Cat Castle landmark silhouette on the far-left ridge -->
    <g transform="translate(24,142)" opacity="0.92">
      <rect x="18" y="34" width="52" height="36" fill="#d9cbb5" stroke="#5c4d3c" stroke-width="2"/>
      <polygon points="14,34 44,10 74,34" fill="#2e5278"/>
      <polygon points="24,22 30,6 38,20" fill="#2e5278"/><polygon points="64,22 58,6 50,20" fill="#2e5278"/>
      <rect x="4" y="42" width="16" height="28" fill="#cfc0a8"/><polygon points="2,42 12,24 22,42" fill="#2e5278"/>
      <rect x="68" y="42" width="16" height="28" fill="#cfc0a8"/><polygon points="66,42 76,24 86,42" fill="#2e5278"/>
      <path d="M36 70V54Q44 46 52 54V70Z" fill="#5c361a"/>
    </g>
    <!-- Layered storybook pine clusters -->
    <g fill="#214c24">
      <polygon points="122,232 138,192 154,232"/><polygon points="126,210 138,178 150,210"/>
      <polygon points="318,198 336,154 354,198"/><polygon points="322,174 336,142 350,174"/>
      <polygon points="528,208 546,164 564,208"/><polygon points="532,184 546,152 560,184"/>
      <polygon points="782,202 800,158 818,202"/><polygon points="786,178 800,146 814,178"/>
      <polygon points="224,358 240,318 256,358"/><polygon points="228,336 240,304 252,336"/>
      <polygon points="620,348 638,304 656,348"/><polygon points="624,324 638,292 652,324"/>
      <polygon points="894,354 912,310 930,354"/><polygon points="898,330 912,298 926,330"/>
    </g>
    <!-- Subtle compass rose watermark in bottom-left sky corner -->
    <g transform="translate(935,388)" opacity="0.22" stroke="#fff3cf" stroke-width="1.5" fill="none">
      <circle cx="0" cy="0" r="24"/><path d="M0 -30V30M-30 0H30"/>
      <polygon points="0,-24 5,-5 24,0 5,5 0,24 -5,5 -24,0 -5,-5" fill="#fff3cf" opacity="0.35"/>
    </g>
  </svg>`;
}

function formatDuration(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export class UIManager {
  constructor(game) {
    this.game = game;
    this.activePanel = null;
    this._bannerTimeout = null;
    this._bannerFadeTimeout = null;
    this._hideTimers = new WeakMap();
    this._rewardCallback = null;
    this._rewardPicking = false;
    this._lastSkillSig = null;
    this._lastRelicSig = null;
    this._lastBossKey = '';
    this._selectedLevelId = this.game.storage.getHighestUnlockedLevel();
    this._selectedSeasonId = getLevelConfig(this._selectedLevelId).seasonId;
    this._castleHitTimeout = null;
    this._authMode = 'login';
    this._authBusy = false;
    this._lastWaveMarkerSig = '';
    this._portraitHintDismissed = false;
    this._transitionTimers = [];
    this._transitionSeq = 0;
    this._vignetteTimeout = null;
    this._levelUpToastTimeout = null;
    this._bossHudVisible = false;

    this.el = {
      loading: document.getElementById('loading-screen'),
      loadingBar: document.getElementById('loading-bar'),
      authOverlay: document.getElementById('auth-overlay'),
      tabAuthLogin: document.getElementById('tab-auth-login'),
      tabAuthRegister: document.getElementById('tab-auth-register'),
      authForm: document.getElementById('auth-form'),
      authUsername: document.getElementById('auth-username'),
      authPassword: document.getElementById('auth-password'),
      btnAuthTogglePass: document.getElementById('btn-auth-toggle-pass'),
      authError: document.getElementById('auth-error'),
      btnAuthSubmit: document.getElementById('btn-auth-submit'),

      mainMenu: document.getElementById('main-menu-overlay'),
      menuAccountBar: document.getElementById('menu-account-bar'),
      menuAccountName: document.getElementById('menu-account-name'),
      menuSyncStatus: document.getElementById('menu-sync-status'),
      btnMenuLogout: document.getElementById('btn-menu-logout'),
      menuProgressPill: document.getElementById('menu-progress-pill'),
      btnMenuPlay: document.getElementById('btn-menu-play'),
      btnMenuPlaySub: document.getElementById('btn-menu-play-sub'),
      btnMenuLevels: document.getElementById('btn-menu-levels'),
      btnMenuSettings: document.getElementById('btn-menu-settings'),
      btnMenuCredits: document.getElementById('btn-menu-credits'),

      levelSelect: document.getElementById('level-select-overlay'),
      seasonTabs: document.getElementById('season-tabs'),
      seasonHeroTitle: document.getElementById('season-hero-title'),
      mapBackdrop: document.getElementById('map-art-backdrop'),
      roadSvg: document.getElementById('expedition-road-svg'),
      levelCardsGrid: document.getElementById('level-cards-grid'),
      expSelectedBadge: document.getElementById('exp-selected-badge'),
      expSelectedTitle: document.getElementById('exp-selected-title'),
      levelSelectedInfo: document.getElementById('level-selected-info'),
      btnLevelsBack: document.getElementById('btn-levels-back'),
      btnLaunchLevel: document.getElementById('btn-launch-level'),

      settingsBackdrop: document.getElementById('settings-backdrop'),
      btnCloseSettings: document.getElementById('btn-close-settings'),
      btnDoneSettings: document.getElementById('btn-done-settings'),
      sliderMaster: document.getElementById('slider-master'),
      sliderMusic: document.getElementById('slider-music'),
      sliderSfx: document.getElementById('slider-sfx'),
      valMaster: document.getElementById('val-master'),
      valMusic: document.getElementById('val-music'),
      valSfx: document.getElementById('val-sfx'),
      btnSetMusicToggle: document.getElementById('btn-set-music-toggle'),
      btnSetSfxToggle: document.getElementById('btn-set-sfx-toggle'),
      btnSetQuality: document.getElementById('btn-set-quality'),
      btnSetReducedMotion: document.getElementById('btn-set-reduced-motion'),
      btnSetResetCam: document.getElementById('btn-set-reset-cam'),
      portraitHint: document.getElementById('portrait-hint'),
      btnDismissPortrait: document.getElementById('btn-dismiss-portrait'),

      bossWarningVignette: document.getElementById('boss-warning-vignette'),
      levelupBurstToast: document.getElementById('levelup-burst-toast'),
      levelupBurstText: document.getElementById('levelup-burst-text'),
      sceneTransition: document.getElementById('scene-transition'),
      sceneTransBackdrop: document.getElementById('scene-trans-backdrop'),
      sceneTransBadge: document.getElementById('scene-trans-badge'),
      sceneTransTitle: document.getElementById('scene-trans-title'),
      sceneTransSub: document.getElementById('scene-trans-sub'),

      creditsBackdrop: document.getElementById('credits-backdrop'),
      btnCloseCredits: document.getElementById('btn-close-credits'),

      hudTop: document.getElementById('hud-top'),
      castleDock: document.getElementById('castle-hp-dock'),
      castleHpBox: document.getElementById('castle-hp-box'),
      castlePct: document.getElementById('hud-castle-pct'),
      castleTrail: document.getElementById('hud-castle-trail'),
      leftNav: document.getElementById('left-nav'),
      skillDock: document.getElementById('skill-slots-dock'),
      skillSlotCount: document.getElementById('skill-slot-count'),
      skillSlotsList: document.getElementById('skill-slots-list'),
      relicMiniStrip: document.getElementById('relic-mini-strip'),
      synergyStrip: document.getElementById('synergy-strip'),
      cameraHint: document.getElementById('camera-hint'),
      btnCloseCamHint: document.getElementById('btn-close-cam-hint'),

      stage: document.getElementById('hud-stage'),
      wave: document.getElementById('hud-wave'),
      waveBossTag: document.getElementById('hud-wave-boss-tag'),
      wavePips: document.getElementById('hud-wave-pips'),
      bossMarker: document.getElementById('hud-boss-marker'),
      enemies: document.getElementById('hud-enemies'),
      level: document.getElementById('hud-level'),
      xpText: document.getElementById('hud-xp-text'),
      xpBar: document.getElementById('hud-xp-bar'),
      castleHp: document.getElementById('hud-castle-hp'),
      castleBar: document.getElementById('hud-castle-bar'),
      gold: document.getElementById('hud-gold'),

      bossHud: document.getElementById('boss-hud'),
      bossIcon: document.getElementById('hud-boss-icon'),
      bossTier: document.getElementById('hud-boss-tier'),
      bossName: document.getElementById('hud-boss-name'),
      bossPhase: document.getElementById('hud-boss-phase'),
      bossHp: document.getElementById('hud-boss-hp'),
      bossBar: document.getElementById('hud-boss-bar'),

      btnSpeed: document.getElementById('btn-speed'),
      btnResetCam: document.getElementById('btn-reset-cam'),
      btnQuality: document.getElementById('btn-quality'),
      btnMusic: document.getElementById('btn-music'),
      btnAudio: document.getElementById('btn-audio'),
      btnHudSettings: document.getElementById('btn-hud-settings'),
      btnPause: document.getElementById('btn-pause'),
      btnNextWave: document.getElementById('btn-next-wave'),

      waveBanner: document.getElementById('wave-banner'),
      waveBannerIcon: document.getElementById('wave-banner-icon'),
      waveBannerSub: document.getElementById('wave-banner-sub'),
      waveBannerTitle: document.getElementById('wave-banner-title'),
      waveBannerHint: document.getElementById('wave-banner-hint'),

      trapBanner: document.getElementById('trap-banner'),
      trapBannerText: document.getElementById('trap-banner-text'),
      btnCancelTrap: document.getElementById('btn-cancel-trap'),

      panelBackdrop: document.getElementById('panel-backdrop'),
      panelTitle: document.getElementById('panel-title'),
      panelGold: document.getElementById('modal-gold-val'),
      panelBody: document.getElementById('panel-body'),
      btnClosePanel: document.getElementById('btn-close-panel'),

      rewardBackdrop: document.getElementById('reward-backdrop'),
      rewardSheet: document.getElementById('reward-sheet'),
      rewardKicker: document.getElementById('reward-kicker'),
      rewardTitle: document.getElementById('reward-title'),
      rewardCards: document.getElementById('reward-cards'),

      pauseBackdrop: document.getElementById('pause-backdrop'),
      pauseStats: document.getElementById('pause-stats'),
      btnResume: document.getElementById('btn-resume'),
      btnRestartPause: document.getElementById('btn-restart-pause'),
      btnPauseLevels: document.getElementById('btn-pause-levels'),
      btnPauseMenu: document.getElementById('btn-pause-menu'),

      victoryBackdrop: document.getElementById('victory-backdrop'),
      victoryKicker: document.getElementById('victory-kicker'),
      victoryTitle: document.getElementById('victory-title'),
      victorySub: document.getElementById('victory-sub'),
      victoryUnlockBanner: document.getElementById('victory-unlock-banner'),
      victoryStats: document.getElementById('victory-stats'),
      btnNextLevel: document.getElementById('btn-next-level'),
      btnReplayLevel: document.getElementById('btn-replay-level'),
      btnVictoryLevels: document.getElementById('btn-victory-levels'),
      btnVictoryMenu: document.getElementById('btn-victory-menu'),

      gameoverBackdrop: document.getElementById('gameover-backdrop'),
      gameoverStats: document.getElementById('gameover-stats'),
      btnRestartGameover: document.getElementById('btn-restart-gameover'),
      btnGameoverLevels: document.getElementById('btn-gameover-levels'),
      btnGameoverMenu: document.getElementById('btn-gameover-menu'),

      perfOverlay: document.getElementById('perf-overlay'),
    };

    this._bindEvents();
    this._syncAudioControls();
  }

  showReady() {
    this.el.loadingBar.style.width = '100%';
    const hasQaTrigger = import.meta.env.DEV && new URLSearchParams(window.location.search).has('qa');
    setTimeout(() => {
      this.el.loading.classList.add('hidden');
      if (this.game.auth.isLoggedIn() || hasQaTrigger) {
        // Instant entry to Main Menu with cached session (zero login flicker on refresh!)
        this.el.authOverlay.classList.add('hidden');
        this.handleModeChange(this.game.mode, this.game.state?.stageLevel || 1);
        this.handleAuthChange(this.game.auth.getSession(), this.game.auth.syncState);
        this.syncHud();
        if (this.game.auth.isLoggedIn()) {
          this.game.restoreCloudSession();
        }
      } else {
        this._openAuthGate('login');
      }
    }, 220);
  }

  _openAuthGate(mode = 'login', notice = '') {
    this.el.mainMenu.classList.add('hidden');
    this.el.levelSelect.classList.add('hidden');
    this.el.authOverlay.classList.remove('hidden');
    this._setAuthMode(mode);
    this._setAuthError(notice);
    this.el.authPassword.value = '';
    setTimeout(() => this.el.authUsername.focus(), 40);
  }

  _setAuthMode(mode) {
    this._authMode = mode === 'register' ? 'register' : 'login';
    const isReg = this._authMode === 'register';
    this.el.tabAuthLogin.classList.toggle('active', !isReg);
    this.el.tabAuthLogin.setAttribute('aria-selected', String(!isReg));
    this.el.tabAuthRegister.classList.toggle('active', isReg);
    this.el.tabAuthRegister.setAttribute('aria-selected', String(isReg));
    this.el.authPassword.autocomplete = isReg ? 'new-password' : 'current-password';
    this.el.btnAuthSubmit.textContent = isReg ? 'Daftar' : 'Masuk';
    this._setAuthError('');
  }

  _setAuthError(msg) {
    if (!msg) {
      this.el.authError.textContent = '';
      this.el.authError.classList.add('hidden');
    } else {
      this.el.authError.textContent = msg;
      this.el.authError.classList.remove('hidden');
    }
  }

  async _handleAuthSubmit(ev) {
    ev.preventDefault();
    if (this._authBusy) return;
    this.game.audio.unlock();

    const username = this.el.authUsername.value.trim();
    const password = this.el.authPassword.value;
    if (username.length < 3 || username.length > 24) {
      this._setAuthError('Nama harus 3 sampai 24 karakter.');
      this.el.authUsername.focus();
      return;
    }
    if (password.length < 4) {
      this._setAuthError('Kata sandi minimal 4 karakter.');
      this.el.authPassword.focus();
      return;
    }

    this._authBusy = true;
    this._setAuthError('');
    const isReg = this._authMode === 'register';
    this.el.btnAuthSubmit.disabled = true;
    this.el.btnAuthSubmit.textContent = isReg ? 'Mendaftar...' : 'Masuk...';

    const res = isReg
      ? await this.game.registerPlayer(username, password)
      : await this.game.loginPlayer(username, password);

    this._authBusy = false;
    this.el.btnAuthSubmit.disabled = false;
    this.el.btnAuthSubmit.textContent = isReg ? 'Daftar' : 'Masuk';

    if (!res.ok) {
      this._setAuthError(res.error || 'Nama atau kata sandi salah.');
      return;
    }

    this.game.audio.play('ui_start');
    this.el.authPassword.value = '';
    this.el.authOverlay.classList.add('hidden');
    this._selectedLevelId = this.game.storage.getHighestUnlockedLevel();
    this._selectedSeasonId = getLevelConfig(this._selectedLevelId).seasonId;
    this.handleModeChange('menu', this._selectedLevelId);
    this._syncAudioControls();
  }

  handleAuthChange(session, syncState = 'idle') {
    if (!session) {
      this.el.menuAccountBar.classList.add('hidden');
      if (syncState === 'expired') {
        this._openAuthGate('login', 'Sesi berakhir. Silakan masuk lagi.');
      }
      return;
    }
    this.el.menuAccountBar.classList.remove('hidden');
    this.el.menuAccountName.textContent = session.username || 'Komandan';
    if (syncState === 'syncing') {
      this.el.menuSyncStatus.textContent = 'Menyimpan';
      this.el.menuSyncStatus.className = 'menu-sync-pill syncing';
    } else if (syncState === 'offline') {
      this.el.menuSyncStatus.textContent = 'Luring';
      this.el.menuSyncStatus.className = 'menu-sync-pill offline';
    } else {
      this.el.menuSyncStatus.className = 'menu-sync-pill hidden';
    }
    this._selectedLevelId = this.game.storage.getHighestUnlockedLevel();
    this._selectedSeasonId = getLevelConfig(this._selectedLevelId).seasonId;
    this._refreshMainMenuMeta();
    this._syncAudioControls();
    if (!this.el.levelSelect.classList.contains('hidden')) {
      this._renderExpeditionMap();
    }
  }

  handleModeChange(mode, lv = 1, opts = {}) {
    const playing = mode === 'playing';
    const immediateHud = opts.immediateHud !== false;

    if (playing) {
      this._closeModal(this.el.mainMenu, null, true);
      this._closeModal(this.el.levelSelect, null, true);
    } else {
      this._closeModal(this.el.levelSelect, null, true);
      this._openModal(this.el.mainMenu);
    }

    const hudEls = [this.el.hudTop, this.el.castleDock, this.el.leftNav, this.el.skillDock, this.el.synergyStrip, this.el.cameraHint];
    for (const hEl of hudEls) {
      if (!hEl) continue;
      hEl.classList.remove('hud-reveal');
      hEl.classList.toggle('hidden', !playing || !immediateHud);
    }
    this.el.waveBanner.classList.add('hidden');
    this.el.trapBanner.classList.add('hidden');
    this.el.btnNextWave.classList.add('hidden');
    if (this.el.bossWarningVignette) this.el.bossWarningVignette.classList.add('hidden');
    if (this.el.levelupBurstToast) this.el.levelupBurstToast.classList.add('hidden');
    this._bossHudVisible = false;
    this.el.bossHud.classList.add('hidden');

    if (!playing) {
      this._clearGameModals();
      this._refreshMainMenuMeta();
      if (this.el.portraitHint) this.el.portraitHint.classList.add('hidden');
    } else {
      this._clearGameModals();
      this._lastSkillSig = null;
      this._lastRelicSig = null;
      this._lastWaveMarkerSig = '';
      this._updatePortraitHint();
      this.syncHud();
    }
  }

  // Smooth staggered reveal of gameplay HUD synchronized with the cinematic camera zoom-in!
  revealGameplayHud() {
    if (this.game.mode !== 'playing') return;
    const hudEls = [this.el.hudTop, this.el.castleDock, this.el.leftNav, this.el.skillDock, this.el.synergyStrip, this.el.cameraHint];
    for (const hEl of hudEls) {
      if (!hEl) continue;
      if (hEl.classList.contains('hidden')) {
        hEl.classList.remove('hidden');
        hEl.classList.add('hud-reveal');
      }
    }
    this._updatePortraitHint();
    this.syncHud();
  }

  // Coordinated Scene / Level / Season Transition Curtain -> 3D Cinematic Camera Zoom-In!
  launchLevelWithTransition(levelId, { bypassLock = false, isNewSeason = false } = {}) {
    const targetLv = Math.max(1, Math.min(50, Math.floor(Number(levelId) || 1)));
    if (!bypassLock && !this.game.storage.isLevelUnlocked(targetLv)) return;

    this._transitionTimers.forEach((id) => clearTimeout(id));
    this._transitionTimers = [];
    const seq = ++this._transitionSeq;

    const cfg = getLevelConfig(targetLv);
    const reduced = this.game.reducedMotion;
    const showCurtain = isNewSeason || this.game.mode === 'playing';

    // Fade out active menu/modals smoothly first
    this._closeModal(this.el.mainMenu);
    this._closeModal(this.el.levelSelect);
    this._clearGameModals();

    if (!showCurtain) {
      // Main Menu / Level Select -> Gameplay: sleek short fade-out + direct 3D cinematic camera zoom-in!
      const t1 = setTimeout(() => {
        this.game.startLevel(targetLv, bypassLock, { skipIntro: false, isNewSeason: false });
      }, reduced ? 40 : 210);
      this._transitionTimers.push(t1);
      return;
    }

    // Level-to-Level OR Season-to-Season transition curtain with illustrated environment preview
    const cur = this.el.sceneTransition;
    this.el.sceneTransBadge.textContent = isNewSeason ? `MEMASUKI ${cfg.seasonBadge.toUpperCase()}` : `${cfg.seasonBadge} · LEVEL ${cfg.id}`;
    this.el.sceneTransTitle.textContent = isNewSeason ? cfg.seasonName : cfg.name;
    this.el.sceneTransSub.textContent = isNewSeason
      ? `Wilayah baru dengan kastil, musik, dan pasukan musuh unik.`
      : cfg.bossCategory !== 'none'
        ? `Puncak Pertempuran: ${cfg.bossName}`
        : `Musuh Baru: ${cfg.newEnemyName}`;
    this.el.sceneTransBackdrop.innerHTML = getSeasonMapBackdropSvg(cfg.seasonId);
    cur.classList.toggle('is-season', isNewSeason);
    cur.classList.remove('is-leaving', 'hidden');
    void cur.offsetWidth;

    const afterSwapHoldMs = reduced ? 420 : isNewSeason ? 1150 : 620;
    let swapped = false;
    const runSwap = () => {
      if (swapped || seq !== this._transitionSeq) return;
      swapped = true;
      // Rebuild 3D level cleanly behind the already-painted curtain, then hold full reveal duration!
      this.game.startLevel(targetLv, bypassLock, {
        skipIntro: false,
        isNewSeason,
        introDelaySec: afterSwapHoldMs / 1000,
      });
      const tLeave = setTimeout(() => {
        if (seq !== this._transitionSeq) return;
        cur.classList.add('is-leaving');
        const tHide = setTimeout(() => {
          if (seq !== this._transitionSeq) return;
          cur.classList.remove('is-leaving', 'is-season');
          cur.classList.add('hidden');
        }, reduced ? 80 : 420);
        this._transitionTimers.push(tHide);
      }, afterSwapHoldMs);
      this._transitionTimers.push(tLeave);
    };

    // Wait 2 painted frames before synchronous 3D environment rebuild so the curtain always paints first!
    const tPaintFallback = setTimeout(runSwap, reduced ? 80 : 180);
    this._transitionTimers.push(tPaintFallback);
    requestAnimationFrame(() => {
      if (seq !== this._transitionSeq) return;
      requestAnimationFrame(() => {
        if (seq !== this._transitionSeq) return;
        const tAfterPaint = setTimeout(runSwap, reduced ? 40 : 110);
        this._transitionTimers.push(tAfterPaint);
      });
    });
  }

  showLevelUpBurst(newLevel) {
    const toast = this.el.levelupBurstToast;
    if (!toast) return;
    clearTimeout(this._levelUpToastTimeout);
    this.el.levelupBurstText.textContent = `Komandan Lv. ${newLevel}`;
    toast.classList.add('hidden');
    void toast.offsetWidth;
    toast.classList.remove('hidden');
    this._levelUpToastTimeout = setTimeout(() => {
      toast.classList.add('hidden');
    }, this.game.reducedMotion ? 160 : 480);
  }

  _updatePortraitHint() {
    if (!this.el.portraitHint) return;
    const isNarrowPortrait = window.innerWidth <= 640 && window.innerHeight > window.innerWidth;
    const show = this.game.mode === 'playing' && isNarrowPortrait && !this._portraitHintDismissed;
    this.el.portraitHint.classList.toggle('hidden', !show);
  }

  _openModal(el) {
    if (!el) return;
    const prevTimer = this._hideTimers.get(el);
    if (prevTimer) {
      clearTimeout(prevTimer);
      this._hideTimers.delete(el);
    }
    el.classList.remove('is-leaving', 'hidden');
    void el.offsetWidth;
  }

  _closeModal(el, onClosed = null, instant = false) {
    if (!el) {
      if (onClosed) onClosed();
      return;
    }
    const prevTimer = this._hideTimers.get(el);
    if (prevTimer) {
      clearTimeout(prevTimer);
      this._hideTimers.delete(el);
    }
    if (el.classList.contains('hidden')) {
      el.classList.remove('is-leaving');
      if (onClosed) onClosed();
      return;
    }
    if (instant) {
      el.classList.remove('is-leaving');
      el.classList.add('hidden');
      if (onClosed) onClosed();
      return;
    }
    el.classList.add('is-leaving');
    const timer = setTimeout(() => {
      this._hideTimers.delete(el);
      el.classList.remove('is-leaving');
      el.classList.add('hidden');
      if (onClosed) onClosed();
    }, 200);
    this._hideTimers.set(el, timer);
  }

  _clearGameModals() {
    this.closePanel(true);
    this._closeModal(this.el.pauseBackdrop, null, true);
    this._closeModal(this.el.gameoverBackdrop, null, true);
    this._closeModal(this.el.victoryBackdrop, null, true);
    this._closeModal(this.el.rewardBackdrop, null, true);
    this._rewardPicking = false;
    this.el.btnPause.textContent = 'Jeda';
  }

  _refreshMainMenuMeta() {
    const completed = this.game.storage.data.completedLevels.length;
    const nextLv = this.game.storage.getHighestUnlockedLevel();
    const cfg = getLevelConfig(nextLv);
    this.el.menuProgressPill.textContent = `${completed} / ${TOTAL_LEVELS} Level · ${cfg.seasonBadge}`;
    this.el.btnMenuPlaySub.textContent = `${cfg.seasonName} · Level ${nextLv}`;
  }

  openLevelSelect() {
    this.game.audio.unlock();
    this.game.audio.play('ui_modal');
    if (this.game.mode === 'playing') {
      this.game.returnToMenu();
    }
    this._closeModal(this.el.mainMenu);
    if (!this.game.storage.isLevelUnlocked(this._selectedLevelId)) {
      this._selectedLevelId = this.game.storage.getHighestUnlockedLevel();
    }
    this._selectedSeasonId = getLevelConfig(this._selectedLevelId).seasonId;
    this._renderExpeditionMap();
    this._openModal(this.el.levelSelect);
  }

  _renderExpeditionMap() {
    // 1. 5 Season Ribbon Tabs in Topbar
    const tabsEl = this.el.seasonTabs;
    tabsEl.innerHTML = '';
    const shortNames = ['Rimba', 'Beku', 'Vulkanik', 'Bulan', 'Bayangan'];
    for (const season of SEASONS) {
      const sLevels = getSeasonLevels(season.id);
      const doneCount = sLevels.filter((lv) => this.game.storage.isLevelCompleted(lv.id)).length;
      const isActive = season.id === this._selectedSeasonId;

      const tab = document.createElement('button');
      tab.type = 'button';
      tab.role = 'tab';
      tab.setAttribute('aria-selected', String(isActive));
      tab.className = `season-ribbon-btn ${isActive ? 'active' : ''}`;
      tab.dataset.seasonId = String(season.id);
      tab.innerHTML = `<span>${season.id}. ${shortNames[season.id - 1]}</span><span class="season-ribbon-count">${doneCount}/10</span>`;
      tab.addEventListener('click', () => {
        this.game.audio.unlock();
        this.game.audio.play('ui_click');
        this._selectedSeasonId = season.id;
        const openInSeason = sLevels.filter((lv) => this.game.storage.isLevelUnlocked(lv.id));
        this._selectedLevelId = openInSeason.length > 0 ? openInSeason[openInSeason.length - 1].id : sLevels[0].id;
        this._renderExpeditionMap();
      });
      tabsEl.appendChild(tab);
    }

    // 2. Scenic Realm Backdrop & Header Info
    const activeSeason = getSeasonConfig(this._selectedSeasonId);
    const seasonLevels = getSeasonLevels(activeSeason.id);
    this.el.seasonHeroTitle.textContent = `${activeSeason.badge}: ${activeSeason.name}`;
    this.el.mapBackdrop.innerHTML = getSeasonMapBackdropSvg(activeSeason.id);

    // 3. Winding Expedition Road SVG connecting all 10 Waypoint Nodes
    let roadHtml = '';
    for (let i = 0; i < MAP_WAYPOINTS.length - 1; i++) {
      const a = MAP_WAYPOINTS[i];
      const b = MAP_WAYPOINTS[i + 1];
      const x1 = a.x * 10;
      const y1 = a.y * 4.6;
      const x2 = b.x * 10;
      const y2 = b.y * 4.6;
      const mx = (x1 + x2) * 0.5;
      const my = (y1 + y2) * 0.5 + (i % 2 === 0 ? -24 : 24);
      const nextLvUnlocked = this.game.storage.isLevelUnlocked(seasonLevels[i + 1].id);
      const d = `M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`;
      roadHtml += `<path d="${d}" fill="none" stroke="rgba(14,10,8,0.65)" stroke-width="12" stroke-linecap="round"/>`;
      roadHtml += nextLvUnlocked
        ? `<path d="${d}" fill="none" stroke="#f0be4a" stroke-width="5.5" stroke-linecap="round"/>`
        : `<path d="${d}" fill="none" stroke="#857b70" stroke-width="4" stroke-dasharray="10 10" stroke-linecap="round" opacity="0.72"/>`;
    }
    this.el.roadSvg.innerHTML = roadHtml;

    // 4. 10 Organic Map Waypoint Nodes (Medallions, Bronze Mid-Boss Keep, Gold Major-Boss Citadel)
    const layer = this.el.levelCardsGrid;
    layer.innerHTML = '';
    const highestOpen = this.game.storage.getHighestUnlockedLevel();

    seasonLevels.forEach((cfg, idx) => {
      const pt = MAP_WAYPOINTS[idx];
      const unlocked = this.game.storage.isLevelUnlocked(cfg.id);
      const completed = this.game.storage.isLevelCompleted(cfg.id);
      const selected = this._selectedLevelId === cfg.id;
      const isCurrentTarget = cfg.id === highestOpen;
      const tierClass = cfg.bossCategory === 'major' ? 'tier-major' : cfg.bossCategory === 'middle' ? 'tier-middle' : '';

      const node = document.createElement('button');
      node.type = 'button';
      node.className = `map-node ${tierClass} ${unlocked ? 'unlocked' : 'locked'} ${completed ? 'completed' : ''} ${selected ? 'selected' : ''}`;
      node.style.left = `${pt.x}%`;
      node.style.top = `${pt.y}%`;
      node.style.animationDelay = `${idx * 0.035}s`;
      node.dataset.levelId = String(cfg.id);
      node.setAttribute(
        'aria-label',
        `Level ${cfg.id} ${cfg.name} (${completed ? 'Selesai' : unlocked ? 'Terbuka' : 'Terkunci'})`
      );

      let discContent = `${cfg.id}`;
      let cornerBadge = '';
      if (cfg.bossCategory === 'middle') {
        discContent = getBossFaceSvg(cfg.bossId, 34, 'middle');
      } else if (cfg.bossCategory === 'major') {
        discContent = getBossFaceSvg(cfg.bossId, 40, 'major');
      } else if (!unlocked) {
        discContent = `<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><rect x="4" y="9" width="12" height="9" rx="2" fill="currentColor"/><path d="M6.5 9V6.5C6.5 4.6 8.1 3 10 3C11.9 3 13.5 4.6 13.5 6.5V9" stroke="currentColor" stroke-width="2" fill="none"/></svg>`;
      }

      if (completed) {
        cornerBadge = `<span class="map-node-star" aria-hidden="true">★</span>`;
      } else if (!unlocked && cfg.bossCategory !== 'none') {
        cornerBadge = `<span class="map-node-star" style="background:#2b272c;color:#d9d0c7" aria-hidden="true"><svg viewBox="0 0 20 20" width="11" height="11"><rect x="4" y="9" width="12" height="9" rx="2" fill="currentColor"/><path d="M6.5 9V6.5C6.5 4.6 8.1 3 10 3C11.9 3 13.5 4.6 13.5 6.5V9" stroke="currentColor" stroke-width="2.2" fill="none"/></svg></span>`;
      }
      const pointerHtml = isCurrentTarget ? `<span class="map-node-pointer">Aktif</span>` : '';
      const tagText = cfg.bossCategory === 'major'
        ? `Bos Utama · Lv.${cfg.id}`
        : cfg.bossCategory === 'middle'
          ? `Bos Tengah · Lv.${cfg.id}`
          : cfg.newEnemyName;

      node.innerHTML = `
        ${pointerHtml}
        <span class="map-node-disc">${discContent}${cornerBadge}</span>
        <span class="map-node-tag">${tagText}</span>
      `;

      // Allow inspecting locked nodes in the footer too, while only unlocked nodes can be launched!
      node.addEventListener('click', () => {
        this.game.audio.unlock();
        this.game.audio.play('ui_click');
        this._selectedLevelId = cfg.id;
        this._renderExpeditionMap();
      });
      layer.appendChild(node);
    });

    // 5. Compact Bottom Expedition Command Strip
    const activeCfg = getLevelConfig(this._selectedLevelId);
    const canLaunch = this.game.storage.isLevelUnlocked(activeCfg.id);
    const isReplay = this.game.storage.isLevelCompleted(activeCfg.id);

    this.el.expSelectedBadge.className = `exp-badge ${activeCfg.bossCategory === 'major' ? 'is-major' : activeCfg.bossCategory === 'middle' ? 'is-middle' : ''}`;
    this.el.expSelectedBadge.textContent = activeCfg.bossCategory === 'major'
      ? `Bos Utama · Lv.${activeCfg.id}`
      : activeCfg.bossCategory === 'middle'
        ? `Bos Menengah · Lv.${activeCfg.id}`
        : `${activeCfg.seasonBadge} · Lv.${activeCfg.id}`;

    this.el.expSelectedTitle.textContent = activeCfg.name;
    if (!canLaunch) {
      this.el.levelSelectedInfo.textContent = `Terkunci. Selesaikan Level ${activeCfg.id - 1} terlebih dahulu untuk membuka wilayah ini.`;
    } else if (activeCfg.bossCategory !== 'none') {
      const role = ENEMY_TYPES[activeCfg.bossId]?.role || 'Bos Musim';
      this.el.levelSelectedInfo.textContent = `Hadapi ${activeCfg.bossName} (${role}) di puncak Gelombang ${WAVES_PER_LEVEL}!`;
    } else {
      this.el.levelSelectedInfo.textContent = `Musuh Baru: ${activeCfg.newEnemyName} (${activeCfg.newEnemyRole}) · ${activeCfg.cumulativeRoster.length} jenis musuh aktif`;
    }

    this.el.btnLaunchLevel.disabled = !canLaunch;
    this.el.btnLaunchLevel.textContent = !canLaunch
      ? `Level ${activeCfg.id} Terkunci`
      : isReplay
        ? `Mainkan Ulang Level ${activeCfg.id}`
        : `Mainkan Level ${activeCfg.id}`;
  }

  openSettings() {
    this.game.audio.unlock();
    this.game.audio.play('ui_modal');
    this._syncAudioControls();
    this._openModal(this.el.settingsBackdrop);
  }

  closeSettings() {
    this.game.audio.play('ui_click');
    this._closeModal(this.el.settingsBackdrop);
  }

  _syncAudioControls() {
    const a = this.game.storage.data.audio;
    const mPct = Math.round(a.masterVolume * 100);
    const muPct = Math.round(a.musicVolume * 100);
    const sPct = Math.round(a.sfxVolume * 100);

    this.el.sliderMaster.value = String(mPct);
    this.el.sliderMusic.value = String(muPct);
    this.el.sliderSfx.value = String(sPct);
    this.el.valMaster.textContent = `${mPct}%`;
    this.el.valMusic.textContent = `${muPct}%`;
    this.el.valSfx.textContent = `${sPct}%`;

    const qLabels = { auto: 'Auto', high: 'Tinggi', medium: 'Sedang', low: 'Rendah' };
    const qTier = qLabels[this.game.quality] || 'Sedang';
    const qMode = this.game.qualityMode || this.game.quality;
    const qLabel = qMode === 'auto' ? `Auto (${qTier})` : qLabels[qMode] || qTier;
    this.el.btnSetMusicToggle.textContent = `Musik: ${a.musicEnabled ? 'Aktif' : 'Mati'}`;
    this.el.btnSetSfxToggle.textContent = `Efek Suara: ${a.sfxEnabled ? 'Aktif' : 'Bisu'}`;
    this.el.btnSetQuality.textContent = `Grafis: ${qLabel}`;
    if (this.el.btnSetReducedMotion) {
      const rm = !!this.game.reducedMotion;
      this.el.btnSetReducedMotion.textContent = `Gerak Minimal: ${rm ? 'Aktif' : 'Mati'}`;
      document.body.classList.toggle('reduced-motion', rm);
    }

    this.el.btnMusic.textContent = a.musicEnabled ? 'Musik' : 'Musik Off';
    this.el.btnMusic.classList.toggle('muted', !a.musicEnabled);
    this.el.btnAudio.textContent = a.sfxEnabled ? 'Suara' : 'Bisu';
    this.el.btnAudio.classList.toggle('muted', !a.sfxEnabled);
    this.el.btnQuality.textContent = qMode === 'auto' ? 'Auto' : qTier;
  }

  flashCastleHpBar(amount, ratio) {
    if (!this.el.castleHpBox) return;
    if (amount >= 30 || ratio <= 0.35) {
      this.el.castleHpBox.classList.remove('hit-heavy');
      void this.el.castleHpBox.offsetWidth;
      this.el.castleHpBox.classList.add('hit-heavy');
      clearTimeout(this._castleHitTimeout);
      this._castleHitTimeout = setTimeout(() => {
        this.el.castleHpBox.classList.remove('hit-heavy');
      }, 360);
    }
  }

  _bindEvents() {
    this.el.mainMenu.querySelectorAll('button[data-hover]').forEach((btn) => {
      btn.addEventListener('pointerenter', () => {
        this.game.onMenuHover(btn.dataset.hover || 'idle');
        this.game.audio.play('ui_hover');
      });
      btn.addEventListener('pointerleave', () => this.game.onMenuHover('idle'));
    });

    this.el.btnMenuPlay.addEventListener('click', () => {
      this.game.audio.unlock();
      const targetLv = this.game.storage.getHighestUnlockedLevel();
      this.launchLevelWithTransition(targetLv);
    });
    this.el.btnMenuLevels.addEventListener('click', () => this.openLevelSelect());
    this.el.btnMenuSettings.addEventListener('click', () => this.openSettings());
    this.el.btnMenuCredits.addEventListener('click', () => {
      this.game.audio.unlock();
      this.game.audio.play('ui_modal');
      this._openModal(this.el.creditsBackdrop);
    });
    this.el.btnCloseCredits.addEventListener('click', () => {
      this.game.audio.play('ui_click');
      this._closeModal(this.el.creditsBackdrop);
    });
    this.el.creditsBackdrop.addEventListener('click', (ev) => {
      if (ev.target === this.el.creditsBackdrop) this._closeModal(this.el.creditsBackdrop);
    });

    this.el.btnLevelsBack.addEventListener('click', () => {
      this.game.audio.play('ui_click');
      this._closeModal(this.el.levelSelect, () => {
        this._refreshMainMenuMeta();
        this._openModal(this.el.mainMenu);
      });
    });

    this.el.tabAuthLogin.addEventListener('click', () => {
      this.game.audio.unlock();
      this.game.audio.play('ui_click');
      this._setAuthMode('login');
    });
    this.el.tabAuthRegister.addEventListener('click', () => {
      this.game.audio.unlock();
      this.game.audio.play('ui_click');
      this._setAuthMode('register');
    });
    this.el.btnAuthTogglePass.addEventListener('click', () => {
      const showing = this.el.authPassword.type === 'text';
      this.el.authPassword.type = showing ? 'password' : 'text';
      this.el.btnAuthTogglePass.textContent = showing ? 'Lihat' : 'Tutup';
    });
    this.el.authForm.addEventListener('submit', (ev) => this._handleAuthSubmit(ev));
    this.el.btnMenuLogout.addEventListener('click', async () => {
      this.game.audio.play('ui_click');
      await this.game.logoutPlayer();
      this._openAuthGate('login');
    });
    this.el.btnLaunchLevel.addEventListener('click', () => {
      if (this.game.storage.isLevelUnlocked(this._selectedLevelId)) {
        this.launchLevelWithTransition(this._selectedLevelId);
      }
    });

    const onSlider = (input, key) => {
      input.addEventListener('input', () => {
        this.game.audio.unlock();
        this.game.updateAudioSettings({ [key]: Number(input.value) / 100 });
        this._syncAudioControls();
      });
    };
    onSlider(this.el.sliderMaster, 'masterVolume');
    onSlider(this.el.sliderMusic, 'musicVolume');
    onSlider(this.el.sliderSfx, 'sfxVolume');

    this.el.btnSetMusicToggle.addEventListener('click', () => {
      this.game.audio.unlock();
      this.game.updateAudioSettings({ musicEnabled: !this.game.storage.data.audio.musicEnabled });
      this._syncAudioControls();
      this.game.audio.play('ui_click');
    });
    this.el.btnSetSfxToggle.addEventListener('click', () => {
      this.game.audio.unlock();
      this.game.updateAudioSettings({ sfxEnabled: !this.game.storage.data.audio.sfxEnabled });
      this._syncAudioControls();
      this.game.audio.play('ui_click');
    });
    this.el.btnSetQuality.addEventListener('click', () => {
      this.game.toggleQuality();
      this._syncAudioControls();
      this.game.audio.play('ui_click');
    });
    if (this.el.btnSetReducedMotion) {
      this.el.btnSetReducedMotion.addEventListener('click', () => {
        this.game.setReducedMotion(!this.game.reducedMotion);
        this._syncAudioControls();
        this.game.audio.play('ui_click');
      });
    }
    if (this.el.btnSetResetCam) {
      this.el.btnSetResetCam.addEventListener('click', () => {
        this.game.audio.play('ui_click');
        this.game.resetCamera(false);
        this.closeSettings();
      });
    }
    if (this.el.btnDismissPortrait) {
      this.el.btnDismissPortrait.addEventListener('click', () => {
        this._portraitHintDismissed = true;
        this.el.portraitHint.classList.add('hidden');
      });
    }
    window.addEventListener('resize', () => this._updatePortraitHint());
    this.el.btnCloseSettings.addEventListener('click', () => this.closeSettings());
    this.el.btnDoneSettings.addEventListener('click', () => this.closeSettings());
    this.el.settingsBackdrop.addEventListener('click', (ev) => {
      if (ev.target === this.el.settingsBackdrop) this.closeSettings();
    });

    const orbs = this.el.leftNav.querySelectorAll('.nav-orb');
    orbs.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.game.audio.unlock();
        this.game.audio.play('ui_modal');
        const panelId = btn.dataset.panel;
        if (this.activePanel === panelId) this.closePanel();
        else this.openPanel(panelId);
      });
    });

    this.el.btnClosePanel.addEventListener('click', () => {
      this.game.audio.play('ui_click');
      this.closePanel();
    });
    this.el.panelBackdrop.addEventListener('click', (ev) => {
      if (ev.target === this.el.panelBackdrop) this.closePanel();
    });

    this.el.btnSpeed.addEventListener('click', () => {
      this.game.audio.unlock();
      this.game.audio.play('ui_click');
      const spd = this.game.toggleSpeed();
      this.el.btnSpeed.textContent = `${spd}x`;
      this.el.btnSpeed.classList.toggle('active', spd > 1);
    });

    this.el.btnResetCam.addEventListener('click', () => {
      this.game.audio.play('ui_click');
      this.game.resetCamera(false);
    });

    this.el.btnCloseCamHint.addEventListener('click', () => {
      this.el.cameraHint.classList.add('hidden');
    });

    this.el.btnQuality.addEventListener('click', () => {
      this.game.audio.play('ui_click');
      this.game.toggleQuality();
      this._syncAudioControls();
    });

    this.el.btnMusic.addEventListener('click', () => {
      this.game.audio.unlock();
      this.game.updateAudioSettings({ musicEnabled: !this.game.storage.data.audio.musicEnabled });
      this._syncAudioControls();
      this.game.audio.play('ui_click');
    });

    this.el.btnAudio.addEventListener('click', () => {
      this.game.audio.unlock();
      this.game.updateAudioSettings({ sfxEnabled: !this.game.storage.data.audio.sfxEnabled });
      this._syncAudioControls();
      this.game.audio.play('ui_click');
    });

    this.el.btnHudSettings.addEventListener('click', () => this.openSettings());

    this.el.btnPause.addEventListener('click', () => this.togglePauseModal());
    this.el.btnResume.addEventListener('click', () => this.togglePauseModal());

    const clearPendingTransitions = () => {
      this._transitionSeq += 1;
      this._transitionTimers.forEach((id) => clearTimeout(id));
      this._transitionTimers = [];
      if (this.el.sceneTransition) {
        this.el.sceneTransition.classList.remove('is-leaving', 'is-season');
        this.el.sceneTransition.classList.add('hidden');
      }
    };

    const doRestart = () => {
      clearPendingTransitions();
      this.game.audio.play('ui_start');
      this._clearGameModals();
      this.game.restartCurrentLevel();
      this.syncHud();
    };
    this.el.btnRestartPause.addEventListener('click', doRestart);
    this.el.btnRestartGameover.addEventListener('click', doRestart);
    this.el.btnReplayLevel.addEventListener('click', doRestart);

    const goLevels = () => {
      clearPendingTransitions();
      this.openLevelSelect();
    };
    const goMenu = () => {
      clearPendingTransitions();
      this.game.audio.play('ui_click');
      this.game.returnToMenu();
    };
    this.el.btnPauseLevels.addEventListener('click', goLevels);
    this.el.btnVictoryLevels.addEventListener('click', goLevels);
    this.el.btnGameoverLevels.addEventListener('click', goLevels);
    this.el.btnPauseMenu.addEventListener('click', goMenu);
    this.el.btnVictoryMenu.addEventListener('click', goMenu);
    this.el.btnGameoverMenu.addEventListener('click', goMenu);

    this.el.btnNextLevel.addEventListener('click', () => {
      const curLv = this.game.state?.stageLevel || 1;
      const nextLv = Math.min(50, curLv + 1);
      const isNewSeason = getLevelConfig(nextLv).seasonId !== getLevelConfig(curLv).seasonId;
      this.launchLevelWithTransition(nextLv, { isNewSeason });
    });

    this.el.btnNextWave.addEventListener('click', () => {
      this.game.audio.unlock();
      this.game.audio.play('ui_click');
      this.game.startNextWaveNow();
    });

    this.el.btnCancelTrap.addEventListener('click', () => {
      this.game.cancelTrapPlacement();
    });

    window.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        if (!this.el.settingsBackdrop.classList.contains('hidden')) this.closeSettings();
        else if (!this.el.creditsBackdrop.classList.contains('hidden')) this._closeModal(this.el.creditsBackdrop);
        else if (this.game.mode !== 'playing') {
          if (!this.el.levelSelect.classList.contains('hidden')) {
            this._closeModal(this.el.levelSelect, () => {
              this._refreshMainMenuMeta();
              this._openModal(this.el.mainMenu);
            });
          }
        } else if (this.game.traps.placingType) this.game.cancelTrapPlacement();
        else if (this.activePanel) this.closePanel();
        else if (!this.el.pauseBackdrop.classList.contains('hidden')) this.togglePauseModal();
        return;
      }

      if (ev.key === 'F3') {
        ev.preventDefault();
        this.game.showPerf = !this.game.showPerf;
        this.el.perfOverlay.classList.toggle('hidden', !this.game.showPerf);
        return;
      }

      if (this.game.mode !== 'playing' || this.game.gameOver || this.game.victory || !this.el.rewardBackdrop.classList.contains('hidden')) return;

      const k = ev.key.toLowerCase();
      if (k === 'c') this.game.resetCamera(false);
      else if (k === 'p') this.togglePauseModal();
      else if (k === '1') this.game.triggerAbility('arrowRain');
      else if (k === '2') this.game.triggerAbility('fireMeteor');
      else if (k === '3') this.game.triggerAbility('lionRoar');
      else if (k === 'q') this.openPanel('cats');
      else if (k === 'e') this.openPanel('defense');
      else if (k === 'r') this.openPanel('traps');
    });
  }

  togglePauseModal() {
    if (this.game.gameOver || this.game.victory) return;
    this.closePanel();
    const isPaused = this.game.togglePause();
    this.el.btnPause.textContent = isPaused ? 'Lanjut' : 'Jeda';
    if (isPaused) {
      const st = this.game.state;
      this.el.pauseStats.innerHTML = `
        <div class="stat-chip"><span>Musim &amp; Level</span><strong>M${st.seasonId} · Lv.${st.stageLevel}</strong></div>
        <div class="stat-chip"><span>Gelombang</span><strong>${st.wave}/${WAVES_PER_LEVEL}</strong></div>
        <div class="stat-chip"><span>Monster Kalah</span><strong>${st.enemiesKilled}</strong></div>
        <div class="stat-chip"><span>Skill Aktif</span><strong>${st.skillSlots.length}/${MAX_SKILL_SLOTS}</strong></div>
      `;
      this._openModal(this.el.pauseBackdrop);
      this.el.btnResume.focus();
    } else {
      this._closeModal(this.el.pauseBackdrop);
    }
  }

  openPanel(panelId) {
    if (!PANEL_META[panelId] || this.game.gameOver || this.game.victory) return;
    if (this.game.traps.placingType) this.game.cancelTrapPlacement();
    this.activePanel = panelId;
    const meta = PANEL_META[panelId];
    this.el.panelTitle.textContent = meta.title;
    this._openModal(this.el.panelBackdrop);

    this.el.leftNav.querySelectorAll('.nav-orb').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset.panel === panelId);
    });

    this.renderPanelBody(true);
    this.el.btnClosePanel.focus();
  }

  closePanel(instant = false) {
    this.activePanel = null;
    this._closeModal(this.el.panelBackdrop, null, instant);
    this.el.leftNav.querySelectorAll('.nav-orb').forEach((btn) => btn.classList.remove('selected'));
  }

  _renderSkillSlotsDock() {
    const slots = this.game.state.skillSlots;
    const sig = slots.map((s) => `${s.id}:${s.level}`).join('|');
    if (sig !== this._lastSkillSig) {
      this._lastSkillSig = sig;
      this.el.skillSlotCount.textContent = `${slots.length}/${MAX_SKILL_SLOTS}`;
      const list = this.el.skillSlotsList;
      list.innerHTML = '';

      for (let i = 0; i < MAX_SKILL_SLOTS; i++) {
        const slot = slots[i];
        if (!slot) {
          const empty = document.createElement('div');
          empty.className = 'skill-slot-item empty';
          empty.title = `Slot Skill ${i + 1} (Kosong)`;
          empty.innerHTML = `<span class="slot-empty-num">${i + 1}</span>`;
          list.appendChild(empty);
        } else {
          const def = SKILLS[slot.id];
          const item = document.createElement('div');
          item.className = `skill-slot-item filled rarity-${def.rarity}`;
          const curDesc = def.levelEffects[slot.level] || def.desc;
          item.title = `${def.name} (Lv. ${slot.level}/${def.maxLevel}): ${curDesc}`;
          item.setAttribute('aria-label', `${def.name} Level ${slot.level} dari ${def.maxLevel}`);
          item.innerHTML = `
            <img class="slot-art" src="${getCardArtUrl(def.art)}" width="62" height="40" alt="${def.name}" />
            <div class="slot-stars" aria-hidden="true">${renderStarsHtml(slot.level, def.maxLevel)}</div>
          `;
          list.appendChild(item);
        }
      }
    }

    const relics = this.game.state.relics;
    const rSig = relics.map((r) => r.id).join('|');
    if (rSig !== this._lastRelicSig) {
      this._lastRelicSig = rSig;
      const strip = this.el.relicMiniStrip;
      if (relics.length === 0) {
        strip.classList.add('hidden');
        strip.innerHTML = '';
      } else {
        strip.classList.remove('hidden');
        strip.innerHTML = relics
          .map(
            (r) =>
              `<div class="relic-mini-badge rarity-${r.rarity}" title="${r.name}: ${r.desc}"><img src="${getCardArtUrl(r.art)}" width="28" height="28" alt="${r.name}" /></div>`
          )
          .join('');
      }
    }
  }

  renderPanelBody(animateCards = false) {
    if (!this.activePanel) return;
    const st = this.game.state;
    this.el.panelGold.textContent = st.gold;
    const body = this.el.panelBody;
    body.innerHTML = '';

    const applyCardEnter = () => {
      if (!animateCards) return;
      body.querySelectorAll('.upgrade-card').forEach((card, idx) => {
        card.classList.add('card-enter');
        card.style.animationDelay = `${0.04 + Math.min(idx, 5) * 0.045}s`;
      });
    };

    if (this.activePanel === 'cats') {
      const grid = document.createElement('div');
      grid.className = 'card-list';
      for (const classId of Object.keys(CAT_CLASSES)) {
        const def = CAT_CLASSES[classId];
        const count = st.catCounts[classId];
        const lv = st.catLevels[classId];
        const recruitCost = this.game.getRecruitCost(classId);
        const upCost = this.game.getCatUpgradeCost(classId);
        const canRecruit = count < def.maxCount && st.gold >= recruitCost;
        const canUp = count > 0 && st.gold >= upCost;

        const card = document.createElement('article');
        card.className = 'upgrade-card cat-card';
        card.innerHTML = `
          <div class="card-media-row">
            <img class="card-thumb" src="${getCardArtUrl(def.art)}" width="82" height="58" alt="${def.name}" />
            <div class="card-media-info">
              <div class="card-top">
                <h3>${def.name}</h3>
                <div class="cat-badges">
                  <span class="pill-count">${count}/${def.maxCount}</span>
                  <span class="pill-lv">Lv. ${lv}</span>
                </div>
              </div>
              <span class="card-meta">${def.role} (${def.damageType})</span>
            </div>
          </div>
          <p class="card-desc">${def.desc}</p>
          <div class="card-actions">
            <button type="button" class="btn-buy" data-action="recruit" data-id="${classId}" ${canRecruit ? '' : 'disabled'}>
              ${count >= def.maxCount ? 'Pasukan Penuh' : `Rekrut (${recruitCost} Emas)`}
            </button>
            <button type="button" class="btn-upgrade" data-action="upcat" data-id="${classId}" ${canUp ? '' : 'disabled'}>
              ${count === 0 ? 'Rekrut Dahulu' : `Lv.${lv + 1} (${upCost} Emas)`}
            </button>
          </div>
        `;
        grid.appendChild(card);
      }
      body.appendChild(grid);
      applyCardEnter();

      body.querySelectorAll('button[data-action]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.id;
          const ok = btn.dataset.action === 'recruit' ? this.game.recruitCat(id) : this.game.upgradeCat(id);
          if (ok) this.renderPanelBody();
        });
      });
      return;
    }

    if (this.activePanel === 'defense') {
      const grid = document.createElement('div');
      grid.className = 'card-list';
      for (const u of Object.values(CASTLE_SERVICES).filter((svc) => svc.category === 'defense')) {
        const lv = st.castleServices[u.id] || 0;
        const cost = this.game.getUpgradeCost(u.id);
        const maxed = !u.repeatable && lv >= u.maxLevel;
        const fullHpBlock = u.id === 'castleRepair' && st.castleHp >= st.castleMaxHp;
        const affordable = !maxed && !fullHpBlock && st.gold >= cost;

        const card = document.createElement('article');
        card.className = `upgrade-card rarity-${u.rarity}`;
        card.innerHTML = `
          <div class="card-media-row">
            <img class="card-thumb" src="${getCardArtUrl(u.art)}" width="82" height="58" alt="${u.name}" />
            <div class="card-media-info">
              <div class="card-top">
                <h3>${u.name}</h3>
                <span class="pill-lv">${u.repeatable ? 'Siap Pakai' : `Lv. ${lv}/${u.maxLevel}`}</span>
              </div>
              <span class="card-meta">${u.tag}</span>
            </div>
          </div>
          <p class="card-desc">${u.desc}</p>
          <div class="card-actions">
            <button type="button" class="btn-buy" data-up="${u.id}" ${affordable ? '' : 'disabled'}>
              ${maxed ? 'Maksimal' : fullHpBlock ? 'Kastil Penuh' : `Tingkatkan (${cost} Emas)`}
            </button>
          </div>
        `;
        grid.appendChild(card);
      }
      body.appendChild(grid);
      applyCardEnter();

      body.querySelectorAll('button[data-up]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (this.game.buyUpgrade(btn.dataset.up)) this.renderPanelBody();
        });
      });
      return;
    }

    if (this.activePanel === 'traps') {
      const grid = document.createElement('div');
      grid.className = 'card-list';
      const tm = CASTLE_SERVICES.trapMastery;
      if (tm) {
        const tmLv = st.castleServices.trapMastery || 0;
        const tmCost = this.game.getUpgradeCost(tm.id);
        const tmMax = tmLv >= tm.maxLevel;
        const tmCanBuy = !tmMax && st.gold >= tmCost;
        const tmCard = document.createElement('article');
        tmCard.className = `upgrade-card rarity-${tm.rarity}`;
        tmCard.innerHTML = `
          <div class="card-media-row">
            <img class="card-thumb" src="${getCardArtUrl(tm.art)}" width="82" height="58" alt="${tm.name}" />
            <div class="card-media-info">
              <div class="card-top">
                <h3>${tm.name}</h3>
                <span class="pill-lv">Lv. ${tmLv}/${tm.maxLevel}</span>
              </div>
              <span class="card-meta">${tm.tag} (+${tmLv * 30}%)</span>
            </div>
          </div>
          <p class="card-desc">${tm.desc}</p>
          <div class="card-actions">
            <button type="button" class="btn-upgrade" data-up="${tm.id}" ${tmCanBuy ? '' : 'disabled'}>
              ${tmMax ? 'Maksimal' : `Tingkatkan (${tmCost} Emas)`}
            </button>
          </div>
        `;
        grid.appendChild(tmCard);
      }
      for (const t of Object.values(TRAPS)) {
        const trapCost = this.game.getTrapCost(t.id);
        const canBuy = st.gold >= trapCost;
        const card = document.createElement('article');
        card.className = `upgrade-card rarity-${t.rarity}`;
        card.innerHTML = `
          <div class="card-media-row">
            <img class="card-thumb" src="${getCardArtUrl(t.art)}" width="82" height="58" alt="${t.name}" />
            <div class="card-media-info">
              <div class="card-top">
                <h3>${t.name}</h3>
                <span class="pill-lv">Radius ${t.radius}m</span>
              </div>
            </div>
          </div>
          <p class="card-desc">${t.desc}</p>
          <div class="card-actions">
            <button type="button" class="btn-buy" data-trap="${t.id}" ${canBuy ? '' : 'disabled'}>
              Pasang (${trapCost} Emas)
            </button>
          </div>
        `;
        grid.appendChild(card);
      }
      body.appendChild(grid);
      applyCardEnter();

      body.querySelectorAll('button[data-up]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (this.game.buyUpgrade(btn.dataset.up)) this.renderPanelBody();
        });
      });
      body.querySelectorAll('button[data-trap]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (this.game.beginTrapPlacement(btn.dataset.trap)) this.closePanel();
        });
      });
      return;
    }

    if (this.activePanel === 'abilities') {
      const grid = document.createElement('div');
      grid.className = 'card-list';
      for (const ab of Object.values(ABILITIES)) {
        const cd = Math.ceil(st.abilityCooldowns[ab.id] || 0);
        const ready = cd <= 0;
        const card = document.createElement('article');
        card.className = `upgrade-card rarity-${ab.rarity}`;
        card.innerHTML = `
          <div class="card-media-row">
            <img class="card-thumb" src="${getCardArtUrl(ab.art)}" width="82" height="58" alt="${ab.name}" />
            <div class="card-media-info">
              <div class="card-top">
                <h3>${ab.name}</h3>
                <span class="pill-lv">${ready ? 'SIAP' : `${cd} dtk`}</span>
              </div>
              <span class="card-meta">Tombol Pintas [${ab.key}]</span>
            </div>
          </div>
          <p class="card-desc">${ab.desc}</p>
          <div class="card-actions">
            <button type="button" class="btn-buy" data-ab="${ab.id}" ${ready ? '' : 'disabled'}>
              ${ready ? 'Aktifkan Jurus' : `Menunggu (${cd} dtk)`}
            </button>
          </div>
        `;
        grid.appendChild(card);
      }
      body.appendChild(grid);
      applyCardEnter();

      body.querySelectorAll('button[data-ab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (this.game.triggerAbility(btn.dataset.ab)) this.closePanel();
        });
      });
    }
  }

  syncHud() {
    const st = this.game.state;
    const activeCount = this.game.enemySystem.active.length + st.waveQueue.length;
    const displayWave = Math.max(1, st.wave || 1);

    this.el.stage.textContent = `M${st.seasonId} · Lv ${st.stageLevel}`;
    this.el.wave.textContent = displayWave;

    const hasBoss = st.bossCategory === 'middle' || st.bossCategory === 'major';
    const markerSig = `${st.stageLevel}_${st.bossCategory}_${st.bossId || 'none'}`;
    if (markerSig !== this._lastWaveMarkerSig) {
      this._lastWaveMarkerSig = markerSig;
      if (this.el.waveBossTag) {
        if (hasBoss) {
          this.el.waveBossTag.textContent = st.bossCategory === 'major' ? 'Bos Utama' : 'Bos Tengah';
          this.el.waveBossTag.className = `wave-boss-tag tier-${st.bossCategory}`;
        } else {
          this.el.waveBossTag.className = 'wave-boss-tag hidden';
        }
      }
      if (this.el.bossMarker) {
        if (hasBoss) {
          const bKind = (st.bossId || '').replace(/^boss_/, '');
          this.el.bossMarker.className = `wave-end-marker is-boss tier-${st.bossCategory}`;
          this.el.bossMarker.innerHTML = getBossFaceSvg(bKind, 20, st.bossCategory);
          this.el.bossMarker.title = `${st.bossCategory === 'major' ? 'Bos Utama' : 'Bos Menengah'} Gel. ${WAVES_PER_LEVEL}: ${st.bossName}`;
        } else {
          this.el.bossMarker.className = 'wave-end-marker is-final';
          this.el.bossMarker.innerHTML = getFinalWaveFlagSvg(16);
          this.el.bossMarker.title = `Gelombang Akhir ${WAVES_PER_LEVEL}: Serbuan Elit Puncak`;
        }
      }
    }

    if (this.el.wavePips) {
      const pips = this.el.wavePips.children;
      for (let i = 0; i < pips.length; i++) {
        const wNum = i + 1;
        const pip = pips[i];
        pip.classList.toggle('done', wNum < displayWave);
        pip.classList.toggle('active', wNum === displayWave);
        pip.classList.toggle('boss-pip', hasBoss && wNum === WAVES_PER_LEVEL);
      }
    }

    this.el.enemies.textContent = activeCount;
    this.el.level.textContent = st.level;
    this.el.xpText.textContent = `${st.xp}/${st.xpToNext}`;
    this.el.xpBar.style.width = `${Math.min(100, (st.xp / st.xpToNext) * 100)}%`;

    this.el.castleHp.textContent = `${Math.ceil(st.castleHp)} / ${st.castleMaxHp}`;
    const hpPct = Math.max(0, Math.min(100, (st.castleHp / st.castleMaxHp) * 100));
    this.el.castlePct.textContent = `${Math.round(hpPct)}%`;
    this.el.castleBar.style.width = `${hpPct}%`;
    if (this.el.castleTrail) this.el.castleTrail.style.width = `${hpPct}%`;
    if (this.el.castleHpBox) {
      this.el.castleHpBox.classList.toggle('hp-critical', hpPct > 0 && hpPct <= 30);
    }
    this.el.gold.textContent = st.gold;

    const boss = this.game.enemySystem.activeBoss;
    if (boss && boss.active) {
      if (!this._bossHudVisible) {
        this._bossHudVisible = true;
        this._openModal(this.el.bossHud);
      }
      const bCat = boss.def?.bossCategory || 'middle';
      const bKind = boss.def?.bossKind || 'treant';
      const bKey = `${bCat}_${bKind}`;
      if (bKey !== this._lastBossKey) {
        this._lastBossKey = bKey;
        this.el.bossIcon.innerHTML = getBossFaceSvg(bKind, 28, bCat);
        this.el.bossHud.classList.toggle('tier-major', bCat === 'major');
        this.el.bossTier.textContent = bCat === 'major' ? 'BOS UTAMA' : 'BOS MENENGAH';
      }
      this.el.bossName.textContent = boss.bossTitle;
      if (boss.bossPhase > 1) {
        this.el.bossPhase.textContent = `Fase ${boss.bossPhase}`;
        this.el.bossPhase.classList.remove('hidden');
      } else {
        this.el.bossPhase.classList.add('hidden');
      }
      this.el.bossHp.textContent = `${Math.max(0, Math.ceil(boss.hp))} / ${boss.maxHp}`;
      this.el.bossBar.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
    } else if (this._bossHudVisible) {
      this._bossHudVisible = false;
      this._closeModal(this.el.bossHud);
    }

    this._renderSkillSlotsDock();

    const showNext = st.waveState === 'intermission' && !this.game.gameOver && !this.game.victory && st.wave >= 1 && st.wave < WAVES_PER_LEVEL;
    this.el.btnNextWave.classList.toggle('hidden', !showNext);

    this.el.synergyStrip.innerHTML = '';
    for (const s of SYNERGIES) {
      if (this.game.activeSynergies.has(s.id)) {
        const tag = document.createElement('span');
        tag.className = 'syn-pill';
        tag.style.borderColor = s.color;
        tag.textContent = s.name;
        this.el.synergyStrip.appendChild(tag);
      }
    }

    const canAffordCat = Object.keys(CAT_CLASSES).some(
      (id) => (st.catCounts[id] < CAT_CLASSES[id].maxCount && st.gold >= this.game.getRecruitCost(id)) ||
        (st.catCounts[id] > 0 && st.gold >= this.game.getCatUpgradeCost(id))
    );
    const canAffordCastleSvc = Object.values(CASTLE_SERVICES).some(
      (u) => u.category === 'defense' &&
        (u.repeatable || (st.castleServices[u.id] || 0) < u.maxLevel) &&
        !(u.id === 'castleRepair' && st.castleHp >= st.castleMaxHp) &&
        st.gold >= this.game.getUpgradeCost(u.id)
    );
    const canAffordTrap =
      Object.values(TRAPS).some((t) => st.gold >= this.game.getTrapCost(t.id)) ||
      ((st.castleServices.trapMastery || 0) < CASTLE_SERVICES.trapMastery.maxLevel &&
        st.gold >= this.game.getUpgradeCost('trapMastery'));
    const anyAbilityReady = Object.values(st.abilityCooldowns).some((cd) => cd <= 0);

    const setDot = (key, show) => {
      const d = this.el.leftNav.querySelector(`[data-dot="${key}"]`);
      if (d) d.classList.toggle('hidden', !show);
    };
    setDot('cats', canAffordCat);
    setDot('defense', canAffordCastleSvc);
    setDot('traps', canAffordTrap);
    setDot('abilities', anyAbilityReady);

    if (this.activePanel) {
      this.el.panelGold.textContent = st.gold;
      if (this.activePanel === 'abilities') this.renderPanelBody();
    }
  }

  showWaveBanner(sub, title, isBoss = false, bossKind = null, hint = '', bossCategory = 'none') {
    const banner = this.el.waveBanner;
    clearTimeout(this._bannerTimeout);
    clearTimeout(this._bannerFadeTimeout);

    this.el.waveBannerSub.textContent = sub;
    this.el.waveBannerTitle.textContent = title;
    this.el.waveBannerIcon.innerHTML = bossKind ? getBossFaceSvg(bossKind, 32, bossCategory) : getCatPawBadgeSvg(30);
    if (hint) {
      this.el.waveBannerHint.textContent = hint;
      this.el.waveBannerHint.classList.remove('hidden');
    } else {
      this.el.waveBannerHint.textContent = '';
      this.el.waveBannerHint.classList.add('hidden');
    }
    const isEliteStyle = !isBoss && /ELIT|SERBUAN|PUNCAK/i.test(`${sub} ${title}`);
    banner.classList.toggle('tier-elite', isEliteStyle);
    banner.classList.toggle('boss-alert', isBoss);
    banner.classList.toggle('boss-major', isBoss && bossCategory === 'major');
    banner.classList.remove('is-leaving');
    banner.classList.add('hidden');
    void banner.offsetWidth;
    banner.classList.remove('hidden');

    // Boss warning screen-edge vignette pulse synced with boss alert banner
    if (isBoss && this.el.bossWarningVignette && !this.game.reducedMotion) {
      const vig = this.el.bossWarningVignette;
      clearTimeout(this._vignetteTimeout);
      vig.classList.toggle('is-major', bossCategory === 'major');
      vig.classList.add('hidden');
      void vig.offsetWidth;
      vig.classList.remove('hidden');
      this._vignetteTimeout = setTimeout(() => vig.classList.add('hidden'), 2950);
    }

    const visibleMs = isBoss ? 3600 : 2300;
    this._bannerTimeout = setTimeout(() => {
      banner.classList.add('is-leaving');
      this._bannerFadeTimeout = setTimeout(() => {
        banner.classList.remove('is-leaving');
        banner.classList.add('hidden');
      }, 260);
    }, visibleMs);
  }

  showSynergyUnlock(synergy) {
    this.showWaveBanner('SINERGI BARU TERBUKA', synergy.name, false, null, synergy.desc || '');
  }

  setTrapMode(trapDef) {
    if (!trapDef) {
      this.el.trapBanner.classList.add('hidden');
      return;
    }
    this.el.trapBannerText.textContent = `Pasang ${trapDef.name}`;
    this.el.trapBanner.classList.remove('hidden');
  }

  showRewardChoices(kind, choices, onPick) {
    this.closePanel(true);
    this._rewardCallback = onPick;
    this._rewardPicking = false;
    const slotsCount = this.game.state.skillSlots.length;
    const isRelic = kind === 'relic';

    const nextPickNum = Math.min(this.game.state.maxSkillPicks, this.game.state.skillPicksUsed + 1);
    this.el.rewardKicker.textContent = isRelic
      ? 'RELIK BOS'
      : `SKILL ${nextPickNum}/${this.game.state.maxSkillPicks} · SLOT ${slotsCount}/${MAX_SKILL_SLOTS}`;
    this.el.rewardTitle.textContent = isRelic
      ? 'Pilih Relik'
      : slotsCount >= MAX_SKILL_SLOTS
        ? 'Upgrade Skill'
        : 'Pilih Skill';

    this.el.rewardSheet.classList.remove('reveal-animate');
    void this.el.rewardSheet.offsetWidth;
    this.el.rewardSheet.classList.add('reveal-animate');

    const wrap = this.el.rewardCards;
    wrap.innerHTML = '';
    choices.forEach((item, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `reward-card rarity-${item.rarity}`;
      btn.style.animationDelay = `${0.08 + idx * 0.08}s`;

      let levelRowHtml = '';
      if (!isRelic && item.kind === 'skill') {
        const tagClass = item.isUpgrade ? 'tag-upgrade' : 'tag-new';
        const tagText = item.isUpgrade ? 'UPGRADE SKILL' : 'SKILL BARU';
        const lvText = item.isUpgrade ? `Lv. ${item.currentLevel} → Lv. ${item.nextLevel}` : 'Lv. 1';
        const stars = renderStarsHtml(item.nextLevel, item.maxLevel, item.nextLevel - 1);
        levelRowHtml = `
          <div class="reward-lv-row">
            <span class="reward-type-tag ${tagClass}">${tagText}</span>
            <span class="reward-lv-pill">${lvText}</span>
          </div>
          <div class="reward-stars">${stars}</div>
        `;
      } else if (!isRelic && item.kind === 'bonus') {
        levelRowHtml = `
          <div class="reward-lv-row">
            <span class="reward-type-tag tag-upgrade">BONUS MAKSIMAL</span>
          </div>
        `;
      }

      btn.setAttribute('aria-label', `Pilih ${item.name}: ${item.desc}`);
      btn.innerHTML = `
        <div class="reward-art-frame">
          <img class="reward-art" src="${getCardArtUrl(item.art)}" width="200" height="140" alt="${item.name}" />
        </div>
        <div class="reward-card-body">
          ${levelRowHtml}
          <h3>${item.name}</h3>
          <p>${item.desc}</p>
        </div>
      `;
      btn.addEventListener('click', () => {
        if (this._rewardPicking) return;
        this._rewardPicking = true;
        wrap.querySelectorAll('.reward-card').forEach((other) => {
          if (other === btn) other.classList.add('is-picked');
          else other.classList.add('is-unpicked');
        });
        this.game.audio.play('ui_card');
        const cb = this._rewardCallback;
        this._rewardCallback = null;
        setTimeout(() => {
          this._closeModal(this.el.rewardBackdrop, () => {
            this._rewardPicking = false;
            if (cb) cb(item);
          });
        }, this.game.reducedMotion ? 30 : 140);
      });
      wrap.appendChild(btn);
    });

    this._openModal(this.el.rewardBackdrop);
    this.game.audio.play('card_reveal');
    const firstBtn = wrap.querySelector('button');
    if (firstBtn) firstBtn.focus();
  }

  showVictory(info = {}) {
    this.closePanel(true);
    this._closeModal(this.el.rewardBackdrop, null, true);
    const st = this.game.state;
    const hasNext = info.hasNextLevel !== undefined ? info.hasNextLevel : st.stageLevel < TOTAL_LEVELS;
    this.el.victoryKicker.textContent = `MUSIM ${st.seasonId} · LEVEL ${st.stageLevel}`;
    this.el.victoryTitle.textContent = `${st.stageName} Selesai`;
    this.el.victorySub.textContent = info.bossName
      ? `${info.bossName} dikalahkan.`
      : `${WAVES_PER_LEVEL} gelombang selesai.`;

    this.el.victoryUnlockBanner.classList.remove('new-season');
    if (info.enteringNewSeason && info.nextSeasonName) {
      this.el.victoryUnlockBanner.textContent = `Musim Baru: ${info.nextSeasonName}`;
      this.el.victoryUnlockBanner.classList.add('new-season');
      this.el.victoryUnlockBanner.classList.remove('hidden');
    } else if (info.unlockedNew && hasNext) {
      this.el.victoryUnlockBanner.textContent = `Level ${st.stageLevel + 1} Terbuka`;
      this.el.victoryUnlockBanner.classList.remove('hidden');
    } else {
      this.el.victoryUnlockBanner.classList.add('hidden');
    }

    this.el.btnNextLevel.classList.toggle('hidden', !hasNext);
    if (hasNext) {
      this.el.btnNextLevel.textContent = info.enteringNewSeason
        ? `Masuk ${info.nextSeasonName} (Lv.${st.stageLevel + 1})`
        : `Lanjut ke Level ${st.stageLevel + 1}`;
    }
    this.el.btnReplayLevel.textContent = `Ulangi Level ${st.stageLevel}`;
    this.el.victoryStats.innerHTML = `
      <div class="stat-chip" style="animation-delay:0.08s"><span>Total Musuh Kalah</span><strong>${st.enemiesKilled}</strong></div>
      <div class="stat-chip" style="animation-delay:0.16s"><span>Bos Dikalahkan</span><strong>${st.bossesDefeated}</strong></div>
      <div class="stat-chip" style="animation-delay:0.24s"><span>Total Emas Diperoleh</span><strong>${st.totalGoldEarned}</strong></div>
      <div class="stat-chip" style="animation-delay:0.32s"><span>Waktu Penyelesaian</span><strong>${formatDuration(st.runElapsedSec)}</strong></div>
    `;
    this._openModal(this.el.victoryBackdrop);
    (hasNext ? this.el.btnNextLevel : this.el.btnReplayLevel).focus();
  }

  showGameOver() {
    this.closePanel(true);
    this._closeModal(this.el.rewardBackdrop, null, true);
    const st = this.game.state;
    this.el.gameoverStats.innerHTML = `
      <div class="stat-chip" style="animation-delay:0.08s"><span>Musim &amp; Level</span><strong>M${st.seasonId} · Lv.${st.stageLevel}</strong></div>
      <div class="stat-chip" style="animation-delay:0.16s"><span>Gelombang Tercapai</span><strong>${st.wave}/${WAVES_PER_LEVEL}</strong></div>
      <div class="stat-chip" style="animation-delay:0.24s"><span>Monster Dikalahkan</span><strong>${st.enemiesKilled}</strong></div>
      <div class="stat-chip" style="animation-delay:0.32s"><span>Waktu Bertahan</span><strong>${formatDuration(st.runElapsedSec)}</strong></div>
    `;
    this._openModal(this.el.gameoverBackdrop);
    this.el.btnRestartGameover.focus();
  }

  updatePerf(stats) {
    this.el.perfOverlay.textContent = `FPS ${stats.fps} | Musuh ${stats.enemies} | Proyektil ${stats.projectiles} | Draw ${stats.drawCalls} | Tri ${stats.triangles}`;
  }
}
