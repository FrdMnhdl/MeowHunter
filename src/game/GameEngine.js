import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import {
  ABILITIES,
  CASTLE_SERVICES,
  CAT_CLASSES,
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
import { SpatialGrid } from './utils/SpatialGrid.js';
import { AudioManager } from './utils/AudioManager.js';
import { StorageManager } from './utils/StorageManager.js';
import { CloudAuthService } from './utils/CloudAuthService.js';
import { buildEnvironment } from './world/EnvironmentBuilder.js';
import { MenuScene } from './world/MenuScene.js';
import { VfxSystem } from './systems/VfxSystem.js';
import { TrapSystem } from './systems/TrapSystem.js';
import { EnemySystem } from './systems/EnemySystem.js';
import { CombatSystem } from './systems/CombatSystem.js';

// Core 3D Game Engine: Living 3D Main Menu + 5 Unique Biomes/Castles, 30-wave progression,
// locked top-down Pan/Zoom camera, sequential level unlock storage, and pooled combat loop.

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
    this.quality = this.storage.data.quality || 'high';
    this.mode = 'menu'; // 'menu' | 'playing'
    this.speedMultiplier = 1;
    this.paused = false;
    this.modalPaused = false;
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
    this.cameraShake = 0;
    // Locked top-down 3D camera direction (mathematically fixed, ZERO rotation/tilt ever!)
    this._camDir = new THREE.Vector3(0, 32.5, 22.9).normalize();
    this._defaultZoom = 40.5;
    this._camTarget = new THREE.Vector3(0, 0, 2.2);
    this._camDesiredTarget = new THREE.Vector3(0, 0, 2.2);
    this._camZoom = this._defaultZoom;
    this._camDesiredZoom = this._defaultZoom;
    this._shakeOffset = new THREE.Vector3();

    this._initRenderer();
    this._initScene();
    this.menuScene = new MenuScene(this.renderer);
    this.audio = new AudioManager(this.camera, this.storage.data.audio);
    this._initInput();

    this.vfx = new VfxSystem(this.scene, this.camera, damageLayerEl, this.quality);
    this.traps = new TrapSystem(this.scene, this.env.obstacles, this.vfx, this.audio);
    this.enemySystem = new EnemySystem(this.scene, this.env.obstacles, this.spatialGrid, this.vfx, this.audio);
    this.combatSystem = new CombatSystem(this.scene, this.spatialGrid, this.vfx, this.audio);

    this._fpsFrames = 0;
    this._fpsAccum = 0;
    this._fps = 60;
    this._hudSyncTimer = 0;
    this._elapsed = 0;

    // Initialize clean default state while starting on the Living 3D Main Menu
    this.resetRun(1, false);
    this.mode = 'menu';
    this.audio.setMusicTheme('menu');
    this.audio.setAmbience('forest');
    this.renderer.setAnimationLoop(() => this._tick());
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.info.autoReset = false;
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 1, 160);
    this._computeDefaultCamera();
    this._applyLockedCamera(1);

    this.env = buildEnvironment(this.scene, this.renderer, this.quality, 1);

    // Calibrated HDR Bloom Composer (threshold > 1.18 so sunlit bridge/stone never blooms)
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.28,
      0.38,
      1.18
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this._onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera.aspect = w / h;
      this._computeDefaultCamera();
      this.camera.updateProjectionMatrix();
      if (this.menuScene) this.menuScene.resize(w, h);
      this.renderer.setSize(w, h);
      this.composer.setSize(w, h);
    };
    window.addEventListener('resize', this._onResize);
  }

  _ensureLevelEnvironment(levelId) {
    const cfg = getLevelConfig(levelId);
    if (this.env && this.env.seasonId === cfg.seasonId) return;
    if (this.env) this.env.dispose();
    this.env = buildEnvironment(this.scene, this.renderer, this.quality, levelId);
    if (this.traps) this.traps.obstacles = this.env.obstacles;
    if (this.enemySystem) this.enemySystem.obstacles = this.env.obstacles;
  }

  startLevel(levelId, bypassLock = false) {
    const targetLv = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(Number(levelId) || 1)));
    if (!bypassLock && !this.storage.isLevelUnlocked(targetLv)) return false;

    this.audio.unlock();
    this.audio.play('ui_start');
    this.mode = 'playing';
    this.resetRun(targetLv, true);
    if (this.hooks.onModeChange) this.hooks.onModeChange('playing', targetLv);
    return true;
  }

  returnToMenu() {
    this.cancelTrapPlacement();
    this.enemySystem.clear();
    this.combatSystem.clear();
    this.traps.clear();
    this.vfx.clear();
    this.paused = false;
    this.modalPaused = false;
    this.gameOver = false;
    this.victory = false;
    this.collapsing = false;
    this.mode = 'menu';
    this.audio.setIntensity('normal');
    this.audio.setMusicTheme('menu');
    this.audio.setAmbience('forest');
    if (this.hooks.onModeChange) this.hooks.onModeChange('menu', this.state?.stageLevel || 1);
  }

  onMenuHover(key) {
    if (this.menuScene) this.menuScene.reactToButton(key);
  }

  updateAudioSettings(partial) {
    const saved = this.storage.updateAudio(partial);
    this.audio.applySettings(saved);
    return saved;
  }

  _applySavedSettings() {
    this.audio.applySettings(this.storage.data.audio);
    const savedQuality = this.storage.data.quality === 'medium' ? 'medium' : 'high';
    if (this.quality !== savedQuality) {
      this.quality = savedQuality;
      this.env.setQuality(this.quality);
      this.vfx.setQuality(this.quality);
      this.renderer.setPixelRatio(this.quality === 'high' ? Math.min(window.devicePixelRatio || 1, 2) : 1);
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
      this._defaultZoom = aspect < 1.15 ? 43.0 : aspect < 1.45 ? 41.0 : 39.5;
    }
    this._maxZoom = this._defaultZoom + 3.0; // Never zoom out far enough to expose empty edges
    this._minZoom = 17.0;
    this._camDesiredZoom = Math.max(this._minZoom, Math.min(this._maxZoom, this._camDesiredZoom || this._defaultZoom));
    this.camera.updateProjectionMatrix();
  }

  resetCamera(instant = false) {
    this._computeDefaultCamera();
    this._camDesiredTarget.set(0, 0, 2.2);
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
        return;
      }

      this._downPos = { x: ev.clientX, y: ev.clientY, button: ev.button };
      if (ev.button === 2 && this.traps.placingType) {
        this.cancelTrapPlacement();
        return;
      }
      if (!this.traps.placingType) {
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
        return;
      }

      // Locked top-down smooth X-Z pan (drag mouse or 1 finger)
      if (this._isPanning && !this.traps.placingType) {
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
      if (this.traps.placingType) {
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

      if (ev.button !== 0 || this._downPos.button !== 0) return;
      const dragDist = Math.hypot(ev.clientX - this._downPos.x, ev.clientY - this._downPos.y);
      if (dragDist > 8) return;

      const pt = toGround(ev.clientX, ev.clientY);
      if (!pt) return;
      if (this.traps.placingType) {
        this._confirmTrapPlacement(pt.x, pt.z);
      } else {
        this.enemySystem.collectLootNear(pt.x, pt.z, 4.4, (l) => this._handleLootCollected(l));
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
      if (this.traps.placingType) {
        this.cancelTrapPlacement();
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
    this._ensureLevelEnvironment(stageLevel);
    this.enemySystem.clear();
    this.combatSystem.clear();
    this.traps.clear();
    this.vfx.clear();
    this.activeSynergies.clear();

    this.paused = false;
    this.modalPaused = false;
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
      this.audio.setIntensity('normal');
      this.audio.setMusicTheme(levelCfg.musicTheme);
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
      gold: 165 + stageCfg.goldBonus,
      level: 1,
      xp: 0,
      xpToNext: 40,
      enemiesKilled: 0,
      bossesDefeated: 0,
      totalGoldEarned: 165 + stageCfg.goldBonus,

      globalDamageMult: 1.0,
      globalSpeedMult: 1.0,
      roarBuffTimer: 0,

      catCounts: { archer: 2, knight: 1, mage: 0, cannon: 0 },
      catLevels: { archer: 1, knight: 1, mage: 1, cannon: 1 },

      // Strict 6-Unique-Skill Slot System (30 total picks per 30-wave level -> 30 of 36 stars!)
      skillSlots: [], // Max 6 entries: { id, level } (max 6 stars each)
      skills: emptySkills, // Fast lookup mirror of skillSlots
      skillPicksUsed: 0,
      maxSkillPicks: MAX_SKILL_PICKS_PER_LEVEL,

      // Direct Castle Utility Purchases (separate from the 6 unique skill slots)
      castleServices: {
        castleWall: 0,
        castleRepair: 0,
        gateThorns: 0,
      },

      relics: [],
      abilityCooldowns: {
        arrowRain: 0,
        fireMeteor: 0,
        lionRoar: 0,
      },
      pendingRewards: [],
    };

    this.combatSystem.syncCatRoster(this.state.catCounts, this.state.catLevels);
    this.recomputeSynergies(true);
    this.hooks.onHudUpdate(this);
  }

  nextStageLevel() {
    const nextLv = Math.min(TOTAL_LEVELS, (this.state?.stageLevel || 1) + 1);
    return this.startLevel(nextLv);
  }

  restartCurrentLevel() {
    this.resetRun(this.state?.stageLevel || 1, true);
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
      this.state.castleMaxHp += 200;
      this.healCastle(200);
    }

    this.recomputeSynergies();
    this.audio.play('upgrade');
    this.hooks.onHudUpdate(this);
    return true;
  }

  // Economy & Upgrade Cost Helpers
  getRecruitCost(classId) {
    const def = CAT_CLASSES[classId];
    const count = this.state.catCounts[classId];
    return Math.round(def.baseCost * Math.pow(1.42, count));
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

  recruitCat(classId) {
    const def = CAT_CLASSES[classId];
    if (!def) return false;
    if (this.state.catCounts[classId] >= def.maxCount) return false;
    const cost = this.getRecruitCost(classId);
    if (this.state.gold < cost) return false;
    this.state.gold -= cost;
    this.state.catCounts[classId] += 1;
    this.combatSystem.syncCatRoster(this.state.catCounts, this.state.catLevels);
    this.audio.play('upgrade');
    this.hooks.onHudUpdate(this);
    return true;
  }

  upgradeCat(classId) {
    if (this.state.catCounts[classId] <= 0) return false;
    const cost = this.getCatUpgradeCost(classId);
    if (this.state.gold < cost) return false;
    this.state.gold -= cost;
    this.state.catLevels[classId] += 1;
    this.refreshCatVisuals();
    this.recomputeSynergies();
    this.audio.play('upgrade');
    this.hooks.onHudUpdate(this);
    return true;
  }

  refreshCatVisuals() {
    this.combatSystem.syncCatRoster(this.state.catCounts, this.state.catLevels);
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
      this.state.castleMaxHp += 260;
      this.healCastle(260);
    } else if (id === 'castleRepair') {
      this.healCastle(Math.round(this.state.castleMaxHp * 0.35));
    }

    this.audio.play('upgrade');
    this.hooks.onHudUpdate(this);
    return true;
  }

  beginTrapPlacement(trapId) {
    const def = TRAPS[trapId];
    if (!def || this.state.gold < def.cost) return false;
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
    const def = TRAPS[trapId];
    if (this.state.gold < def.cost) {
      this.cancelTrapPlacement();
      return;
    }
    if (this.traps.placeAt(x, z, trapId)) {
      this.state.gold -= def.cost;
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
      if (unlocked && !this.activeSynergies.has(s.id)) {
        this.activeSynergies.add(s.id);
        if (!silent) {
          this.hooks.onSynergyUnlock(s);
          this.audio.play('levelup');
        }
      }
    }
  }

  addGold(amount) {
    const bountyTable = [0, 0.18, 0.34, 0.50, 0.68, 0.86, 1.10];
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
      // Paced smoothly across 30 waves (~27 level-ups + 3 boss drops = exact 30 skill picks!)
      this.state.xpToNext = Math.round(45 + this.state.level * 38 + Math.pow(this.state.level, 1.38) * 10);
      this.audio.play('levelup');
      this.vfx.spawnRing(0, 0.35, 11.4, 0xffd85c, 11.5, 0.65, 1.85);
      this.vfx.burst(0, 2.2, 11.4, 0xffe478, 22, 8.5, 1.2, 1.7);

      if (this._remainingSkillPickBudget() > 0) {
        this._queueRewardModal('levelup');
      } else {
        // After all 30 skill opportunities are spent in this level, extra levels award bonus gold
        this.addGold(90);
        this.vfx.spawnDamageNumber(0, 2.6, 11.6, '+90 Emas', 'gold');
      }
    }
  }

  healCastle(amount) {
    this.state.castleHp = Math.min(this.state.castleMaxHp, this.state.castleHp + amount);
    this.vfx.spawnRing(0, 0.25, 11.6, 0x56f092, 6.2, 0.45, 1.4);
  }

  addCameraShake(amount) {
    this.cameraShake = Math.min(1.0, this.cameraShake + amount);
  }

  startNextWaveNow() {
    if (this.state.waveState !== 'intermission' || this.gameOver || this.victory) return;
    this._beginNextWave();
  }

  _beginNextWave() {
    if (this.state.wave >= WAVES_PER_LEVEL) return;
    this.state.wave += 1;
    const plan = generateWavePlan(this.state.wave, this.state.stageLevel);
    this.state.waveQueue = plan.queue;
    this.state.hpScale = plan.hpScale;
    this.state.speedScale = plan.speedScale;
    this.state.spawnTimer = 0.2;
    this.state.waveState = 'spawning';

    const levelCfg = getLevelConfig(this.state.stageLevel);
    const bossHints = {
      treant: 'Bos Menengah! Awas hantaman akar gempa dan pasukan rimba!',
      verdant_dragon: 'Bos Utama Musim 1! Naga Zamrud menyerang dalam 3 fase!',
      frost_colossus: 'Bos Menengah! Perisai glasier dan hentakan es beruntun!',
      ice_queen: 'Bos Utama Musim 2! Ratu Es melayang memuntahkan badai kristal!',
      magma_behemoth: 'Bos Menengah! Ledakan kawah magma dan panggilan imp bara!',
      inferno_dragon: 'Bos Utama Musim 3! Naga Neraka menembakkan meteor 3 fase!',
      lunar_stag: 'Bos Menengah! Gelombang bulan sabit dan roh malam cepat!',
      eclipse_empress: 'Bos Utama Musim 4! Permaisuri Gerhana menembakkan bola astral!',
      shadow_reaper: 'Bos Menengah! Sabit bayangan dan panggilan gremlin hampa!',
      shadow_sovereign: 'Bos Utama Terakhir! Penguasa Naga Bayangan bersayap empat!',
    };
    const bossKind = plan.isBossWave && plan.bossType ? (getLevelConfig(this.state.stageLevel).bossId ? plan.bossType.replace(/^boss_/, '') : null) : null;
    const bossKeyShort = bossKind === 'ancient_treant' ? 'treant' : bossKind;
    const label = plan.isBossWave
      ? (plan.bossCategory === 'major' ? 'BOS UTAMA MENYERANG' : 'BOS MENENGAH MENYERANG')
      : `${levelCfg.seasonName.toUpperCase()} · LV ${this.state.stageLevel} · GELOMBANG ${plan.waveNumber}/${WAVES_PER_LEVEL}`;

    if (plan.isBossWave) {
      this.audio.setBossMode(true, levelCfg.musicTheme, plan.bossCategory);
    } else {
      const isIntense = plan.isEliteMilestone || plan.waveNumber === 29 || plan.waveNumber % 5 === 0;
      this.audio.setBossMode(false, levelCfg.musicTheme);
      this.audio.setIntensity(isIntense ? 'elite' : 'normal');
    }
    this.hooks.onWaveBanner(
      label,
      plan.themeName,
      plan.isBossWave,
      bossKeyShort,
      bossKeyShort ? (bossHints[bossKeyShort] || 'Siapkan seluruh pasukan kucing!') : '',
      plan.bossCategory
    );
    this.hooks.onHudUpdate(this);
  }

  _damageEnemy(enemy, rawDamage, opts = {}) {
    if (!enemy || !enemy.active) return;

    const sk = this.state.skills;
    const hasRelic = (eff) => this.state.relics.some((r) => r.effect === eff);

    // Boss Magma Shield adds temporary +20% armor
    let effectiveArmor = Math.min(0.75, enemy.armor + (enemy.shieldTimer > 0 ? 0.2 : 0));
    if (opts.isMagic || opts.isLightning) {
      effectiveArmor *= 0.2;
    } else if (sk.piercing >= 6) {
      effectiveArmor *= 0.25;
    } else if (sk.piercing >= 5) {
      effectiveArmor *= 0.45;
    } else if (sk.piercing >= 3) {
      effectiveArmor *= 0.65;
    }

    let dmg = Math.max(1, Math.round(rawDamage * (1 - effectiveArmor)));

    // Frozen vulnerability from Ice Skill Lv.3+ and Glacier Relic
    if (enemy.slowTimer > 0) {
      const iceVuln = sk.iceArrows >= 6 ? 1.48 : sk.iceArrows >= 5 ? 1.34 : sk.iceArrows >= 3 ? 1.2 : 1.0;
      const relicVuln = hasRelic('frozenBonusDamage') ? 1.35 : 1.0;
      dmg = Math.round(dmg * iceVuln * relicVuln);
    }

    enemy.hp -= dmg;
    enemy.hitFlash = 0.1;

    // Fire Burn DoT (scales with 6-level Fire skill)
    if (opts.isFire) {
      const fLv = sk.fireArrows;
      enemy.burnTimer = fLv >= 2 ? 3.8 : 3.0;
      const burnMult = [1, 1.0, 1.4, 1.7, 2.1, 2.5, 3.0][fLv] || 1;
      enemy.burnDps = Math.max(enemy.burnDps, (9 + fLv * 6 + this.state.wave * 1.4) * burnMult);
    }

    // Frost Slow (scales with 6-level Ice skill)
    if (opts.isIce) {
      const iLv = sk.iceArrows;
      const wasFrozen = enemy.slowTimer > 0;
      enemy.slowTimer = iLv >= 2 ? 3.4 : 2.8;
      const slowTable = [0.75, 0.72, 0.62, 0.58, 0.54, 0.5, 0.42];
      enemy.slowMult = Math.min(enemy.slowMult, opts.slowFactor || slowTable[iLv] || 0.7);
      if (wasFrozen && opts.isExplosive && this.activeSynergies.has('ice_explosion')) {
        this._triggerFrostNova(enemy, Math.round(dmg * (0.65 + iLv * 0.1)));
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
    this.vfx.burst(enemy.x, enemy.y + 0.7, enemy.z, hitColor, opts.isCrit ? 8 : 4, 4.5, 0.7, 1.4);

    if (enemy.hp <= 0) {
      this._killEnemy(enemy, false);
    }
  }

  _triggerFrostNova(origin, dmg) {
    const r = 4.2 + this.state.skills.iceArrows * 0.35;
    this.vfx.spawnRing(origin.x, 0.16, origin.z, 0x7ef2ff, r, 0.38, 1.7);
    this.vfx.burst(origin.x, 0.8, origin.z, 0x9cf7ff, 14, 6.2, 1.0, 1.6, 5);
    const nearby = [];
    this.spatialGrid.queryRadius(origin.x, origin.z, r, nearby);
    for (let i = 0; i < nearby.length; i++) {
      const other = nearby[i];
      if (other === origin || !other.active) continue;
      other.slowTimer = 3.0;
      other.slowMult = 0.5;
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

    this.enemySystem.release(enemy);
    this.state.enemiesKilled += 1;
    if (isBoss) this.state.bossesDefeated += 1;
    this.addGold(enemy.gold);
    this.addXp(enemy.xp);

    // Royal Bounty heal on kill (Lv.2 / Lv.4 / Lv.5 / Lv.6)
    if (sk.royalBounty >= 2) {
      const healAmt = sk.royalBounty >= 6 ? 8 : sk.royalBounty >= 5 ? 6 : sk.royalBounty >= 4 ? 4 : 2;
      this.state.castleHp = Math.min(this.state.castleMaxHp, this.state.castleHp + healAmt);
    }
    if (sk.royalBounty >= 3 && Math.random() < 0.2) {
      this.addGold(enemy.gold);
    }

    this.vfx.burst(ex, ey + 0.7, ez, enemy.def.accent || 0xffe08c, isBoss ? 40 : isElite ? 16 : 9, isBoss ? 11.5 : 6.2, isBoss ? 1.6 : 0.9, 1.6);
    if (isBoss) {
      this.vfx.spawnRing(ex, 0.2, ez, 0xffbe3d, 9.0, 0.65, 2.0);
      this.addCameraShake(0.75);
      this.audio.play('explosion');
    } else {
      this.audio.play('enemy_die');
    }

    if (enemy.def.poisonBurst) {
      this.vfx.spawnRing(ex, 0.14, ez, 0x92ff47, 2.8, 0.4, 1.5);
    }

    // Fire Lv.5 or Chalice Relic: burning enemies explode on death
    if (wasBurning && (sk.fireArrows >= 5 || hasRelic('burnExplodeOnDeath'))) {
      this.vfx.spawnRing(ex, 0.16, ez, 0xff6b24, 3.8, 0.35, 1.7);
      const near = [];
      this.spatialGrid.queryRadius(ex, ez, 3.8, near);
      for (const n of near) {
        if (n.active) this._damageEnemy(n, Math.round(32 + this.state.wave * 6), { isFire: true, isMagic: true });
      }
    }

    if (wasFrozen && this.activeSynergies.has('ice_explosion')) {
      this._triggerFrostNova({ x: ex, z: ez }, Math.round(26 + this.state.wave * 5));
    }

    if (hasRelic('goldenBell') && Math.random() < 0.18) {
      this.addGold(enemy.gold);
      this.state.castleHp = Math.min(this.state.castleMaxHp, this.state.castleHp + 4);
    }

    // Upgraded High-Craft 3D Loot Drops:
    // Bosses (Waves 10, 20, 30) drop a Relic Chest + Skill Crystal (within 30-pick budget) + Gold.
    // Elites & Normal enemies drop Gold Coins (Skills & Relics come strictly from Level-Up & Boss Drops!)
    if (isBoss) {
      this.enemySystem.spawnLoot(ex, ez, 'relic', 'legendary', 0);
      if (this._remainingSkillPickBudget() > 0) {
        this.enemySystem.spawnLoot(ex + 1.5, ez - 0.6, 'crystal', 'epic', 0);
      }
      this.enemySystem.spawnLoot(ex - 1.5, ez - 0.5, 'gold', 'legendary', 150 + this.state.wave * 18);
      this.audio.play('loot_drop');
    } else if (isElite) {
      this.enemySystem.spawnLoot(ex, ez, 'gold', 'rare', 55 + this.state.wave * 9);
      this.audio.play('loot_drop');
    } else if (Math.random() < 0.16) {
      this.enemySystem.spawnLoot(ex, ez, 'gold', 'common', 16 + this.state.wave * 3);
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
    if (!this.modalPaused && !this.victory && !this.gameOver) {
      this._showNextRewardModal();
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
        this.state.catLevels.archer += 1;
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
    this.state.castleHp = Math.max(0, this.state.castleHp - amount);
    this.env.flashCastle();
    this.addCameraShake(amount > 50 ? 0.45 : 0.16);
    this.vfx.burst(0, 1.8, 11.4, 0xff5a38, 8, 5.2, 0.9, 1.5);
    this.audio.play('castle_hit');
    if (this.hooks.onCastleHit) this.hooks.onCastleHit(amount, this.state.castleHp / Math.max(1, this.state.castleMaxHp));

    const thornsLv = (this.state.castleServices.gateThorns || 0) + (this.state.skills.fortressAura || 0);
    if (attacker && thornsLv > 0) {
      const reflect = Math.round(14 * thornsLv + amount * 0.28);
      this._damageEnemy(attacker, reflect, { color: 0xffd15c });
    }

    if (this.state.castleHp <= 0) {
      this.gameOver = true;
      this.collapsing = true;
      this.collapseTimer = 0;
      this._collapseVfxTimer = 0;
      this.cancelTrapPlacement();
      this.env.startCollapse();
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
    this.enemySystem.magnetAllLoot();

    // STRICT PROGRESSION RULE: Level N+1 unlocks ONLY here when Wave 30 Final Boss is defeated!
    const unlockedNew = this.storage.markLevelCompleted(this.state.stageLevel);
    const levelCfg = getLevelConfig(this.state.stageLevel);
    this.audio.setBossMode(false, levelCfg.musicTheme);
    this.audio.play('victory');
    if (unlockedNew) {
      setTimeout(() => this.audio.play('ui_unlock'), 700);
    }

    this.vfx.spawnRing(0, 0.35, 11.4, 0xffd85c, 16, 0.8, 2.0);
    this.vfx.burst(0, 3.0, 11.4, 0xffe478, 36, 10, 1.4, 1.9);
    this.hooks.onHudUpdate(this);
    const hasNextLevel = this.state.stageLevel < TOTAL_LEVELS;
    const nextCfg = hasNextLevel ? getLevelConfig(this.state.stageLevel + 1) : null;
    const enteringNewSeason = !!(levelCfg.isSeasonFinale && nextCfg && nextCfg.seasonId !== levelCfg.seasonId);
    this.hooks.onVictory(this, {
      unlockedNew,
      hasNextLevel,
      enteringNewSeason,
      nextSeasonName: nextCfg ? nextCfg.seasonName : null,
      bossCategory: levelCfg.bossCategory,
      bossName: levelCfg.bossName,
    });
  }

  togglePause() {
    if (this.gameOver || this.victory) return this.paused;
    this.paused = !this.paused;
    return this.paused;
  }

  toggleSpeed() {
    this.speedMultiplier = this.speedMultiplier === 1 ? 2 : 1;
    return this.speedMultiplier;
  }

  toggleQuality() {
    this.quality = this.quality === 'high' ? 'medium' : 'high';
    this.storage.setQuality(this.quality);
    this.env.setQuality(this.quality);
    this.vfx.setQuality(this.quality);
    this.renderer.setPixelRatio(this.quality === 'high' ? Math.min(window.devicePixelRatio || 1, 2) : 1);
    return this.quality;
  }

  _tick() {
    this.timer.update();
    const rawDt = Math.min(0.05, this.timer.getDelta());

    this._fpsFrames++;
    this._fpsAccum += rawDt;
    if (this._fpsAccum >= 0.5) {
      this._fps = Math.round(this._fpsFrames / this._fpsAccum);
      this._fpsFrames = 0;
      this._fpsAccum = 0;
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

    const simActive = !this.paused && !this.modalPaused && !this.gameOver && !this.victory;
    const dt = simActive ? rawDt * this.speedMultiplier : 0;
    this._elapsed += simActive ? dt : rawDt * 0.35;

    this.env.update(simActive ? dt : rawDt, this._elapsed);

    if (simActive) {
      this.state.runElapsedSec += rawDt;

      // Fortress Aura Lv.3+ passive castle HP regeneration
      const auraLv = this.state.skills.fortressAura;
      if (auraLv >= 3 && this.state.castleHp < this.state.castleMaxHp) {
        const regen = auraLv >= 6 ? 30 : auraLv >= 5 ? 20 : auraLv === 4 ? 14 : 8;
        this.state.castleHp = Math.min(this.state.castleMaxHp, this.state.castleHp + regen * dt);
      }

      if (this.state.roarBuffTimer > 0) {
        this.state.roarBuffTimer = Math.max(0, this.state.roarBuffTimer - dt);
      }
      for (const k of Object.keys(this.state.abilityCooldowns)) {
        if (this.state.abilityCooldowns[k] > 0) {
          this.state.abilityCooldowns[k] = Math.max(0, this.state.abilityCooldowns[k] - dt);
        }
      }

      // 30-Wave Level Director
      if (this.state.waveState === 'intermission') {
        this.state.intermissionTimer -= dt;
        if (this.state.intermissionTimer <= 0) {
          this._beginNextWave();
        }
      } else if (this.state.waveState === 'spawning') {
        this.state.spawnTimer -= dt;
        if (this.state.spawnTimer <= 0 && this.state.waveQueue.length > 0) {
          const next = this.state.waveQueue.shift();
          this.enemySystem.spawn(next, this.state.hpScale, this.state.speedScale);
          this.state.spawnTimer = next.delay;
        }
        if (this.state.waveQueue.length === 0) {
          this.state.waveState = 'clearing';
        }
      } else if (this.state.waveState === 'clearing') {
        if (this.enemySystem.active.length === 0) {
          this.enemySystem.magnetAllLoot();
          const bonus = 32 + this.state.wave * 12;
          this.addGold(bonus);

          // Check Level Victory after Wave 30 Final Boss!
          if (this.state.wave >= WAVES_PER_LEVEL) {
            this._triggerVictory();
          } else {
            const nextWave = this.state.wave + 1;
            const levelCfg = getLevelConfig(this.state.stageLevel);
            // Milestone Wave 10 & 20 grant a bonus Skill Crystal drop (keeps 30-wave skill budget rewarding!)
            if ((this.state.wave === 10 || this.state.wave === 20) && this._remainingSkillPickBudget() > 0) {
              this.enemySystem.spawnLoot(0, 3.8, 'crystal', 'epic', 0);
            }
            const nextIsBoss = nextWave === WAVES_PER_LEVEL && levelCfg.bossCategory !== 'none';
            const nextBossKind = nextIsBoss && levelCfg.bossId ? levelCfg.bossId.replace(/^boss_/, '') : null;
            this.audio.setBossMode(false, levelCfg.musicTheme);
            this.state.waveState = 'intermission';
            this.state.intermissionTimer = nextIsBoss ? 7.0 : 3.4;
            this.hooks.onWaveBanner(
              nextIsBoss
                ? (levelCfg.bossCategory === 'major' ? 'SIAGA BOS UTAMA' : 'SIAGA BOS MENENGAH')
                : `GELOMBANG ${this.state.wave} SELESAI`,
              nextIsBoss
                ? `${levelCfg.bossName} Segera Tiba!`
                : `Hadiah +${bonus} Emas Kerajaan`,
              nextIsBoss,
              nextBossKind === 'ancient_treant' ? 'treant' : nextBossKind,
              nextIsBoss ? `Hadiah +${bonus} Emas. Rekrut kucing dan perkokoh benteng sekarang!` : '',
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
      });

      this.traps.update(dt, this._elapsed, this.spatialGrid, (e, dmg, opts) => this._damageEnemy(e, dmg, opts));

      this.combatSystem.update(
        dt,
        this._elapsed,
        this,
        (e, dmg, opts) => this._damageEnemy(e, dmg, opts),
        (dmg) => this._applyCastleDamage(dmg, null)
      );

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
        this.audio.play('defeat');
        this.hooks.onGameOver(this);
      }
    }

    // Locked top-down Pan + Zoom camera update (ZERO rotation possible!) + brief shake offset
    this._applyLockedCamera(rawDt);
    if (this.cameraShake > 0.005) {
      this.cameraShake = Math.max(0, this.cameraShake - rawDt * 2.6);
      const amp = this.cameraShake * 0.52;
      this.camera.position.x += (Math.random() - 0.5) * amp;
      this.camera.position.y += (Math.random() - 0.5) * amp * 0.4;
    }

    this.renderer.info.reset();
    if (this.quality === 'high') {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    window.removeEventListener('resize', this._onResize);
    this.canvas.removeEventListener('pointermove', this._onPointerMove);
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    this.canvas.removeEventListener('pointerup', this._onPointerUp);
    this.canvas.removeEventListener('pointercancel', this._onPointerUp);
    this.canvas.removeEventListener('wheel', this._onWheel);
    this.canvas.removeEventListener('contextmenu', this._onContextMenu);
    this.audio.dispose();
    if (this.menuScene) this.menuScene.dispose();
    this.env.dispose();
    this.renderer.dispose();
  }
}
