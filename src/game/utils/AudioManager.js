import * as THREE from 'three';
import {
  AMBIENT_TRACKS,
  AUDIO_CROSSFADE_DEFAULTS,
  MUSIC_TRACKS,
  SFX_REGISTRY,
  getSeasonTrackKeys,
  resolveMusicTrackForState,
} from '../config/audioRegistry.js';

// Stage 13 Production Audio Engine (Three.js r188 + Web Audio API + Verified CC0 Assets):
// - Single THREE.AudioListener attached to camera with master DynamicsCompressor limiter
// - 5 independent volume channels: Master, Music, SFX, Ambient, UI
// - Seamless 2-channel crossfading BGM state machine (Menu, Level Select, 5 Seasons, Elite, Seasonal Mid/Major Bosses, Victory, Defeat)
// - Seamless 2-channel Environmental Ambience loops (Forest birds, Snow alpine wind, Lava rumble+fire, Night crickets, Gothic fortress)
// - Automatic Music Ducking during boss warnings, boss impacts, level-ups & stingers
// - Priority voice-managed non-spatial pool (14 voices) + THREE.PositionalAudio pool (10 voices)
// - Multi-variation CC0 foley with anti-repeat selection + preserved Knight sword & Cannon blast SFX
// - Preload core + lazy-load per season with LRU music buffer cap (zero mobile RAM bloat!)

function rampGain(audioObj, target, seconds) {
  if (!audioObj || !audioObj.gain || !audioObj.context) return;
  const { currentTime } = audioObj.context;
  const g = audioObj.gain.gain;
  g.cancelScheduledValues(currentTime);
  g.setValueAtTime(Math.max(0.0001, g.value), currentTime);
  g.linearRampToValueAtTime(Math.max(0.0001, target), currentTime + Math.max(0.02, seconds));
}

function dbToLinear(db) {
  return Math.pow(10, db / 20);
}

const MAX_CACHED_MUSIC_BUFFERS = 6;

export class AudioManager {
  constructor(camera, initialSettings = null, scene = null) {
    this.listener = new THREE.AudioListener();
    if (camera) camera.add(this.listener);
    this.scene = scene || null;

    const s = initialSettings || {};
    this.settings = {
      masterVolume: typeof s.masterVolume === 'number' ? s.masterVolume : 0.8,
      musicVolume: typeof s.musicVolume === 'number' ? s.musicVolume : 0.55,
      sfxVolume: typeof s.sfxVolume === 'number' ? s.sfxVolume : 0.85,
      ambientVolume: typeof s.ambientVolume === 'number' ? s.ambientVolume : 0.48,
      uiVolume: typeof s.uiVolume === 'number' ? s.uiVolume : 0.72,
      musicEnabled: typeof s.musicEnabled === 'boolean' ? s.musicEnabled : true,
      sfxEnabled: typeof s.sfxEnabled === 'boolean' ? s.sfxEnabled : true,
    };

    this.muted = !this.settings.sfxEnabled;
    this.musicMuted = !this.settings.musicEnabled;
    this.unlocked = false;

    // Asset caches (decoded AudioBuffers)
    this.preservedBuffers = new Map();
    this.sfxBuffers = new Map(); // key -> AudioBuffer[]
    this.sfxPending = new Map(); // key -> Promise<AudioBuffer[]>
    this.musicBuffers = new Map(); // key -> { buffer, lastUsed }
    this.musicPending = new Map(); // key -> Promise<AudioBuffer | null>
    this.ambienceBuffers = new Map(); // key -> AudioBuffer
    this.ambiencePending = new Map(); // key -> Promise<AudioBuffer | null>

    this.lastPlayed = new Map();
    this.lastVariation = new Map(); // anti-repeat index per SFX key

    // Dual BGM crossfade channels + filter + duck gain
    this.bgmChannels = [new THREE.Audio(this.listener), new THREE.Audio(this.listener)];
    this._bgmFilters = [null, null];
    this._bgmDuckGains = [null, null];
    this._bgmFadeTimers = [null, null];
    this._bgmTrackStartedAt = 0;
    this._bgmActiveDur = 0;
    this._activeBgmIdx = 0;
    this._musicReqToken = 0;
    this._duckTimer = null;

    // Dual Ambience crossfade channels
    this.ambienceChannels = [new THREE.Audio(this.listener), new THREE.Audio(this.listener)];
    this._ambFadeTimers = [null, null];
    this._activeAmbIdx = 0;
    this._ambReqToken = 0;

    // Current Music & Game-State Machine
    this.currentGameState = 'MAIN_MENU';
    this.currentSeasonId = 1;
    this.currentMusicTheme = 'menu';
    this.currentAmbience = 'forest';
    this._intensity = 'normal'; // 'normal' | 'elite' | 'boss'

    // Voice-managed SFX pools (14 non-spatial + 10 spatial THREE.PositionalAudio)
    this.pool = [];
    for (let i = 0; i < 14; i++) {
      const a = new THREE.Audio(this.listener);
      a._priority = 0;
      a._startedAt = 0;
      this.pool.push(a);
    }
    this.spatialPool = [];
    this._posScratch = new THREE.Vector3();
    if (this.scene) {
      this._initSpatialPool(this.scene);
    }

    // Optional live spectrum analyser for Audio Showcase
    this.analyser = null;
    this._analyserData = null;

    this._applyMasterVolume();

    this._onVisibility = () => {
      const ctx = this.listener.context;
      if (!ctx) return;
      if (document.hidden) ctx.suspend().catch(() => {});
      else if (this.unlocked) ctx.resume().catch(() => {});
    };
    document.addEventListener('visibilitychange', this._onVisibility);
  }

  attachScene(scene) {
    if (!scene || this.scene === scene) return;
    this.scene = scene;
    this._initSpatialPool(scene);
  }

