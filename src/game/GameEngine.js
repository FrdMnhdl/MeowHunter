import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import {
  ABILITIES,
  CASTLE_SERVICES,
  CAT_CLASSES,
  CAT_MAX_LEVEL,
  MAX_SKILL_PICKS_PER_LEVEL,
  MAX_SKILL_SLOTS,
  RELICS,
  SKILLS,
  SYNERGIES,
  TRAPS,
  WAVES_PER_LEVEL,
  generateSkillCardChoices,
  generateWavePlan,
  getStageConfig,
} from './data/gameData.js';
import { TOTAL_LEVELS, getLevelConfig } from './data/levelConfigs.js';
import { SKILL_BALANCE, computeCappedSkillHeal } from './config/skillBalanceConfig.js';
import { SpatialGrid } from './utils/SpatialGrid.js';
import { AssetLibrary } from './utils/AssetLibrary.js';
import { AudioManager } from './utils/AudioManager.js';
import { CinematicDirector } from './utils/CinematicDirector.js';
import { StorageManager } from './utils/StorageManager.js';
import { CloudAuthService } from './utils/CloudAuthService.js';
import { buildEnvironment } from './world/EnvironmentBuilder.js';
import { MenuScene } from './world/MenuScene.js';
import { VfxSystem } from './systems/VfxSystem.js';
import { TrapSystem } from './systems/TrapSystem.js';
import { EnemySystem } from './systems/EnemySystem.js';
import { CombatSystem } from './systems/CombatSystem.js';
import { UltimateManager } from './systems/UltimateManager.js';
import { ULTIMATE_CHARGE_RULES } from './config/ultimateConfig.js';

// Core 3D Game Engine: Living 3D Main Menu + 5 Unique Biomes/Castles, 30-wave progression,
// locked top-down Pan/Zoom camera, sequential level unlock storage, and pooled combat loop.

function detectDeviceQuality() {
  if (typeof window === 'undefined') return 'high';
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const smallScreen = Math.min(window.innerWidth, window.innerHeight) <= 820;
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  const isMobile = coarse || mobileUa || smallScreen;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  if (!isMobile) return cores <= 2 ? 'medium' : 'high';
  return cores <= 4 || mem <= 3 ? 'low' : 'medium';
}

export class GameEngine {
  constructor(canvas, damageLayerEl, hooks) {
    this.canvas = canvas;
    this.hooks = hooks;
    this.auth = new CloudAuthService();
    this.storage = new StorageManager(null, this.auth.getSession()?.playerId || null);
    this.storage.setCloudSyncHandler((data) => {
      if (this.auth.isLoggedIn()) {
        this.auth.saveProgress(data).then(() => {
          if (this.hooks.onAuthChange) this.hooks.onAuthChange(this.auth.getSession(), this.auth.syncState);
        });
      }
    });
    const savedQ = this.storage.data.quality;
    this.qualityMode = savedQ === 'low' || savedQ === 'medium' || savedQ === 'high' || savedQ === 'auto' ? savedQ : 'auto';
    this.quality = this.qualityMode === 'auto' ? detectDeviceQuality() : this.qualityMode;
    this._lowFpsStreak = 0;
    this._queryBuf = [];
    this.mode = 'menu'; // 'menu' | 'playing'
    this.speedMultiplier = 1;
    this.paused = false;
    this.modalPaused = false;
    this.orientationPaused = false;
    this.gameOver = false;
    this.victory = false;
    this.collapsing = false;
    this.collapseTimer = 0;
    this._collapseVfxTimer = 0;
    this.showPerf = false;

    this.spatialGrid = new SpatialGrid(3.5);
    this.timer = new THREE.Timer();
    this.timer.connect(document);

    this.activeSynergies = new Set();
    this._synergyTierMap = new Map();
    this.cinematic = new CinematicDirector();
    this.ultimates = new UltimateManager();
    this.reducedMotion = !!this.storage.data.reducedMotion;
    this._levelUpDelayTimer = 0;
    this._pendingVictoryInfo = null;
    this.cameraShake = 0;
    // Locked heroic isometric-top-down 3D camera direction (~49 deg elevation, full Cat Castle + Royal Road framed cleanly!)
    this._camDir = new THREE.Vector3(0, 29.0, 25.0).normalize();
    this._defaultZoom = 42.2;
    this._camTarget = new THREE.Vector3(0, 0, 2.9);
    this._camDesiredTarget = new THREE.Vector3(0, 0, 2.9);
    this._camZoom = this._defaultZoom;
    this._camDesiredZoom = this._defaultZoom;
    this._shakeOffset = new THREE.Vector3();

    this._initRenderer();
    this._initScene();
    this.ultimates.attachScene(this.scene);
    this._initSelectionRing();
    this.menuScene = new MenuScene(this.renderer);
    this.audio = new AudioManager(this.camera, this.storage.data.audio, this.scene);
    this._initInput();

    this.vfx = new VfxSystem(this.scene, this.camera, damageLayerEl, this.quality);
    this.traps = new TrapSystem(this.scene, this.env.obstacles, this.vfx, this.audio);
    this.enemySystem = new EnemySystem(this.scene, this.env.obstacles, this.spatialGrid, this.vfx, this.audio);
    this.combatSystem = new CombatSystem(this.scene, this.spatialGrid, this.vfx, this.audio);
    this.applyQuality(this.quality, false);

    this._fpsFrames = 0;
    this._fpsAccum = 0;
    this._fps = 60;
    this._hudSyncTimer = 0;
    this._elapsed = 0;
    this._contextLost = false;
    this._composerBroken = false;
    this._consecutiveTickErrors = 0;
    this._loopStarted = false;

    // Initialize clean default state while starting on the Living 3D Main Menu
    this.resetRun(1, false);
    this.mode = 'menu';
    this.audio.setGameState('MAIN_MENU', { seasonId: 1 });
    this.audio.setAmbience('forest');
    this._startAnimationLoop();
  }

  _startAnimationLoop() {
    if (this._loopStarted) return;
    this._loopStarted = true;
    this.renderer.setAnimationLoop(() => this._tick());
  }

  _pixelRatioForQuality(q) {
    const dpr = window.devicePixelRatio || 1;
    if (q === 'low') return 1;
    if (q === 'medium') return Math.min(dpr, 1.35);
    return Math.min(dpr, 2);
  }

  _initRenderer() {
    const isLow = this.quality === 'low';
    const w = Math.max(1, window.innerWidth || 1280);
    const h = Math.max(1, window.innerHeight || 720);
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: !isLow,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(this._pixelRatioForQuality(this.quality));
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.shadowMap.enabled = !isLow;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.info.autoReset = false;
    AssetLibrary.setAnisotropy(this.renderer.capabilities.getMaxAnisotropy());

    // Root-cause white-screen guard: handle GPU WebGL context loss & automatic restoration cleanly!
    this._onContextLost = (ev) => {
      ev.preventDefault();
      this._contextLost = true;
      if (this.hooks.onContextStatus) this.hooks.onContextStatus('lost');
    };
    this._onContextRestored = () => {
      this._contextLost = false;
      this._consecutiveTickErrors = 0;
      this._rebuildComposer();
      if (this.renderer.shadowMap) this.renderer.shadowMap.needsUpdate = true;
      if (this.hooks.onContextStatus) this.hooks.onContextStatus('restored');
    };
    this.canvas.addEventListener('webglcontextlost', this._onContextLost, false);
    this.canvas.addEventListener('webglcontextrestored', this._onContextRestored, false);
  }

  _rebuildComposer() {
    const w = Math.max(1, window.innerWidth || 1280);
    const h = Math.max(1, window.innerHeight || 720);
    const pr = this._pixelRatioForQuality(this.quality);
    if (this.composer) {
      try {
        if (this.composer.renderTarget1) this.composer.renderTarget1.dispose();
        if (this.composer.renderTarget2) this.composer.renderTarget2.dispose();
        if (typeof this.composer.dispose === 'function') this.composer.dispose();
      } catch {
        // Ignore stale RT disposal errors during context recovery
      }
      this.composer = null;
      this.bloomPass = null;
    }
    try {
      const composerRT = new THREE.WebGLRenderTarget(w, h, {
        type: THREE.HalfFloatType,
        samples: this.renderer.capabilities.isWebGL2 && this.quality === 'high' ? 4 : 0,
      });
      this.composer = new EffectComposer(this.renderer, composerRT);
      this.composer.setPixelRatio(pr);
      this.composer.setSize(w, h);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(w, h),
        0.15,
        0.28,
        1.34
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
      this._composerBroken = false;
    } catch (err) {
      console.warn('[GameEngine] EffectComposer fallback to direct render:', err?.message || err);
      this.composer = null;
      this._composerBroken = true;
    }
  }

  _initScene() {
    this.scene = new THREE.Scene();
    const w = Math.max(1, window.innerWidth || 1280);
    const h = Math.max(1, window.innerHeight || 720);
    this.camera = new THREE.PerspectiveCamera(38, w / h, 1, 160);
    this._computeDefaultCamera();
    this._applyLockedCamera(1);

    this.env = buildEnvironment(this.scene, this.renderer, this.quality, 1);
    this._rebuildComposer();

    this._onResize = () => {
      const rw = Math.max(1, window.innerWidth || 1);
      const rh = Math.max(1, window.innerHeight || 1);
      if (rw < 2 || rh < 2) return;
      this.camera.aspect = rw / rh;
      this._computeDefaultCamera();
      this.camera.updateProjectionMatrix();
      if (this.menuScene) this.menuScene.resize(rw, rh);
      this.renderer.setSize(rw, rh);
      if (this.composer && !this._composerBroken) {
        this.composer.setPixelRatio(this._pixelRatioForQuality(this.quality));
        this.composer.setSize(rw, rh);
      }
      if (this.qualityMode === 'auto') {
        const autoQ = detectDeviceQuality();
        if (autoQ !== this.quality) {
          this.applyQuality('auto', false);
          if (this.hooks.onQualityChange) this.hooks.onQualityChange(this.quality);
        }
      }
    };
    window.addEventListener('resize', this._onResize);
  }

  _initSelectionRing() {
    this.selection = null; // null | { type: 'cat', cat } | { type: 'castle' } | { type: 'trap', trap }
    this._projVec = new THREE.Vector3();
    const ringGeo = new THREE.RingGeometry(1.05, 1.32, 32).rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf6cf65,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    this._selectionRing = new THREE.Mesh(ringGeo, ringMat);
    this._selectionRing.visible = false;
    this.scene.add(this._selectionRing);
  }

  selectCat(cat) {
    if (!cat || !this.combatSystem.cats.includes(cat)) return;
    this.selection = { type: 'cat', cat };
    this.audio.play('ui_click');
    this._updateSelectionRing(this._elapsed);
    if (this.hooks.onSelectionChange) this.hooks.onSelectionChange(this.selection);
    if (this.hooks.onHudUpdate) this.hooks.onHudUpdate(this);
  }

  selectCastle() {
    this.selection = { type: 'castle' };
    this.audio.play('ui_click');
    this._updateSelectionRing(this._elapsed);
    if (this.hooks.onSelectionChange) this.hooks.onSelectionChange(this.selection);
  }

  selectTrap(trap) {
    if (!trap || !this.traps.placed.includes(trap)) return;
    this.selection = { type: 'trap', trap };
    this.audio.play('ui_click');
    this._updateSelectionRing(this._elapsed);
    if (this.hooks.onSelectionChange) this.hooks.onSelectionChange(this.selection);
  }

  clearSelection(silent = false) {
    if (!this.selection) return;
    this.selection = null;
    if (this._selectionRing) this._selectionRing.visible = false;
    if (!silent && this.hooks.onSelectionChange) this.hooks.onSelectionChange(null);
    if (!silent && this.hooks.onHudUpdate) this.hooks.onHudUpdate(this);
  }

