import './styles/main.css';
import { AssetLibrary } from './game/utils/AssetLibrary.js';
import { GameEngine } from './game/GameEngine.js';
import { UIManager } from './ui/UIManager.js';

async function boot() {
  const canvas = document.getElementById('game-canvas');
  const damageLayer = document.getElementById('damage-layer');
  const errorScreen = document.getElementById('error-screen');
  const errorMsg = document.getElementById('error-message');
  const loadingScreen = document.getElementById('loading-screen');
  const loadingBar = document.getElementById('loading-bar');
  const retryBtn = document.getElementById('btn-retry-load');

  if (retryBtn) {
    retryBtn.addEventListener('click', () => window.location.reload());
  }

  const showFatalOverlay = (reason) => {
    if (loadingScreen) loadingScreen.classList.add('hidden');
    if (errorScreen) errorScreen.classList.remove('hidden');
    if (errorMsg) errorMsg.textContent = `Kendala grafis atau runtime: ${reason || 'Tidak diketahui'}`;
  };

  // Global error safety net: prevent silent white screens on unexpected async or script exceptions
  window.addEventListener('error', (ev) => {
    console.error('[MeowHunter] Uncaught error:', ev.error || ev.message);
  });
  window.addEventListener('unhandledrejection', (ev) => {
    console.error('[MeowHunter] Unhandled promise rejection:', ev.reason);
  });

  try {
    // Preload curated CC0 GLB models, Poly Haven PBR WebP textures, and HDRI with live loading progress
    await AssetLibrary.preloadCore(null, (pct) => {
      if (loadingBar) loadingBar.style.width = `${Math.round(12 + pct * 82)}%`;
    });

    // If launching directly into Season 2+ via dev QA param, ensure seasonal snow/volcanic GLBs are ready first
    if (import.meta.env.DEV) {
      const params = new URLSearchParams(window.location.search);
      const lvParam = Number(params.get('lv') || 1);
      if (lvParam > 10) await AssetLibrary.preloadSeasonExtras();
    }

    let ui = null;
    const game = new GameEngine(canvas, damageLayer, {
      onHudUpdate: () => ui && ui.syncHud(),
      onWaveBanner: (sub, title, isBoss, bossKind, hint, bossCategory) =>
        ui && ui.showWaveBanner(sub, title, isBoss, bossKind, hint, bossCategory),
      onSynergyUnlock: (syn, meta) => ui && ui.showSynergyUnlock(syn, meta),
      onUltimateActivated: (classId, def) => ui && ui.showUltimateCallout(classId, def),
      onRewardChoices: (kind, choices, onPick) => ui && ui.showRewardChoices(kind, choices, onPick),
      onVictory: (g, info) => ui && ui.showVictory(info),
      onGameOver: () => ui && ui.showGameOver(),
      onTrapModeChange: (def) => ui && ui.setTrapMode(def),
      onPerfUpdate: (stats) => ui && ui.updatePerf(stats),
      onCastleHit: (amt, ratio) => ui && ui.flashCastleHpBar(amt, ratio),
      onModeChange: (mode, lv, opts) => ui && ui.handleModeChange(mode, lv, opts),
      onHudReveal: () => ui && ui.revealGameplayHud(),
      onLevelUpBurst: (lv) => ui && ui.showLevelUpBurst(lv),
      onAuthChange: (session, syncState) => ui && ui.handleAuthChange(session, syncState),
      onQualityChange: () => ui && ui._syncAudioControls(),
      onContextStatus: (status) => ui && ui.showContextRecovery(status),
      onFatalError: (err) => showFatalOverlay(err?.message || 'Kegagalan render WebGL'),
      onSelectionChange: (sel) => ui && ui.renderContextualSelection(sel),
      onUltimateTargetingChange: (active, classId) => ui && ui.setUltimateTargetingMode(active, classId),
    });

    ui = new UIManager(game);
    ui.showReady();

    // Expose safe debug handle for browser verification & profiling
    window.__CAT_CASTLE__ = { game, ui };

    // Dev-only QA scenario triggers (stripped from production builds via Vite import.meta.env.DEV)
    if (import.meta.env.DEV) {
      const params = new URLSearchParams(window.location.search);
      const qa = params.get('qa');
      const lvParam = Number(params.get('lv') || 1);
      if (qa === 'play') {
        setTimeout(() => game.startLevel(lvParam, true, { skipIntro: true }), 350);
      } else if (qa === 'cinematic') {
        setTimeout(() => ui.launchLevelWithTransition(lvParam, { bypassLock: true }), 350);
      } else if (qa === 'boss') {
        setTimeout(() => {
          game.startLevel(lvParam, true, { skipIntro: true });
          game.state.wave = 9;
          game.state.waveState = 'intermission';
          game.state.intermissionTimer = 0.05;
        }, 380);
      } else if (qa === 'bridge') {
        // Dense bridge stress-test: 3 Knights + crowd of ground enemies crossing the bridge!
        setTimeout(() => {
          game.startLevel(lvParam, true, { skipIntro: true });
          game.state.catCounts.knight = 3;
          game.combatSystem.syncCatRoster(game.state.catCounts, game.state.catLevels);
          for (let i = 0; i < 14; i++) {
            const e = game.enemySystem.spawn(
              { type: i % 3 === 0 ? 'stone_golem' : 'forest_goblin', isElite: i === 0 },
              1.0,
              1.0
            );
            e.x = ((i % 3) - 1) * 0.9;
            e.z = 6.6 + (i % 5) * 0.6;
          }
        }, 380);
      } else if (qa === 'menu') {
        setTimeout(() => {
          ui._closeModal(ui.el.authOverlay, null, true);
          ui._openModal(ui.el.mainMenu);
        }, 320);
      } else if (qa === 'levels') {
        const sParam = Number(params.get('season') || 0);
        setTimeout(() => {
          ui._closeModal(ui.el.authOverlay, null, true);
          ui.openLevelSelect(sParam || null);
        }, 350);
      } else if (qa === 'skills') {
        setTimeout(() => {
          game.startLevel(lvParam, true, { skipIntro: true });
          game.state.catCounts.mage = 1;
          game.state.catCounts.cannon = 1;
          game.combatSystem.syncCatRoster(game.state.catCounts, game.state.catLevels, game.state.seasonId);
          game.acquireOrUpgradeSkill('multishot');
          game.acquireOrUpgradeSkill('fireArrows');
          game._presentSkillChoices();
        }, 380);
      } else if (qa === 'stage10combat') {
        // Dedicated Stage 10 showcase: Fish Arrow + Multishot (Badai Ikan Terbang) + Whirling Sword + Inferno Ring!
        setTimeout(() => {
          game.startLevel(lvParam, true, { skipIntro: true });
          game.state.catCounts.knight = 2;
          game.state.catCounts.mage = 1;
          game.state.catCounts.cannon = 1;
          game.combatSystem.syncCatRoster(game.state.catCounts, game.state.catLevels, game.state.seasonId);
          game.acquireOrUpgradeSkill('fishArrow');
          game.acquireOrUpgradeSkill('multishot');
          game.acquireOrUpgradeSkill('whirlwindSlash');
          game.acquireOrUpgradeSkill('fireArrows');
          for (let i = 0; i < 10; i++) {
            const e = game.enemySystem.spawn(
              { type: i % 3 === 0 ? 'stone_golem' : 'forest_goblin', isElite: i === 0 },
              1.0,
              1.0
            );
            e.x = (i % 5 - 2) * 1.4;
            e.z = 5.2 + Math.floor(i / 5) * 1.6;
          }
          ui.syncHud();
        }, 380);
      } else if (qa === 'synergy') {
        setTimeout(() => {
          game.startLevel(lvParam, true, { skipIntro: true });
          game.state.catCounts.mage = 1;
          game.state.catCounts.cannon = 1;
          game.combatSystem.syncCatRoster(game.state.catCounts, game.state.catLevels, game.state.seasonId);
          game.acquireOrUpgradeSkill('fireArrows');
          game.acquireOrUpgradeSkill('multishot');
          game.acquireOrUpgradeSkill('lightningArrows');
          game.acquireOrUpgradeSkill('critMastery');
          game.acquireOrUpgradeSkill('shieldBash');
          game.acquireOrUpgradeSkill('counterThorns');
          // Spawn a lively squad so synergy VFX (fire multishot + chain lightning + shield bash) fire cleanly!
          for (let i = 0; i < 8; i++) {
            const e = game.enemySystem.spawn({ type: i % 2 === 0 ? 'stone_golem' : 'forest_goblin', isElite: i === 0 }, 1.0, 1.0);
            e.x = (i - 3.5) * 2.1;
            e.z = -1.5 - (i % 3) * 2.5;
          }
          ui.syncHud();
        }, 380);
      } else if (qa === 'victory') {
        setTimeout(() => {
          for (let lv = 1; lv < lvParam; lv++) game.storage.markLevelCompleted(lv);
          game.startLevel(lvParam, true, { skipIntro: true });
          game.state.wave = 10;
          game._triggerVictory();
        }, 420);
      } else if (qa === 'collapse') {
        setTimeout(() => {
          game.startLevel(lvParam, true, { skipIntro: true });
          game._applyCastleDamage(999999);
        }, 420);
      } else if (qa === 'audio') {
        setTimeout(() => ui.openAudioShowcase(), 350);
      } else if (qa === 'fishthrow') {
        // Stage 15 QA: Archer Lv.3 (with flat spinning evo ring!) throwing 3D Fish directly by hand!
        setTimeout(() => {
          game.startLevel(lvParam, true, { skipIntro: true });
          game.state.catLevels.archer = 3;
          game.state.catCounts.mage = 1;
          game.state.catCounts.cannon = 1;
          game.combatSystem.syncCatRoster(game.state.catCounts, game.state.catLevels, game.state.seasonId);
          game.acquireOrUpgradeSkill('fishArrow');
          for (let i = 0; i < 6; i++) {
            const e = game.enemySystem.spawn({ type: 'stone_golem', isElite: false }, 2.0, 0.5);
            e.x = (i - 2.5) * 2.2;
            e.z = 2.0 + (i % 2) * 1.4;
          }
          ui.syncHud();
        }, 380);
      } else if (qa === 'ultimate') {
        // Stage 17 QA: All 4 Cat Classes deployed at 100% Ultimate Charge against a Golem + Goblin squad!
        setTimeout(() => {
          game.startLevel(lvParam, true, { skipIntro: true });
          game.state.catCounts = { archer: 1, knight: 1, mage: 1, cannon: 1 };
          game.combatSystem.syncCatRoster(game.state.catCounts, game.state.catLevels, game.state.seasonId);
          game.ultimates.reset(100);
          for (let i = 0; i < 10; i++) {
            const e = game.enemySystem.spawn(
              { type: i % 2 === 0 ? 'stone_golem' : 'forest_goblin', isElite: i === 0 },
              2.2,
              0.45
            );
            e.x = ((i % 5) - 2) * 1.6;
            e.z = 1.5 + Math.floor(i / 5) * 2.4;
          }
          ui.syncHud();
        }, 380);
      }
    }
  } catch (err) {
    console.error('Gagal menginisialisasi MeowHunter 3D:', err);
    if (loadingScreen) loadingScreen.classList.add('hidden');
    if (errorScreen) errorScreen.classList.remove('hidden');
    if (errorMsg) errorMsg.textContent = `Kendala grafis WebGL: ${err?.message || 'Tidak diketahui'}`;
  }
}

boot();