  _initSpatialPool(scene) {
    if (this.spatialPool.length > 0) {
      for (const s of this.spatialPool) {
        if (s.parent !== scene) {
          s.removeFromParent();
          scene.add(s);
        }
      }
      return;
    }
    for (let i = 0; i < 10; i++) {
      const p = new THREE.PositionalAudio(this.listener);
      p.setDistanceModel('linear');
      p.setRefDistance(14);
      p.setMaxDistance(64);
      p.setRolloffFactor(0.85);
      p._priority = 0;
      p._startedAt = 0;
      scene.add(p);
      this.spatialPool.push(p);
    }
  }

  get bgm() {
    return this.bgmChannels[this._activeBgmIdx];
  }

  get ambienceAudio() {
    return this.ambienceChannels[this._activeAmbIdx];
  }

  _applyMasterVolume() {
    this.listener.setMasterVolume(Math.max(0, Math.min(1, this.settings.masterVolume)));
  }

  _effectiveMusicVol(trackKey = this.currentMusicTheme) {
    if (!this.settings.musicEnabled) return 0;
    const def = MUSIC_TRACKS[trackKey];
    const trackScale = def?.volume ?? 0.88;
    return Math.max(0, Math.min(0.68, this.settings.musicVolume * 0.62 * trackScale));
  }

  _effectiveAmbienceVol(ambKey = this.currentAmbience) {
    if (!this.settings.musicEnabled) return 0;
    const def = AMBIENT_TRACKS[ambKey];
    const scale = def?.volume ?? 0.72;
    return Math.max(0, Math.min(0.32, this.settings.ambientVolume * 0.34 * scale));
  }

  unlock() {
    const ctx = this.listener.context;
    if (!ctx) return;
    if (!this.unlocked) {
      // Master limiter prevents clipping during intense waves, cannon barrages & boss roars
      try {
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -9;
        comp.knee.value = 16;
        comp.ratio.value = 6.5;
        comp.attack.value = 0.004;
        comp.release.value = 0.14;
        this.listener.setFilter(comp);
      } catch {
        // Fallback silently if environment lacks filter node support
      }

      // Live FFT analyser tapped off the master gain input for Audio Showcase visualization
      try {
        const an = ctx.createAnalyser();
        an.fftSize = 128;
        an.smoothingTimeConstant = 0.78;
        this.listener.gain.connect(an);
        this.analyser = an;
        this._analyserData = new Uint8Array(an.frequencyBinCount);
      } catch {
        this.analyser = null;
      }

      // Per-channel warm lowpass + ducking gain on BGM channels
      for (let i = 0; i < 2; i++) {
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = 18000; // Full fidelity for real orchestral recordings!
        const duck = ctx.createGain();
        duck.gain.value = 1.0;
        this.bgmChannels[i].setFilters([f, duck]);
        this._bgmFilters[i] = f;
        this._bgmDuckGains[i] = duck;
      }

      // Build preserved signature custom SFX (Knight broadsword & royal black-powder cannon + cinematics)
      this._buildPreservedSfxBuffers(ctx);
      this.unlocked = true;

      // Preload core CC0 SFX + Menu/Level Select/Victory/Defeat tracks asynchronously (zero UI blocking!)
      this._preloadCoreAssets();
    }

    if (ctx.state === 'suspended') {
      ctx.resume()
        .then(() => {
          this._startMusicIfAllowed();
          this._startAmbienceIfAllowed();
        })
        .catch(() => {});
    } else {
      this._startMusicIfAllowed();
      this._startAmbienceIfAllowed();
    }
  }

  _preloadCoreAssets() {
    const coreMusic = Object.values(MUSIC_TRACKS).filter((m) => m.preload).map((m) => m.key);
    for (const k of coreMusic) this._loadMusicBuffer(k);
    this._loadAmbienceBuffer(this.currentAmbience || 'forest');

    const coreCats = new Set(['ui', 'knight', 'archer', 'cannon', 'combat']);
    for (const [key, def] of Object.entries(SFX_REGISTRY)) {
      if (def.source === 'cc0' && def.paths && coreCats.has(def.category)) {
        this._loadSfxBuffers(key);
      }
    }
  }

  // Lazy-load seasonal soundtrack + seasonal bosses + seasonal ambience + mage/enemy/boss SFX
  ensureSeasonLoaded(seasonId = 1) {
    if (!this.unlocked) return;
    const keys = getSeasonTrackKeys(seasonId);
    for (const k of keys) this._loadMusicBuffer(k);

    const ambBySeason = { 1: 'forest', 2: 'blizzard', 3: 'volcano', 4: 'nightforest', 5: 'fortress' };
    this._loadAmbienceBuffer(ambBySeason[seasonId] || 'forest');

    for (const [key, def] of Object.entries(SFX_REGISTRY)) {
      if (def.source === 'cc0' && def.paths && !this.sfxBuffers.has(key)) {
        this._loadSfxBuffers(key);
      }
    }
  }

  async _fetchDecode(url) {
    const ctx = this.listener.context;
    if (!ctx) return null;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    const arr = await res.arrayBuffer();
    return await ctx.decodeAudioData(arr);
  }

  _loadMusicBuffer(themeKey) {
    const def = MUSIC_TRACKS[themeKey];
    if (!def) return Promise.resolve(null);
    if (this.musicBuffers.has(themeKey)) {
      const entry = this.musicBuffers.get(themeKey);
      entry.lastUsed = performance.now();
      return Promise.resolve(entry.buffer);
    }
    if (this.musicPending.has(themeKey)) return this.musicPending.get(themeKey);

    const p = this._fetchDecode(def.path)
      .then((buf) => {
        if (buf) {
          this.musicBuffers.set(themeKey, { buffer: buf, lastUsed: performance.now() });
          this._evictOldMusicBuffers();
        }
        this.musicPending.delete(themeKey);
        return buf;
      })
      .catch((err) => {
        console.warn(`[AudioManager] Gagal memuat musik ${themeKey}:`, err?.message || err);
        this.musicPending.delete(themeKey);
        return null;
      });
    this.musicPending.set(themeKey, p);
    return p;
  }