  _updateSelectionRing(elapsed = 0) {
    const ring = this._selectionRing;
    if (!ring) return;
    if (!this.selection || this.mode !== 'playing') {
      ring.visible = false;
      return;
    }
    const pulse = 1 + Math.sin(elapsed * 5.2) * 0.06;
    if (this.selection.type === 'cat') {
      const cat = this.selection.cat;
      if (!cat || !this.combatSystem.cats.includes(cat)) {
        this.clearSelection();
        return;
      }
      ring.visible = true;
      ring.position.set(cat.x, cat.y + 0.12, cat.z);
      ring.scale.set(1.18 * pulse, 1, 1.18 * pulse);
      ring.material.color.setHex(0xf6cf65);
    } else if (this.selection.type === 'trap') {
      const trap = this.selection.trap;
      if (!trap || !this.traps.placed.includes(trap)) {
        this.clearSelection();
        return;
      }
      ring.visible = true;
      ring.position.set(trap.x, 0.12, trap.z);
      ring.scale.set(trap.def.radius * 0.85 * pulse, 1, trap.def.radius * 0.85 * pulse);
      ring.material.color.setHex(0x6be8ff);
    } else if (this.selection.type === 'castle') {
      ring.visible = true;
      ring.position.set(0, 0.18, 12.6);
      ring.scale.set(3.2 * pulse, 1, 2.2 * pulse);
      ring.material.color.setHex(0x76e0a2);
    }
  }

  _pickBattlefieldEntity(clientX, clientY, groundPt) {
    // 1. Check deployed Cats via screen-space projection (super accurate & thumb-friendly on mobile!)
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    let bestCat = null;
    let bestPx = 46;
    for (let i = 0; i < this.combatSystem.cats.length; i++) {
      const c = this.combatSystem.cats[i];
      this._projVec.set(c.x, c.y + 1.1, c.z).project(this.camera);
      if (this._projVec.z > 1) continue;
      const sx = (this._projVec.x * 0.5 + 0.5) * w;
      const sy = (-this._projVec.y * 0.5 + 0.5) * h;
      const distPx = Math.hypot(sx - clientX, sy - clientY);
      if (distPx < bestPx) {
        bestPx = distPx;
        bestCat = c;
      }
    }
    if (bestCat) {
      this.selectCat(bestCat);
      return true;
    }

    // 2. Check placed Traps near ground tap
    if (groundPt) {
      let bestTrap = null;
      let bestTrapD = 2.2;
      for (let i = 0; i < this.traps.placed.length; i++) {
        const t = this.traps.placed[i];
        const d = Math.hypot(t.x - groundPt.x, t.z - groundPt.z);
        if (d < bestTrapD) {
          bestTrapD = d;
          bestTrap = t;
        }
      }
      if (bestTrap) {
        this.selectTrap(bestTrap);
        return true;
      }

      // 3. Check Cat Castle walls/keep footprint
      if (groundPt.z >= 9.6 && groundPt.z <= 20.5 && Math.abs(groundPt.x) <= 13.8) {
        this.selectCastle();
        return true;
      }
    }

    this.clearSelection();
    return false;
  }

  sellTrap(trap) {
    if (!trap) return false;
    const refund = Math.max(20, Math.round((trap.def?.cost || 60) * 0.5));
    if (!this.traps.removeTrap(trap)) return false;
    this.addGold(refund);
    this.vfx.burst(trap.x, 0.5, trap.z, 0xffd85c, 10, 4.5, 0.7, 1.3);
    this.audio.play('coin');
    this.clearSelection();
    this.hooks.onHudUpdate(this);
    return true;
  }

  _ensureLevelEnvironment(levelId) {
    const cfg = getLevelConfig(levelId);
    if (this.env && this.env.seasonId === cfg.seasonId) return;
    if (this.env) this.env.dispose();
    this.env = buildEnvironment(this.scene, this.renderer, this.quality, levelId);
    if (this.traps) this.traps.obstacles = this.env.obstacles;
    if (this.enemySystem) this.enemySystem.obstacles = this.env.obstacles;
  }

