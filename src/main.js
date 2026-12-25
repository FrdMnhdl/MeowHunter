import './styles/main.css';
import { GameEngine } from './game/GameEngine.js';
import { UIManager } from './ui/UIManager.js';

function boot() {
  const canvas = document.getElementById('game-canvas');
  const damageLayer = document.getElementById('damage-layer');
  const errorScreen = document.getElementById('error-screen');
  const errorMsg = document.getElementById('error-message');
  const loadingScreen = document.getElementById('loading-screen');
  const retryBtn = document.getElementById('btn-retry-load');

  if (retryBtn) {
    retryBtn.addEventListener('click', () => window.location.reload());
  }

  try {
    let ui = null;
    const game = new GameEngine(canvas, damageLayer, {
      onHudUpdate: () => ui && ui.syncHud(),
      onWaveBanner: (sub, title, isBoss, bossKind, hint, bossCategory) =>
        ui && ui.showWaveBanner(sub, title, isBoss, bossKind, hint, bossCategory),
      onSynergyUnlock: (syn) => ui && ui.showSynergyUnlock(syn),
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
      } else if (qa === 'levels') {
        setTimeout(() => ui.openLevelSelect(), 350);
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