  _evictOldMusicBuffers() {
    if (this.musicBuffers.size <= MAX_CACHED_MUSIC_BUFFERS) return;
    const protectedKeys = new Set(['menu', this.currentMusicTheme]);
    const sorted = Array.from(this.musicBuffers.entries())
      .filter(([k]) => !protectedKeys.has(k))
      .sort((a, b) => a[1].lastUsed - b[1].lastUsed);
    while (this.musicBuffers.size > MAX_CACHED_MUSIC_BUFFERS && sorted.length > 0) {
      const [evictKey] = sorted.shift();
      this.musicBuffers.delete(evictKey);
    }
  }

  _loadAmbienceBuffer(ambKey) {
    const def = AMBIENT_TRACKS[ambKey];
    if (!def) return Promise.resolve(null);
    if (this.ambienceBuffers.has(ambKey)) return Promise.resolve(this.ambienceBuffers.get(ambKey));
    if (this.ambiencePending.has(ambKey)) return this.ambiencePending.get(ambKey);

    const p = this._fetchDecode(def.path)
      .then((buf) => {
        if (buf) this.ambienceBuffers.set(ambKey, buf);
        this.ambiencePending.delete(ambKey);
        return buf;
      })
      .catch((err) => {
        console.warn(`[AudioManager] Gagal memuat ambience ${ambKey}:`, err?.message || err);
        this.ambiencePending.delete(ambKey);
        return null;
      });
    this.ambiencePending.set(ambKey, p);
    return p;
  }

  _loadSfxBuffers(key) {
    const def = SFX_REGISTRY[key];
    if (!def || !def.paths || def.paths.length === 0) return Promise.resolve([]);
    if (this.sfxBuffers.has(key)) return Promise.resolve(this.sfxBuffers.get(key));
    if (this.sfxPending.has(key)) return this.sfxPending.get(key);

    const p = Promise.all(
      def.paths.map((url) => this._fetchDecode(url).catch(() => null))
    ).then((arr) => {
      const valid = arr.filter(Boolean);
      if (valid.length > 0) this.sfxBuffers.set(key, valid);
      this.sfxPending.delete(key);
      return valid;
    });
    this.sfxPending.set(key, p);
    return p;
  }

  applySettings(partial) {
    this.settings = { ...this.settings, ...partial };
    this.muted = !this.settings.sfxEnabled;
    this.musicMuted = !this.settings.musicEnabled;
    this._applyMasterVolume();

    if (!this.settings.sfxEnabled) {
      this.stopAllSfx();
    }

    if (!this.settings.musicEnabled) {
      for (const ch of this.bgmChannels) {
        if (ch.isPlaying) ch.pause();
      }
      for (const ch of this.ambienceChannels) {
        if (ch.isPlaying) ch.pause();
      }
    } else if (this.unlocked) {
      this._startMusicIfAllowed();
      this._startAmbienceIfAllowed();
      if (this.bgm.isPlaying) rampGain(this.bgm, this._effectiveMusicVol(), 0.22);
      if (this.ambienceAudio.isPlaying) rampGain(this.ambienceAudio, this._effectiveAmbienceVol(), 0.22);
    }
    return this.settings;
  }

  stopAllSfx() {
    for (const v of this.pool) {
      if (v.isPlaying) v.stop();
      v._priority = 0;
    }
    for (const v of this.spatialPool) {
      if (v.isPlaying) v.stop();
      v._priority = 0;
    }
  }

  stopMusic(fadeSec = 0.35) {
    this._musicReqToken++;
    for (let i = 0; i < 2; i++) {
      clearTimeout(this._bgmFadeTimers[i]);
      const ch = this.bgmChannels[i];
      if (ch.isPlaying) {
        rampGain(ch, 0.0001, fadeSec);
        this._bgmFadeTimers[i] = setTimeout(() => {
          if (ch.isPlaying) ch.stop();
        }, Math.round(fadeSec * 1000) + 40);
      }
    }
  }

  toggleMute() {
    this.applySettings({ sfxEnabled: !this.settings.sfxEnabled });
    return this.muted;
  }

  toggleMusic() {
    this.applySettings({ musicEnabled: !this.settings.musicEnabled });
    return this.musicMuted;
  }

  // Smooth Music Ducking (dips BGM briefly during big boss cues, slams, level-ups & stingers)
  duckMusic(db = -5, holdSec = 0.65, releaseSec = 0.55) {
    if (!this.unlocked || !this.settings.musicEnabled) return;
    const ctx = this.listener.context;
    const duckNode = this._bgmDuckGains[this._activeBgmIdx];
    if (!ctx || !duckNode) return;
    const target = Math.max(0.2, Math.min(1.0, dbToLinear(db)));
    const now = ctx.currentTime;
    duckNode.gain.cancelScheduledValues(now);
    duckNode.gain.setValueAtTime(duckNode.gain.value, now);
    duckNode.gain.linearRampToValueAtTime(target, now + 0.08);
    clearTimeout(this._duckTimer);
    this._duckTimer = setTimeout(() => {
      const t = ctx.currentTime;
      duckNode.gain.cancelScheduledValues(t);
      duckNode.gain.setValueAtTime(duckNode.gain.value, t);
      duckNode.gain.linearRampToValueAtTime(1.0, t + releaseSec);
    }, Math.round(holdSec * 1000));
  }

  // Unified Stage 13 State Machine Router
  setGameState(gameState, { seasonId = null, bossCategory = 'none', crossfadeSec = null } = {}) {
    if (seasonId !== null) this.currentSeasonId = seasonId;
    this.currentGameState = gameState;
    const targetTrack = resolveMusicTrackForState(gameState, this.currentSeasonId, bossCategory);
    const cf =
      crossfadeSec ??
      (gameState === 'MIDDLE_BOSS' || gameState === 'MAJOR_BOSS'
        ? AUDIO_CROSSFADE_DEFAULTS.gameToBoss
        : gameState === 'VICTORY' || gameState === 'DEFEAT'
          ? AUDIO_CROSSFADE_DEFAULTS.bossToVictory
          : gameState === 'GAMEPLAY'
            ? AUDIO_CROSSFADE_DEFAULTS.menuToGame
            : AUDIO_CROSSFADE_DEFAULTS.defaultSwitch);
    this.setMusicTheme(targetTrack, cf);
    if (gameState === 'GAMEPLAY' || gameState === 'MIDDLE_BOSS' || gameState === 'MAJOR_BOSS') {
      this.ensureSeasonLoaded(this.currentSeasonId);
    }
  }