  startLevel(levelId, bypassLock = false, { skipIntro = false, isNewSeason = false, introDelaySec = 0 } = {}) {
    const targetLv = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(Number(levelId) || 1)));
    if (!bypassLock && !this.storage.isLevelUnlocked(targetLv)) return false;

    const prevSeasonId = this.env ? this.env.seasonId : 0;
    const nextCfg = getLevelConfig(targetLv);
    const enteringNewSeason = isNewSeason || (this.mode === 'playing' && prevSeasonId > 0 && nextCfg.seasonId !== prevSeasonId);

    this.audio.unlock();
    this.audio.play('ui_start');
    if (!skipIntro) this.audio.play('transition_whoosh');

    this.mode = 'playing';
    this.resetRun(targetLv, true);

    if (skipIntro) {
      if (this.hooks.onModeChange) this.hooks.onModeChange('playing', targetLv, { immediateHud: true });
      return true;
    }

    // Hold simulation & HUD until cinematic zoom-in camera sweep reaches the battlefield!
    this.state.intermissionTimer = 0.65;
    if (this.hooks.onModeChange) this.hooks.onModeChange('playing', targetLv, { immediateHud: false });
    this.cinematic.playLevelIntro(this._camTarget, this._defaultZoom, this._camDir, {
      reducedMotion: this.reducedMotion,
      isNewSeason: enteringNewSeason,
      startDelay: introDelaySec,
      onHudReveal: () => {
        if (this.hooks.onHudReveal) this.hooks.onHudReveal();
      },
      onComplete: () => {
        this._applyLockedCamera(1);
        if (this.hooks.onHudReveal) this.hooks.onHudReveal();
      },
    });
    return true;
  }

  returnToMenu() {
    this.cinematic.cancel();
    this._levelUpDelayTimer = 0;
    this._pendingVictoryInfo = null;
    this.clearSelection(true);
    this.ultimates.cancelTargeting(this);
    this.cancelTrapPlacement();
    this.enemySystem.clear();
    this.combatSystem.clear();
    this.ultimates.reset(0);
    this.traps.clear();
    this.vfx.clear();
    this.paused = false;
    this.modalPaused = false;
    this.orientationPaused = false;
    this.gameOver = false;
    this.victory = false;
    this.collapsing = false;
    this.mode = 'menu';
    if (this.menuScene) this.menuScene.triggerGateOpen(false);
    this.audio.stopAllSfx();
    this.audio.setPausedFilter(false);
    this.audio.setIntensity('normal');
    this.audio.setGameState('MAIN_MENU', { seasonId: 1 });
    this.audio.setAmbience('forest');
    if (this.hooks.onModeChange) this.hooks.onModeChange('menu', this.state?.stageLevel || 1);
  }

  setReducedMotion(val) {
    this.reducedMotion = this.storage.setReducedMotion(val);
    return this.reducedMotion;
  }

  onMenuHover(key) {
    if (this.menuScene) this.menuScene.reactToButton(key);
  }

  triggerMenuGateOpen(open = true) {
    if (this.menuScene) this.menuScene.triggerGateOpen(open);
  }

  updateAudioSettings(partial) {
    const saved = this.storage.updateAudio(partial);
    this.audio.applySettings(saved);
    return saved;
  }

  _applySavedSettings() {
    this.audio.applySettings(this.storage.data.audio);
    this.reducedMotion = !!this.storage.data.reducedMotion;
    const rawQ = this.storage.data.quality;
    const savedMode = rawQ === 'low' || rawQ === 'medium' || rawQ === 'high' || rawQ === 'auto' ? rawQ : 'auto';
    if (this.qualityMode !== savedMode) {
      this.applyQuality(savedMode, false);
    }
  }

  async restoreCloudSession() {
    if (!this.auth.isLoggedIn()) return { ok: false, reason: 'no_session' };
    if (this.hooks.onAuthChange) this.hooks.onAuthChange(this.auth.getSession(), 'syncing');
    const res = await this.auth.restoreSession();
    if (!res.ok) {
      if (this.mode === 'playing') this.returnToMenu();
      this.storage.switchAccount(null);
      this._applySavedSettings();
      if (this.hooks.onAuthChange) this.hooks.onAuthChange(null, 'expired');
      return res;
    }
    if (!res.offline && res.session?.playerId) {
      const prevLocalHighest = this.storage.data.highestCompletedLevel;
      const cloudHighest = Number(res.saveData?.highestCompletedLevel || 0);
      this.storage.switchAccount(res.session.playerId, res.saveData, { mergeWithCurrent: true });
      this._applySavedSettings();
      if (this.storage.data.highestCompletedLevel > cloudHighest || prevLocalHighest > cloudHighest) {
        this.storage.flushCloudNow();
      }
    }
    if (this.hooks.onAuthChange) this.hooks.onAuthChange(this.auth.getSession(), this.auth.syncState);
    return res;
  }

  async registerPlayer(username, password) {
    const initialSave = this.storage.data;
    const res = await this.auth.register(username, password, initialSave);
    if (!res.ok) return res;
    this.storage.switchAccount(res.session.playerId, res.saveData, { mergeWithCurrent: true });
    this._applySavedSettings();
    if (this.hooks.onAuthChange) this.hooks.onAuthChange(res.session, this.auth.syncState);
    return res;
  }

  async loginPlayer(username, password) {
    const res = await this.auth.login(username, password);
    if (!res.ok) return res;
    this.storage.switchAccount(res.session.playerId, res.saveData, { mergeWithCurrent: false });
    this._applySavedSettings();
    if (this.hooks.onAuthChange) this.hooks.onAuthChange(res.session, this.auth.syncState);
    return res;
  }

  async logoutPlayer() {
    if (this.mode === 'playing') this.returnToMenu();
    await this.auth.logout();
    this.storage.switchAccount(null);
    this._applySavedSettings();
    if (this.hooks.onAuthChange) this.hooks.onAuthChange(null, 'idle');
  }

  _computeDefaultCamera() {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    const aspect = w / h;
    if (aspect < 0.78) {
      // Mobile Portrait: slightly wider FOV & pulled-back zoom so full Castle width stays visible
      this.camera.fov = 47;
      this._defaultZoom = 46.5;
    } else if (h < 500) {
      // Mobile Landscape: balanced framing for short screens
      this.camera.fov = 40;
      this._defaultZoom = 38.5;
    } else {
      this.camera.fov = aspect < 1.15 ? 43 : 38;
      this._defaultZoom = aspect < 1.15 ? 44.5 : aspect < 1.45 ? 43.0 : 42.0;
    }
    this._maxZoom = this._defaultZoom + 3.0; // Never zoom out far enough to expose empty edges
    this._minZoom = 17.0;
    this._camDesiredZoom = Math.max(this._minZoom, Math.min(this._maxZoom, this._camDesiredZoom || this._defaultZoom));
    this.camera.updateProjectionMatrix();
  }

  resetCamera(instant = false) {
    this._computeDefaultCamera();
    this._camDesiredTarget.set(0, 0, 2.9);
    this._camDesiredZoom = this._defaultZoom;
    if (instant) {
      this._camTarget.copy(this._camDesiredTarget);
      this._camZoom = this._camDesiredZoom;
      this._applyLockedCamera(1);
    }
  }

  _clampCameraTargets() {
    // Dynamic zoom-aware clamping so the frustum NEVER leaves the lush meadow/forest arena!
    this._camDesiredZoom = Math.max(this._minZoom, Math.min(this._maxZoom, this._camDesiredZoom));
    const zoomFrac = (this._maxZoom - this._camDesiredZoom) / Math.max(1, this._maxZoom - this._minZoom); // 0 = zoomed out, 1 = zoomed in
    const maxPanX = 5.5 + zoomFrac * 10.5;
    const minPanZ = -4.5 - zoomFrac * 9.5;
    const maxPanZ = 6.2 + zoomFrac * 6.5;
    this._camDesiredTarget.x = Math.max(-maxPanX, Math.min(maxPanX, this._camDesiredTarget.x));
    this._camDesiredTarget.z = Math.max(minPanZ, Math.min(maxPanZ, this._camDesiredTarget.z));
    this._camDesiredTarget.y = 0;
  }

  _applyLockedCamera(dt) {
    this._clampCameraTargets();
    if (dt >= 1) {
      this._camTarget.copy(this._camDesiredTarget);
      this._camZoom = this._camDesiredZoom;
    } else {
      const lam = 10;
      this._camTarget.x = THREE.MathUtils.damp(this._camTarget.x, this._camDesiredTarget.x, lam, dt);
      this._camTarget.z = THREE.MathUtils.damp(this._camTarget.z, this._camDesiredTarget.z, lam, dt);
      this._camZoom = THREE.MathUtils.damp(this._camZoom, this._camDesiredZoom, lam, dt);
    }
    this.camera.position.set(
      this._camTarget.x + this._camDir.x * this._camZoom,
      this._camDir.y * this._camZoom,
      this._camTarget.z + this._camDir.z * this._camZoom
    );
    this.camera.lookAt(this._camTarget);
  }

  _initInput() {
    this._raycaster = new THREE.Raycaster();
    this._pointerNdc = new THREE.Vector2();
    this._groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this._hitPoint = new THREE.Vector3();
    this._downPos = { x: 0, y: 0, button: -1 };
    this._isPanning = false;
    this._lastPanPos = { x: 0, y: 0 };
    this._activeTouches = new Map();
    this._lastPinchDist = 0;
    this._pinchCooldownUntil = 0;

    const toGround = (clientX, clientY) => {
      this._pointerNdc.x = (clientX / window.innerWidth) * 2 - 1;
      this._pointerNdc.y = -(clientY / window.innerHeight) * 2 + 1;
      this._raycaster.setFromCamera(this._pointerNdc, this.camera);
      return this._raycaster.ray.intersectPlane(this._groundPlane, this._hitPoint);
    };

    this._onPointerDown = (ev) => {
      this.audio.unlock();
      if (this.mode !== 'playing') return;
      this._activeTouches.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });

      if (this._activeTouches.size === 2) {
        const pts = Array.from(this._activeTouches.values());
        this._lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        this._isPanning = false;
        this._pinchCooldownUntil = performance.now() + 300;
        return;
      }

      this._downPos = { x: ev.clientX, y: ev.clientY, button: ev.button, pointerType: ev.pointerType };
      if (ev.button === 2) {
        if (this.ultimates.isTargeting()) {
          this.ultimates.cancelTargeting(this);
          return;
        }
        if (this.traps.placingType) {
          this.cancelTrapPlacement();
          return;
        }
      }
      if (this.ultimates.isTargeting()) {
        const pt = toGround(ev.clientX, ev.clientY);
        if (pt) this.ultimates.updateTargetPreview(pt.x, pt.z);
      } else if (this.traps.placingType) {
        const pt = toGround(ev.clientX, ev.clientY);
        if (pt) this.traps.updatePreview(pt.x, pt.z);
      } else {
        this._isPanning = true;
        this._lastPanPos = { x: ev.clientX, y: ev.clientY };
      }
    };

    this._onPointerMove = (ev) => {
      if (this.mode !== 'playing') return;
      if (this._activeTouches.has(ev.pointerId)) {
        this._activeTouches.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      }

      // Mobile 2-finger pinch zoom
      if (this._activeTouches.size === 2) {
        const pts = Array.from(this._activeTouches.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (this._lastPinchDist > 0) {
          this._camDesiredZoom -= (dist - this._lastPinchDist) * 0.085;
          this._clampCameraTargets();
        }
        this._lastPinchDist = dist;
        this._pinchCooldownUntil = performance.now() + 300;
        return;
      }

      // Locked top-down smooth X-Z pan (drag mouse or 1 finger)
      if (this._isPanning && !this.traps.placingType && !this.ultimates.isTargeting()) {
        const dx = ev.clientX - this._lastPanPos.x;
        const dy = ev.clientY - this._lastPanPos.y;
        this._lastPanPos = { x: ev.clientX, y: ev.clientY };
        const panScale = (this._camZoom / Math.max(360, window.innerHeight)) * 0.92;
        this._camDesiredTarget.x -= dx * panScale;
        this._camDesiredTarget.z -= dy * panScale * 1.15;
        this._clampCameraTargets();
        return;
      }

      const pt = toGround(ev.clientX, ev.clientY);
      if (!pt) return;
      if (this.ultimates.isTargeting()) {
        this.ultimates.updateTargetPreview(pt.x, pt.z);
      } else if (this.traps.placingType) {
        this.traps.updatePreview(pt.x, pt.z);
      } else if (!this.paused && !this.modalPaused && !this.gameOver && !this.victory) {
        this.enemySystem.collectLootNear(pt.x, pt.z, 2.8, (l) => this._handleLootCollected(l));
      }
    };

    this._onPointerUp = (ev) => {
      if (this.mode !== 'playing') return;
      this._activeTouches.delete(ev.pointerId);
      if (this._activeTouches.size < 2) this._lastPinchDist = 0;
      this._isPanning = false;

      // Ignore accidental taps right after a 2-finger pinch gesture or right-click
      if (performance.now() < this._pinchCooldownUntil) return;
      if (ev.button !== 0 || this._downPos.button !== 0) return;
      const tapThreshold = ev.pointerType === 'touch' ? 14 : 8;
      const dragDist = Math.hypot(ev.clientX - this._downPos.x, ev.clientY - this._downPos.y);
      if (dragDist > tapThreshold) return;

      const pt = toGround(ev.clientX, ev.clientY);
      if (!pt) return;
      if (this.ultimates.isTargeting()) {
        this.ultimates.confirmTarget(pt.x, pt.z, this);
      } else if (this.traps.placingType) {
        this._confirmTrapPlacement(pt.x, pt.z);
      } else {
        this.enemySystem.collectLootNear(pt.x, pt.z, 4.4, (l) => this._handleLootCollected(l));
        if (!this.gameOver && !this.victory) {
          this._pickBattlefieldEntity(ev.clientX, ev.clientY, pt);
        }
      }
    };

    this._onWheel = (ev) => {
      if (this.mode !== 'playing') return;
      ev.preventDefault();
      this._camDesiredZoom += Math.sign(ev.deltaY) * 2.8;
      this._clampCameraTargets();
    };

    this._onContextMenu = (ev) => {
      ev.preventDefault();
      if (this.ultimates.isTargeting()) {
        this.ultimates.cancelTargeting(this);
      } else if (this.traps.placingType) {
        this.cancelTrapPlacement();
      } else if (this.selection) {
        this.clearSelection();
      }
    };

    this.canvas.addEventListener('pointermove', this._onPointerMove);
    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    this.canvas.addEventListener('pointerup', this._onPointerUp);
    this.canvas.addEventListener('pointercancel', this._onPointerUp);
    this.canvas.addEventListener('wheel', this._onWheel, { passive: false });
    this.canvas.addEventListener('contextmenu', this._onContextMenu);
  }

  resetRun(stageLevel = 1, applyLevelAudio = true) {
    this.cinematic.cancel();
    this._levelUpDelayTimer = 0;
    this._pendingVictoryInfo = null;
    this.clearSelection(true);
    this._ensureLevelEnvironment(stageLevel);
    this.enemySystem.clear();
    this.combatSystem.clear();
    this.ultimates.reset(0);
    this.traps.clear();
    this.vfx.clear();
    this.activeSynergies.clear();

    this.paused = false;
    this.modalPaused = false;
    this.orientationPaused = false;
    this.gameOver = false;
    this.victory = false;
    this.collapsing = false;
    this.collapseTimer = 0;
    this._collapseVfxTimer = 0;
    this.cameraShake = 0;
    this._isPanning = false;
    this.env.resetCastle();
    this.resetCamera(true);

    const stageCfg = getStageConfig(stageLevel);
    const levelCfg = getLevelConfig(stageLevel);
    if (applyLevelAudio) {
      this.audio.stopAllSfx();
      this.audio.setPausedFilter(false);
      this.audio.setIntensity('normal');
      this.audio.setGameState('GAMEPLAY', { seasonId: stageCfg.seasonId });
      this.audio.setAmbience(levelCfg.ambience);
    }
    const emptySkills = {};
    for (const id of Object.keys(SKILLS)) emptySkills[id] = 0;

    this.state = {
      stageLevel: stageCfg.level,
      seasonId: stageCfg.seasonId,
      seasonName: stageCfg.seasonName,
      seasonPos: stageCfg.seasonPos,
      stageName: stageCfg.name,
      bossCategory: stageCfg.bossCategory,
      bossId: stageCfg.bossId,
      bossName: stageCfg.bossName,
      newEnemyName: stageCfg.newEnemyName,
      wave: 0,
      maxWaves: WAVES_PER_LEVEL,
      waveState: 'intermission', // 'spawning' | 'clearing' | 'intermission' | 'victory'
      intermissionTimer: 1.5,
      waveQueue: [],
      spawnTimer: 0,
      hpScale: stageCfg.hpMult,
      speedScale: stageCfg.speedMult,
      runElapsedSec: 0,

      castleHp: 1000,
      castleMaxHp: 1000,
      // Strict per-wave healing cap tracker & Emergency Barrier cooldown (prevents infinite sustain!)
      waveHealState: { healedThisWave: 0, lastKillHealAt: -99, lastHitHealAt: -99 },
      totalSkillHealRun: 0,
      barrierCooldown: 0,
      gold: 145 + stageCfg.goldBonus,
      level: 1,
      xp: 0,
      xpToNext: 32,
      enemiesKilled: 0,
      bossesDefeated: 0,
      totalGoldEarned: 145 + stageCfg.goldBonus,

      globalDamageMult: 1.0,
      globalSpeedMult: 1.0,
      roarBuffTimer: 0,

      // Stage 17 Rebalanced Starting Roster: 1 Archer + 145 Gold forces meaningful early strategy!
      catCounts: { archer: 1, knight: 0, mage: 0, cannon: 0 },
      catLevels: { archer: 1, knight: 1, mage: 1, cannon: 1 },

      // Strict 6-Unique-Skill Slot System paced cleanly for 10 waves
      skillSlots: [], // Max 6 entries: { id, level } (max 6 stars each)
      skills: emptySkills, // Fast lookup mirror of skillSlots
      skillPicksUsed: 0,
      maxSkillPicks: MAX_SKILL_PICKS_PER_LEVEL,

      // Direct Castle & Trap Utility Purchases (separate from the 6 unique skill slots)
      castleServices: {
        castleWall: 0,
        castleRepair: 0,
        gateThorns: 0,
        trapMastery: 0,
      },

      relics: [],
      abilityCooldowns: {
        arrowRain: 0,
        fireMeteor: 0,
        lionRoar: 0,
      },
      pendingRewards: [],
    };

    this.ultimates.reset(0);
    this._synergyTierMap.clear();
    this.combatSystem.syncCatRoster(this.state.catCounts, this.state.catLevels, this.state.seasonId);
    this.recomputeSynergies(true);
    this.hooks.onHudUpdate(this);
  }

  triggerUltimate(classId, opts = {}) {
    const preferredCat = opts.preferredCat || (this.selection?.type === 'cat' && this.selection.cat?.classId === classId ? this.selection.cat : null);
    return this.ultimates.activate(classId, this, { ...opts, preferredCat });
  }

  cancelUltimateTargeting() {
    this.ultimates.cancelTargeting(this);
  }

  confirmUltimateAutoTarget() {
    if (!this.ultimates.isTargeting()) return false;
    return this.ultimates.confirmTarget(this.ultimates.targeting.x, this.ultimates.targeting.z, this);
  }

  nextStageLevel() {
    const curLv = this.state?.stageLevel || 1;
    const nextLv = Math.min(TOTAL_LEVELS, curLv + 1);
    const curCfg = getLevelConfig(curLv);
    const nextCfg = getLevelConfig(nextLv);
    const isNewSeason = nextCfg.seasonId !== curCfg.seasonId;
    return this.startLevel(nextLv, false, { isNewSeason });
  }

  restartCurrentLevel() {
    this.resetRun(this.state?.stageLevel || 1, true);
    if (this.hooks.onHudReveal) this.hooks.onHudReveal();
  }

  // =========================================================================
  // STRICT 6-UNIQUE-SKILL PROGRESSION LOGIC
  // =========================================================================
  getSkillLevel(skillId) {
    return this.state.skills[skillId] || 0;
  }

  hasSkill(skillId) {
    return this.getSkillLevel(skillId) > 0;
  }

  isSkillSlotsFull() {
    return this.state.skillSlots.length >= MAX_SKILL_SLOTS;
  }

  canAcquireOrUpgradeSkill(skillId) {
    const def = SKILLS[skillId];
    if (!def) return false;
    const curLv = this.getSkillLevel(skillId);
    if (curLv >= def.maxLevel) return false;
    if (curLv === 0 && this.isSkillSlotsFull()) return false;
    return true;
  }

  acquireOrUpgradeSkill(skillId) {
    if (!this.canAcquireOrUpgradeSkill(skillId)) return false;
    const existing = this.state.skillSlots.find((s) => s.id === skillId);
    if (existing) {
      existing.level += 1;
      this.state.skills[skillId] = existing.level;
    } else {
      this.state.skillSlots.push({ id: skillId, level: 1 });
      this.state.skills[skillId] = 1;
    }

    // Immediate max-HP boost when upgrading Fortress Aura
    if (skillId === 'fortressAura') {
      this.state.castleMaxHp += 180;
      this.healCastle(180);
    }

    this.recomputeSynergies();
    this.audio.play('upgrade');
    this.hooks.onHudUpdate(this);
    return true;
  }

  // Economy & Upgrade Cost Helpers (progressive scaling so every purchase is a real choice)
  getRecruitCost(classId) {
    const def = CAT_CLASSES[classId];
    const count = this.state.catCounts[classId];
    return Math.round(def.baseCost * Math.pow(1.62, count));
  }

  getCatUpgradeCost(classId) {
    const def = CAT_CLASSES[classId];
    const lv = this.state.catLevels[classId];
    return Math.round(def.upgradeBaseCost * Math.pow(def.costScale, lv - 1));
  }

  getUpgradeCost(id) {
    const def = CASTLE_SERVICES[id];
    if (!def) return 0;
    const lv = this.state.castleServices[id] || 0;
    return Math.round(def.baseCost * Math.pow(def.costScale, lv));
  }

  getTrapCost(trapId) {
    return this.traps.getTrapCost(trapId);
  }

  recruitCat(classId) {
    const def = CAT_CLASSES[classId];
    if (!def) return false;
    if (this.state.catCounts[classId] >= def.maxCount) return false;
    const cost = this.getRecruitCost(classId);
    if (this.state.gold < cost) return false;
    this.state.gold -= cost;
    this.state.catCounts[classId] += 1;
    this.combatSystem.syncCatRoster(this.state.catCounts, this.state.catLevels, this.state.seasonId);
    const newest = this.combatSystem.cats.filter((c) => c.classId === classId).slice(-1)[0];
    if (newest) {
      this.vfx.spawnRing(newest.x, newest.y + 0.14, newest.z, 0xf6cf65, 2.4, 0.48, 1.8);
      this.vfx.burst(newest.x, newest.y + 1.1, newest.z, 0xffe478, 12, 5.2, 0.85, 1.45);
    }
    this.audio.play('upgrade');
    this.hooks.onHudUpdate(this);
    if (this.selection && this.hooks.onSelectionChange) this.hooks.onSelectionChange(this.selection);
    return true;
  }

  upgradeCat(classId) {
    if (this.state.catCounts[classId] <= 0) return false;
    if (this.state.catLevels[classId] >= CAT_MAX_LEVEL) return false;
    const cost = this.getCatUpgradeCost(classId);
    if (this.state.gold < cost) return false;
    this.state.gold -= cost;
    this.state.catLevels[classId] += 1;
    this.refreshCatVisuals();
    this.recomputeSynergies();
    this.audio.play('upgrade');
    this.hooks.onHudUpdate(this);
    if (this.selection && this.hooks.onSelectionChange) this.hooks.onSelectionChange(this.selection);
    return true;
  }

  refreshCatVisuals() {
    this.combatSystem.syncCatRoster(this.state.catCounts, this.state.catLevels, this.state.seasonId);
    for (const c of this.combatSystem.cats) {
      this.vfx.burst(c.x, c.y + 1.0, c.z, 0xffd85c, 8, 4.5, 0.85, 1.5);
    }
  }

  // Only Castle Utility Services are purchasable with gold (Attack/Magic/Relic skills come strictly from Level-Up & Boss Drops!)
  buyUpgrade(id) {
    const def = CASTLE_SERVICES[id];
    if (!def) return false;
    const curLv = this.state.castleServices[id] || 0;
    if (!def.repeatable && curLv >= def.maxLevel) return false;
    if (id === 'castleRepair' && this.state.castleHp >= this.state.castleMaxHp) return false;

    const cost = this.getUpgradeCost(id);
    if (this.state.gold < cost) return false;
    this.state.gold -= cost;
    this.state.castleServices[id] = curLv + 1;

    if (id === 'castleWall') {
      this.state.castleMaxHp += 240;
      this.healCastle(240);
    } else if (id === 'castleRepair') {
      this.healCastle(Math.round(this.state.castleMaxHp * 0.32));
    }

    this.audio.play('upgrade');
    this.hooks.onHudUpdate(this);
    return true;
  }

  beginTrapPlacement(trapId) {
    const def = TRAPS[trapId];
    const cost = this.getTrapCost(trapId);
    if (!def || this.state.gold < cost) return false;
    this.traps.startPlacement(trapId);
    this._isPanning = false;
    this.hooks.onTrapModeChange(def);
    return true;
  }

  cancelTrapPlacement() {
    this.traps.cancelPlacement();
    this.hooks.onTrapModeChange(null);
  }

  _confirmTrapPlacement(x, z) {
    const trapId = this.traps.placingType;
    if (!trapId) return;
    const cost = this.getTrapCost(trapId);
    if (this.state.gold < cost) {
      this.cancelTrapPlacement();
      return;
    }
    if (this.traps.placeAt(x, z, trapId)) {
      this.state.gold -= cost;
      this.cancelTrapPlacement();
      this.hooks.onHudUpdate(this);
    }
  }

  triggerAbility(abilityId) {
    const def = ABILITIES[abilityId];
    if (!def) return false;
    if (this.state.abilityCooldowns[abilityId] > 0 || this.gameOver || this.victory) return false;
    this.state.abilityCooldowns[abilityId] = def.cooldown;
    this.combatSystem.castAbility(abilityId, this);
    this.hooks.onHudUpdate(this);
    return true;
  }

  recomputeSynergies(silent = false) {
    for (let i = 0; i < SYNERGIES.length; i++) {
      const s = SYNERGIES[i];
      const unlocked = s.check(this.state);
      if (!unlocked) continue;
      // Compute combined constituent skill tier so upgrading an active synergy gives a distinct "Enhanced" cue!
      let tierSum = 0;
      if (Array.isArray(s.requires)) {
        for (let r = 0; r < s.requires.length; r++) {
          tierSum += this.state.skills[s.requires[r]] || 0;
        }
      }
      const prevTier = this._synergyTierMap.get(s.id) || 0;
      if (!this.activeSynergies.has(s.id)) {
        this.activeSynergies.add(s.id);
        this._synergyTierMap.set(s.id, tierSum);
        this.storage.markSynergyDiscovered(s.id);
        if (!silent) {
          this.hooks.onSynergyUnlock(s, { isNew: true, tier: tierSum });
          this.audio.play('ui_unlock');
          // Subtle celebration sparkle on affected deployed cats
          for (const c of this.combatSystem.cats) {
            if (!s.affectedCats || s.affectedCats.includes('all') || s.affectedCats.includes(c.classId)) {
              this.vfx.burst(c.x, c.y + 1.0, c.z, 0xf5c65b, 6, 4.2, 0.75, 1.4);
            }
          }
        }
      } else if (tierSum > prevTier) {
        this._synergyTierMap.set(s.id, tierSum);
        if (!silent) {
          this.hooks.onSynergyUnlock(s, { isNew: false, tier: tierSum });
          this.audio.play('ui_card');
        }
      }
    }
  }

  addGold(amount) {
    const bountyTable = [0, 0.12, 0.20, 0.28, 0.36, 0.44, 0.54];
    const bonusMult = 1 + (bountyTable[this.state.skills.royalBounty] || 0);
    const gained = Math.max(1, Math.round(amount * bonusMult));
    this.state.gold += gained;
    this.state.totalGoldEarned += gained;
  }

  _remainingSkillPickBudget() {
    const queuedSkillPicks = this.state.pendingRewards.filter((k) => k === 'levelup').length;
    return Math.max(0, this.state.maxSkillPicks - this.state.skillPicksUsed - queuedSkillPicks);
  }

  addXp(amount) {
    this.state.xp += amount;
    while (this.state.xp >= this.state.xpToNext) {
      this.state.xp -= this.state.xpToNext;
      this.state.level += 1;
      // Paced smoothly across 10 waves (~9-11 level-ups + 1 mid-wave crystal = ~10-12 skill picks!)
      this.state.xpToNext = Math.round(32 + this.state.level * 22 + Math.pow(this.state.level, 1.32) * 8);
      this.audio.play('levelup');
      this.addCameraShake(0.14);
      this.vfx.spawnRing(0, 0.35, 11.4, 0xffd85c, 12.5, 0.72, 1.9);
      this.vfx.burst(0, 2.3, 11.4, 0xffe478, 24, 9.0, 1.25, 1.75);
      // Visual emphasis on every deployed cat so Level-Up feels earned across the whole army!
      for (let ci = 0; ci < this.combatSystem.cats.length; ci++) {
        const c = this.combatSystem.cats[ci];
        this.vfx.spawnRing(c.x, c.y + 0.14, c.z, 0xffe078, 2.1, 0.48, 1.5);
        this.vfx.burst(c.x, c.y + 0.9, c.z, 0xfff0a8, 5, 4.0, 0.7, 1.3);
      }

      if (this._remainingSkillPickBudget() > 0) {
        this._queueRewardModal('levelup');
      } else {
        this.addGold(55);
        this.vfx.spawnDamageNumber(0, 2.6, 11.6, '+55 Emas', 'gold');
      }
    }
  }

  healCastle(amount) {
    this.state.castleHp = Math.min(this.state.castleMaxHp, this.state.castleHp + amount);
    this.vfx.spawnRing(0, 0.25, 11.6, 0x56f092, 6.2, 0.45, 1.4);
  }

  // Strictly capped skill/passive healing (enforces 14% wave cap, diminishing returns & ICD!)
  healCastleFromSkill(rawAmount, sourceKind = 'passive') {
    if (!this.state || this.state.castleHp >= this.state.castleMaxHp) return 0;
    const granted = computeCappedSkillHeal(
      rawAmount,
      this.state.waveHealState,
      this.state.castleMaxHp,
      sourceKind,
      this.state.runElapsedSec
    );
    if (granted > 0) {
      this.state.castleHp = Math.min(this.state.castleMaxHp, this.state.castleHp + granted);
      this.state.totalSkillHealRun += granted;
    }
    return granted;
  }

  addCameraShake(amount) {
    const scaled = this.reducedMotion ? amount * 0.22 : amount;
    this.cameraShake = Math.min(1.0, this.cameraShake + scaled);
  }

  startNextWaveNow() {
    if (this.state.waveState !== 'intermission' || this.gameOver || this.victory) return;
    this._beginNextWave();
  }

  _beginNextWave() {
    if (this.state.wave >= WAVES_PER_LEVEL) return;
    this.state.wave += 1;
    // Reset per-wave skill healing budget cleanly at start of every wave!
    this.state.waveHealState = { healedThisWave: 0, lastKillHealAt: -99, lastHitHealAt: -99 };
    const plan = generateWavePlan(this.state.wave, this.state.stageLevel);
    this.state.waveQueue = plan.queue;
    this.state.hpScale = plan.hpScale;
    this.state.speedScale = plan.speedScale;
    this.state.spawnTimer = 0.2;
    this.state.waveState = 'spawning';

    const levelCfg = getLevelConfig(this.state.stageLevel);
    const bossKind = plan.isBossWave && plan.bossType ? (levelCfg.bossId ? plan.bossType.replace(/^boss_/, '') : null) : null;
    const bossKeyShort = bossKind === 'ancient_treant' ? 'treant' : bossKind;
    const label = plan.isBossWave
      ? (plan.bossCategory === 'major' ? 'BOS UTAMA' : 'BOS MENENGAH')
      : `GELOMBANG ${plan.waveNumber}/${WAVES_PER_LEVEL}`;

    if (plan.isBossWave) {
      this.audio.setGameState(plan.bossCategory === 'middle' ? 'MIDDLE_BOSS' : 'MAJOR_BOSS', {
        seasonId: this.state.seasonId,
        bossCategory: plan.bossCategory,
      });
      this.audio.setIntensity('boss');
      this.audio.play('boss_warning');
    } else {
      const isIntense = plan.isEliteMilestone || plan.waveNumber >= 8;
      this.audio.setGameState(plan.isEliteMilestone ? 'ELITE' : 'GAMEPLAY', {
        seasonId: this.state.seasonId,
      });
      this.audio.setIntensity(isIntense ? 'elite' : 'normal');
      this.audio.play(isIntense ? 'wave_elite' : 'wave_start');
    }
    const waveHint = plan.isBossWave
      ? (plan.bossCategory === 'major' ? 'Bos Utama Musim Tiba!' : 'Bos Menengah Memasuki Medan!')
      : '';
    this.hooks.onWaveBanner(
      label,
      plan.themeName,
      plan.isBossWave,
      bossKeyShort,
      waveHint,
      plan.bossCategory
    );
    this.hooks.onHudUpdate(this);
  }

  _damageEnemy(enemy, rawDamage, opts = {}) {
    if (!enemy || !enemy.active) return;

    const sk = this.state.skills;
    const hasRelic = (eff) => this.state.relics.some((r) => r.effect === eff);

    // Boss Magma Shield adds temporary +15% armor; Armor Breaker shreds enemy armor!
    let effectiveArmor = Math.min(0.58, enemy.armor + (enemy.shieldTimer > 0 ? 0.15 : 0));
    if (enemy.armorShredTimer > 0 && enemy.armorShredAmt > 0) {
      effectiveArmor *= 1 - enemy.armorShredAmt;
    }
    if (opts.isMagic || opts.isLightning) {
      effectiveArmor *= (sk.manaOverload || 0) >= 5 ? 0 : opts.magePenetrate ? 0.05 : 0.2;
    } else if (sk.piercing >= 6) {
      effectiveArmor *= 0.35;
    } else if (sk.piercing >= 5) {
      effectiveArmor *= 0.52;
    } else if (sk.piercing >= 3) {
      effectiveArmor *= 0.70;
    }

    let dmg = Math.max(1, Math.round(rawDamage * (1 - effectiveArmor)));

    // Heavy Shell siege bonus OR Cannon Level 5-6 innate Mortir Pengepungan bonus vs armored foes!
    if ((opts.isHeavyShell || (opts.cannonLevel || 1) >= 5) && enemy.armor >= 0.12) {
      const hsLv = sk.heavyShell || 0;
      const hsBonus = opts.isHeavyShell ? [0, 0.28, 0.40, 0.48, 0.55, 0.64, 0.72][hsLv] || 0 : 0;
      const lvSiege = (opts.cannonLevel || 1) >= 6 ? 0.35 : (opts.cannonLevel || 1) >= 5 ? 0.25 : 0;
      dmg = Math.round(dmg * (1 + Math.max(hsBonus, lvSiege)));
    }

    // Season 5 Exclusive: Umbral Mark bonus execute damage against low-HP enemies!
    const umLv = sk.umbralMark || 0;
    if (umLv > 0 && enemy.maxHp > 0) {
      const hpFrac = enemy.hp / enemy.maxHp;
      const thresh = umLv >= 4 ? 0.48 : umLv >= 2 ? 0.45 : 0.40;
      if (hpFrac <= thresh) {
        const execMult = 1 + ([0, 0.18, 0.28, 0.33, 0.38, 0.48, 0.60][umLv] || 0.18);
        dmg = Math.round(dmg * execMult);
      }
    }

    // Cross-Cat Arcane Infusion + Guardian Arcane synergy bonus magic damage!
    if (opts.isArcaneInfused && !opts.isMagic) {
      const infLv = sk.arcaneInfusion || 0;
      const infMult = [0, 0.14, 0.22, 0.28, 0.36, 0.44, 0.52][infLv] || 0;
      const synBonus = this.activeSynergies.has('guardian_arcane') ? 0.20 : 0;
      dmg += Math.max(1, Math.round(rawDamage * (infMult + synBonus) * 0.92));
    }

    // Vulnerability bonuses: Frozen/Frostbite, Stunned, Armor Shred, Inferno Burn
    if (enemy.slowTimer > 0) {
      const iceVuln = sk.iceArrows >= 6 ? 1.26 : sk.iceArrows >= 5 ? 1.20 : sk.iceArrows >= 3 ? 1.12 : (sk.frostNova || 0) >= 5 ? 1.18 : 1.0;
      const fbVuln = (sk.frostbite || 0) >= 6 ? 1.22 : (sk.frostbite || 0) >= 4 ? 1.14 : 1.0;
      const relicVuln = hasRelic('frozenBonusDamage') ? 1.20 : 1.0;
      dmg = Math.round(dmg * Math.min(1.48, iceVuln * fbVuln * relicVuln));
    }
    if (enemy.stunTimer > 0 && (sk.shieldBash || 0) >= 5) {
      dmg = Math.round(dmg * 1.16);
    }
    if (enemy.armorShredTimer > 0 && (sk.armorBreaker || 0) >= 3) {
      const abVuln = (sk.armorBreaker || 0) >= 6 ? 1.22 : (sk.armorBreaker || 0) >= 5 ? 1.16 : 1.10;
      dmg = Math.round(dmg * abVuln);
    }
    if (enemy.burnTimer > 0 && (sk.inferno || 0) >= 5) {
      dmg = Math.round(dmg * 1.14);
    }

    // Cross-Cat Mana Resonance Echo when non-Mage units hit a Mana-Primed enemy!
    if (enemy.manaPrimedTimer > 0 && opts.fromClass && opts.fromClass !== 'mage' && !opts.isResonanceEcho) {
      const mrLv = sk.manaResonance || 0;
      if (mrLv > 0) {
        enemy.manaPrimedTimer = 0;
        const echoMult = [0, 0.20, 0.28, 0.32, 0.36, 0.41, 0.46][mrLv] || 0.20;
        const echoDmg = Math.max(2, Math.round(dmg * echoMult));
        dmg += echoDmg;
        this.vfx.spawnRing(enemy.x, 0.18, enemy.z, 0xc87dff, mrLv >= 3 ? 2.4 : 1.5, 0.28, 1.7);
        if (mrLv >= 5) this.healCastleFromSkill(4, 'hit');
      }
    }

    // Universal Poison Coating: applies ticking venom & mild armor weaken!
    if (opts.isPoison) {
      const pLv = sk.poisonCoating || 1;
      enemy.poisonTimer = Math.max(enemy.poisonTimer, pLv >= 2 ? 4.0 : 3.5);
      const pDps = (6 + pLv * 3.5 + this.state.wave * 1.2) * (pLv >= 5 ? 1.45 : pLv >= 2 ? 1.22 : 1.0);
      enemy.poisonDps = Math.max(enemy.poisonDps, pDps);
      const pShred = pLv >= 5 ? 0.22 : pLv >= 3 ? 0.16 : 0.08;
      enemy.armorShredTimer = Math.max(enemy.armorShredTimer, 3.0);
      enemy.armorShredAmt = Math.max(enemy.armorShredAmt, pShred);
    }

    // Season 1 Exclusive: Forest Thorns vine snare & nature poison ticks on ground enemies!
    const ftLv = sk.forestThorns || 0;
    if (ftLv > 0 && !enemy.flying && !opts.isVineProc && Math.random() < [0, 0.18, 0.24, 0.27, 0.30, 0.36, 0.42][ftLv]) {
      enemy.slowTimer = Math.max(enemy.slowTimer, 2.5);
      enemy.slowMult = Math.min(enemy.slowMult, Math.max(SKILL_BALANCE.caps.minGroundSlowMult, 0.55));
      enemy.poisonTimer = Math.max(enemy.poisonTimer, 2.5);
      enemy.poisonDps = Math.max(enemy.poisonDps, 8 + ftLv * 4.5);
      this.vfx.spawnRing(enemy.x, 0.15, enemy.z, 0x58d464, ftLv >= 3 ? 2.4 : 1.4, 0.34, 1.5);
    }

    // Season 4 Exclusive: Lunar Eclipse crescent moonbeam wave on critical hits (skip on Ultimate to prevent infinite chains!)
    const leLv = sk.lunarEclipse || 0;
    if (leLv > 0 && opts.isCrit && !opts.isEclipseProc && !opts.isUltimate) {
      const ecDmg = Math.round(dmg * (0.34 + leLv * 0.095));
      this.vfx.spawnRing(enemy.x, 0.25, enemy.z, 0x9ef8ff, 3.0, 0.32, 1.8);
      if (leLv >= 4) this.healCastleFromSkill(4, 'hit');
      this.spatialGrid.queryRadius(enemy.x, enemy.z, 3.0, this._queryBuf);
      const snap = this._queryBuf.slice();
      for (let k = 0; k < snap.length; k++) {
        if (snap[k] !== enemy && snap[k].active) {
          this._damageEnemy(snap[k], ecDmg, { isMagic: true, isEclipseProc: true, color: 0x9ef8ff });
        }
      }
    }

    enemy.hp -= dmg;
    enemy.hitFlash = 0.1;

    // Charge Ultimate organically from regular combat hits (never charge from Ultimate damage itself!)
    if (!opts.isUltimate && opts.fromClass) {
      this.ultimates.addCharge(
        opts.fromClass,
        enemy.isBoss ? ULTIMATE_CHARGE_RULES.onBossDamageChunk : ULTIMATE_CHARGE_RULES.onClassHit,
        this.state
      );
    }

    // Fire Burn DoT (scales cleanly with Fire Infusion & Season 3 Inferno!)
    if (opts.isFire) {
      const fLv = sk.fireArrows || 0;
      const infLv = sk.inferno || 0;
      enemy.burnTimer = (fLv >= 2 || infLv > 0 ? 3.5 : 3.0) * (opts.isMagic ? 1.15 : 1.0);
      const burnMult = ([1, 1.0, 1.22, 1.4, 1.58, 1.78, 2.0][fLv] || 1) * (1 + ([0, 0.24, 0.34, 0.42, 0.50, 0.64, 0.80][infLv] || 0));
      enemy.burnDps = Math.max(enemy.burnDps, (7 + (fLv + infLv) * 3.5 + this.state.wave * 1.3) * burnMult);
    }

    // Frost Slow & Season 2 Frostbite DoT (strictly respects min slow floor!)
    if (opts.isIce || opts.isFrostbite) {
      const iLv = sk.iceArrows || 0;
      const fbLv = sk.frostbite || 0;
      const wasFrozen = enemy.slowTimer > 0;
      enemy.slowTimer = (iLv >= 2 || fbLv > 0 ? 3.0 : 2.5) * (opts.isMagic ? 1.15 : 1.0);
      const slowTable = [0.78, 0.78, 0.72, 0.68, 0.65, 0.62, 0.56];
      const slowFloor = enemy.isBoss ? SKILL_BALANCE.caps.minBossSlowMult : SKILL_BALANCE.caps.minGroundSlowMult;
      const rawSlow = opts.slowFactor || slowTable[Math.max(iLv, fbLv)] || 0.74;
      enemy.slowMult = Math.min(enemy.slowMult, Math.max(slowFloor, rawSlow));
      if (fbLv > 0 || opts.isFrostbite) {
        enemy.frostbiteTimer = Math.max(enemy.frostbiteTimer, 2.6);
        enemy.frostbiteDps = Math.max(enemy.frostbiteDps, 6 + fbLv * 4 + this.state.wave * 1.2);
      }
      if (wasFrozen && opts.isExplosive && this.activeSynergies.has('ice_explosion')) {
        this._triggerFrostNova(enemy, Math.round(dmg * (0.38 + iLv * 0.04)));
      }
    }

    // Lightning Lv.4+ brief electric micro-slow
    if (opts.isLightning && sk.lightningArrows >= 4) {
      enemy.slowTimer = Math.max(enemy.slowTimer, 0.7);
      enemy.slowMult = Math.min(enemy.slowMult, 0.72);
    }

    const kind = opts.isCrit ? 'crit' : opts.isFire ? 'fire' : opts.isLightning ? 'lightning' : opts.isIce ? 'ice' : 'normal';
    if (opts.isCrit || enemy.isBoss || Math.random() < 0.65) {
      this.vfx.spawnDamageNumber(enemy.x, enemy.y + 1.1, enemy.z, opts.isCrit ? `${dmg}!` : `${dmg}`, kind);
    }

    const hitColor = opts.color || (opts.isFire ? 0xff6e2b : opts.isLightning ? 0x70ecff : opts.isIce ? 0x8af6ff : 0xffe8a3);
    this.vfx.burst(enemy.x, enemy.y + 0.7, enemy.z, hitColor, opts.isCrit ? 9 : 4, 4.5, 0.7, 1.4);
    if (opts.isCrit) {
      this.audio.play('crit');
    }

    if (enemy.hp <= 0) {
      this._killEnemy(enemy, false);
    }
  }

  _triggerFrostNova(origin, dmg) {
    const r = 3.4 + this.state.skills.iceArrows * 0.25;
    this.vfx.spawnRing(origin.x, 0.16, origin.z, 0x7ef2ff, r, 0.36, 1.6);
    this.vfx.burst(origin.x, 0.8, origin.z, 0x9cf7ff, 10, 5.8, 0.95, 1.5, 5);
    this.spatialGrid.queryRadius(origin.x, origin.z, r, this._queryBuf);
    const snap = this._queryBuf.slice();
    for (let i = 0; i < snap.length; i++) {
      const other = snap[i];
      if (other === origin || !other.active) continue;
      other.slowTimer = 2.4;
      other.slowMult = 0.58;
      other.hp -= dmg;
      if (other.hp <= 0) this._killEnemy(other, false);
    }
  }

  _killEnemy(enemy, fromBurn) {
    if (!enemy.active) return;
    const sk = this.state.skills;
    const hasRelic = (eff) => this.state.relics.some((r) => r.effect === eff);

    const ex = enemy.x;
    const ey = enemy.y;
    const ez = enemy.z;
    const wasBurning = enemy.burnTimer > 0 || fromBurn;
    const wasFrozen = enemy.slowTimer > 0;
    const isBoss = enemy.isBoss;
    const isElite = enemy.isElite;

    this.enemySystem.killWithAnimation(enemy);
    this.state.enemiesKilled += 1;
    if (isBoss) this.state.bossesDefeated += 1;
    this.ultimates.addTeamCharge(
      isBoss ? 18 : isElite ? ULTIMATE_CHARGE_RULES.onEliteKillTeam : ULTIMATE_CHARGE_RULES.onKillTeam,
      this.state
    );
    this.addGold(enemy.gold);
    this.addXp(enemy.xp);

    // Royal Bounty CAPPED heal (internal cooldown + 14% wave heal cap!) & bonus coin on kill
    if (sk.royalBounty >= 2) {
      const healAmt = sk.royalBounty >= 6 ? 8 : sk.royalBounty >= 4 ? 6 : 4;
      this.healCastleFromSkill(healAmt, 'kill');
    }
    if (sk.royalBounty >= 3 && Math.random() < (sk.royalBounty >= 5 ? 0.18 : 0.12)) {
      this.addGold(enemy.gold);
    }

    // Universal Poison Coating Lv 4+ spreads poison on enemy death!
    const pcLv = sk.poisonCoating || 0;
    if (pcLv >= 4 && enemy.poisonTimer > 0) {
      const spreadR = pcLv >= 6 ? 2.6 : 1.9;
      this.spatialGrid.queryRadius(ex, ez, spreadR, this._queryBuf);
      const pSnap = this._queryBuf.slice();
      for (let i = 0; i < pSnap.length && (pcLv >= 6 || i < 1); i++) {
        if (pSnap[i].active) {
          pSnap[i].poisonTimer = Math.max(pSnap[i].poisonTimer, 3.0);
          pSnap[i].poisonDps = Math.max(pSnap[i].poisonDps, enemy.poisonDps * 0.85);
        }
      }
    }

    // Season 2 Frostbite Lv 3+ icy shatter AoE on frozen enemy death!
    const fbLv = sk.frostbite || 0;
    if (fbLv >= 3 && (wasFrozen || enemy.frostbiteTimer > 0)) {
      const shR = fbLv >= 5 ? 3.0 : 2.4;
      this.vfx.spawnRing(ex, 0.18, ez, 0x8ef6ff, shR, 0.34, 1.7);
      this.spatialGrid.queryRadius(ex, ez, shR, this._queryBuf);
      const fSnap = this._queryBuf.slice();
      for (let i = 0; i < fSnap.length; i++) {
        if (fSnap[i].active) {
          this._damageEnemy(fSnap[i], Math.round(16 + fbLv * 5 + this.state.wave * 3), { isIce: true, isMagic: true });
        }
      }
    }

    // Season 3 Inferno Lv 2+ spreads fire on burning enemy death!
    const infLv = sk.inferno || 0;
    if (infLv >= 2 && wasBurning) {
      const maxSpread = infLv >= 4 ? 2 : 1;
      this.spatialGrid.queryRadius(ex, ez, 3.0, this._queryBuf);
      const bSnap = this._queryBuf.slice();
      let spreadN = 0;
      for (let i = 0; i < bSnap.length && spreadN < maxSpread; i++) {
        if (bSnap[i].active) {
          bSnap[i].burnTimer = Math.max(bSnap[i].burnTimer, 3.0);
          bSnap[i].burnDps = Math.max(bSnap[i].burnDps, 12 + infLv * 5 + this.state.wave * 2);
          spreadN++;
        }
      }
    }

    this.vfx.burst(ex, ey + 0.7, ez, enemy.def.accent || 0xffe08c, isBoss ? 36 : isElite ? 14 : 8, isBoss ? 11.0 : 6.0, isBoss ? 1.5 : 0.85, 1.55);
    if (isBoss) {
      this.vfx.spawnRing(ex, 0.2, ez, 0xffbe3d, 9.0, 0.65, 2.0);
      this.addCameraShake(0.75);
      this.audio.play('boss_die');
    } else {
      this.audio.playEnemyDeath(enemy);
    }

    if (enemy.def.poisonBurst) {
      this.vfx.spawnRing(ex, 0.14, ez, 0x92ff47, 2.6, 0.4, 1.5);
    }

    // Fire Lv.5 or Chalice Relic: burning enemies explode on death
    if (wasBurning && (sk.fireArrows >= 5 || hasRelic('burnExplodeOnDeath'))) {
      this.vfx.spawnRing(ex, 0.16, ez, 0xff6b24, 3.2, 0.34, 1.6);
      this.spatialGrid.queryRadius(ex, ez, 3.2, this._queryBuf);
      const snap = this._queryBuf.slice();
      for (let i = 0; i < snap.length; i++) {
        if (snap[i].active) this._damageEnemy(snap[i], Math.round(22 + this.state.wave * 5), { isFire: true, isMagic: true });
      }
    }

    if (wasFrozen && this.activeSynergies.has('ice_explosion')) {
      this._triggerFrostNova({ x: ex, z: ez }, Math.round(18 + this.state.wave * 4));
    }

    // Season 5 Exclusive: Void Rift death implosion pulling & damaging nearby foes!
    const vrLv = sk.voidRift || 0;
    if (vrLv > 0) {
      const vrRad = 2.4 + vrLv * 0.25;
      this.vfx.spawnRing(ex, 0.2, ez, 0xd874ff, vrRad, 0.42, 1.9);
      this.spatialGrid.queryRadius(ex, ez, vrRad, this._queryBuf);
      const vrSnap = this._queryBuf.slice();
      const vrDmg = Math.round((20 + vrLv * 8 + this.state.wave * 4) * (isElite || isBoss ? 1.5 : 1));
      for (let i = 0; i < vrSnap.length; i++) {
        const other = vrSnap[i];
        if (!other.active) continue;
        if (!other.isBoss) {
          other.x += (ex - other.x) * 0.28;
          other.z += (ez - other.z) * 0.28;
        }
        if (vrLv >= 3) {
          other.armorShredTimer = Math.max(other.armorShredTimer, 3.0);
          other.armorShredAmt = Math.max(other.armorShredAmt, 0.2);
        }
        this._damageEnemy(other, vrDmg, { isMagic: true, color: 0xe07dff });
      }
    }

    if (hasRelic('goldenBell') && Math.random() < 0.14) {
      this.addGold(enemy.gold);
      this.healCastleFromSkill(4, 'kill');
    }

    // Balanced 3D Loot Drops (leaner economy so upgrades stay strategic!)
    if (isBoss) {
      this.enemySystem.spawnLoot(ex, ez, 'relic', 'legendary', 0);
      if (this._remainingSkillPickBudget() > 0) {
        this.enemySystem.spawnLoot(ex + 1.5, ez - 0.6, 'crystal', 'epic', 0);
      }
      this.enemySystem.spawnLoot(ex - 1.5, ez - 0.5, 'gold', 'legendary', 65 + this.state.wave * 7);
      this.audio.play('loot_drop');
    } else if (isElite) {
      this.enemySystem.spawnLoot(ex, ez, 'gold', 'rare', 16 + this.state.wave * 3);
      this.audio.play('loot_drop');
    } else if (Math.random() < 0.09) {
      this.enemySystem.spawnLoot(ex, ez, 'gold', 'common', 8 + this.state.wave * 1);
    }
  }

  _handleLootCollected(loot) {
    this.audio.play('coin');
    this.vfx.burst(0, 2.2, 12.6, 0xffd15c, 10, 5.2, 0.85, 1.6);
    if (loot.kind === 'gold') {
      this.addGold(loot.value);
      this.vfx.spawnDamageNumber(0, 2.4, 12.2, `+${loot.value} Emas`, 'gold');
    } else if (loot.kind === 'crystal') {
      // Boss Arcane Skill Crystal grants a Skill/Upgrade pick within the 30-pick level cap!
      if (this._remainingSkillPickBudget() > 0) {
        this._queueRewardModal('levelup');
      } else {
        this.addGold(120);
        this.vfx.spawnDamageNumber(0, 2.4, 12.2, '+120 Emas', 'gold');
      }
    } else if (loot.kind === 'relic') {
      this._queueRewardModal('relic');
    }
    this.hooks.onHudUpdate(this);
  }

  _queueRewardModal(kind) {
    this.state.pendingRewards.push(kind);
    if (!this.modalPaused && !this.victory && !this.gameOver && this._levelUpDelayTimer <= 0) {
      if (kind === 'levelup') {
        // Unified Level-Up celebration beat leading seamlessly into Skill Selection
        this._levelUpDelayTimer = this.reducedMotion ? 0.14 : 0.62;
        if (this.hooks.onLevelUpBurst) this.hooks.onLevelUpBurst(this.state.level);
      } else {
        this._showNextRewardModal();
      }
    }
  }

  _showNextRewardModal() {
    if (this.state.pendingRewards.length === 0 || this.gameOver || this.victory) {
      this.modalPaused = false;
      return;
    }
    const kind = this.state.pendingRewards.shift();
    this.modalPaused = true;

    if (kind === 'relic') {
      const owned = new Set(this.state.relics.map((r) => r.id));
      const pool = RELICS.filter((r) => !owned.has(r.id));
      const choices = pool.sort(() => Math.random() - 0.5).slice(0, 3);
      if (choices.length === 0) {
        // All relics collected -> offer skill upgrade choice instead
        this._presentSkillChoices();
        return;
      }
      this.hooks.onRewardChoices('relic', choices, (picked) => {
        this.state.relics.push(picked);
        this.audio.play('levelup');
        this.hooks.onHudUpdate(this);
        this._showNextRewardModal();
      });
    } else {
      this._presentSkillChoices();
    }
  }

  _presentSkillChoices() {
    if (this.state.skillPicksUsed >= this.state.maxSkillPicks) {
      this.modalPaused = false;
      this._showNextRewardModal();
      return;
    }
    const choices = generateSkillCardChoices(this.state, 3);
    this.hooks.onRewardChoices('skill', choices, (picked) => {
      this.state.skillPicksUsed += 1;
      if (picked.kind === 'skill') {
        this.acquireOrUpgradeSkill(picked.skillId);
      } else if (picked.bonusId === 'royal_chest') {
        this.addGold(260);
        this.state.globalDamageMult += 0.15;
      } else if (picked.bonusId === 'fortress_blessing') {
        this.state.castleMaxHp += 350;
        this.healCastle(450);
      } else if (picked.bonusId === 'archer_mastery') {
        this.state.catLevels.archer = Math.min(CAT_MAX_LEVEL, this.state.catLevels.archer + 1);
        this.state.globalSpeedMult += 0.12;
        this.refreshCatVisuals();
      }
      this.recomputeSynergies();
      this.audio.play('upgrade');
      this.hooks.onHudUpdate(this);
      this._showNextRewardModal();
    });
  }

  _applyCastleDamage(amount, attacker = null) {
    if (this.gameOver || this.victory) return;
    // Balanced Damage Reduction Cap (<= 38% across Counter Thorns + Guardian Aura + Emergency Barrier + Frozen Armor!)
    const sk = this.state.skills;
    const ctLv = sk.counterThorns || 0;
    const gaLv = sk.guardianAura || 0;
    const ebLv = sk.emergencyBarrier || 0;
    const faLv = sk.frozenArmor || 0;
    const ctMit = [0, 0.07, 0.12, 0.14, 0.17, 0.22, 0.26][ctLv] || 0;
    const gaMit = gaLv >= 5 ? 0.12 : gaLv >= 3 ? 0.07 : 0;
    const ebMit = [0, 0.06, 0.10, 0.14, 0.18, 0.22, 0.26][ebLv] || 0;
    const faMit = [0, 0.08, 0.13, 0.15, 0.18, 0.21, 0.24][faLv] || 0;
    const totalMit = Math.min(SKILL_BALANCE.caps.maxDamageReduction, ctMit + gaMit + ebMit + faMit);
    let finalAmt = Math.max(1, Math.round(amount * (1 - totalMit)));

    // Universal Emergency Barrier proc (cooldown 26s, absorbs heavy/critical hit + pushes enemies back!)
    if (ebLv > 0 && this.state.barrierCooldown <= 0 && (this.state.castleHp / Math.max(1, this.state.castleMaxHp) < 0.55 || finalAmt >= 35)) {
      const absorb = [0, 120, 170, 220, 280, 340, 420][ebLv] || 120;
      this.state.barrierCooldown = SKILL_BALANCE.caps.emergencyBarrierCooldownSec;
      finalAmt = Math.max(0, finalAmt - absorb);
      this.vfx.spawnRing(0, 0.4, 11.4, 0x8ef6ff, 9.5, 0.55, 1.9);
      this.audio.play('upgrade');
      this.spatialGrid.queryRadius(0, 10.2, 6.2, this._queryBuf);
      const bSnap = this._queryBuf.slice();
      for (let i = 0; i < bSnap.length; i++) {
        const e = bSnap[i];
        if (!e.active || e.isBoss) continue;
        e.z -= 1.6;
        if (ebLv >= 4 && (e.stunImmuneTimer || 0) <= 0) e.stunTimer = Math.max(e.stunTimer, 0.8);
      }
      if (finalAmt <= 0) {
        this.hooks.onHudUpdate(this);
        return;
      }
    }

    // Season 2 Frozen Armor chills & damages attackers hitting the gate!
    if (faLv > 0 && attacker && attacker.active) {
      attacker.slowTimer = Math.max(attacker.slowTimer, faLv >= 5 ? 3.0 : 2.0);
      attacker.slowMult = Math.min(attacker.slowMult, Math.max(SKILL_BALANCE.caps.minGroundSlowMult, 0.70 - faLv * 0.03));
      if (faLv >= 2) {
        this._damageEnemy(attacker, Math.round(12 * faLv + amount * 0.2), { isIce: true, isMagic: true, color: 0x8ef6ff });
      }
    }

    this.state.castleHp = Math.max(0, this.state.castleHp - finalAmt);
    this.env.flashCastle();
    this.addCameraShake(finalAmt > 50 ? 0.45 : 0.16);
    this.vfx.burst(0, 1.8, 11.4, 0xff5a38, 8, 5.2, 0.9, 1.5);
    this.audio.play('castle_hit');
    if (this.hooks.onCastleHit) this.hooks.onCastleHit(finalAmt, this.state.castleHp / Math.max(1, this.state.castleMaxHp));

    const thornsLv = (this.state.castleServices.gateThorns || 0) + (this.state.skills.fortressAura || 0) + ctLv;
    if (attacker && thornsLv > 0) {
      const reflect = Math.round(14 * thornsLv + amount * (0.28 + ctLv * 0.04));
      this._damageEnemy(attacker, reflect, { color: 0xffd15c });
    }

    if (this.state.castleHp <= 0) {
      this.gameOver = true;
      this.collapsing = true;
      this.collapseTimer = 0;
      this._collapseVfxTimer = 0;
      this.cancelTrapPlacement();
      this.env.startCollapse();
      this.audio.stopMusic(0.55);
      this.audio.setIntensity('normal');
      this.audio.play('collapse');
      this.addCameraShake(1.0);
      // Focus smoothly on the crumbling Cat Castle so the player witnesses the collapse!
      this._camDesiredTarget.set(0, 0, 10.5);
      this._camDesiredZoom = Math.min(this._camDesiredZoom, 31.5);
      this.vfx.spawnRing(0, 0.35, 13.5, 0xff7b36, 15.0, 0.75, 1.9);
      this.vfx.spawnBurstSphere(0, 2.8, 14.0, 0xff8a3c, 4.6, 0.65);
      this.vfx.burst(0, 2.4, 13.8, 0xd9cbb8, 28, 9.5, 1.4, 1.5);
    }
    this.hooks.onHudUpdate(this);
  }

  _triggerVictory() {
    this.victory = true;
    this.state.waveState = 'victory';
    this.state.pendingRewards.length = 0;
    this.cancelTrapPlacement();
    this.ultimates.reset(0);
    this.enemySystem.magnetAllLoot();
    this.combatSystem.triggerVictoryCheerAll(2.8);

    // STRICT PROGRESSION RULE: Level N+1 unlocks ONLY here when Wave 10 Final Encounter / Boss is defeated!
    const unlockedNew = this.storage.markLevelCompleted(this.state.stageLevel);
    const levelCfg = getLevelConfig(this.state.stageLevel);
    const isBossVictory = levelCfg.bossCategory === 'major' || levelCfg.isSeasonFinale;
    this.audio.setIntensity('normal');
    this.audio.setGameState(isBossVictory ? 'BOSS_VICTORY' : 'VICTORY', { seasonId: this.state.seasonId });
    this.audio.play(isBossVictory ? 'boss_victory_stinger' : 'victory');
    if (unlockedNew) {
      setTimeout(() => this.audio.play('ui_unlock'), 700);
    }

    // Celebratory finishing shockwave & confetti burst over the Cat Castle & defenders!
    this.addCameraShake(isBossVictory ? 0.48 : 0.25);
    this.vfx.spawnRing(0, 0.35, 11.4, 0xffd85c, 16.5, 0.9, 2.1);
    this.vfx.burst(0, 3.2, 11.4, 0xffe478, isBossVictory ? 48 : 34, 11, 1.5, 2.0);
    for (let ci = 0; ci < this.combatSystem.cats.length; ci++) {
      const c = this.combatSystem.cats[ci];
      this.vfx.burst(c.x, c.y + 1.3, c.z, 0xfff0a0, 8, 5.2, 0.95, 1.5);
    }
    this.hooks.onHudUpdate(this);
    const hasNextLevel = this.state.stageLevel < TOTAL_LEVELS;
    const nextCfg = hasNextLevel ? getLevelConfig(this.state.stageLevel + 1) : null;
    const enteringNewSeason = !!(levelCfg.isSeasonFinale && nextCfg && nextCfg.seasonId !== levelCfg.seasonId);
    const victoryPayload = {
      unlockedNew,
      hasNextLevel,
      enteringNewSeason,
      nextSeasonName: nextCfg ? nextCfg.seasonName : null,
      bossCategory: levelCfg.bossCategory,
      bossName: levelCfg.bossName,
      isSeasonFinale: levelCfg.isSeasonFinale,
    };

    // Dramatic victory slow-mo + celebratory camera glide toward cheering Cat Castle before Victory overlay!
    const slowDur = this.reducedMotion ? 0.3 : isBossVictory ? 1.55 : 1.25;
    this.cinematic.playVictorySlowMo(
      slowDur,
      () => {
        if (this.mode === 'playing' && this.victory) {
          this.hooks.onVictory(this, victoryPayload);
        }
      },
      {
        currentTarget: this._camTarget,
        currentZoom: this._camZoom,
        camDir: this._camDir,
        isMajor: isBossVictory,
        reducedMotion: this.reducedMotion,
      }
    );
  }

  togglePause() {
    if (this.gameOver || this.victory) return this.paused;
    this.paused = !this.paused;
    this.audio.setPausedFilter(this.paused || this.orientationPaused);
    return this.paused;
  }

  setOrientationPaused(flag) {
    const next = Boolean(flag);
    if (this.orientationPaused === next) return;
    this.orientationPaused = next;
    this.audio.setPausedFilter(this.paused || this.orientationPaused);
  }

  toggleSpeed() {
    this.speedMultiplier = this.speedMultiplier === 1 ? 2 : 1;
    return this.speedMultiplier;
  }

  applyQuality(q, persist = true) {
    const mode = q === 'low' || q === 'medium' || q === 'high' || q === 'auto' ? q : 'auto';
    this.qualityMode = mode;
    this.quality = mode === 'auto' ? detectDeviceQuality() : mode;
    if (persist) this.storage.setQuality(mode);
    const pr = this._pixelRatioForQuality(this.quality);
    const w = Math.max(1, window.innerWidth || 1280);
    const h = Math.max(1, window.innerHeight || 720);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = this.quality !== 'low';
    this.renderer.shadowMap.needsUpdate = true;
    if (this.composer && !this._composerBroken) {
      this.composer.setPixelRatio(pr);
      this.composer.setSize(w, h);
    }
    this.env.setQuality(this.quality);
    this.vfx.setQuality(this.quality, pr);
    if (this.combatSystem) this.combatSystem.setQuality(this.quality);
    return this.qualityMode;
  }

  toggleQuality() {
    const order = ['auto', 'high', 'medium', 'low'];
    const next = order[(order.indexOf(this.qualityMode) + 1) % order.length];
    return this.applyQuality(next, true);
  }

  _tick() {
    if (this._contextLost) return;
    try {
      this._tickBody();
      this._consecutiveTickErrors = 0;
    } catch (err) {
      this._consecutiveTickErrors++;
      console.error(`[GameEngine] Frame recovery (${this._consecutiveTickErrors}):`, err);
      // Fallback off EffectComposer on first render failure before ever declaring fatal error
      if (!this._composerBroken && this.quality === 'high') {
        this._composerBroken = true;
        return;
      }
      if (this._consecutiveTickErrors >= 6) {
        this.renderer.setAnimationLoop(null);
        this._loopStarted = false;
        if (this.hooks.onFatalError) this.hooks.onFatalError(err);
      }
    }
  }

  _tickBody() {
    this.timer.update();
    const unclampedDt = this.timer.getDelta();
    const rawDt = Math.min(0.05, unclampedDt);
    const wallDt = Math.min(0.25, unclampedDt);

    this._fpsFrames++;
    this._fpsAccum += rawDt;
    if (this._fpsAccum >= 0.5) {
      this._fps = Math.round(this._fpsFrames / this._fpsAccum);
      this._fpsFrames = 0;
      this._fpsAccum = 0;

      // Adaptive mobile FPS guard (active in Auto mode): step down smoothly if sustained FPS < 25
      if (this.mode === 'playing' && !this.paused && !this.modalPaused && this.qualityMode === 'auto') {
        if (this._fps < 25 && this.quality !== 'low') {
          this._lowFpsStreak++;
          if (this._lowFpsStreak >= 6) {
            this._lowFpsStreak = 0;
            const nextQ = this.quality === 'high' ? 'medium' : 'low';
            this.quality = nextQ;
            const pr = this._pixelRatioForQuality(nextQ);
            const rw = Math.max(1, window.innerWidth || 1280);
            const rh = Math.max(1, window.innerHeight || 720);
            this.renderer.setPixelRatio(pr);
            this.renderer.setSize(rw, rh);
            this.renderer.shadowMap.enabled = nextQ !== 'low';
            if (this.composer && !this._composerBroken) {
              this.composer.setPixelRatio(pr);
              this.composer.setSize(rw, rh);
            }
            this.env.setQuality(nextQ);
            this.vfx.setQuality(nextQ, pr);
            if (this.combatSystem) this.combatSystem.setQuality(nextQ);
            if (this.hooks.onQualityChange) this.hooks.onQualityChange(nextQ);
          }
        } else {
          this._lowFpsStreak = 0;
        }
      }

      if (this.showPerf) {
        const activeProj = this.combatSystem.projectiles.reduce((n, p) => n + (p.active ? 1 : 0), 0);
        this.hooks.onPerfUpdate({
          fps: this._fps,
          enemies: this.enemySystem.active.length,
          projectiles: activeProj,
          drawCalls: this.renderer.info.render.calls,
          triangles: this.renderer.info.render.triangles,
        });
      }
    }

    // Performance Optimization: When in Main Menu / Level Select, ONLY update & render MenuScene!
    if (this.mode === 'menu') {
      this.menuScene.update(rawDt);
      this.renderer.info.reset();
      this.renderer.render(this.menuScene.scene, this.menuScene.camera);
      return;
    }

    const introLocked = this.cinematic.isCameraLocked;
    const simActive = !introLocked && !this.paused && !this.modalPaused && !this.orientationPaused && !this.gameOver && !this.victory;
    const slowScale = this.victory && this.cinematic.victorySlowTimer > 0 ? this.cinematic.getTimeScale() : 1.0;
    const dt = simActive ? rawDt * this.speedMultiplier : (this.victory && this.cinematic.victorySlowTimer > 0 ? rawDt * slowScale : 0);
    this._elapsed += simActive ? dt : rawDt * (this.victory ? slowScale * 0.6 : 0.35);

    this.env.update(simActive ? dt : rawDt * slowScale, this._elapsed);
    this._updateSelectionRing(this._elapsed);

    // Handle brief celebratory level-up burst delay before revealing staggered skill cards
    if (simActive && this._levelUpDelayTimer > 0) {
      this._levelUpDelayTimer = Math.max(0, this._levelUpDelayTimer - wallDt);
      if (this._levelUpDelayTimer <= 0 && this.state.pendingRewards.length > 0 && !this.modalPaused) {
        this._showNextRewardModal();
      }
    }

    // Keep VFX, cheering cats, and dying enemy tumbles animating smoothly during victory celebration!
    if (this.victory && this.cinematic.victorySlowTimer > 0) {
      this.vfx.update(rawDt * 0.85);
      this.combatSystem.updateVictoryCheer(rawDt, this._elapsed);
      this.enemySystem.update(dt, this._elapsed, {
        onCastleHit: () => {},
        onRangedShoot: () => {},
        onEnemyKilled: () => {},
        onBossSummon: () => {},
        onLootCollect: (loot) => this._handleLootCollected(loot),
        onBossLand: () => {},
      });
    }

    if (simActive) {
      this.state.runElapsedSec += rawDt;

      // Fortress Aura Lv.3+ strictly capped passive castle HP regeneration
      if (this.state.barrierCooldown > 0) {
        this.state.barrierCooldown = Math.max(0, this.state.barrierCooldown - dt);
      }
      const auraLv = this.state.skills.fortressAura;
      if (auraLv >= 3 && this.state.castleHp < this.state.castleMaxHp) {
        const regen = Math.min(SKILL_BALANCE.healing.regenMaxPerSec, auraLv >= 6 ? 9 : auraLv >= 5 ? 7 : auraLv === 4 ? 5 : 3);
        this.healCastleFromSkill(regen * dt, 'passive');
      }

      if (this.state.roarBuffTimer > 0) {
        this.state.roarBuffTimer = Math.max(0, this.state.roarBuffTimer - dt);
      }
      for (const k of Object.keys(this.state.abilityCooldowns)) {
        if (this.state.abilityCooldowns[k] > 0) {
          this.state.abilityCooldowns[k] = Math.max(0, this.state.abilityCooldowns[k] - dt);
        }
      }

      // 10-Wave Level Director
      if (this.state.waveState === 'intermission') {
        this.state.intermissionTimer -= dt;
        if (this.state.intermissionTimer <= 0) {
          this._beginNextWave();
        }
      } else if (this.state.waveState === 'spawning') {
        this.state.spawnTimer -= dt;
        if (this.state.spawnTimer <= 0 && this.state.waveQueue.length > 0) {
          const next = this.state.waveQueue.shift();
          const spawned = this.enemySystem.spawn(next, this.state.hpScale, this.state.speedScale);
          if (spawned && spawned.isBoss) {
            const isMajor = spawned.def?.bossCategory === 'major';
            this.cinematic.playBossFocus(spawned.x, spawned.z, this._camTarget, this._camZoom, this._camDir, {
              isMajor,
              reducedMotion: this.reducedMotion,
            });
          }
          this.state.spawnTimer = next.delay;
        }
        if (this.state.waveQueue.length === 0) {
          this.state.waveState = 'clearing';
        }
      } else if (this.state.waveState === 'clearing') {
        if (this.enemySystem.active.length === 0) {
          this.enemySystem.magnetAllLoot();
          const bonus = 14 + this.state.wave * 4;
          this.addGold(bonus);
          this.ultimates.addTeamCharge(ULTIMATE_CHARGE_RULES.onWaveClearTeam, this.state);
          // Season 1 Wild Regeneration capped wave-clear heal!
          const wrLv = this.state.skills.wildRegen || 0;
          if (wrLv > 0) {
            const wrHeal = [0, 35, 50, 60, 70, 82, 95][wrLv] || 35;
            this.healCastleFromSkill(wrHeal, 'passive');
          }

          // Check Level Victory after Wave 10 Final Encounter / Boss!
          if (this.state.wave >= WAVES_PER_LEVEL) {
            this._triggerVictory();
          } else {
            const nextWave = this.state.wave + 1;
            const levelCfg = getLevelConfig(this.state.stageLevel);
            // Mid-level Wave 5 clear drops 1 bonus Epic Skill Crystal
            if (this.state.wave === 5 && this._remainingSkillPickBudget() > 0) {
              this.enemySystem.spawnLoot(0, 3.8, 'crystal', 'epic', 0);
            }
            const nextIsBoss = nextWave === WAVES_PER_LEVEL && levelCfg.bossCategory !== 'none';
            const nextBossKind = nextIsBoss && levelCfg.bossId ? levelCfg.bossId.replace(/^boss_/, '') : null;
            this.audio.setGameState('GAMEPLAY', { seasonId: this.state.seasonId });
            this.audio.setIntensity('normal');
            this.audio.play('wave_clear');
            this.state.waveState = 'intermission';
            this.state.intermissionTimer = nextIsBoss ? 6.0 : 3.2;
            this.hooks.onWaveBanner(
              nextIsBoss
                ? (levelCfg.bossCategory === 'major' ? 'BOS UTAMA BERIKUTNYA' : 'BOS MENENGAH BERIKUTNYA')
                : `GELOMBANG ${this.state.wave} SELESAI`,
              nextIsBoss
                ? levelCfg.bossName
                : `+${bonus} Emas`,
              nextIsBoss,
              nextBossKind === 'ancient_treant' ? 'treant' : nextBossKind,
              nextIsBoss ? `+${bonus} Emas` : '',
              nextIsBoss ? levelCfg.bossCategory : 'none'
            );
            this.hooks.onHudUpdate(this);
          }
        }
      }

      this.enemySystem.update(dt, this._elapsed, {
        onCastleHit: (enemy) => this._applyCastleDamage(enemy.damage, enemy),
        onRangedShoot: (enemy, spreadCount = 1) => this.combatSystem.spawnEnemyOrb(enemy, spreadCount),
        onEnemyKilled: (enemy, fromBurn) => this._killEnemy(enemy, fromBurn),
        onBossSummon: (boss) => {
          const levelCfg = getLevelConfig(this.state.stageLevel);
          const fallbackMinion = (levelCfg.cumulativeRoster && levelCfg.cumulativeRoster[0]) || 'forest_goblin';
          const spawnType = boss.def.summonType || fallbackMinion;
          const isMajor = boss.def.bossCategory === 'major';
          const count = isMajor ? 4 : 3;
          for (let s = 0; s < count; s++) {
            const minion = this.enemySystem.spawn(
              { type: spawnType, isElite: isMajor && boss.bossPhase >= 3 },
              this.state.hpScale * 0.62,
              this.state.speedScale
            );
            minion.x = Math.max(-19, Math.min(19, boss.x + (s - (count - 1) / 2) * 2.4));
            minion.z = boss.z + 1.2;
          }
        },
        onLootCollect: (loot) => this._handleLootCollected(loot),
        onBossLand: (boss, isMajor) => {
          this.addCameraShake(isMajor ? 0.62 : 0.34);
        },
      });

      const wrTrapBonus = (this.state.skills.wildRegen || 0) >= 5 ? 0.25 : (this.state.skills.wildRegen || 0) >= 3 ? 0.12 : 0;
      const trapDmgMult = 1 + (this.state.castleServices.trapMastery || 0) * 0.30 + wrTrapBonus;
      this.traps.update(dt, this._elapsed, this.spatialGrid, (e, dmg, opts) => this._damageEnemy(e, dmg, opts), trapDmgMult);

      this.combatSystem.update(
        dt,
        this._elapsed,
        this,
        (e, dmg, opts) => this._damageEnemy(e, dmg, opts),
        (dmg) => this._applyCastleDamage(dmg, null)
      );

      this.ultimates.update(dt, this._elapsed, this, (e, dmg, opts) => this._damageEnemy(e, dmg, opts));

      this.vfx.update(dt);

      this._hudSyncTimer += rawDt;
      if (this._hudSyncTimer >= 0.12) {
        this._hudSyncTimer = 0;
        this.hooks.onHudUpdate(this);
      }
    } else if (this.collapsing) {
      // Play dramatic 3D Castle Collapse animation before displaying Defeat modal
      this.collapseTimer += rawDt;
      this._collapseVfxTimer -= rawDt;
      this.combatSystem.sinkTowerCats(rawDt);
      this.vfx.update(rawDt);

      if (this._collapseVfxTimer <= 0 && this.collapseTimer < 1.95) {
        this._collapseVfxTimer = 0.22;
        const rx = (Math.random() - 0.5) * 18;
        const rz = 12.2 + Math.random() * 5.2;
        this.addCameraShake(0.42);
        this.vfx.spawnBurstSphere(rx, 1.4 + Math.random() * 2.2, rz, 0xd4c3ab, 2.8, 0.52);
        this.vfx.burst(rx, 1.8, rz, Math.random() < 0.45 ? 0xff7b36 : 0xcbc0b0, 14, 7.5, 1.25, 1.4);
        this.vfx.spawnRing(rx, 0.25, rz, 0xe8d9c0, 5.2, 0.5, 1.3);
      }

      if (this.collapseTimer >= 2.35) {
        this.collapsing = false;
        this.audio.setGameState('DEFEAT', { seasonId: this.state.seasonId });
        this.hooks.onGameOver(this);
      }
    }

    // Cinematic camera sweep OR locked top-down Pan + Zoom camera update + brief shake offset
    const drivenByCinematic = this.cinematic.update(wallDt, this.camera);
    if (!drivenByCinematic) {
      this._applyLockedCamera(rawDt);
    }
    if (this.cameraShake > 0.005) {
      this.cameraShake = Math.max(0, this.cameraShake - rawDt * 2.6);
      const amp = this.cameraShake * 0.52;
      this.camera.position.x += (Math.random() - 0.5) * amp;
      this.camera.position.y += (Math.random() - 0.5) * amp * 0.4;
    }

    this.renderer.info.reset();
    if (this.quality === 'high' && this.composer && !this._composerBroken) {
      try {
        this.composer.render();
      } catch (err) {
        console.warn('[GameEngine] Composer render failed, switching to direct renderer:', err?.message || err);
        this._composerBroken = true;
        this.renderer.render(this.scene, this.camera);
      }
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  dispose() {
    this._loopStarted = false;
    this.renderer.setAnimationLoop(null);
    window.removeEventListener('resize', this._onResize);
    if (this._onContextLost) this.canvas.removeEventListener('webglcontextlost', this._onContextLost);
    if (this._onContextRestored) this.canvas.removeEventListener('webglcontextrestored', this._onContextRestored);
    this.canvas.removeEventListener('pointermove', this._onPointerMove);
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    this.canvas.removeEventListener('pointerup', this._onPointerUp);
    this.canvas.removeEventListener('pointercancel', this._onPointerUp);
    this.canvas.removeEventListener('wheel', this._onWheel);
    this.canvas.removeEventListener('contextmenu', this._onContextMenu);
    this.audio.dispose();
    if (this.menuScene) this.menuScene.dispose();
    this.env.dispose();
    if (this.composer) {
      if (this.composer.renderTarget1) this.composer.renderTarget1.dispose();
      if (this.composer.renderTarget2) this.composer.renderTarget2.dispose();
    }
    this.renderer.dispose();
  }
}
