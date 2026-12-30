import {
  CASTLE_SERVICES,
  CAT_CLASSES,
  CAT_MAX_LEVEL,
  ENEMY_TYPES,
  MAX_SKILL_SLOTS,
  SKILLS,
  SYNERGIES,
  TRAPS,
  WAVES_PER_LEVEL,
  getCatLevelStats,
  getSeasonCatRoster,
} from '../game/data/gameData.js';
import {
  SEASONS,
  TOTAL_LEVELS,
  getLevelConfig,
  getSeasonConfig,
  getSeasonLevels,
} from '../game/data/levelConfigs.js';
import { getBossMeta, getBossPortraitSvg } from '../game/config/bossDatabase.js';
import { getCatPortraitUrl, renderCatPortraitsHtml } from '../game/config/characterPortraitRegistry.js';
import { getSkillCompatibilitySummary } from '../game/config/skillCompatibility.js';
import { buildSeasonRoadSvg, getLevelPathConfig, getSeasonPathBackdropSvg } from '../game/config/levelPathConfig.js';
import { bindResponsiveLayout, getOrientationState } from '../game/config/responsiveLayout.js';
import { AMBIENT_TRACKS, MUSIC_TRACKS, SFX_CATEGORIES, SFX_REGISTRY } from '../game/config/audioRegistry.js';
import { getCardArtUrl } from './cardArt.js';
import { CatMenuPreview } from './CatMenuPreview.js';
import { getEnemyIconSvg } from '../game/config/enemyIconRegistry.js';
import { CAT_ULTIMATES, ULTIMATE_CLASS_ORDER } from '../game/config/ultimateConfig.js';

// Crafted Bahasa Indonesia UI Controller (Stage 10):
// - Dedicated 4-tier responsive layout (Mobile Portrait, Mobile Landscape, Tablet, Desktop)
// - Bespoke Cat Face Portraits on every Skill Card, Synergy Formula, Codex, and Discovery Toast
// - Visual Synergy Formulas ([Icon A] + [Icon B] -> [Result]) & Atmospheric Layered Map Backdrops

const PANEL_META = {
  cats: { title: 'Pasukan Kucing' },
  defense: { title: 'Pertahanan Benteng' },
  traps: { title: 'Jebakan' },
  synergies: { title: 'Kitab Sinergi' },
};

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