  // Direct Theme Switcher (backward-compatible with existing GameEngine calls)
  setMusicTheme(themeKey, crossfadeSec = AUDIO_CROSSFADE_DEFAULTS.defaultSwitch) {
    const key = MUSIC_TRACKS[themeKey] ? themeKey : 'menu';
    if (this.currentMusicTheme === key && this.bgm.isPlaying) return;
    this.currentMusicTheme = key;
    if (!this.unlocked || !this.settings.musicEnabled) return;
    this._crossfadeToTheme(key, crossfadeSec);
  }

  setAmbience(ambienceKey, crossfadeSec = AUDIO_CROSSFADE_DEFAULTS.ambienceSwitch) {
    const key = AMBIENT_TRACKS[ambienceKey] ? ambienceKey : 'forest';
    if (this.currentAmbience === key && this.ambienceAudio.isPlaying) return;
    this.currentAmbience = key;
    if (!this.unlocked || !this.settings.musicEnabled) return;
    this._crossfadeToAmbience(key, crossfadeSec);
  }

  setIntensity(level = 'normal') {
    this._intensity = level;
    if (!this.unlocked) return;
    const ctx = this.listener.context;
    const f = this._bgmFilters[this._activeBgmIdx];
    if (f && ctx) {
      // Gentle warmth shift only (keeps real orchestral sparkle clean at >= 10kHz!)
      const hz = level === 'boss' ? 19500 : level === 'elite' ? 16500 : 14000;
      f.frequency.setTargetAtTime(hz, ctx.currentTime, 0.35);
    }
    if (this.bgm.isPlaying) {
      this.bgm.setPlaybackRate(level === 'boss' ? 1.02 : level === 'elite' ? 1.015 : 1.0);
    }
  }

  setBossPhase(phase = 2) {
    if (!this.unlocked) return;
    this.duckMusic(-4, 0.55, 0.45);
    const ctx = this.listener.context;
    const f = this._bgmFilters[this._activeBgmIdx];
    if (f && ctx) {
      f.frequency.setTargetAtTime(20000, ctx.currentTime, 0.25);
    }
    if (this.bgm.isPlaying) {
      this.bgm.setPlaybackRate(phase >= 3 ? 1.045 : 1.025);
    }
  }

  setBossMode(isBoss, fallbackLevelTheme = null, bossCategory = 'major') {
    if (isBoss) {
      this.setIntensity('boss');
      const stateName = bossCategory === 'middle' ? 'MIDDLE_BOSS' : 'MAJOR_BOSS';
      const target = resolveMusicTrackForState(stateName, this.currentSeasonId, bossCategory);
      this.currentGameState = stateName;
      this.setMusicTheme(target, AUDIO_CROSSFADE_DEFAULTS.gameToBoss);
    } else {
      this.setIntensity('normal');
      this.currentGameState = 'GAMEPLAY';
      if (fallbackLevelTheme) this.setMusicTheme(fallbackLevelTheme, AUDIO_CROSSFADE_DEFAULTS.defaultSwitch);
    }
  }

  setPausedFilter(isPaused) {
    if (!this.unlocked) return;
    const ctx = this.listener.context;
    const f = this._bgmFilters[this._activeBgmIdx];
    if (f && ctx) {
      f.frequency.setTargetAtTime(isPaused ? 1650 : 16500, ctx.currentTime, 0.2);
    }
  }

  _startMusicIfAllowed() {
    if (!this.unlocked || !this.settings.musicEnabled) return;
    if (!this.bgm.isPlaying) {
      this._crossfadeToTheme(this.currentMusicTheme, 0.55);
    }
  }

  _startAmbienceIfAllowed() {
    if (!this.unlocked || !this.settings.musicEnabled) return;
    if (!this.ambienceAudio.isPlaying) {
      this._crossfadeToAmbience(this.currentAmbience, 0.7);
    }
  }

  async _crossfadeToTheme(themeKey, fadeSec = 0.85) {
    const reqToken = ++this._musicReqToken;
    const ctx = this.listener.context;
    if (!ctx || ctx.state !== 'running') return;

    const buf = await this._loadMusicBuffer(themeKey);
    if (!buf || reqToken !== this._musicReqToken || !this.settings.musicEnabled) return;
    if (ctx.state !== 'running') return;

    const def = MUSIC_TRACKS[themeKey];
    const oldIdx = this._activeBgmIdx;
    const newIdx = 1 - oldIdx;
    const oldCh = this.bgmChannels[oldIdx];
    const newCh = this.bgmChannels[newIdx];

    clearTimeout(this._bgmFadeTimers[oldIdx]);
    clearTimeout(this._bgmFadeTimers[newIdx]);

    if (oldCh.isPlaying) {
      rampGain(oldCh, 0.0001, fadeSec);
      this._bgmFadeTimers[oldIdx] = setTimeout(() => {
        if (this._activeBgmIdx !== oldIdx && oldCh.isPlaying) oldCh.stop();
      }, Math.round(fadeSec * 1000) + 60);
    }

    if (newCh.isPlaying) newCh.stop();
    newCh.setBuffer(buf);
    newCh.setLoop(def?.loop !== false);
    newCh.setPlaybackRate(1.0);
    newCh.setVolume(0.0001);
    if (this._bgmDuckGains[newIdx]) this._bgmDuckGains[newIdx].gain.value = 1.0;
    if (this._bgmFilters[newIdx]) this._bgmFilters[newIdx].frequency.value = 16500;
    newCh.play();
    rampGain(newCh, this._effectiveMusicVol(themeKey), fadeSec);

    this._activeBgmIdx = newIdx;
    this._bgmTrackStartedAt = ctx.currentTime;
    this._bgmActiveDur = buf.duration;
  }