function getBossFaceSvg(bossKind, size = 28) {
  return getBossPortraitSvg(bossKind, size);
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

function getSeasonMapBackdropSvg(seasonId) {
  return getSeasonPathBackdropSvg(seasonId);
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
    this._transitionTimers = [];
    this._transitionSeq = 0;
    this._vignetteTimeout = null;
    this._levelUpToastTimeout = null;
    this._synToastTimeout = null;
    this._bossHudVisible = false;
    this._mobileGateAccepted = false;
    this._layoutCtrl = null;
    this._selectedCatClass = 'archer';
    this._catPreview = new CatMenuPreview();
    this._confirmCallback = null;
    this._synergyQueue = [];
    this._synergyToastShowing = false;
    this._ultCalloutTimeout = null;
    this._lastUltSig = '';
    this._skillDockCollapsed = this._readInitialSkillDockState();

    this.el = {
      loading: document.getElementById('loading-screen'),
      loadingBar: document.getElementById('loading-bar'),
      mobileGateOverlay: document.getElementById('mobile-gate-overlay'),
      mobileGatePortrait: document.getElementById('mobile-gate-portrait'),
      mobileGateLandscape: document.getElementById('mobile-gate-landscape'),
      mobileGateLandDesc: document.getElementById('mobile-gate-land-desc'),
      mobileGateFallback: document.getElementById('mobile-gate-fallback-note'),
      btnMobileStartGame: document.getElementById('btn-mobile-start-game'),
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
      btnMenuPlay: document.getElementById('btn-menu-play'),
      btnMenuSettings: document.getElementById('btn-menu-settings'),
      btnMenuCredits: document.getElementById('btn-menu-credits'),

      levelSelect: document.getElementById('level-select-overlay'),
      mapViewport: document.getElementById('expedition-map-viewport'),
      seasonTabs: document.getElementById('season-tabs'),
      seasonHeroTitle: document.getElementById('season-hero-title'),
      mapBackdrop: document.getElementById('map-art-backdrop'),
      roadSvg: document.getElementById('expedition-road-svg'),
      levelCardsGrid: document.getElementById('level-cards-grid'),
      expSeasonProgress: document.getElementById('exp-season-progress'),
      btnLevelsBack: document.getElementById('btn-levels-back'),

      levelDetailBackdrop: document.getElementById('level-detail-backdrop'),
      ldHeroArt: document.getElementById('ld-hero-art'),
      ldLevelKicker: document.getElementById('ld-level-kicker'),
      ldStatusLabel: document.getElementById('ld-status-label'),
      ldTitle: document.getElementById('ld-title'),
      ldSeasonName: document.getElementById('ld-season-name'),
      ldLockedNote: document.getElementById('ld-locked-note'),
      ldEnemyList: document.getElementById('ld-enemy-list'),
      ldBossSection: document.getElementById('ld-boss-section'),
      ldBossHeading: document.getElementById('ld-boss-heading'),
      ldBossRow: document.getElementById('ld-boss-row'),
      btnDetailBack: document.getElementById('btn-detail-back'),
      btnDetailPlay: document.getElementById('btn-detail-play'),

      settingsBackdrop: document.getElementById('settings-backdrop'),
      btnCloseSettings: document.getElementById('btn-close-settings'),
      btnDoneSettings: document.getElementById('btn-done-settings'),
      sliderMaster: document.getElementById('slider-master'),
      sliderMusic: document.getElementById('slider-music'),
      sliderSfx: document.getElementById('slider-sfx'),
      sliderAmbient: document.getElementById('slider-ambient'),
      sliderUi: document.getElementById('slider-ui'),
      valMaster: document.getElementById('val-master'),
      valMusic: document.getElementById('val-music'),
      valSfx: document.getElementById('val-sfx'),
      valAmbient: document.getElementById('val-ambient'),
      valUi: document.getElementById('val-ui'),
      btnSetMusicToggle: document.getElementById('btn-set-music-toggle'),
      btnSetSfxToggle: document.getElementById('btn-set-sfx-toggle'),
      btnSetQuality: document.getElementById('btn-set-quality'),
      btnSetReducedMotion: document.getElementById('btn-set-reduced-motion'),
      btnSetFullscreen: document.getElementById('btn-set-fullscreen'),
      btnSetResetCam: document.getElementById('btn-set-reset-cam'),
      btnOpenAudioShowcase: document.getElementById('btn-open-audio-showcase'),
      audioShowcaseBackdrop: document.getElementById('audio-showcase-backdrop'),
      btnCloseAudioShowcase: document.getElementById('btn-close-audio-showcase'),
      btnShowcaseStop: document.getElementById('btn-showcase-stop'),
      audioSpectrumCanvas: document.getElementById('audio-spectrum-canvas'),
      audioNowPlaying: document.getElementById('audio-now-playing'),
      audioDiagCtx: document.getElementById('audio-diag-ctx'),
      audioMusicGrid: document.getElementById('audio-music-grid'),
      audioAmbientGrid: document.getElementById('audio-ambient-grid'),
      audioSfxTabs: document.getElementById('audio-sfx-tabs'),
      audioSfxGrid: document.getElementById('audio-sfx-grid'),
      synergyToast: document.getElementById('synergy-toast'),
      synToastArtA: document.getElementById('syn-toast-art-a'),
      synToastArtB: document.getElementById('syn-toast-art-b'),
      synToastResult: document.getElementById('syn-toast-result'),
      synToastCats: document.getElementById('syn-toast-cats'),
      synToastName: document.getElementById('syn-toast-name'),
      synToastDesc: document.getElementById('syn-toast-desc'),
      navSynCount: document.getElementById('nav-syn-count'),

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
      ultimateDock: document.getElementById('ultimate-dock'),
      ultCallout: document.getElementById('ult-callout'),
      ultCalloutFace: document.getElementById('ult-callout-face'),
      ultCalloutName: document.getElementById('ult-callout-name'),
      ultTargetBanner: document.getElementById('ult-target-banner'),
      ultTargetText: document.getElementById('ult-target-text'),
      btnUltTargetFire: document.getElementById('btn-ult-target-fire'),
      btnUltTargetCancel: document.getElementById('btn-ult-target-cancel'),
      contextRecoveryToast: document.getElementById('context-recovery-toast'),
      recruitTray: document.getElementById('recruit-tray'),
      trapTray: document.getElementById('trap-tray'),
      contextPopover: document.getElementById('context-popover'),
      skillDock: document.getElementById('skill-slots-dock'),
      btnToggleSkillDock: document.getElementById('btn-toggle-skill-dock'),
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
      rewardSubDot: document.getElementById('reward-sub-dot'),
      rewardSlotPill: document.getElementById('reward-slot-pill'),
      rewardTitle: document.getElementById('reward-title'),
      rewardCards: document.getElementById('reward-cards'),
      rewardDetailDrawer: document.getElementById('reward-detail-drawer'),

      pauseBackdrop: document.getElementById('pause-backdrop'),
      pauseMetaLine: document.getElementById('pause-meta-line'),
      btnResume: document.getElementById('btn-resume'),
      btnPauseSettings: document.getElementById('btn-pause-settings'),
      btnRestartPause: document.getElementById('btn-restart-pause'),
      btnPauseMenu: document.getElementById('btn-pause-menu'),

      confirmBackdrop: document.getElementById('confirm-backdrop'),
      confirmTitle: document.getElementById('confirm-title'),
      confirmDesc: document.getElementById('confirm-desc'),
      btnConfirmOk: document.getElementById('btn-confirm-ok'),
      btnConfirmCancel: document.getElementById('btn-confirm-cancel'),

      victoryBackdrop: document.getElementById('victory-backdrop'),
      victorySheet: document.getElementById('victory-sheet'),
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
    this._applySkillDockState();
    this._layoutCtrl = bindResponsiveLayout((_mode, state) => this._syncMobileGate(state));
    this._syncMobileGate(getOrientationState());
  }

  _readInitialSkillDockState() {
    try {
      const saved = sessionStorage.getItem('meowhunter_skill_dock_collapsed');
      if (saved === '1') return true;
      if (saved === '0') return false;
    } catch {
      // ignore storage errors
    }
    const orient = getOrientationState();
    return Boolean(orient.isMobile);
  }

  _applySkillDockState() {
    if (!this.el.skillDock) return;
    this.el.skillDock.classList.toggle('is-collapsed', this._skillDockCollapsed);
    if (this.el.btnToggleSkillDock) {
      this.el.btnToggleSkillDock.setAttribute('aria-expanded', String(!this._skillDockCollapsed));
    }
  }

  toggleSkillDock(forceCollapsed = null) {
    this._skillDockCollapsed = forceCollapsed !== null ? Boolean(forceCollapsed) : !this._skillDockCollapsed;
    try {
      sessionStorage.setItem('meowhunter_skill_dock_collapsed', this._skillDockCollapsed ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    this._applySkillDockState();
  }

  _setPauseButtonLabel(paused) {
    if (!this.el.btnPause) return;
    const lbl = this.el.btnPause.querySelector('.hud-pause-text');
    if (lbl) lbl.textContent = paused ? 'Lanjut' : 'Jeda';
  }

  _syncMobileGate(state = getOrientationState()) {
    const overlay = this.el.mobileGateOverlay;
    if (!overlay) return;
    if (!state.isMobile) {
      overlay.classList.add('hidden');
      document.body.classList.remove('mobile-portrait-locked');
      this.game.setOrientationPaused(false);
      return;
    }

    if (state.isPortrait) {
      // Mandatory landscape: pause gameplay & show rotate overlay whenever phone is portrait
      this.game.setOrientationPaused(true);
      document.body.classList.add('mobile-portrait-locked');
      this.el.mobileGatePortrait.classList.remove('hidden');
      this.el.mobileGateLandscape.classList.add('hidden');
      overlay.classList.remove('hidden');
      return;
    }

    // Mobile landscape detected
    document.body.classList.remove('mobile-portrait-locked');
    if (!this._mobileGateAccepted) {
      this.game.setOrientationPaused(true);
      this.el.mobileGatePortrait.classList.add('hidden');
      this.el.mobileGateLandscape.classList.remove('hidden');
      if (this.el.mobileGateFallback) {
        if (!state.supportsFullscreen && !state.supportsOrientationLock) {
          this.el.mobileGateFallback.textContent =
            'Layar penuh otomatis tidak didukung peramban ini. Anda dapat mengaktifkan layar penuh manual dari menu peramban.';
          this.el.mobileGateFallback.classList.remove('hidden');
        } else {
          this.el.mobileGateFallback.classList.add('hidden');
        }
      }
      overlay.classList.remove('hidden');
    } else {
      overlay.classList.add('hidden');
      // Wait 2 painted frames for viewport stability before refreshing renderer & resuming simulation
      requestAnimationFrame(() => {
        window.dispatchEvent(new Event('resize'));
        requestAnimationFrame(() => {
          const cur = getOrientationState();
          if (!cur.isPortrait) {
            this.game.setOrientationPaused(false);
          }
        });
      });
    }
  }

  async _handleMobileStartClick() {
    this.game.audio.unlock();
    this.game.audio.play('ui_start');
    const btn = this.el.btnMobileStartGame;
    if (btn) btn.disabled = true;

    const withTimeout = (p, ms = 420) =>
      Promise.race([
        Promise.resolve(p).then(() => true).catch(() => false),
        new Promise((resolve) => setTimeout(() => resolve(false), ms)),
      ]);

    const docEl = document.documentElement;
    let fsOk = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    try {
      if (!fsOk && docEl) {
        if (typeof docEl.requestFullscreen === 'function') {
          fsOk = await withTimeout(docEl.requestFullscreen(), 450);
        } else if (typeof docEl.webkitRequestFullscreen === 'function') {
          docEl.webkitRequestFullscreen();
          fsOk = true;
        }
      }
      if (screen.orientation && typeof screen.orientation.lock === 'function') {
        await withTimeout(screen.orientation.lock('landscape'), 350);
      }
    } catch {
      fsOk = false;
    }

    if (!fsOk && this.el.mobileGateFallback) {
      this.el.mobileGateFallback.textContent =
        'Layar penuh otomatis tidak tersedia di peramban ini. Lanjutkan dalam mode landscape atau aktifkan layar penuh dari menu peramban.';
      this.el.mobileGateFallback.classList.remove('hidden');
    }

    // Stabilize viewport before releasing gameplay gate (never hang if Fullscreen API is unavailable!)
    requestAnimationFrame(() => {
      window.dispatchEvent(new Event('resize'));
      requestAnimationFrame(() => {
        if (btn) btn.disabled = false;
        const cur = getOrientationState();
        if (cur.isPortrait) {
          this._syncMobileGate(cur);
          return;
        }
        this._mobileGateAccepted = true;
        this._syncMobileGate(cur);
      });
    });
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

    const hudEls = [this.el.hudTop, this.el.castleDock, this.el.ultimateDock, this.el.leftNav, this.el.skillDock, this.el.synergyStrip, this.el.cameraHint];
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
    if (this.el.synergyToast) this.el.synergyToast.classList.add('hidden');
    if (this.el.ultCallout) this.el.ultCallout.classList.add('hidden');
    if (this.el.ultTargetBanner) this.el.ultTargetBanner.classList.add('hidden');
    if (this.el.recruitTray) this.el.recruitTray.classList.add('hidden');
    if (this.el.trapTray) this.el.trapTray.classList.add('hidden');
    if (this.el.contextPopover) this.el.contextPopover.classList.add('hidden');
    if (this.el.ultimateDock && !playing) this.el.ultimateDock.classList.add('hidden');
    this._activeTray = null;
    this._ultPinnedClass = null;
    this._lastActionTs = 0;
    clearTimeout(this._synToastTimeout);
    clearTimeout(this._ultCalloutTimeout);
    this._synergyQueue = [];
    this._synergyToastShowing = false;
    this._lastUltSig = '';
    this._bossHudVisible = false;
    this.el.bossHud.classList.add('hidden');

    if (!playing) {
      this._clearGameModals();
      this._refreshMainMenuMeta();
    } else {
      this._clearGameModals();
      this._lastSkillSig = null;
      this._lastRelicSig = null;
      this._lastWaveMarkerSig = '';
      this.syncHud();
    }
  }

  // Smooth staggered reveal of gameplay HUD synchronized with the cinematic camera zoom-in!
  revealGameplayHud() {
    if (this.game.mode !== 'playing') return;
    const hudEls = [this.el.hudTop, this.el.castleDock, this.el.ultimateDock, this.el.leftNav, this.el.skillDock, this.el.synergyStrip, this.el.cameraHint];
    for (const hEl of hudEls) {
      if (!hEl) continue;
      if (hEl.classList.contains('hidden')) {
        hEl.classList.remove('hidden');
        hEl.classList.add('hud-reveal');
      }
    }
    this._applySkillDockState();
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
    this._closeModal(this.el.levelDetailBackdrop, null, true);
    this._closeModal(this.el.levelSelect);
    this._clearGameModals();

    if (!showCurtain) {
      // Main Menu / Level Select -> Gameplay: swing arched oak castle gate open + smooth camera zoom-in!
      if (this.game.triggerMenuGateOpen) this.game.triggerMenuGateOpen(true);
      const t1 = setTimeout(() => {
        this.game.startLevel(targetLv, bypassLock, { skipIntro: false, isNewSeason: false });
      }, reduced ? 40 : 280);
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
    // Clear lower-priority banners so Level-Up moment owns the center cleanly!
    if (this.el.waveBanner) this.el.waveBanner.classList.add('hidden');
    if (this.el.ultCallout) this.el.ultCallout.classList.add('hidden');
    clearTimeout(this._levelUpToastTimeout);
    this.el.levelupBurstText.textContent = `Komandan Level ${newLevel}`;
    toast.classList.add('hidden');
    void toast.offsetWidth;
    toast.classList.remove('hidden');
    this._levelUpToastTimeout = setTimeout(() => {
      toast.classList.add('hidden');
    }, this.game.reducedMotion ? 180 : 620);
  }

  _getUltimateIconSvg(classId) {
    switch (classId) {
      case 'knight':
        return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none"><path d="M5 17C5 13 7 9 11 9H13C16.5 9 19 11.5 19 15C19 18 16.5 20 13 20H8C6.2 20 5 18.8 5 17Z" fill="currentColor"/><path d="M14 9V6.5C14 5.2 15 4.2 16.3 4.2C17.6 4.2 18.5 5.2 18.5 6.5V10.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M8.5 14.5H14.5" stroke="#1b1410" stroke-width="1.8" stroke-linecap="round"/></svg>';
      case 'archer':
        return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none"><path d="M6 19L18 5M18 5H12.5M18 5V10.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 13L11 7M13 19L19 13" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
      case 'mage':
        return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none"><path d="M12 3L14.4 9.2L21 11.5L14.4 13.8L12 20L9.6 13.8L3 11.5L9.6 9.2L12 3Z" fill="currentColor" stroke="#1b1410" stroke-width="1.2" stroke-linejoin="round"/></svg>';
      case 'cannon':
      default:
        return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none"><circle cx="10.5" cy="14" r="6" fill="currentColor" stroke="#1b1410" stroke-width="1.4"/><path d="M15 9.5L18.5 6M16.5 4.5L19.5 7.5M19 4L20.5 5.5" stroke="#ffe478" stroke-width="2" stroke-linecap="round"/></svg>';
    }
  }

  _resolveFocusedUltimate(st) {
    const deployedIds = ULTIMATE_CLASS_ORDER.filter((cid) => (st.catCounts[cid] || 0) > 0);
    if (deployedIds.length === 0) return { classId: null, cat: null, deployedIds };

    // 1. Selected cat on battlefield owns the contextual Ultimate indicator!
    if (this.game.selection?.type === 'cat' && this.game.selection.cat) {
      const c = this.game.selection.cat;
      if (deployedIds.includes(c.classId)) {
        return { classId: c.classId, cat: c, deployedIds };
      }
    }
    // 2. Active Cannon targeting owns the indicator!
    if (this.game.ultimates.targeting) {
      return { classId: this.game.ultimates.targeting.classId, cat: this.game.ultimates.targeting.cat, deployedIds };
    }
    // 3. Respect manual class pin if still deployed; otherwise prefer any ready or highest-charge class!
    if (this._ultPinnedClass && deployedIds.includes(this._ultPinnedClass)) {
      return { classId: this._ultPinnedClass, cat: null, deployedIds };
    }
    let bestId = deployedIds[0];
    let bestScore = -1;
    for (let i = 0; i < deployedIds.length; i++) {
      const cid = deployedIds[i];
      const info = this.game.ultimates.getClassStatus(cid, st);
      const score = info.active ? 500 : info.ready ? 300 + (4 - i) : info.chargePct * 100 - info.cooldown;
      if (score > bestScore) {
        bestScore = score;
        bestId = cid;
      }
    }
    return { classId: bestId, cat: null, deployedIds };
  }

  _cycleFocusedUltimate() {
    const st = this.game.state;
    if (!st) return;
    const deployedIds = ULTIMATE_CLASS_ORDER.filter((cid) => (st.catCounts[cid] || 0) > 0);
    if (deployedIds.length < 2) return;
    const cur = this._resolveFocusedUltimate(st).classId;
    const idx = deployedIds.indexOf(cur);
    const nextId = deployedIds[(idx + 1) % deployedIds.length];
    this._ultPinnedClass = nextId;
    if (this.game.selection?.type === 'cat') this.game.clearSelection();
    this.game.audio.play('ui_click');
    this._renderUltimateDock();
  }

  // Stage 17 Single Compact Contextual Ultimate Indicator (NO 4 permanent panels!)
  _renderUltimateDock() {
    const dock = this.el.ultimateDock;
    if (!dock || !this.game.ultimates || !this.game.state) return;
    const st = this.game.state;
    const { classId, cat, deployedIds } = this._resolveFocusedUltimate(st);
    if (!classId) {
      dock.innerHTML = '';
      this._lastUltSig = '';
      return;
    }

    const def = CAT_ULTIMATES[classId];
    const info = this.game.ultimates.getClassStatus(classId, st);
    const seasonRoster = getSeasonCatRoster(st.seasonId || 1);
    const unitTag = cat
      ? `${seasonRoster[classId]?.name?.split(' ')[1] || def.shortName} #${(cat.slotIndex || 0) + 1}`
      : def.shortName;
    const structSig = `${classId}:${unitTag}:${deployedIds.length > 1 ? 'multi' : 'single'}`;

    if (structSig !== this._lastUltSig) {
      this._lastUltSig = structSig;
      dock.innerHTML = `
        <div class="ult-single-wrap">
          ${deployedIds.length > 1 ? '<button type="button" class="ult-cycle-btn" id="btn-ult-cycle" title="Ganti kelas Ultimate" aria-label="Ganti kelas Ultimate">↻</button>' : ''}
          <button type="button" class="ult-btn ult-${classId}" id="btn-ult-primary" data-ult-class="${classId}" style="--ult-color:${def.color}" title="${def.name} (${def.key}): ${def.tagline}" aria-label="${def.name}">
            <svg class="ult-ring-svg" viewBox="0 0 44 44" aria-hidden="true">
              <circle class="ult-ring-bg" cx="22" cy="22" r="19"></circle>
              <circle class="ult-ring-fg" cx="22" cy="22" r="19" stroke-dasharray="119.4" stroke-dashoffset="119.4"></circle>
            </svg>
            <span class="ult-btn-icon">${this._getUltimateIconSvg(classId)}</span>
            <span class="ult-btn-meta">0%</span>
            <span class="ult-keycap" aria-hidden="true">${def.key}</span>
          </button>
          <span class="ult-unit-caption" id="ult-unit-caption">${unitTag}</span>
        </div>
      `;
      dock.querySelector('#btn-ult-primary')?.addEventListener('click', () => {
        this.game.audio.unlock();
        const cur = this._resolveFocusedUltimate(this.game.state);
        if (cur.classId) this.game.triggerUltimate(cur.classId, { preferredCat: cur.cat });
      });
      dock.querySelector('#btn-ult-cycle')?.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this._cycleFocusedUltimate();
      });
    }

    const btn = dock.querySelector('#btn-ult-primary');
    if (btn) {
      btn.disabled = !info.ready && !info.targeting;
      btn.classList.toggle('is-ready', info.ready);
      btn.classList.toggle('is-active', info.active);
      btn.classList.toggle('is-targeting', info.targeting);
      const fg = btn.querySelector('.ult-ring-fg');
      const meta = btn.querySelector('.ult-btn-meta');
      if (fg) {
        const frac = info.active || info.targeting ? 1 : info.cooldown > 0 ? Math.max(0, 1 - info.cooldown / info.def.cooldownSec) : info.chargePct;
        fg.style.strokeDashoffset = (119.4 * (1 - frac)).toFixed(1);
      }
      if (meta) {
        meta.textContent = info.targeting
          ? 'BIDIK'
          : info.active
            ? 'AKTIF'
            : info.cooldown > 0
              ? `${Math.ceil(info.cooldown)}d`
              : info.ready
                ? 'SIAP'
                : `${Math.floor(info.chargePct * 100)}%`;
      }
    }
  }

  setUltimateTargetingMode(active, classId = null) {
    if (!this.el.ultTargetBanner) return;
    if (active) {
      this._closeTrays();
      if (this.el.ultTargetText) {
        this.el.ultTargetText.textContent = classId === 'cannon'
          ? 'Ketuk medan perang untuk membidik Artileri Raksasa'
          : 'Pilih titik sasaran Ultimate';
      }
      this.el.ultTargetBanner.classList.remove('hidden');
    } else {
      this.el.ultTargetBanner.classList.add('hidden');
    }
    this._renderUltimateDock();
  }

  showContextRecovery(status) {
    if (!this.el.contextRecoveryToast) return;
    this.el.contextRecoveryToast.classList.toggle('hidden', status !== 'lost');
  }

  _canAcceptAction() {
    const now = performance.now();
    if (now - (this._lastActionTs || 0) < 145) return false;
    this._lastActionTs = now;
    return true;
  }

  _closeTrays() {
    this._activeTray = null;
    if (this.el.recruitTray) this.el.recruitTray.classList.add('hidden');
    if (this.el.trapTray) this.el.trapTray.classList.add('hidden');
    this.el.leftNav?.querySelectorAll('.nav-orb').forEach((b) => {
      if (b.dataset.panel === 'recruit' || b.dataset.panel === 'traps') b.classList.remove('selected');
    });
  }

  toggleBattlefieldTray(trayId) {
    if (this.game.gameOver || this.game.victory) return;
    if (this.game.traps.placingType) this.game.cancelTrapPlacement();
    if (this.game.ultimates.isTargeting()) this.game.cancelUltimateTargeting();
    if (this.activePanel) this.closePanel(true);

    if (this._activeTray === trayId) {
      this._closeTrays();
      return;
    }
    this._closeTrays();
    this._activeTray = trayId;
    if (trayId === 'recruit') {
      this._renderRecruitTray();
      this.el.recruitTray?.classList.remove('hidden');
    } else if (trayId === 'traps') {
      this._renderTrapTray();
      this.el.trapTray?.classList.remove('hidden');
    }
    this.el.leftNav?.querySelectorAll('.nav-orb').forEach((b) => {
      b.classList.toggle('selected', b.dataset.panel === trayId);
    });
  }

  _renderRecruitTray() {
    const tray = this.el.recruitTray;
    if (!tray || !this.game.state) return;
    const st = this.game.state;
    const sid = st.seasonId || 1;
    const roster = getSeasonCatRoster(sid);

    let rowsHtml = '';
    for (const cid of Object.keys(CAT_CLASSES)) {
      const def = roster[cid] || CAT_CLASSES[cid];
      const count = st.catCounts[cid] || 0;
      const lv = Math.min(CAT_MAX_LEVEL, st.catLevels[cid] || 1);
      const isFull = count >= def.maxCount;
      const cost = this.game.getRecruitCost(cid);
      const canRecruit = !isFull && st.gold >= cost;
      const shortTitle = def.name.replace(/^Kucing\s+/i, '');

      rowsHtml += `
        <button type="button" class="tray-unit-btn${canRecruit ? ' is-ready' : ''}${isFull ? ' is-max' : ''}" data-direct-recruit="${cid}" ${canRecruit ? '' : 'disabled'}>
          <img class="tray-unit-face" src="${getCatPortraitUrl(cid, sid)}" width="34" height="34" alt="${def.name}" />
          <span class="tray-unit-info">
            <strong>${shortTitle}</strong>
            <small>${count}/${def.maxCount} · Lv.${lv}</small>
          </span>
          <span class="tray-unit-cost">${isFull ? 'Penuh' : `${cost}g`}</span>
        </button>
      `;
    }

    tray.innerHTML = `
      <div class="bf-tray-head">
        <span>Rekrut Langsung</span>
        <div class="bf-tray-head-actions">
          <button type="button" class="bf-tray-link" data-open-cat-showcase="1">3D</button>
          <button type="button" class="bf-tray-close" data-close-tray="1" aria-label="Tutup">✕</button>
        </div>
      </div>
      <div class="bf-tray-list">${rowsHtml}</div>
    `;

    tray.querySelectorAll('[data-direct-recruit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!this._canAcceptAction()) return;
        const cid = btn.dataset.directRecruit;
        if (this.game.recruitCat(cid)) {
          this._renderRecruitTray();
        }
      });
    });
    tray.querySelector('[data-open-cat-showcase]')?.addEventListener('click', () => {
      this._closeTrays();
      this.openPanel('cats');
    });
    tray.querySelector('[data-close-tray]')?.addEventListener('click', () => {
      this.game.audio.play('ui_click');
      this._closeTrays();
    });
  }

  _renderTrapTray() {
    const tray = this.el.trapTray;
    if (!tray || !this.game.state) return;
    const st = this.game.state;
    const tm = CASTLE_SERVICES.trapMastery;
    const tmLv = st.castleServices.trapMastery || 0;
    const tmCost = this.game.getUpgradeCost('trapMastery');
    const tmMax = tmLv >= tm.maxLevel;
    const tmCan = !tmMax && st.gold >= tmCost;

    let rowsHtml = '';
    for (const t of Object.values(TRAPS)) {
      const cost = this.game.getTrapCost(t.id);
      const can = st.gold >= cost;
      rowsHtml += `
        <button type="button" class="tray-unit-btn${can ? ' is-ready' : ''}" data-direct-trap="${t.id}" ${can ? '' : 'disabled'}>
          <img class="tray-unit-face is-rect" src="${getCardArtUrl(t.art)}" width="34" height="34" alt="${t.name}" />
          <span class="tray-unit-info">
            <strong>${t.name}</strong>
            <small>Radius ${t.radius}m</small>
          </span>
          <span class="tray-unit-cost">${cost}g</span>
        </button>
      `;
    }
    rowsHtml += `
      <button type="button" class="tray-unit-btn${tmCan ? ' is-ready' : ''}${tmMax ? ' is-max' : ''}" data-direct-tm="1" ${tmCan ? '' : 'disabled'}>
        <img class="tray-unit-face is-rect" src="${getCardArtUrl(tm.art)}" width="34" height="34" alt="${tm.name}" />
        <span class="tray-unit-info">
          <strong>${tm.name}</strong>
          <small>Lv.${tmLv}/${tm.maxLevel} (+${tmLv * 30}%)</small>
        </span>
        <span class="tray-unit-cost">${tmMax ? 'MAX' : `${tmCost}g`}</span>
      </button>
    `;

    tray.innerHTML = `
      <div class="bf-tray-head">
        <span>Pasang Jebakan</span>
        <button type="button" class="bf-tray-close" data-close-tray="1" aria-label="Tutup">✕</button>
      </div>
      <div class="bf-tray-list">${rowsHtml}</div>
    `;

    tray.querySelectorAll('[data-direct-trap]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!this._canAcceptAction()) return;
        if (this.game.beginTrapPlacement(btn.dataset.directTrap)) {
          this._closeTrays();
        }
      });
    });
    tray.querySelector('[data-direct-tm]')?.addEventListener('click', () => {
      if (!this._canAcceptAction()) return;
      if (this.game.buyUpgrade('trapMastery')) {
        this._renderTrapTray();
      }
    });
    tray.querySelector('[data-close-tray]')?.addEventListener('click', () => {
      this.game.audio.play('ui_click');
      this._closeTrays();
    });
  }

  // Stage 17 Contextual Battlefield Popover: Cat Direct Upgrade + Ultimate | Castle Management | Trap Info + Sell
  renderContextualSelection(sel = this.game.selection) {
    const pop = this.el.contextPopover;
    if (!pop || !this.game.state) return;
    if (!sel || this.game.mode !== 'playing' || this.game.gameOver || this.game.victory) {
      pop.classList.add('hidden');
      pop.innerHTML = '';
      this.el.leftNav?.querySelector('[data-panel="castle"]')?.classList.remove('selected');
      return;
    }

    const st = this.game.state;
    const sid = st.seasonId || 1;
    this.el.leftNav?.querySelector('[data-panel="castle"]')?.classList.toggle('selected', sel.type === 'castle');

    if (sel.type === 'cat' && sel.cat) {
      const cat = sel.cat;
      const cid = cat.classId;
      const roster = getSeasonCatRoster(sid);
      const def = roster[cid] || CAT_CLASSES[cid];
      const lv = Math.min(CAT_MAX_LEVEL, st.catLevels[cid] || 1);
      const isMax = lv >= CAT_MAX_LEVEL;
      const upCost = this.game.getCatUpgradeCost(cid);
      const canUp = !isMax && st.gold >= upCost;
      const stats = getCatLevelStats(cid, lv, sid);
      const nextStats = !isMax ? getCatLevelStats(cid, lv + 1, sid) : null;
      const atkRate = stats?.cooldown ? (1 / stats.cooldown).toFixed(1) : '1.0';
      const ultInfo = this.game.ultimates.getClassStatus(cid, st);

      pop.innerHTML = `
        <div class="ctx-lead">
          <img class="ctx-face" src="${getCatPortraitUrl(cid, sid)}" width="40" height="40" alt="${def.name}" />
          <div class="ctx-info">
            <div class="ctx-title-row">
              <strong>${def.name} #${(cat.slotIndex || 0) + 1}</strong>
              <span class="ctx-lv-tag">Lv.${lv}/${CAT_MAX_LEVEL}</span>
            </div>
            <div class="ctx-stats-row">
              <span>DMG ${stats.damage}${nextStats ? ` → ${nextStats.damage}` : ''}</span>
              <span>·</span>
              <span>SPD ${atkRate}/d</span>
            </div>
          </div>
        </div>
        <div class="ctx-actions">
          <button type="button" class="ctx-btn ctx-btn-upgrade" data-ctx-upgrade="${cid}" ${canUp ? '' : 'disabled'}>
            ${isMax ? 'MAX' : `Upgrade ${upCost}g`}
          </button>
          <button type="button" class="ctx-btn ctx-btn-ult${ultInfo.ready ? ' is-ready' : ''}" data-ctx-ult="${cid}" ${ultInfo.ready ? '' : 'disabled'}>
            ${ultInfo.active ? 'Aktif' : ultInfo.cooldown > 0 ? `Ult ${Math.ceil(ultInfo.cooldown)}d` : ultInfo.ready ? `Ult: ${ultInfo.def.shortName}` : `Ult ${Math.floor(ultInfo.chargePct * 100)}%`}
          </button>
          <button type="button" class="ctx-close-btn" data-ctx-close="1" aria-label="Tutup">✕</button>
        </div>
      `;

      pop.querySelector('[data-ctx-upgrade]')?.addEventListener('click', () => {
        if (!this._canAcceptAction()) return;
        if (this.game.upgradeCat(cid)) {
          this.renderContextualSelection(this.game.selection);
        }
      });
      pop.querySelector('[data-ctx-ult]')?.addEventListener('click', () => {
        if (!this._canAcceptAction()) return;
        this.game.triggerUltimate(cid, { preferredCat: cat });
        this.renderContextualSelection(this.game.selection);
      });
      pop.querySelector('[data-ctx-close]')?.addEventListener('click', () => {
        this.game.clearSelection();
      });
      pop.classList.remove('hidden');
      return;
    }

    if (sel.type === 'castle') {
      const hpPct = Math.round((st.castleHp / Math.max(1, st.castleMaxHp)) * 100);
      const repairCost = this.game.getUpgradeCost('castleRepair');
      const canRepair = st.castleHp < st.castleMaxHp && st.gold >= repairCost;
      const wallLv = st.castleServices.castleWall || 0;
      const wallMax = wallLv >= CASTLE_SERVICES.castleWall.maxLevel;
      const wallCost = this.game.getUpgradeCost('castleWall');
      const canWall = !wallMax && st.gold >= wallCost;
      const thornsLv = st.castleServices.gateThorns || 0;
      const thornsMax = thornsLv >= CASTLE_SERVICES.gateThorns.maxLevel;
      const thornsCost = this.game.getUpgradeCost('gateThorns');
      const canThorns = !thornsMax && st.gold >= thornsCost;

      pop.innerHTML = `
        <div class="ctx-lead">
          <div class="ctx-castle-badge" aria-hidden="true">
            <svg viewBox="0 0 28 28" width="24" height="24" fill="none"><path d="M4 24V11H7V14H10V11H11V7L14 3.5L17 7V11H18V14H21V11H24V24H17V18.5C17 16.8 15.7 15.5 14 15.5C12.3 15.5 11 16.8 11 18.5V24H4Z" fill="#f3c969" stroke="#1e1714" stroke-width="1.6" stroke-linejoin="round"/></svg>
          </div>
          <div class="ctx-info">
            <div class="ctx-title-row">
              <strong>Kastil Kucing</strong>
              <span class="ctx-lv-tag">${Math.ceil(st.castleHp)} / ${st.castleMaxHp} (${hpPct}%)</span>
            </div>
            <div class="ctx-stats-row">
              <span>Tembok Lv.${wallLv}</span>
              <span>·</span>
              <span>Duri Lv.${thornsLv}</span>
            </div>
          </div>
        </div>
        <div class="ctx-actions">
          <button type="button" class="ctx-btn ctx-btn-upgrade" data-ctx-castle="castleRepair" ${canRepair ? '' : 'disabled'}>
            ${st.castleHp >= st.castleMaxHp ? 'HP Penuh' : `Perbaiki ${repairCost}g`}
          </button>
          <button type="button" class="ctx-btn ctx-btn-upgrade" data-ctx-castle="castleWall" ${canWall ? '' : 'disabled'}>
            ${wallMax ? 'Tembok MAX' : `Tembok ${wallCost}g`}
          </button>
          <button type="button" class="ctx-btn" data-ctx-castle="gateThorns" ${canThorns ? '' : 'disabled'}>
            ${thornsMax ? 'Duri MAX' : `Duri ${thornsCost}g`}
          </button>
          <button type="button" class="ctx-close-btn" data-ctx-close="1" aria-label="Tutup">✕</button>
        </div>
      `;

      pop.querySelectorAll('[data-ctx-castle]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (!this._canAcceptAction()) return;
          if (this.game.buyUpgrade(btn.dataset.ctxCastle)) {
            this.renderContextualSelection(this.game.selection);
          }
        });
      });
      pop.querySelector('[data-ctx-close]')?.addEventListener('click', () => {
        this.game.clearSelection();
      });
      pop.classList.remove('hidden');
      return;
    }

    if (sel.type === 'trap' && sel.trap) {
      const trap = sel.trap;
      const tmLv = st.castleServices.trapMastery || 0;
      const tmMax = tmLv >= CASTLE_SERVICES.trapMastery.maxLevel;
      const tmCost = this.game.getUpgradeCost('trapMastery');
      const canTm = !tmMax && st.gold >= tmCost;
      const refund = Math.max(20, Math.round((trap.def?.cost || 60) * 0.5));
      const dmg = Math.round(trap.def.damage * (1 + tmLv * 0.3));

      pop.innerHTML = `
        <div class="ctx-lead">
          <img class="ctx-face is-rect" src="${getCardArtUrl(trap.def.art)}" width="40" height="40" alt="${trap.def.name}" />
          <div class="ctx-info">
            <div class="ctx-title-row">
              <strong>${trap.def.name}</strong>
              <span class="ctx-lv-tag">${trap.cooldown > 0 ? `Isi ${Math.ceil(trap.cooldown)}d` : 'Siap'}</span>
            </div>
            <div class="ctx-stats-row">
              <span>DMG ${dmg}</span>
              <span>·</span>
              <span>Radius ${trap.def.radius}m</span>
            </div>
          </div>
        </div>
        <div class="ctx-actions">
          <button type="button" class="ctx-btn ctx-btn-upgrade" data-ctx-tm="1" ${canTm ? '' : 'disabled'}>
            ${tmMax ? 'Masteri MAX' : `Masteri ${tmCost}g`}
          </button>
          <button type="button" class="ctx-btn ctx-btn-danger" data-ctx-sell-trap="1">
            Jual +${refund}g
          </button>
          <button type="button" class="ctx-close-btn" data-ctx-close="1" aria-label="Tutup">✕</button>
        </div>
      `;

      pop.querySelector('[data-ctx-tm]')?.addEventListener('click', () => {
        if (!this._canAcceptAction()) return;
        if (this.game.buyUpgrade('trapMastery')) {
          this.renderContextualSelection(this.game.selection);
        }
      });
      pop.querySelector('[data-ctx-sell-trap]')?.addEventListener('click', () => {
        if (!this._canAcceptAction()) return;
        this.game.sellTrap(trap);
      });
      pop.querySelector('[data-ctx-close]')?.addEventListener('click', () => {
        this.game.clearSelection();
      });
      pop.classList.remove('hidden');
    }
  }

  showUltimateCallout(classId, def) {
    const el = this.el.ultCallout;
    if (!el || !def) return;
    if (this.el.waveBanner) this.el.waveBanner.classList.add('hidden');
    clearTimeout(this._ultCalloutTimeout);
    const sid = this.game.state?.seasonId || 1;
    if (this.el.ultCalloutFace) {
      this.el.ultCalloutFace.innerHTML = renderCatPortraitsHtml([classId], sid, { compact: true, showLabel: false });
    }
    this.el.ultCalloutName.textContent = def.name;
    el.style.setProperty('--ult-accent', def.color || '#f5c65b');
    el.classList.remove('is-leaving', 'hidden');
    void el.offsetWidth;
    this._ultCalloutTimeout = setTimeout(() => {
      el.classList.add('is-leaving');
      this._ultCalloutTimeout = setTimeout(() => {
        el.classList.remove('is-leaving');
        el.classList.add('hidden');
      }, 220);
    }, 1450);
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
    this._closeModal(this.el.confirmBackdrop, null, true);
    this._closeModal(this.el.pauseBackdrop, null, true);
    this._closeModal(this.el.gameoverBackdrop, null, true);
    this._closeModal(this.el.victoryBackdrop, null, true);
    this._closeModal(this.el.rewardBackdrop, null, true);
    this._confirmCallback = null;
    this._rewardPicking = false;
    this._setPauseButtonLabel(false);
  }

  _refreshMainMenuMeta() {
    if (this.el.expSeasonProgress) {
      const completed = this.game.storage.data.completedLevels.length;
      this.el.expSeasonProgress.textContent = `${completed} / ${TOTAL_LEVELS} Level Selesai`;
    }
  }

  openLevelSelect(forceSeasonId = null) {
    this.game.audio.unlock();
    this.game.audio.play('ui_modal');
    if (this.game.mode === 'playing') {
      this.game.returnToMenu();
    }
    this.game.audio.setGameState('LEVEL_SELECTION');
    this._closeModal(this.el.mainMenu);
    if (forceSeasonId && forceSeasonId >= 1 && forceSeasonId <= SEASONS.length) {
      this._selectedSeasonId = forceSeasonId;
      const sLevels = getSeasonLevels(forceSeasonId);
      const openInSeason = sLevels.filter((lv) => this.game.storage.isLevelUnlocked(lv.id));
      this._selectedLevelId = openInSeason.length > 0 ? openInSeason[openInSeason.length - 1].id : sLevels[0].id;
    } else {
      if (!this.game.storage.isLevelUnlocked(this._selectedLevelId)) {
        this._selectedLevelId = this.game.storage.getHighestUnlockedLevel();
      }
      this._selectedSeasonId = getLevelConfig(this._selectedLevelId).seasonId;
    }
    this._renderExpeditionMap();
    this._openModal(this.el.levelSelect);
    this._scrollMapToSelectedNode();
  }

  _scrollMapToSelectedNode() {
    if (!this.el.mapViewport) return;
    requestAnimationFrame(() => {
      const sel = this.el.levelCardsGrid.querySelector('.map-node.selected');
      if (!sel) return;
      const vp = this.el.mapViewport;
      const targetLeft = sel.offsetLeft - vp.clientWidth * 0.5;
      vp.scrollLeft = Math.max(0, Math.min(vp.scrollWidth - vp.clientWidth, targetLeft));
    });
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
        this._scrollMapToSelectedNode();
      });
      tabsEl.appendChild(tab);
    }

    // 2. Season-Specific Scenic Realm Backdrop, Unique Winding Path & Header Info
    const activeSeason = getSeasonConfig(this._selectedSeasonId);
    const seasonLevels = getSeasonLevels(activeSeason.id);
    const pathCfg = getLevelPathConfig(activeSeason.id);
    const waypoints = pathCfg.waypoints;
    this.el.seasonHeroTitle.textContent = `${activeSeason.badge}: ${activeSeason.name}`;
    this.el.mapBackdrop.innerHTML = getSeasonMapBackdropSvg(activeSeason.id);

    // 3. Unique Per-Season Winding Road SVG connecting all 10 Waypoint Nodes
    this.el.roadSvg.innerHTML = buildSeasonRoadSvg(
      activeSeason.id,
      seasonLevels,
      (lvId) => this.game.storage.isLevelUnlocked(lvId)
    );

    // 4. 10 Organic Map Waypoint Nodes with Bespoke Unique Boss Portraits per Season!
    const layer = this.el.levelCardsGrid;
    layer.innerHTML = '';
    const highestOpen = this.game.storage.getHighestUnlockedLevel();

    seasonLevels.forEach((cfg, idx) => {
      const pt = waypoints[idx];
      const unlocked = this.game.storage.isLevelUnlocked(cfg.id);
      const completed = this.game.storage.isLevelCompleted(cfg.id);
      const selected = this._selectedLevelId === cfg.id;
      const isCurrentTarget = cfg.id === highestOpen;
      const tierClass = cfg.bossCategory === 'major' ? 'tier-major' : cfg.bossCategory === 'middle' ? 'tier-middle' : '';
      const bossMeta = cfg.bossCategory !== 'none' ? getBossMeta(cfg.bossId) : null;

      const node = document.createElement('button');
      node.type = 'button';
      node.className = `map-node ${tierClass} ${unlocked ? 'unlocked' : 'locked'} ${completed ? 'completed' : ''} ${selected ? 'selected' : ''}`;
      node.style.left = `${pt.x}%`;
      node.style.top = `${pt.y}%`;
      node.style.animationDelay = `${idx * 0.012}s`;
      node.dataset.levelId = String(cfg.id);
      node.setAttribute(
        'aria-label',
        `Level ${cfg.id} ${cfg.name} (${completed ? 'Selesai' : unlocked ? 'Terbuka' : 'Terkunci'})`
      );

      let discContent = `${cfg.id}`;
      let cornerBadge = '';
      let discStyle = '';
      if (cfg.bossCategory === 'middle') {
        discContent = getBossFaceSvg(cfg.bossId, 38);
        discStyle = `style="border-color:${bossMeta.borderColor};background:${bossMeta.badgeBg}"`;
      } else if (cfg.bossCategory === 'major') {
        discContent = getBossFaceSvg(cfg.bossId, 44);
        discStyle = `style="border-color:${bossMeta.borderColor};background:${bossMeta.badgeBg}"`;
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
        ? `${cfg.bossName}`
        : cfg.bossCategory === 'middle'
          ? `${cfg.bossName}`
          : cfg.newEnemyName;

      node.innerHTML = `
        ${pointerHtml}
        <span class="map-node-disc" ${discStyle}>${discContent}${cornerBadge}</span>
        <span class="map-node-tag">${tagText}</span>
      `;

      // Select node in-place (ZERO layout/scroll shift!) and open Level Detail Popup!
      node.addEventListener('click', () => {
        this.game.audio.unlock();
        this.game.audio.play('ui_click');
        this._selectExpeditionLevel(cfg.id);
        this.openLevelDetail(cfg.id);
      });
      layer.appendChild(node);
    });

    this._updateExpeditionFooter();
  }

  _selectExpeditionLevel(levelId) {
    this._selectedLevelId = levelId;
    const nodes = this.el.levelCardsGrid.querySelectorAll('.map-node');
    nodes.forEach((n) => {
      n.classList.toggle('selected', Number(n.dataset.levelId) === levelId);
    });
  }

  _updateExpeditionFooter() {
    if (this.el.expSeasonProgress) {
      const completed = this.game.storage.data.completedLevels.length;
      this.el.expSeasonProgress.textContent = `${completed} / ${TOTAL_LEVELS} Level Selesai`;
    }
  }

  openLevelDetail(levelId) {
    const cfg = getLevelConfig(levelId);
    const unlocked = this.game.storage.isLevelUnlocked(cfg.id);
    const completed = this.game.storage.isLevelCompleted(cfg.id);
    this._selectedLevelId = cfg.id;

    if (this.el.ldHeroArt) {
      this.el.ldHeroArt.innerHTML = getSeasonMapBackdropSvg(cfg.seasonId);
    }
    this.el.ldLevelKicker.textContent = `${cfg.seasonBadge.toUpperCase()} · LEVEL ${cfg.id}`;
    this.el.ldTitle.textContent = cfg.name;
    this.el.ldSeasonName.textContent = cfg.seasonName;

    this.el.ldStatusLabel.className = `ld-status-label ${completed ? 'is-done' : unlocked ? 'is-open' : 'is-locked'}`;
    this.el.ldStatusLabel.textContent = completed ? 'SELESAI' : unlocked ? 'TERBUKA' : 'TERKUNCI';

    if (this.el.ldLockedNote) {
      if (!unlocked) {
        this.el.ldLockedNote.textContent = `Level terkunci. Selesaikan Level ${cfg.id - 1} terlebih dahulu untuk membuka level ini.`;
        this.el.ldLockedNote.classList.remove('hidden');
      } else {
        this.el.ldLockedNote.classList.add('hidden');
      }
    }

    // Exact enemies appearing in THIS level (strictly from cfg.cumulativeRoster!)
    const enemyListEl = this.el.ldEnemyList;
    enemyListEl.innerHTML = '';
    for (const eid of cfg.cumulativeRoster) {
      const eDef = ENEMY_TYPES[eid];
      if (!eDef) continue;
      const isNew = eid === cfg.newEnemyId && cfg.bossCategory === 'none';
      const item = document.createElement('div');
      item.className = `ld-enemy-item${isNew ? ' is-new' : ''}`;
      item.innerHTML = `
        <span class="ld-enemy-icon">${getEnemyIconSvg(eDef, 36)}</span>
        <div class="ld-enemy-copy">
          <strong>${eDef.name}${isNew ? ' <em class="ld-new-tag">BARU</em>' : ''}</strong>
          <span>${eDef.role}</span>
        </div>
      `;
      enemyListEl.appendChild(item);
    }

    // Boss block: strictly shown ONLY if this level has a Middle or Major Boss!
    if (cfg.bossCategory !== 'none' && cfg.bossId) {
      const bossDef = ENEMY_TYPES[cfg.bossId];
      const bossMeta = getBossMeta(cfg.bossId);
      const isMajor = cfg.bossCategory === 'major';
      this.el.ldBossHeading.textContent = isMajor ? 'BOS UTAMA · GELOMBANG 10' : 'BOS MENENGAH · GELOMBANG 10';
      this.el.ldBossSection.classList.toggle('is-major', isMajor);
      this.el.ldBossRow.innerHTML = `
        <span class="ld-boss-portrait" style="border-color:${bossMeta.borderColor};background:${bossMeta.badgeBg}">
          ${getBossFaceSvg(cfg.bossId, 46)}
        </span>
        <div class="ld-boss-copy">
          <strong>${cfg.bossName}</strong>
          <span class="ld-boss-tier">${isMajor ? 'Major Boss' : 'Middle Boss'} · ${bossDef?.role || bossMeta.titleTag}</span>
          <p>${bossMeta.mechanicHint || cfg.subtitle}</p>
        </div>
      `;
      this.el.ldBossSection.classList.remove('hidden');
    } else {
      this.el.ldBossSection.classList.add('hidden');
      this.el.ldBossRow.innerHTML = '';
    }

    this.el.btnDetailPlay.disabled = !unlocked;
    this.el.btnDetailPlay.textContent = !unlocked ? 'TERKUNCI' : 'PLAY';

    this.game.audio.play('ui_modal');
    this._openModal(this.el.levelDetailBackdrop);
    (unlocked ? this.el.btnDetailPlay : this.el.btnDetailBack).focus();
  }

  closeLevelDetail(instant = false) {
    this._closeModal(this.el.levelDetailBackdrop, null, instant);
  }

  openConfirmDialog({ title, desc, okLabel = 'Ya, Lanjutkan', danger = false, onConfirm }) {
    this._confirmCallback = onConfirm || null;
    this.el.confirmTitle.textContent = title;
    this.el.confirmDesc.textContent = desc;
    this.el.btnConfirmOk.textContent = okLabel;
    this.el.btnConfirmOk.classList.toggle('is-danger', Boolean(danger));
    this.game.audio.play('ui_modal');
    this._openModal(this.el.confirmBackdrop);
    this.el.btnConfirmCancel.focus();
  }

  closeConfirmDialog() {
    this._confirmCallback = null;
    this._closeModal(this.el.confirmBackdrop);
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

  openAudioShowcase() {
    this.game.audio.unlock();
    this.game.audio.play('ui_modal');
    this._closeModal(this.el.settingsBackdrop, null, true);
    this._audioShowcaseCategory = this._audioShowcaseCategory || 'archer';
    this._renderAudioShowcase();
    this._openModal(this.el.audioShowcaseBackdrop);
    this._startAudioShowcaseLoop();
  }

  closeAudioShowcase() {
    this.game.audio.play('ui_click');
    this._stopAudioShowcaseLoop();
    this._closeModal(this.el.audioShowcaseBackdrop);
  }

  _renderAudioShowcase() {
    const musicGrid = this.el.audioMusicGrid;
    const ambGrid = this.el.audioAmbientGrid;
    const tabsEl = this.el.audioSfxTabs;
    if (!musicGrid || !ambGrid || !tabsEl) return;

    const curMusic = this.game.audio.currentMusicTheme;
    const curAmb = this.game.audio.currentAmbience;

    musicGrid.innerHTML = '';
    for (const track of Object.values(MUSIC_TRACKS)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `audio-track-btn ${track.key === curMusic ? 'is-active' : ''}`;
      btn.dataset.musicKey = track.key;
      btn.innerHTML = `
        <div class="audio-track-top">
          <span class="audio-track-state">${track.stateLabel}</span>
          <span class="audio-track-group">${track.group}</span>
        </div>
        <strong class="audio-track-title">${track.title}</strong>
        <span class="audio-track-meta">${track.composer} · ${track.license}</span>
      `;
      btn.addEventListener('click', () => {
        this.game.audio.unlock();
        if (!this.game.storage.data.audio.musicEnabled) {
          this.game.updateAudioSettings({ musicEnabled: true });
          this._syncAudioControls();
        }
        this.game.audio.setMusicTheme(track.key, 0.45);
        this._syncAudioShowcaseActive();
      });
      musicGrid.appendChild(btn);
    }

    ambGrid.innerHTML = '';
    for (const amb of Object.values(AMBIENT_TRACKS)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `audio-amb-btn ${amb.key === curAmb ? 'is-active' : ''}`;
      btn.dataset.ambKey = amb.key;
      btn.innerHTML = `
        <strong>${amb.title}</strong>
        <span>${amb.composer} · ${amb.license}</span>
      `;
      btn.addEventListener('click', () => {
        this.game.audio.unlock();
        if (!this.game.storage.data.audio.musicEnabled) {
          this.game.updateAudioSettings({ musicEnabled: true });
          this._syncAudioControls();
        }
        this.game.audio.setAmbience(amb.key, 0.55);
        this._syncAudioShowcaseActive();
      });
      ambGrid.appendChild(btn);
    }

    tabsEl.innerHTML = '';
    for (const cat of SFX_CATEGORIES) {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.role = 'tab';
      const active = cat.id === this._audioShowcaseCategory;
      tab.className = `audio-sfx-tab ${active ? 'active' : ''}`;
      tab.setAttribute('aria-selected', String(active));
      tab.textContent = cat.label;
      tab.addEventListener('click', () => {
        this.game.audio.unlock();
        this.game.audio.play('ui_click');
        this._audioShowcaseCategory = cat.id;
        tabsEl.querySelectorAll('.audio-sfx-tab').forEach((t) => {
          const on = t === tab;
          t.classList.toggle('active', on);
          t.setAttribute('aria-selected', String(on));
        });
        this._renderAudioSfxGrid();
      });
      tabsEl.appendChild(tab);
    }

    this._renderAudioSfxGrid();
  }

  _renderAudioSfxGrid() {
    const grid = this.el.audioSfxGrid;
    if (!grid) return;
    grid.innerHTML = '';
    const cat = this._audioShowcaseCategory || 'archer';
    for (const [key, def] of Object.entries(SFX_REGISTRY)) {
      if (def.category !== cat) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      const isPreserved = def.source === 'preserved';
      const varCount = def.paths ? def.paths.length : 1;
      btn.className = `audio-sfx-btn ${isPreserved ? 'is-preserved' : ''}`;
      btn.dataset.sfxKey = key;
      btn.innerHTML = `
        <strong>${def.label}</strong>
        <span class="audio-sfx-meta">
          <span class="audio-sfx-src ${isPreserved ? 'src-keep' : 'src-cc0'}">${isPreserved ? 'Dipertahankan' : 'CC0'}</span>
          <span>${varCount > 1 ? `${varCount} variasi` : def.spatial ? '3D Spasial' : 'UI / Global'}</span>
        </span>
      `;
      btn.addEventListener('click', () => {
        this.game.audio.unlock();
        if (!this.game.storage.data.audio.sfxEnabled) {
          this.game.updateAudioSettings({ sfxEnabled: true });
          this._syncAudioControls();
        }
        // Pre-warm if not yet loaded, then trigger
        if (def.source === 'cc0' && !this.game.audio.sfxBuffers.has(key)) {
          this.game.audio._loadSfxBuffers(key).then(() => {
            this.game.audio.play(key, { force: true });
          });
        } else {
          this.game.audio.play(key, { force: true });
        }
        btn.classList.remove('is-pulsing');
        void btn.offsetWidth;
        btn.classList.add('is-pulsing');
      });
      grid.appendChild(btn);
    }
  }

  _syncAudioShowcaseActive() {
    if (!this.el.audioMusicGrid || !this.el.audioAmbientGrid) return;
    const curM = this.game.audio.currentMusicTheme;
    const curA = this.game.audio.currentAmbience;
    this.el.audioMusicGrid.querySelectorAll('.audio-track-btn').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.musicKey === curM);
    });
    this.el.audioAmbientGrid.querySelectorAll('.audio-amb-btn').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.ambKey === curA);
    });
  }

  _startAudioShowcaseLoop() {
    this._stopAudioShowcaseLoop();
    const canvas = this.el.audioSpectrumCanvas;
    const ctx2d = canvas ? canvas.getContext('2d') : null;
    const draw = () => {
      if (!this.el.audioShowcaseBackdrop || this.el.audioShowcaseBackdrop.classList.contains('hidden')) {
        this._audioShowcaseRaf = 0;
        return;
      }
      const diag = this.game.audio.getDiagnostics();
      if (this.el.audioNowPlaying) {
        const track = MUSIC_TRACKS[diag.musicKey];
        this.el.audioNowPlaying.textContent = diag.musicPlaying && track
          ? `${track.title} · ${track.composer} (${track.stateLabel})`
          : diag.unlocked
            ? `Siap memutar · Trek aktif: ${track?.title || diag.musicKey}`
            : 'Klik trek atau efek suara untuk mengaktifkan Web Audio';
      }
      if (this.el.audioDiagCtx) {
        const amb = AMBIENT_TRACKS[diag.ambienceKey];
        this.el.audioDiagCtx.textContent = `AudioContext: ${diag.contextState} · Ambien: ${amb?.title || diag.ambienceKey} · Suara aktif: ${diag.activeVoices} · Cache musik: ${diag.cachedMusicCount}`;
      }
      if (ctx2d && canvas) {
        const w = canvas.width;
        const h = canvas.height;
        ctx2d.clearRect(0, 0, w, h);
        const spec = this.game.audio.getSpectrum();
        const bars = 36;
        const gap = 3;
        const bw = (w - gap * (bars - 1)) / bars;
        for (let i = 0; i < bars; i++) {
          const v = spec ? spec[i] / 255 : 0.06;
          const bh = Math.max(3, v * (h - 6));
          const x = i * (bw + gap);
          const y = h - bh;
          ctx2d.fillStyle = v > 0.55 ? '#f5cc66' : v > 0.25 ? '#d9a441' : 'rgba(229, 185, 86, 0.36)';
          ctx2d.fillRect(x, y, bw, bh);
        }
      }
      this._audioShowcaseRaf = requestAnimationFrame(draw);
    };
    this._audioShowcaseRaf = requestAnimationFrame(draw);
  }

  _stopAudioShowcaseLoop() {
    if (this._audioShowcaseRaf) {
      cancelAnimationFrame(this._audioShowcaseRaf);
      this._audioShowcaseRaf = 0;
    }
  }

  _syncAudioControls() {
    const a = this.game.storage.data.audio;
    const mPct = Math.round(a.masterVolume * 100);
    const muPct = Math.round(a.musicVolume * 100);
    const sPct = Math.round(a.sfxVolume * 100);
    const ambPct = Math.round((typeof a.ambientVolume === 'number' ? a.ambientVolume : 0.48) * 100);
    const uiPct = Math.round((typeof a.uiVolume === 'number' ? a.uiVolume : 0.72) * 100);

    this.el.sliderMaster.value = String(mPct);
    this.el.sliderMusic.value = String(muPct);
    this.el.sliderSfx.value = String(sPct);
    this.el.valMaster.textContent = `${mPct}%`;
    this.el.valMusic.textContent = `${muPct}%`;
    this.el.valSfx.textContent = `${sPct}%`;
    if (this.el.sliderAmbient) {
      this.el.sliderAmbient.value = String(ambPct);
      if (this.el.valAmbient) this.el.valAmbient.textContent = `${ambPct}%`;
    }
    if (this.el.sliderUi) {
      this.el.sliderUi.value = String(uiPct);
      if (this.el.valUi) this.el.valUi.textContent = `${uiPct}%`;
    }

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
    if (this.el.btnSetFullscreen) {
      const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
      this.el.btnSetFullscreen.textContent = `Layar Penuh: ${isFs ? 'Aktif' : 'Mati'}`;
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
    if (this.el.btnMobileStartGame) {
      this.el.btnMobileStartGame.addEventListener('click', () => this._handleMobileStartClick());
    }
    this.el.mainMenu.querySelectorAll('button[data-hover]').forEach((btn) => {
      btn.addEventListener('pointerenter', () => {
        this.game.onMenuHover(btn.dataset.hover || 'idle');
        this.game.audio.play('ui_hover');
      });
      btn.addEventListener('pointerleave', () => this.game.onMenuHover('idle'));
    });

    this.el.btnMenuPlay.addEventListener('click', () => {
      this.game.audio.unlock();
      this.game.onMenuHover('levels');
      this.openLevelSelect();
    });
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
      this.game.audio.setGameState('MAIN_MENU', { seasonId: 1 });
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
    if (this.el.btnDetailBack) {
      this.el.btnDetailBack.addEventListener('click', () => {
        this.game.audio.play('ui_click');
        this.closeLevelDetail();
      });
    }
    if (this.el.levelDetailBackdrop) {
      this.el.levelDetailBackdrop.addEventListener('click', (ev) => {
        if (ev.target === this.el.levelDetailBackdrop) {
          this.game.audio.play('ui_click');
          this.closeLevelDetail();
        }
      });
    }
    if (this.el.btnDetailPlay) {
      this.el.btnDetailPlay.addEventListener('click', () => {
        if (this.game.storage.isLevelUnlocked(this._selectedLevelId)) {
          this.closeLevelDetail(true);
          this.launchLevelWithTransition(this._selectedLevelId);
        }
      });
    }
    if (this.el.btnSetFullscreen) {
      this.el.btnSetFullscreen.addEventListener('click', async () => {
        this.game.audio.play('ui_click');
        try {
          const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
          if (isFs) {
            if (document.exitFullscreen) await document.exitFullscreen();
            else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
          } else {
            const root = document.documentElement;
            if (root.requestFullscreen) await root.requestFullscreen();
            else if (root.webkitRequestFullscreen) root.webkitRequestFullscreen();
          }
        } catch {
          // Graceful fallback when fullscreen API is unavailable
        }
        this._syncAudioControls();
      });
      document.addEventListener('fullscreenchange', () => this._syncAudioControls());
    }
    if (this.el.btnToggleSkillDock) {
      this.el.btnToggleSkillDock.addEventListener('click', () => {
        this.game.audio.play('ui_click');
        this.toggleSkillDock();
      });
    }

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
    if (this.el.sliderAmbient) onSlider(this.el.sliderAmbient, 'ambientVolume');
    if (this.el.sliderUi) onSlider(this.el.sliderUi, 'uiVolume');

    if (this.el.btnOpenAudioShowcase) {
      this.el.btnOpenAudioShowcase.addEventListener('click', () => this.openAudioShowcase());
    }
    if (this.el.btnCloseAudioShowcase) {
      this.el.btnCloseAudioShowcase.addEventListener('click', () => this.closeAudioShowcase());
    }
    if (this.el.btnShowcaseStop) {
      this.el.btnShowcaseStop.addEventListener('click', () => {
        this.game.audio.stopMusic(0.35);
        this.game.audio.play('ui_click');
      });
    }
    if (this.el.audioShowcaseBackdrop) {
      this.el.audioShowcaseBackdrop.addEventListener('click', (ev) => {
        if (ev.target === this.el.audioShowcaseBackdrop) this.closeAudioShowcase();
      });
    }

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
    if (this.el.synergyToast) {
      this.el.synergyToast.addEventListener('click', () => {
        this.el.synergyToast.classList.add('hidden');
        this.openPanel('synergies');
      });
    }
    this.el.btnCloseSettings.addEventListener('click', () => this.closeSettings());
    this.el.btnDoneSettings.addEventListener('click', () => this.closeSettings());
    this.el.settingsBackdrop.addEventListener('click', (ev) => {
      if (ev.target === this.el.settingsBackdrop) this.closeSettings();
    });

    const orbs = this.el.leftNav.querySelectorAll('.nav-orb');
    orbs.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.game.audio.unlock();
        this.game.audio.play('ui_click');
        const panelId = btn.dataset.panel;
        if (panelId === 'recruit' || panelId === 'traps') {
          this.toggleBattlefieldTray(panelId);
        } else if (panelId === 'castle') {
          this._closeTrays();
          if (this.game.selection?.type === 'castle') this.game.clearSelection();
          else this.game.selectCastle();
        } else {
          this._closeTrays();
          if (this.activePanel === panelId) this.closePanel();
          else this.openPanel(panelId);
        }
      });
    });

    if (this.el.btnUltTargetFire) {
      this.el.btnUltTargetFire.addEventListener('click', () => {
        this.game.audio.unlock();
        this.game.confirmUltimateAutoTarget();
      });
    }
    if (this.el.btnUltTargetCancel) {
      this.el.btnUltTargetCancel.addEventListener('click', () => {
        this.game.audio.play('ui_click');
        this.game.cancelUltimateTargeting();
      });
    }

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
    const goLevels = () => {
      clearPendingTransitions();
      this.openLevelSelect();
    };
    const goMenu = () => {
      clearPendingTransitions();
      this.game.audio.play('ui_click');
      this.game.returnToMenu();
    };

    if (this.el.btnPauseSettings) {
      this.el.btnPauseSettings.addEventListener('click', () => {
        // Open Settings ON TOP of Pause without unpausing gameplay!
        this.openSettings();
      });
    }
    this.el.btnRestartPause.addEventListener('click', () => {
      this.openConfirmDialog({
        title: 'Reset Level Ini?',
        desc: 'Gelombang, emas, dan skill sesi ini akan diulang dari awal. Progres permanen tetap aman.',
        okLabel: 'Ya, Reset',
        danger: true,
        onConfirm: doRestart,
      });
    });
    this.el.btnPauseMenu.addEventListener('click', () => {
      this.openConfirmDialog({
        title: 'Kembali ke Menu Utama?',
        desc: 'Pertempuran saat ini akan dihentikan dan medan perang dibersihkan.',
        okLabel: 'Ya, ke Menu',
        danger: true,
        onConfirm: goMenu,
      });
    });

    if (this.el.btnConfirmCancel) {
      this.el.btnConfirmCancel.addEventListener('click', () => {
        this.game.audio.play('ui_click');
        this.closeConfirmDialog();
      });
    }
    if (this.el.confirmBackdrop) {
      this.el.confirmBackdrop.addEventListener('click', (ev) => {
        if (ev.target === this.el.confirmBackdrop) {
          this.game.audio.play('ui_click');
          this.closeConfirmDialog();
        }
      });
    }
    if (this.el.btnConfirmOk) {
      this.el.btnConfirmOk.addEventListener('click', () => {
        const cb = this._confirmCallback;
        this.closeConfirmDialog();
        if (cb) cb();
      });
    }

    this.el.btnRestartGameover.addEventListener('click', doRestart);
    this.el.btnReplayLevel.addEventListener('click', doRestart);
    this.el.btnVictoryLevels.addEventListener('click', goLevels);
    this.el.btnGameoverLevels.addEventListener('click', goLevels);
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
        if (this.el.confirmBackdrop && !this.el.confirmBackdrop.classList.contains('hidden')) {
          this.closeConfirmDialog();
          return;
        }
        if (this.el.levelDetailBackdrop && !this.el.levelDetailBackdrop.classList.contains('hidden')) {
          this.closeLevelDetail();
          return;
        }
        if (this.el.rewardDetailDrawer && !this.el.rewardDetailDrawer.classList.contains('hidden')) {
          this._closeRewardDetail();
          return;
        }
        if (this.el.audioShowcaseBackdrop && !this.el.audioShowcaseBackdrop.classList.contains('hidden')) {
          this.closeAudioShowcase();
          return;
        }
        if (!this.el.settingsBackdrop.classList.contains('hidden')) this.closeSettings();
        else if (!this.el.creditsBackdrop.classList.contains('hidden')) this._closeModal(this.el.creditsBackdrop);
        else if (this.game.mode !== 'playing') {
          if (!this.el.levelSelect.classList.contains('hidden')) {
            this.game.audio.setGameState('MAIN_MENU', { seasonId: 1 });
            this._closeModal(this.el.levelSelect, () => {
              this._refreshMainMenuMeta();
              this._openModal(this.el.mainMenu);
            });
          }
        } else if (this.game.ultimates.isTargeting()) this.game.cancelUltimateTargeting();
        else if (this.game.traps.placingType) this.game.cancelTrapPlacement();
        else if (this._activeTray) this._closeTrays();
        else if (this.game.selection) this.game.clearSelection();
        else if (this.activePanel) this.closePanel();
        else if (!this.el.pauseBackdrop.classList.contains('hidden')) this.togglePauseModal();
        return;
      }

      if (ev.key === 'F3') {
        ev.preventDefault();
        this.game.showPerf = !this.game.showPerf;
        this.el.perfOverlay.classList.toggle('hidden', !this.game.showPerf);
        if (this.game.showPerf) {
          const activeProj = this.game.combatSystem
            ? this.game.combatSystem.projectiles.reduce((n, p) => n + (p.active ? 1 : 0), 0)
            : 0;
          this.updatePerf({
            fps: this.game._fps || 60,
            enemies: this.game.enemySystem ? this.game.enemySystem.active.length : 0,
            projectiles: activeProj,
            drawCalls: this.game.renderer?.info?.render?.calls || 0,
            triangles: this.game.renderer?.info?.render?.triangles || 0,
          });
        }
        return;
      }

      if (this.game.mode !== 'playing' || this.game.gameOver || this.game.victory || !this.el.rewardBackdrop.classList.contains('hidden')) return;

      const k = ev.key.toLowerCase();
      if (k === 'c') this.game.resetCamera(false);
      else if (k === 'p') this.togglePauseModal();
      else if (k === '1') this.game.triggerUltimate('knight');
      else if (k === '2') this.game.triggerUltimate('archer');
      else if (k === '3') this.game.triggerUltimate('mage');
      else if (k === '4') this.game.triggerUltimate('cannon');
      else if (k === 'u') {
        const cur = this._resolveFocusedUltimate(this.game.state);
        if (cur.classId) this.game.triggerUltimate(cur.classId, { preferredCat: cur.cat });
      }
      else if (k === 'q') this.toggleBattlefieldTray('recruit');
      else if (k === 'e') {
        this._closeTrays();
        if (this.game.selection?.type === 'castle') this.game.clearSelection();
        else this.game.selectCastle();
      }
      else if (k === 'r') this.toggleBattlefieldTray('traps');
      else if (k === 's') this.openPanel('synergies');
    });
  }

  togglePauseModal() {
    if (this.game.gameOver || this.game.victory) return;
    this.closePanel();
    this.closeConfirmDialog();
    const isPaused = this.game.togglePause();
    this._setPauseButtonLabel(isPaused);
    if (isPaused) {
      const st = this.game.state;
      if (this.el.pauseMetaLine) {
        this.el.pauseMetaLine.textContent = `Musim ${st.seasonId} · Level ${st.stageLevel} · Gel. ${st.wave}/${WAVES_PER_LEVEL}`;
      }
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
    if (this._catPreview) this._catPreview.stop();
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
          const compat = getSkillCompatibilitySummary(def);
          const item = document.createElement('div');
          item.className = `skill-slot-item filled rarity-${def.rarity}`;
          const curDesc = def.levelEffects[slot.level] || def.desc;
          item.title = `${def.name} (Lv. ${slot.level}/${def.maxLevel}) · ${compat.label}: ${curDesc}`;
          item.setAttribute('aria-label', `${def.name} Level ${slot.level} dari ${def.maxLevel}, untuk ${compat.label}`);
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
      const seasonId = st.seasonId || 1;
      const seasonRoster = getSeasonCatRoster(seasonId);
      const classIds = Object.keys(seasonRoster);
      if (!seasonRoster[this._selectedCatClass]) this._selectedCatClass = classIds[0] || 'archer';
      const hasFishSkill = (st.skills?.fishArrow || 0) > 0;

      const WEAPON_TAG = {
        archer: hasFishSkill ? 'Lempar Ikan Tangan' : 'Busur & Tabung Panah',
        knight: 'Pedang Baja & Perisai',
        mage: 'Tongkat Kristal & Jubah',
        cannon: 'Meriam Kerajaan & Obor',
      };

      const layout = document.createElement('div');
      layout.className = 'cat-fullbody-layout';

      const heroStage = document.createElement('div');
      heroStage.className = 'cat-hero-stage';
      heroStage.innerHTML = `
        <div class="cat-hero-canvas-wrap">
          <canvas id="cat-hero-3d-canvas" class="cat-hero-3d-canvas" aria-label="Pratinjau 3D tubuh penuh karakter kucing"></canvas>
          <span id="cat-hero-weapon-tag" class="cat-hero-weapon-tag"></span>
        </div>
        <div id="cat-hero-detail" class="cat-hero-detail"></div>
      `;

      const strip = document.createElement('div');
      strip.className = 'cat-roster-strip';
      for (const cid of classIds) {
        const def = seasonRoster[cid];
        const count = st.catCounts[cid] || 0;
        const lv = Math.min(CAT_MAX_LEVEL, st.catLevels[cid] || 1);
        const isMax = lv >= CAT_MAX_LEVEL;
        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = `cat-fullbody-tile${cid === this._selectedCatClass ? ' is-selected' : ''}${isMax ? ' is-maxed' : ''}`;
        tile.dataset.catClass = cid;
        tile.innerHTML = `
          <div class="cat-tile-art-wrap">
            <img class="cat-tile-fullbody-img" data-thumb-for="${cid}" src="${getCatPortraitUrl(cid, seasonId)}" alt="${def.name} tubuh penuh" />
          </div>
          <div class="cat-tile-copy">
            <strong>${def.name}</strong>
            <span class="cat-tile-meta" data-meta-for="${cid}">${count}/${def.maxCount} · ${isMax ? 'MAX' : `Lv.${lv}/${CAT_MAX_LEVEL}`}</span>
          </div>
        `;
        strip.appendChild(tile);
      }

      layout.appendChild(heroStage);
      layout.appendChild(strip);
      body.appendChild(layout);

      const heroCanvas = layout.querySelector('#cat-hero-3d-canvas');
      const heroDetail = layout.querySelector('#cat-hero-detail');
      const heroWeaponTag = layout.querySelector('#cat-hero-weapon-tag');

      const updateSelectedDetail = (cid) => {
        const def = seasonRoster[cid];
        const count = st.catCounts[cid] || 0;
        const lv = Math.min(CAT_MAX_LEVEL, st.catLevels[cid] || 1);
        const curStats = getCatLevelStats(cid, lv, seasonId);
        const nextStats = curStats.isMax ? null : getCatLevelStats(cid, lv + 1, seasonId);
        const recruitCost = this.game.getRecruitCost(cid);
        const upCost = this.game.getCatUpgradeCost(cid);
        const canRecruit = count < def.maxCount && st.gold >= recruitCost;
        const canUp = !curStats.isMax && count > 0 && st.gold >= upCost;
        const progPct = Math.round((lv / CAT_MAX_LEVEL) * 100);

        const statLine = nextStats
          ? `DMG ${curStats.damage} → <strong>${nextStats.damage}</strong> · Laju ${curStats.attacksPerSec}/d → <strong>${nextStats.attacksPerSec}/d</strong> · Jarak ${curStats.range}m → <strong>${nextStats.range}m</strong>`
          : `DMG <strong>${curStats.damage}</strong> · Laju <strong>${curStats.attacksPerSec}/d</strong> · Jarak <strong>${curStats.range}m</strong>`;

        const milestoneHtml = curStats.isMax
          ? `<div class="cat-milestone-line is-max">
              <span class="cat-ms-kicker">KEMAMPUAN PUNCAK AKTIF</span>
              <strong>${curStats.currentMilestone?.title || 'Maksimal'}</strong>
              <span>${curStats.currentMilestone?.desc || ''}</span>
            </div>`
          : `<div class="cat-milestone-line">
              <span class="cat-ms-kicker">BERIKUTNYA · LV. ${lv} → ${lv + 1}</span>
              <strong>${curStats.nextMilestone?.title || ''}</strong>
              <span>${curStats.nextMilestone?.desc || ''}</span>
            </div>`;

        heroWeaponTag.textContent = WEAPON_TAG[cid] || def.role;
        heroDetail.innerHTML = `
          <div class="card-top">
            <h3>${def.name}</h3>
            <div class="cat-lv-text ${curStats.isMax ? 'is-max' : ''}">
              <span>${count}/${def.maxCount} Unit</span>
              <span class="cat-lv-sep">·</span>
              <strong>${curStats.isMax ? `MAX (${CAT_MAX_LEVEL}/${CAT_MAX_LEVEL})` : `Lv. ${lv}/${CAT_MAX_LEVEL}`}</strong>
            </div>
          </div>
          <span class="card-meta">${def.role} · ${curStats.currentMilestone?.title || def.passiveTag}</span>
          <div class="cat-prog-track" aria-label="Progres level ${lv} dari ${CAT_MAX_LEVEL}">
            <div class="cat-prog-fill ${curStats.isMax ? 'is-max' : ''}" style="width:${progPct}%"></div>
          </div>
          <div class="cat-stat-preview">${statLine}</div>
          ${milestoneHtml}
          <div class="card-actions">
            <button type="button" class="btn-buy" data-action="recruit" data-id="${cid}" ${canRecruit ? '' : 'disabled'}>
              ${count >= def.maxCount ? 'Pasukan Penuh' : `Rekrut (${recruitCost} Emas)`}
            </button>
            <button type="button" class="btn-upgrade" data-action="upcat" data-id="${cid}" ${canUp ? '' : 'disabled'}>
              ${curStats.isMax ? 'MAX' : count === 0 ? 'Rekrut Dahulu' : `Naik Lv.${lv + 1} (${upCost} Emas)`}
            </button>
          </div>
        `;

        heroDetail.querySelectorAll('button[data-action]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const id = btn.dataset.id;
            const ok = btn.dataset.action === 'recruit' ? this.game.recruitCat(id) : this.game.upgradeCat(id);
            if (!ok) return;
            this.el.panelGold.textContent = st.gold;
            const newCount = st.catCounts[id] || 0;
            const newLv = Math.min(CAT_MAX_LEVEL, st.catLevels[id] || 1);
            const isNowMax = newLv >= CAT_MAX_LEVEL;
            const metaEl = strip.querySelector(`[data-meta-for="${id}"]`);
            if (metaEl) metaEl.textContent = `${newCount}/${seasonRoster[id].maxCount} · ${isNowMax ? 'MAX' : `Lv.${newLv}/${CAT_MAX_LEVEL}`}`;
            const tileEl = strip.querySelector(`[data-cat-class="${id}"]`);
            if (tileEl) tileEl.classList.toggle('is-maxed', isNowMax);
            this._catPreview.selectCat(id, seasonId, { level: newLv, hasFishSkill, instant: false });
            updateSelectedDetail(id);
          });
        });
      };

      // Mount single shared WebGLRenderer first, then snapshot cached 3D full-body tiles!
      const selLv = Math.min(CAT_MAX_LEVEL, st.catLevels[this._selectedCatClass] || 1);
      this._catPreview.mount(heroCanvas, this._selectedCatClass, seasonId, { level: selLv, hasFishSkill });
      for (const cid of classIds) {
        const snap = this._catPreview.renderFullBodyThumb(cid, seasonId);
        const imgEl = strip.querySelector(`[data-thumb-for="${cid}"]`);
        if (snap && imgEl) imgEl.src = snap;
      }
      updateSelectedDetail(this._selectedCatClass);

      strip.querySelectorAll('.cat-fullbody-tile').forEach((tile) => {
        tile.addEventListener('click', () => {
          const cid = tile.dataset.catClass;
          if (!cid) return;
          this.game.audio.play('ui_click');
          this._selectedCatClass = cid;
          strip.querySelectorAll('.cat-fullbody-tile').forEach((t) => t.classList.toggle('is-selected', t.dataset.catClass === cid));
          const lv = Math.min(CAT_MAX_LEVEL, st.catLevels[cid] || 1);
          this._catPreview.selectCat(cid, seasonId, { level: lv, hasFishSkill, instant: false });
          updateSelectedDetail(cid);
        });
      });
      return;
    }

    if (this.activePanel === 'synergies') {
      const activeSet = this.game.activeSynergies;
      const summary = document.createElement('div');
      summary.className = 'syn-codex-summary';
      const discCount = SYNERGIES.filter((s) => activeSet.has(s.id) || this.game.storage.isSynergyDiscovered(s.id)).length;
      summary.innerHTML = `
        <span>Aktif Pertempuran Ini: <strong>${activeSet.size}</strong></span>
        <span>Ditemukan: <strong>${discCount}/${SYNERGIES.length}</strong></span>
      `;
      body.appendChild(summary);

      const grid = document.createElement('div');
      grid.className = 'card-list syn-codex-grid';
      const sorted = SYNERGIES.slice().sort((a, b) => Number(activeSet.has(b.id)) - Number(activeSet.has(a.id)));
      for (const syn of sorted) {
        const isActive = activeSet.has(syn.id);
        const isDiscovered = isActive || this.game.storage.isSynergyDiscovered(syn.id);
        const card = document.createElement('article');
        card.className = `upgrade-card syn-codex-card ${isActive ? 'is-active' : isDiscovered ? 'is-discovered' : 'is-locked'}`;
        if (isActive) card.style.borderColor = syn.color;
        const badgeText = isActive ? 'AKTIF' : isDiscovered ? 'TERBUKA' : 'BELUM DITEMUKAN';
        const resultArt = syn.resultArt || syn.artA;
        const catsHtml = renderCatPortraitsHtml(syn.affectedCats || ['all'], st.seasonId || 1, { compact: true });
        card.innerHTML = `
          <div class="syn-codex-top">
            <div class="syn-codex-pair">
              <img src="${getCardArtUrl(syn.artA)}" width="36" height="26" alt="" />
              <span class="syn-plus-sm">+</span>
              <img src="${getCardArtUrl(syn.artB)}" width="36" height="26" alt="" />
              <span class="syn-plus-sm">→</span>
              <img class="syn-result-img" src="${getCardArtUrl(resultArt)}" width="38" height="28" alt="" style="border-color:${syn.color || '#f5c65b'}" />
            </div>
            <span class="syn-state-badge ${isActive ? 'active' : ''}">${badgeText}</span>
          </div>
          <div class="syn-codex-title-row">
            <h3>${isDiscovered ? syn.name : 'Sinergi Misterius'}</h3>
            ${syn.categoryLabel ? `<span class="syn-cat-chip">${syn.categoryLabel}</span>` : ''}
          </div>
          ${catsHtml}
          <span class="card-meta">${syn.reqText}</span>
          <p class="card-desc">${isDiscovered ? syn.desc : 'Gabungkan kedua skill di atas dalam satu permainan untuk membuka efek sinergi ini.'}</p>
        `;
        grid.appendChild(card);
      }
      body.appendChild(grid);
      applyCardEnter();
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
        const bMeta = getBossMeta(bKind);
        this.el.bossIcon.innerHTML = getBossFaceSvg(bKind, 32);
        this.el.bossIcon.style.borderColor = bMeta.borderColor;
        this.el.bossIcon.style.background = bMeta.badgeBg;
        this.el.bossHud.style.borderColor = bMeta.borderColor;
        this.el.bossBar.style.background = bMeta.barGradient;
        this.el.bossHud.classList.toggle('tier-major', bCat === 'major');
        this.el.bossTier.textContent = bMeta.titleTag;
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
    this._renderUltimateDock();

    const showNext = st.waveState === 'intermission' && !this.game.gameOver && !this.game.victory && st.wave >= 1 && st.wave < WAVES_PER_LEVEL;
    this.el.btnNextWave.classList.toggle('hidden', !showNext);

    this.el.synergyStrip.innerHTML = '';
    for (const s of SYNERGIES) {
      if (this.game.activeSynergies.has(s.id)) {
        const tag = document.createElement('button');
        tag.type = 'button';
        tag.className = 'syn-pill';
        tag.style.borderColor = s.color;
        tag.textContent = s.name;
        tag.title = `${s.name}: ${s.desc}`;
        tag.addEventListener('click', () => this.openPanel('synergies'));
        this.el.synergyStrip.appendChild(tag);
      }
    }
    if (this.el.navSynCount) {
      const sc = this.game.activeSynergies.size;
      this.el.navSynCount.textContent = String(sc);
      this.el.navSynCount.classList.toggle('hidden', sc === 0);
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
    const setDot = (key, show) => {
      const d = this.el.leftNav.querySelector(`[data-dot="${key}"]`);
      if (d) d.classList.toggle('hidden', !show);
    };
    setDot('cats', canAffordCat);
    setDot('defense', canAffordCastleSvc);
    setDot('traps', canAffordTrap);

    if (this._activeTray === 'recruit') this._renderRecruitTray();
    else if (this._activeTray === 'traps') this._renderTrapTray();
    if (this.game.selection) this.renderContextualSelection(this.game.selection);

    if (this.activePanel) {
      this.el.panelGold.textContent = st.gold;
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

  showSynergyUnlock(synergy, meta = { isNew: true, tier: 1 }) {
    if (!synergy) return;
    const toast = this.el.synergyToast;
    if (!toast) {
      this.showWaveBanner(meta?.isNew === false ? 'SINERGI DIPERKUAT' : 'SINERGI BARU TERBUKA', synergy.name, false, null, synergy.desc || '');
      return;
    }
    const isNew = meta?.isNew !== false;
    const key = `${synergy.id}:${isNew ? 'new' : 'up'}`;
    if (this._synergyQueue.some((entry) => entry.key === key)) return;
    this._synergyQueue.push({ key, synergy, isNew, tier: meta?.tier || 1 });
    if (!this._synergyToastShowing) {
      this._pumpSynergyToast();
    }
  }

  _pumpSynergyToast() {
    const toast = this.el.synergyToast;
    if (!toast || this._synergyQueue.length === 0) {
      this._synergyToastShowing = false;
      return;
    }
    this._synergyToastShowing = true;
    const entry = this._synergyQueue.shift();
    const { synergy, isNew } = entry;
    clearTimeout(this._synToastTimeout);

    const sid = this.game.state?.seasonId || 1;
    const kickerEl = toast.querySelector('.syn-toast-kicker');
    if (kickerEl) kickerEl.textContent = isNew ? 'SINERGI BARU TERBUKA' : 'SINERGI DIPERKUAT';
    toast.classList.toggle('is-enhanced', !isNew);

    this.el.synToastArtA.src = getCardArtUrl(synergy.artA || 'magic_fire');
    this.el.synToastArtB.src = getCardArtUrl(synergy.artB || 'arrow_multi');
    if (this.el.synToastResult) {
      this.el.synToastResult.src = getCardArtUrl(synergy.resultArt || synergy.artA || 'magic_fire');
      this.el.synToastResult.style.borderColor = synergy.color || '#f5c65b';
    }
    if (this.el.synToastCats) {
      this.el.synToastCats.innerHTML = renderCatPortraitsHtml(synergy.affectedCats || ['all'], sid, {
        compact: true,
        showLabel: false,
      });
    }
    this.el.synToastName.textContent = synergy.name;
    this.el.synToastDesc.textContent = isNew ? (synergy.desc || '') : `Efek sinergi menguat mengikuti kenaikan level skill.`;
    toast.style.setProperty('--syn-accent', synergy.color || '#f5c65b');
    toast.classList.remove('is-leaving', 'hidden');
    void toast.offsetWidth;

    const isMobile = document.body.classList.contains('device-mobile') || window.innerHeight <= 540;
    const showMs = isNew ? (isMobile ? 3100 : 3800) : (isMobile ? 2100 : 2500);
    this._synToastTimeout = setTimeout(() => {
      toast.classList.add('is-leaving');
      this._synToastTimeout = setTimeout(() => {
        toast.classList.remove('is-leaving');
        toast.classList.add('hidden');
        this._synergyToastShowing = false;
        this._pumpSynergyToast();
      }, 240);
    }, showMs);
  }

  setTrapMode(trapDef) {
    if (!trapDef) {
      this.el.trapBanner.classList.add('hidden');
      return;
    }
    this.el.trapBannerText.textContent = `Pasang ${trapDef.name}`;
    this.el.trapBanner.classList.remove('hidden');
  }

  _closeRewardDetail() {
    if (!this.el.rewardDetailDrawer) return;
    this.el.rewardDetailDrawer.classList.add('hidden');
    this.el.rewardDetailDrawer.innerHTML = '';
    this.el.rewardCards?.classList.remove('is-dimmed');
    this.el.rewardCards?.querySelectorAll('.reward-card.is-inspecting').forEach((c) => c.classList.remove('is-inspecting'));
  }

  _openRewardDetail(item, seasonId, isRelic, onPickCard) {
    const drawer = this.el.rewardDetailDrawer;
    if (!drawer) return;

    const affectedCats = item.affectedCats || ['all'];
    const isAllCats = affectedCats.includes('all') || affectedCats.length >= 4;
    const catFacesHtml = renderCatPortraitsHtml(affectedCats, seasonId, {
      compact: isAllCats || affectedCats.length > 1,
      showLabel: false,
    });
    const compatLabel = item.affectedLabel || (isAllCats ? 'Semua Kucing' : 'Pasukan Kucing');

    const starsHtml = !isRelic && item.kind === 'skill' && item.maxLevel > 0
      ? renderStarsHtml(item.nextLevel, item.maxLevel, item.nextLevel - 1)
      : '';
    const lvHeading = !isRelic && item.kind === 'skill'
      ? item.isUpgrade
        ? `Upgrade · Lv. ${item.currentLevel} → ${item.nextLevel} / ${item.maxLevel}`
        : `Baru · Lv. 1 / ${item.maxLevel}`
      : isRelic
        ? 'Relik Bos'
        : 'Bonus Puncak';

    const levelCompareHtml = item.isUpgrade && item.currentLevelDesc
      ? `<div class="rd-compare">
          <div class="rd-compare-row"><span class="rd-lbl">Lv. ${item.currentLevel} saat ini</span><span>${item.currentLevelDesc}</span></div>
          <div class="rd-compare-row is-next"><span class="rd-lbl">Lv. ${item.nextLevel} berikutnya</span><span>${item.desc}</span></div>
        </div>`
      : `<p class="rd-desc">${item.desc}</p>`;

    const synergies = Array.isArray(item.allSynergies) ? item.allSynergies : [];
    let synListHtml = '';
    if (synergies.length > 0) {
      const itemsHtml = synergies
        .map((syn) => {
          const stLabel = syn.status === 'active' ? 'Aktif' : syn.status === 'ready' ? 'Siap dibuka' : 'Tersedia';
          const synCats = renderCatPortraitsHtml(syn.affectedCats || ['all'], seasonId, { compact: true, showLabel: false });
          return `
            <div class="rd-syn-row is-${syn.status}">
              <div class="rd-syn-line">
                <div class="rd-syn-formula" aria-hidden="true">
                  <img src="${getCardArtUrl(syn.artSelf)}" width="28" height="20" alt="" />
                  <span>+</span>
                  <img src="${getCardArtUrl(syn.artPartner)}" width="28" height="20" alt="" />
                  <span>→</span>
                  <img class="rd-syn-res" src="${getCardArtUrl(syn.artResult)}" width="30" height="22" alt="" />
                </div>
                <strong class="rd-syn-name">${syn.synergyName}</strong>
                <span class="rd-syn-status is-${syn.status}">${stLabel}</span>
              </div>
              <div class="rd-syn-detail">
                <span class="rd-syn-faces">${synCats}</span>
                <p>${syn.desc}</p>
              </div>
            </div>
          `;
        })
        .join('');
      synListHtml = `
        <section class="rd-section">
          <h5 class="rd-section-title">Kombinasi Sinergi</h5>
          <div class="rd-syn-list">${itemsHtml}</div>
        </section>
      `;
    }

    drawer.innerHTML = `
      <div class="rd-header">
        <img class="rd-thumb" src="${getCardArtUrl(item.art)}" width="64" height="46" alt="${item.name}" />
        <div class="rd-title-wrap">
          <div class="rd-title-row">
            <h4>${item.name}</h4>
            ${item.rarityLabel ? `<span class="rd-rar-text rar-${item.rarity}">${item.rarityLabel}</span>` : ''}
          </div>
          <div class="rd-meta-line">
            <span>${lvHeading}</span>
            ${item.catClassLabel ? `<span>· ${item.catClassLabel}</span>` : ''}
          </div>
          ${starsHtml ? `<div class="rd-stars">${starsHtml}</div>` : ''}
        </div>
        <button type="button" class="rd-close-btn" aria-label="Tutup detail">✕</button>
      </div>
      <div class="rd-body">
        <div class="rd-compat-line">
          <div class="rd-compat-who">
            <span class="rc-faces-inline ${isAllCats ? 'is-all' : ''}">${catFacesHtml}</span>
            <span class="rd-compat-name">${compatLabel}</span>
          </div>
          ${item.requirementText ? `<span class="rd-req">${item.requirementText}</span>` : ''}
        </div>
        ${levelCompareHtml}
        ${synListHtml}
      </div>
      <div class="rd-actions">
        <button type="button" class="rd-btn-back">Kembali</button>
        <button type="button" class="btn-primary rd-btn-pick">Pilih Skill Ini</button>
      </div>
    `;

    this.el.rewardCards?.classList.add('is-dimmed');
    drawer.classList.remove('hidden');
    drawer.querySelector('.rd-close-btn')?.addEventListener('click', () => {
      this.game.audio.play('ui_click');
      this._closeRewardDetail();
    });
    drawer.querySelector('.rd-btn-back')?.addEventListener('click', () => {
      this.game.audio.play('ui_click');
      this._closeRewardDetail();
    });
    drawer.querySelector('.rd-btn-pick')?.addEventListener('click', () => {
      this._closeRewardDetail();
      onPickCard();
    });
  }

  showRewardChoices(kind, choices, onPick) {
    this.closePanel(true);
    this._closeRewardDetail();
    this._rewardCallback = onPick;
    this._rewardPicking = false;
    const slotsCount = this.game.state.skillSlots.length;
    const isRelic = kind === 'relic';

    this.el.rewardTitle.textContent = isRelic
      ? 'Pilih Relik'
      : slotsCount >= MAX_SKILL_SLOTS
        ? 'Upgrade Skill'
        : 'Pilih Skill';
    this.el.rewardKicker.textContent = isRelic ? 'Pilih 1 Relik Bos' : `Pilih 1 dari ${choices.length}`;
    if (this.el.rewardSlotPill) {
      this.el.rewardSlotPill.classList.toggle('hidden', isRelic);
      this.el.rewardSlotPill.textContent = `Slot ${slotsCount} / ${MAX_SKILL_SLOTS}`;
    }
    if (this.el.rewardSubDot) {
      this.el.rewardSubDot.classList.toggle('hidden', isRelic);
    }

    this.el.rewardSheet.classList.remove('reveal-animate');
    void this.el.rewardSheet.offsetWidth;
    this.el.rewardSheet.classList.add('reveal-animate');

    const seasonId = this.game.state?.seasonId || 1;
    const wrap = this.el.rewardCards;
    wrap.innerHTML = '';

    const synLinkSvg = `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true"><path d="M6.4 9.6L9.6 6.4M5 11L3.7 9.7a2.4 2.4 0 010-3.4l1.5-1.5a2.4 2.4 0 013.4 0M11 5l1.3 1.3a2.4 2.4 0 010 3.4l-1.5 1.5a2.4 2.4 0 01-3.4 0" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`;

    choices.forEach((item, idx) => {
      const card = document.createElement('div');
      card.className = `reward-card rarity-${item.rarity}`;
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.style.animationDelay = `${0.05 + idx * 0.06}s`;

      // Pure typographic status + level line (ZERO oval/box badges!)
      let metaLineHtml = '';
      if (!isRelic && item.kind === 'skill') {
        const isUp = item.isUpgrade;
        const statusCls = isUp ? 'is-up' : 'is-new';
        const statusTxt = isUp ? 'Upgrade' : 'Baru';
        const lvTxt = isUp ? `Lv. ${item.currentLevel} → ${item.nextLevel}` : 'Lv. 1';
        metaLineHtml = `
          <div class="rc-meta-line">
            <span class="rc-status-word ${statusCls}">${statusTxt}</span>
            <span class="rc-dot" aria-hidden="true">·</span>
            <span class="rc-lv-word">${lvTxt}</span>
          </div>
        `;
      } else if (!isRelic && item.kind === 'bonus') {
        metaLineHtml = `<div class="rc-meta-line"><span class="rc-status-word is-up">Bonus Puncak</span></div>`;
      }

      // Integrated unboxed Cat Face Portrait(s) + clean compatibility text at card bottom
      const affectedCats = item.affectedCats || ['all'];
      const isAllCats = affectedCats.includes('all') || affectedCats.length >= 4;
      const isSingleCat = affectedCats.length === 1 && affectedCats[0] !== 'all';
      const catFacesHtml = renderCatPortraitsHtml(affectedCats, seasonId, {
        compact: !isSingleCat,
        showLabel: false,
      });
      const shortCatMap = { archer: 'Pemanah', knight: 'Ksatria', mage: 'Penyihir', cannon: 'Meriam' };
      const compatText = isAllCats
        ? 'Semua Kucing'
        : !isSingleCat
          ? affectedCats.map((c) => shortCatMap[c] || c).join(' · ')
          : item.affectedLabel || 'Pasukan Kucing';

      // Pure inline synergy text + icon (ZERO pill/box border!)
      let synTriggerHtml = '';
      if (item.synergyStatus && item.synergyStatusLabel) {
        synTriggerHtml = `
          <button type="button" class="rc-syn-link is-${item.synergyStatus}" title="Lihat kombinasi sinergi">
            ${synLinkSvg}<span>${item.synergyStatusLabel}</span>
          </button>
        `;
      }

      const detailBtnHtml = !isRelic && item.kind === 'skill'
        ? `<button type="button" class="rc-detail-link" aria-label="Lihat detail ${item.name}">Detail ›</button>`
        : '';

      card.setAttribute('aria-label', `Pilih ${item.name} (${compatText}): ${item.desc}`);
      card.innerHTML = `
        <div class="reward-art-frame">
          <img class="reward-art" src="${getCardArtUrl(item.art)}" width="260" height="146" alt="${item.name}" />
          ${item.rarityLabel ? `<span class="rc-rarity-text rar-${item.rarity}">${item.rarityLabel}</span>` : ''}
        </div>
        <div class="reward-card-body">
          <div class="rc-main-copy">
            <h3>${item.name}</h3>
            ${metaLineHtml}
            <p class="rc-effect">${item.desc}</p>
          </div>
          <div class="rc-bottom-zone">
            <div class="rc-compat-inline">
              <span class="rc-faces-inline ${isSingleCat ? 'is-single' : 'is-multi'}">${catFacesHtml}</span>
              <span class="rc-compat-text">${compatText}</span>
            </div>
            <div class="rc-action-row">
              ${synTriggerHtml || '<span class="rc-footer-spacer"></span>'}
              ${detailBtnHtml}
            </div>
          </div>
        </div>
      `;

      const commitPick = () => {
        if (this._rewardPicking) return;
        this._rewardPicking = true;
        this._closeRewardDetail();
        wrap.querySelectorAll('.reward-card').forEach((other) => {
          if (other === card) other.classList.add('is-picked');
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
        }, this.game.reducedMotion ? 30 : 135);
      };

      const openDetail = (ev) => {
        ev.stopPropagation();
        this.game.audio.play('ui_click');
        wrap.querySelectorAll('.reward-card.is-inspecting').forEach((c) => c.classList.remove('is-inspecting'));
        card.classList.add('is-inspecting');
        this._openRewardDetail(item, seasonId, isRelic, commitPick);
      };

      card.querySelector('.rc-detail-link')?.addEventListener('click', openDetail);
      card.querySelector('.rc-syn-link')?.addEventListener('click', openDetail);
      card.addEventListener('click', commitPick);
      card.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          commitPick();
        }
      });
      wrap.appendChild(card);
    });

    this._openModal(this.el.rewardBackdrop);
    this.game.audio.play('card_reveal');
    if (this.el.rewardSheet) {
      this.el.rewardSheet.setAttribute('tabindex', '-1');
      this.el.rewardSheet.focus({ preventScroll: true });
    }
  }

  showVictory(info = {}) {
    this.closePanel(true);
    this._closeModal(this.el.rewardBackdrop, null, true);
    const st = this.game.state;
    const hasNext = info.hasNextLevel !== undefined ? info.hasNextLevel : st.stageLevel < TOTAL_LEVELS;
    const isSeasonFinale = Boolean(info.isSeasonFinale || info.bossCategory === 'major');
    if (this.el.victorySheet) {
      this.el.victorySheet.classList.toggle('is-finale', isSeasonFinale);
    }
    this.el.victoryKicker.textContent = isSeasonFinale
      ? `MUSIM ${st.seasonId} DITAKLUKKAN · LEVEL ${st.stageLevel}`
      : `MUSIM ${st.seasonId} · LEVEL ${st.stageLevel}`;
    this.el.victoryTitle.textContent = isSeasonFinale ? `${st.stageName} Takluk` : `${st.stageName} Selesai`;
    this.el.victorySub.textContent = info.bossName
      ? `${info.bossName} berhasil ditumbangkan oleh pasukan kucing.`
      : `Seluruh ${WAVES_PER_LEVEL} gelombang berhasil ditahan.`;

    this.el.victoryUnlockBanner.classList.remove('new-season');
    if (info.enteringNewSeason && info.nextSeasonName) {
      this.el.victoryUnlockBanner.textContent = `Musim Baru Terbuka: ${info.nextSeasonName}`;
      this.el.victoryUnlockBanner.classList.add('new-season');
      this.el.victoryUnlockBanner.classList.remove('hidden');
    } else if (info.unlockedNew && hasNext) {
      this.el.victoryUnlockBanner.textContent = `Level ${st.stageLevel + 1} Kini Terbuka`;
      this.el.victoryUnlockBanner.classList.remove('hidden');
    } else {
      this.el.victoryUnlockBanner.classList.add('hidden');
    }

    this.el.btnNextLevel.classList.toggle('hidden', !hasNext);
    if (hasNext) {
      this.el.btnNextLevel.textContent = info.enteringNewSeason
        ? `Masuk ${info.nextSeasonName}`
        : `Lanjut Level ${st.stageLevel + 1}`;
    }
    this.el.btnReplayLevel.textContent = 'Main Lagi';
    const hpPct = Math.round((st.castleHp / Math.max(1, st.castleMaxHp)) * 100);
    this.el.victoryStats.innerHTML = `
      <div class="stat-chip" style="animation-delay:0.06s"><span>Total Emas</span><strong>${st.totalGoldEarned}</strong></div>
      <div class="stat-chip" style="animation-delay:0.12s"><span>Sisa HP Kastil</span><strong>${hpPct}%</strong></div>
      <div class="stat-chip" style="animation-delay:0.18s"><span>Musuh Kalah</span><strong>${st.enemiesKilled}</strong></div>
      <div class="stat-chip" style="animation-delay:0.24s"><span>Waktu</span><strong>${formatDuration(st.runElapsedSec)}</strong></div>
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