  async _crossfadeToAmbience(ambKey, fadeSec = 1.0) {
    const reqToken = ++this._ambReqToken;
    const ctx = this.listener.context;
    if (!ctx || ctx.state !== 'running') return;

    const buf = await this._loadAmbienceBuffer(ambKey);
    if (!buf || reqToken !== this._ambReqToken || !this.settings.musicEnabled) return;
    if (ctx.state !== 'running') return;

    const oldIdx = this._activeAmbIdx;
    const newIdx = 1 - oldIdx;
    const oldCh = this.ambienceChannels[oldIdx];
    const newCh = this.ambienceChannels[newIdx];

    clearTimeout(this._ambFadeTimers[oldIdx]);
    clearTimeout(this._ambFadeTimers[newIdx]);

    if (oldCh.isPlaying) {
      rampGain(oldCh, 0.0001, fadeSec);
      this._ambFadeTimers[oldIdx] = setTimeout(() => {
        if (this._activeAmbIdx !== oldIdx && oldCh.isPlaying) oldCh.stop();
      }, Math.round(fadeSec * 1000) + 60);
    }

    if (newCh.isPlaying) newCh.stop();
    newCh.setBuffer(buf);
    newCh.setLoop(true);
    newCh.setVolume(0.0001);
    newCh.play();
    rampGain(newCh, this._effectiveAmbienceVol(ambKey), fadeSec);
    this._activeAmbIdx = newIdx;
  }

  // Pick a variation index avoiding immediate repeat when >= 2 variations exist
  _pickVariation(key, buffers) {
    if (!buffers || buffers.length === 0) return null;
    if (buffers.length === 1) return buffers[0];
    const prev = this.lastVariation.has(key) ? this.lastVariation.get(key) : -1;
    let idx = Math.floor(Math.random() * buffers.length);
    if (idx === prev) idx = (idx + 1 + Math.floor(Math.random() * (buffers.length - 1))) % buffers.length;
    this.lastVariation.set(key, idx);
    return buffers[idx];
  }

  // Priority-based voice stealing (protects boss roars, sword clashes & cannon blasts!)
  _acquireVoice(pool, priority = 1) {
    for (let i = 0; i < pool.length; i++) {
      if (!pool[i].isPlaying) return pool[i];
    }
    // Find lowest-priority, oldest voice
    let victim = null;
    for (let i = 0; i < pool.length; i++) {
      const v = pool[i];
      if ((v._priority || 0) <= priority) {
        if (!victim || v._priority < victim._priority || (v._priority === victim._priority && v._startedAt < victim._startedAt)) {
          victim = v;
        }
      }
    }
    if (victim && victim.isPlaying) victim.stop();
    return victim;
  }

  play(type, opts = null) {
    if (!this.settings.sfxEnabled || !this.unlocked) return;
    const ctx = this.listener.context;
    if (!ctx || ctx.state !== 'running') return;

    const def = SFX_REGISTRY[type];
    if (!def) return;

    // Cooldown rate-limiting avoids harsh stacking during chaotic waves
    const now = performance.now();
    const minGap = opts?.force ? 20 : def.minGapMs || 85;
    if (now - (this.lastPlayed.get(type) || 0) < minGap) return;
    this.lastPlayed.set(type, now);

    // Resolve buffer (preserved custom OR decoded CC0 variations)
    let buf = null;
    if (def.source === 'preserved') {
      buf = this.preservedBuffers.get(type) || null;
    } else {
      const arr = this.sfxBuffers.get(type);
      if (arr && arr.length > 0) {
        buf = this._pickVariation(type, arr);
      } else {
        // Trigger lazy load for next play
        this._loadSfxBuffers(type);
        return;
      }
    }
    if (!buf) return;

    // Optional automatic BGM ducking for major audio events
    if (def.duckDb && def.duckDb < 0 && !opts?.noDuck) {
      this.duckMusic(def.duckDb, Math.min(1.2, buf.duration * 0.75), 0.55);
    }

    const useSpatial = Boolean(opts?.position && def.spatial && this.spatialPool.length > 0);
    const voice = this._acquireVoice(useSpatial ? this.spatialPool : this.pool, def.priority || 1);
    if (!voice) return;

    if (useSpatial) {
      voice.setRefDistance(def.refDistance || 14);
      voice.setMaxDistance(def.maxDistance || 62);
      voice.setRolloffFactor(0.85);
      voice.position.set(opts.position.x || 0, opts.position.y || 1.0, opts.position.z || 0);
      voice.updateMatrixWorld();
    }

    voice.setBuffer(buf);
    const [pMin, pMax] = def.pitchRange || [1.0, 1.0];
    const rate = pMin === pMax ? pMin : pMin + Math.random() * (pMax - pMin);
    voice.setPlaybackRate(rate);

    const busVol = def.bus === 'ui' ? this.settings.uiVolume : this.settings.sfxVolume;
    const varGain = opts?.volumeScale ?? (def.bus === 'ui' ? 1.0 : 0.94 + Math.random() * 0.12);
    voice.setVolume(Math.max(0, Math.min(1.0, def.volume * busVol * varGain)));
    voice._priority = def.priority || 1;
    voice._startedAt = now;
    voice.play();
  }

  // Convenience helper for 3D world-space combat SFX (cannons, explosions, boss roars, impacts)
  playAt(type, x, y, z, opts = null) {
    this._posScratch.set(x || 0, y || 1, z || 0);
    this.play(type, { ...(opts || {}), position: this._posScratch });
  }

  // Convenience helper to play enemy-archetype-specific death foley
  playEnemyDeath(enemy) {
    if (!enemy) return;
    if (enemy.isBoss) {
      this.play('boss_die');
      return;
    }
    const pos = { x: enemy.x, y: enemy.y + 0.8, z: enemy.z };
    if (enemy.isElite) {
      this.play('elite_die', { position: pos });
      return;
    }
    const t = String(enemy.type || '').toLowerCase();
    const arch = String(enemy.def?.archetype || '').toLowerCase();
    if (t.includes('goblin') || t.includes('imp') || t.includes('gremlin') || t.includes('sprite')) {
      this.play('goblin_die', { position: pos });
    } else if (t.includes('golem') || t.includes('brute') || t.includes('sentinel') || t.includes('yeti')) {
      this.play('golem_die', { position: pos });
    } else if (t.includes('slime') || t.includes('shroom') || t.includes('mushroom') || t.includes('spore')) {
      this.play('slime_die', { position: pos });
    } else if (enemy.flying || t.includes('bat') || t.includes('wyvern') || t.includes('drake') || t.includes('owl')) {
      this.play('flying_die', { position: pos });
    } else if ((enemy.armor || 0) >= 0.25 || t.includes('beetle') || t.includes('knight') || arch.includes('beetle')) {
      this.play('armored_die', { position: pos });
    } else {
      this.play('enemy_die', { position: pos });
    }
  }

  getSpectrum() {
    if (!this.analyser || !this._analyserData) return null;
    this.analyser.getByteFrequencyData(this._analyserData);
    return this._analyserData;
  }

  getDiagnostics() {
    const ctx = this.listener.context;
    const trackDef = MUSIC_TRACKS[this.currentMusicTheme];
    const activeNonSpatial = this.pool.reduce((n, v) => n + (v.isPlaying ? 1 : 0), 0);
    const activeSpatial = this.spatialPool.reduce((n, v) => n + (v.isPlaying ? 1 : 0), 0);
    const elapsed = this.bgm.isPlaying && ctx && this._bgmActiveDur > 0
      ? (ctx.currentTime - this._bgmTrackStartedAt) % this._bgmActiveDur
      : 0;
    return {
      contextState: ctx?.state || 'none',
      unlocked: this.unlocked,
      gameState: this.currentGameState,
      seasonId: this.currentSeasonId,
      musicKey: this.currentMusicTheme,
      musicTitle: trackDef?.title || this.currentMusicTheme,
      musicComposer: trackDef?.composer || '',
      musicPlaying: this.bgm.isPlaying,
      musicProgress: this._bgmActiveDur > 0 ? elapsed / this._bgmActiveDur : 0,
      musicElapsedSec: elapsed,
      musicDurationSec: this._bgmActiveDur,
      ambienceKey: this.currentAmbience,
      ambiencePlaying: this.ambienceAudio.isPlaying,
      activeVoices: activeNonSpatial + activeSpatial,
      activeNonSpatial,
      activeSpatial,
      cachedMusicCount: this.musicBuffers.size,
      loadedSfxKeys: this.sfxBuffers.size + this.preservedBuffers.size,
    };
  }

  // =========================================================================
  // PRESERVED SIGNATURE SFX BUFFERS (Evaluated & Intentionally Retained!)
  // Knight broadsword steel (sword_swing, sword_hit, slash) + Royal Cannon
  // (cannon, cannon_impact) + event stingers (boss_warning, wave_*, collapse, etc.)
  // =========================================================================
  _buildPreservedSfxBuffers(ctx) {
    const sr = ctx.sampleRate;
    const makeBuf = (durSec, fn, smooth = 0.45) => {
      const len = Math.max(1, Math.floor(sr * durSec));
      const buf = ctx.createBuffer(1, len, sr);
      const ch = buf.getChannelData(0);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const p = i / len;
        const raw = fn(t, p, i);
        lp += (raw - lp) * smooth;
        ch[i] = Math.max(-0.95, Math.min(0.95, lp));
      }
      return buf;
    };

    // Preserved Forged-Steel Broadsword Slash
    const slashDur = 0.23;
    const slashLen = Math.floor(sr * slashDur);
    const slashBuf = ctx.createBuffer(1, slashLen, sr);
    const sCh = slashBuf.getChannelData(0);
    let svLow = 0;
    let svBand = 0;
    for (let i = 0; i < slashLen; i++) {
      const t = i / sr;
      const p = i / slashLen;
      const cutoff = 2500 * Math.pow(1 - p, 1.55) + 420;
      const f = Math.min(0.85, 2 * Math.sin((Math.PI * cutoff) / sr));
      const noise = Math.random() * 2 - 1;
      svLow += f * svBand;
      const svHigh = noise - svLow - 0.36 * svBand;
      svBand += f * svHigh;
      const whoosh = svBand * Math.sin(Math.min(1, p * 1.45) * Math.PI) * Math.pow(1 - p, 0.9) * 0.55;
      const steelEnv = Math.min(1, t / 0.005) * Math.exp(-t * 17.5);
      const sh = 1 + Math.sin(2 * Math.PI * 28 * t) * 0.006;
      const steel =
        (Math.sin(2 * Math.PI * 1940 * sh * t) * 0.34 +
          Math.sin(2 * Math.PI * 2890 * sh * t) * 0.32 +
          Math.sin(2 * Math.PI * 4360 * t) * 0.22 +
          Math.sin(2 * Math.PI * 6120 * t) * 0.14) *
        steelEnv *
        0.52;
      const clinkT = Math.max(0, t - 0.014);
      const clink =
        t >= 0.014
          ? (Math.sin(2 * Math.PI * 3520 * clinkT) * 0.45 + Math.sin(2 * Math.PI * 5290 * clinkT) * 0.35) *
            Math.exp(-clinkT * 52) *
            0.38
          : 0;
      const cutBody = Math.sin(2 * Math.PI * (220 - 110 * p) * t) * Math.min(1, t / 0.008) * Math.exp(-t * 30) * 0.18;
      sCh[i] = Math.tanh((whoosh + steel + clink + cutBody) * 1.15) * 0.9;
    }
    this.preservedBuffers.set('slash', slashBuf);

    // Preserved Knight Sword Swing Whoosh
    this.preservedBuffers.set('sword_swing', makeBuf(0.16, (t, p) => {
      const air = (Math.random() * 2 - 1) * Math.sin(p * Math.PI) * Math.pow(1 - p, 0.75) * 0.56;
      const pitch = 780 * Math.pow(1 - p, 1.35) + 210;
      const bladeHum = Math.sin(2 * Math.PI * pitch * t) * Math.sin(p * Math.PI) * 0.22;
      return Math.tanh((air + bladeHum) * 1.15) * 0.78;
    }, 0.74));

    // Preserved Knight Sword Impact Clang
    this.preservedBuffers.set('sword_hit', makeBuf(0.19, (t) => {
      const thud = Math.sin(2 * Math.PI * (165 * Math.exp(-t * 14) + 52) * t) * Math.exp(-t * 19) * 0.65;
      const steelRing = (
        Math.sin(2 * Math.PI * 2180 * t) * 0.34 +
        Math.sin(2 * Math.PI * 3340 * t) * 0.24 +
        Math.sin(2 * Math.PI * 5120 * t) * 0.14
      ) * Math.exp(-t * 22) * 0.52;
      const crunch = (Math.random() * 2 - 1) * Math.exp(-t * 36) * 0.38;
      return Math.tanh((thud + steelRing + crunch) * 1.18) * 0.88;
    }, 0.82));

    // Preserved Heavy Royal Black-Powder Cannon Blast
    const cannonDur = 0.44;
    const cannonLen = Math.floor(sr * cannonDur);
    const cannonBuf = ctx.createBuffer(1, cannonLen, sr);
    const cCh = cannonBuf.getChannelData(0);
    let cLp = 0;
    for (let i = 0; i < cannonLen; i++) {
      const t = i / sr;
      const p = i / cannonLen;
      const crack = (Math.random() * 2 - 1) * Math.exp(-t * 44) * 0.82;
      const punchFreq = 148 * Math.exp(-t * 14) + 36;
      const punch = Math.sin(2 * Math.PI * punchFreq * t) * Math.min(1, t / 0.004) * Math.exp(-t * 6.8) * 0.92;
      const ironRing = (Math.sin(2 * Math.PI * 310 * t) * 0.24 + Math.sin(2 * Math.PI * 525 * t) * 0.14) * Math.exp(-t * 22);
      const tailNoise = (Math.random() * 2 - 1) * Math.exp(-t * 8.5) * 0.48;
      cLp += (tailNoise - cLp) * 0.16;
      cCh[i] = Math.tanh((crack + punch + ironRing + cLp * 1.45) * (1 - p * 0.2)) * 0.92;
    }
    this.preservedBuffers.set('cannon', cannonBuf);

    // Preserved Mortar Shell Detonation
    this.preservedBuffers.set('cannon_impact', makeBuf(0.46, (t, p) => {
      const thump = Math.sin(2 * Math.PI * (108 * Math.exp(-t * 11) + 32) * t) * Math.min(1, t / 0.005) * Math.exp(-t * 6.2) * 0.92;
      const blast = (Math.random() * 2 - 1) * Math.exp(-t * 9.5) * 0.72;
      const crackle = t > 0.04 ? (Math.random() < 0.03 ? (Math.random() * 2 - 1) * 0.45 : 0) * Math.pow(1 - p, 1.4) : 0;
      return Math.tanh((thump + blast + crackle) * 1.05) * 0.88;
    }, 0.34));

    // Preserved Combat & Event Stingers
    this.preservedBuffers.set('hit', makeBuf(0.06, (t, p) => Math.sin(2 * Math.PI * (175 - 80 * p) * t) * Math.pow(1 - p, 2.3) * 0.36, 0.45));
    this.preservedBuffers.set('ui_start', makeBuf(0.32, (t, p) => {
      const f = p < 0.33 ? 523.25 : p < 0.66 ? 659.25 : 783.99;
      return (Math.sin(2 * Math.PI * f * t) + Math.sin(2 * Math.PI * f * 1.5 * t) * 0.25) * Math.pow(1 - p, 1.4) * 0.32;
    }, 0.75));
    this.preservedBuffers.set('ui_unlock', makeBuf(0.45, (t, p) => {
      const f = p < 0.25 ? 587.33 : p < 0.5 ? 739.99 : p < 0.75 ? 880 : 1174.66;
      return (Math.sin(2 * Math.PI * f * t) + Math.sin(2 * Math.PI * f * 2 * t) * 0.2) * Math.pow(1 - p, 1.3) * 0.3;
    }, 0.78));
    this.preservedBuffers.set('transition_whoosh', makeBuf(0.56, (t, p) => {
      const env = Math.sin(p * Math.PI);
      const chord = Math.sin(2 * Math.PI * 392.0 * t) * 0.32 + Math.sin(2 * Math.PI * 587.33 * t) * 0.24 + Math.sin(2 * Math.PI * 783.99 * t) * 0.16;
      const air = (Math.random() * 2 - 1) * 0.14;
      return Math.tanh((chord + air) * env * 0.85) * 0.56;
    }, 0.35));
    this.preservedBuffers.set('upgrade', makeBuf(0.24, (t, p) => {
      const f = p < 0.38 ? 587.33 : 880.0;
      return (Math.sin(2 * Math.PI * f * t) + Math.sin(2 * Math.PI * f * 2 * t) * 0.2) * Math.pow(1 - p, 1.65) * 0.32;
    }, 0.72));
    this.preservedBuffers.set('levelup', makeBuf(0.42, (t, p) => {
      const f = p < 0.26 ? 587.33 : p < 0.54 ? 739.99 : 880.0;
      return (Math.sin(2 * Math.PI * f * t) + Math.sin(2 * Math.PI * f * 1.5 * t) * 0.28) * Math.pow(1 - p, 1.4) * Math.min(1, p * 15) * 0.3;
    }, 0.75));
    this.preservedBuffers.set('boss_warning', makeBuf(0.82, (t, p) => {
      const pulses = [[0.0, 130.81, 0.32], [0.38, 123.47, 0.42]];
      let sig = 0;
      for (const [st, hz, dur] of pulses) {
        if (t >= st && t <= st + dur) {
          const lt = t - st;
          const env = Math.min(1, lt / 0.04) * Math.pow(Math.max(0, 1 - lt / dur), 1.15);
          sig += (Math.sin(2 * Math.PI * hz * lt) * 0.56 + Math.sin(2 * Math.PI * hz * 2 * lt) * 0.28 + Math.sin(2 * Math.PI * hz * 3 * lt) * 0.14) * env;
        }
      }
      return Math.tanh(sig * 0.9) * 0.74 * (1 - p * 0.1);
    }, 0.44));
    this.preservedBuffers.set('boss', makeBuf(0.56, (t, p) => {
      const f = 146.8 - 18 * p;
      return (Math.sin(2 * Math.PI * f * t) * 0.6 + Math.sin(2 * Math.PI * f * 2 * t) * 0.28 + Math.sin(2 * Math.PI * f * 3 * t) * 0.14) * Math.sin(p * Math.PI) * 0.48;
    }, 0.42));
    this.preservedBuffers.set('wave_start', makeBuf(0.68, (t, p) => {
      const drum1 = Math.sin(2 * Math.PI * (88 * Math.exp(-t * 14) + 46) * t) * Math.exp(-t * 16) * 0.52;
      const dt2 = Math.max(0, t - 0.22);
      const drum2 = t >= 0.22 ? Math.sin(2 * Math.PI * (82 * Math.exp(-dt2 * 15) + 44) * dt2) * Math.exp(-dt2 * 18) * 0.38 : 0;
      const hornNotes = [[0.03, 293.66, 0.22], [0.24, 440.0, 0.42]];
      let horn = 0;
      for (const [st, hz, dur] of hornNotes) {
        if (t >= st && t <= st + dur) {
          const lt = t - st;
          const env = Math.min(1, lt / 0.035) * Math.pow(Math.max(0, 1 - lt / dur), 1.15);
          horn += (Math.sin(2 * Math.PI * hz * lt) * 0.56 + Math.sin(2 * Math.PI * hz * 2 * lt) * 0.26 + Math.sin(2 * Math.PI * hz * 3 * lt) * 0.1) * env;
        }
      }
      return Math.tanh((drum1 + drum2 + horn * 0.62) * (1 - p * 0.15)) * 0.68;
    }, 0.55));
    this.preservedBuffers.set('wave_elite', makeBuf(0.86, (t, p) => {
      let drums = 0;
      for (const dt0 of [0, 0.18, 0.36]) {
        if (t >= dt0) {
          const ld = t - dt0;
          drums += Math.sin(2 * Math.PI * (96 * Math.exp(-ld * 13) + 42) * ld) * Math.exp(-ld * 15) * 0.46;
        }
      }
      const notes = [[0.02, 220.0, 0.2], [0.21, 261.63, 0.2], [0.4, 329.63, 0.44]];
      let horn = 0;
      for (const [st, hz, dur] of notes) {
        if (t >= st && t <= st + dur) {
          const lt = t - st;
          const env = Math.min(1, lt / 0.03) * Math.pow(Math.max(0, 1 - lt / dur), 1.1);
          horn += (Math.sin(2 * Math.PI * hz * lt) * 0.54 + Math.sin(2 * Math.PI * hz * 2 * lt) * 0.28 + Math.sin(2 * Math.PI * hz * 3 * lt) * 0.12) * env;
        }
      }
      return Math.tanh((drums + horn * 0.68) * (1 - p * 0.12)) * 0.72;
    }, 0.52));
    this.preservedBuffers.set('wave_clear', makeBuf(0.64, (t, p) => {
      const notes = [[0.0, 587.33], [0.09, 739.99], [0.18, 880.0], [0.28, 1174.66]];
      let sig = 0;
      for (const [st, hz] of notes) {
        if (t >= st) {
          const lt = t - st;
          const env = Math.min(1, lt / 0.012) * Math.exp(-lt * 4.2);
          sig += (Math.sin(2 * Math.PI * hz * lt) * 0.55 + Math.sin(2 * Math.PI * hz * 2 * lt) * 0.2) * env;
        }
      }
      return Math.tanh(sig * 0.65) * 0.52 * (1 - p * 0.18);
    }, 0.78));
    this.preservedBuffers.set('collapse', makeBuf(2.15, (t, p) => {
      const masterEnv = Math.min(1, t / 0.08) * Math.pow(1 - p, 0.85);
      const rumble = Math.sin(2 * Math.PI * (52 - 18 * p + Math.sin(t * 14) * 6) * t) * 0.58 + (Math.random() * 2 - 1) * 0.42;
      let crash = 0;
      for (const ct of [0.14, 0.54, 1.02, 1.48]) {
        if (t >= ct) {
          const dtc = t - ct;
          crash += ((Math.random() * 2 - 1) * 0.7 + Math.sin(2 * Math.PI * 84 * dtc) * 0.5) * Math.exp(-dtc * 7.5);
        }
      }
      return Math.tanh((rumble * 0.7 + crash * 0.65) * masterEnv) * 0.85;
    }, 0.26));
    this.preservedBuffers.set('defeat', makeBuf(0.95, (t, p) => {
      const f = p < 0.35 ? 293.66 : p < 0.68 ? 261.63 : 220.0;
      const env = Math.min(1, t / 0.05) * Math.pow(1 - p, 1.25);
      return (Math.sin(2 * Math.PI * f * t) * 0.6 + Math.sin(2 * Math.PI * f * 2 * t) * 0.22) * env * 0.42;
    }, 0.45));
  }

  dispose() {
    document.removeEventListener('visibilitychange', this._onVisibility);
    clearTimeout(this._duckTimer);
    for (let i = 0; i < 2; i++) {
      clearTimeout(this._bgmFadeTimers[i]);
      clearTimeout(this._ambFadeTimers[i]);
      if (this.bgmChannels[i].isPlaying) this.bgmChannels[i].stop();
      this.bgmChannels[i].disconnect();
      if (this.ambienceChannels[i].isPlaying) this.ambienceChannels[i].stop();
      this.ambienceChannels[i].disconnect();
    }
    for (const v of this.pool) {
      if (v.isPlaying) v.stop();
      v.disconnect();
    }
    for (const v of this.spatialPool) {
      if (v.isPlaying) v.stop();
      v.disconnect();
      v.removeFromParent();
    }
    this.preservedBuffers.clear();
    this.sfxBuffers.clear();
    this.musicBuffers.clear();
    this.ambienceBuffers.clear();
  }
}
