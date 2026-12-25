import * as THREE from 'three';

// Structured Three.js Audio Engine (threejs-audio + Web Audio API):
// - One THREE.AudioListener attached to camera with master DynamicsCompressor limiter (zero clipping!)
// - Seamless crossfading BGM engine with 7 distinct structured themes:
//   Main Menu (F Major cozy celesta/harp/flute), Level 1 Whiskerwood (G Major Celtic),
//   Level 2 Frostpaw (D Minor icy glockenspiel/strings), Level 3 Emberfang (E Phrygian volcanic percussion/brass),
//   Level 4 Moonveil (A Dorian nocturnal harp/bells), Level 5 Shadowclaw (C Minor gothic harpsichord/timpani),
//   and Dedicated Boss Battle Theme!
// - Unique per-level Environmental Ambience channel (forest birds/stream, blizzard wind, volcano rumble, night crickets, hollow fortress wind)
// - 12-voice pooled SFX engine covering all UI + combat + victory/defeat cues with rate-limiting & pitch variation
// - Persistent Master / Music / SFX volume & toggle settings (strictly honors browser autoplay & mute state).

function fadeGain(sound, targetVolume, seconds) {
  if (!sound || !sound.gain || !sound.context) return;
  const { currentTime } = sound.context;
  sound.gain.gain.cancelScheduledValues(currentTime);
  sound.gain.gain.setValueAtTime(sound.gain.gain.value, currentTime);
  sound.gain.gain.linearRampToValueAtTime(Math.max(0.0001, targetVolume), currentTime + seconds);
}

const midiToHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

export class AudioManager {
  constructor(camera, initialSettings = null) {
    this.listener = new THREE.AudioListener();
    if (camera) camera.add(this.listener);

    const s = initialSettings || {};
    this.settings = {
      masterVolume: typeof s.masterVolume === 'number' ? s.masterVolume : 0.8,
      musicVolume: typeof s.musicVolume === 'number' ? s.musicVolume : 0.55,
      sfxVolume: typeof s.sfxVolume === 'number' ? s.sfxVolume : 0.85,
      musicEnabled: typeof s.musicEnabled === 'boolean' ? s.musicEnabled : true,
      sfxEnabled: typeof s.sfxEnabled === 'boolean' ? s.sfxEnabled : true,
    };

    this.muted = !this.settings.sfxEnabled;
    this.musicMuted = !this.settings.musicEnabled;
    this.unlocked = false;

    this.buffers = new Map();
    this.musicBuffers = new Map();
    this.ambienceBuffers = new Map();
    this.pool = [];
    this.lastPlayed = new Map();

    // Two BGM channels for smooth crossfading between Menu, Level themes, and Boss battles
    this.bgmChannels = [new THREE.Audio(this.listener), new THREE.Audio(this.listener)];
    this._activeBgmIdx = 0;
    this._bgmFilters = [null, null];
    this.currentMusicTheme = 'menu';
    this._intensity = 'normal'; // 'normal' | 'elite' | 'boss'

    // Dedicated subtle Environmental Ambience channel
    this.ambienceAudio = new THREE.Audio(this.listener);
    this.currentAmbience = 'forest';

    // Shared 12-voice pool for overlapping SFX (zero audio node churn)
    for (let i = 0; i < 12; i++) {
      this.pool.push(new THREE.Audio(this.listener));
    }

    this._applyMasterVolume();

    this._onVisibility = () => {
      const ctx = this.listener.context;
      if (!ctx) return;
      if (document.hidden) ctx.suspend().catch(() => {});
      else if (this.unlocked) ctx.resume().catch(() => {});
    };
    document.addEventListener('visibilitychange', this._onVisibility);
  }

  get bgm() {
    return this.bgmChannels[this._activeBgmIdx];
  }

  _applyMasterVolume() {
    this.listener.setMasterVolume(this.settings.masterVolume);
  }

  _effectiveMusicVol() {
    if (!this.settings.musicEnabled) return 0;
    return Math.max(0, Math.min(0.55, this.settings.musicVolume * 0.48));
  }

  _effectiveAmbienceVol() {
    if (!this.settings.musicEnabled) return 0;
    return Math.max(0, Math.min(0.24, this.settings.musicVolume * 0.22));
  }

  unlock() {
    const ctx = this.listener.context;
    if (!ctx) return;
    if (!this.unlocked) {
      // Soft dynamics limiter on listener output prevents clipping during intense waves
      try {
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -10;
        comp.knee.value = 18;
        comp.ratio.value = 6;
        comp.attack.value = 0.005;
        comp.release.value = 0.14;
        this.listener.setFilter(comp);
      } catch {
        // Ignore if listener filter API unavailable
      }
      for (let i = 0; i < 2; i++) {
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = 4200;
        this.bgmChannels[i].setFilter(f);
        this._bgmFilters[i] = f;
      }
      this._buildSfxBuffers(ctx);
      this.unlocked = true;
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

  applySettings(partial) {
    this.settings = { ...this.settings, ...partial };
    this.muted = !this.settings.sfxEnabled;
    this.musicMuted = !this.settings.musicEnabled;
    this._applyMasterVolume();

    if (!this.settings.sfxEnabled) {
      for (const v of this.pool) {
        if (v.isPlaying) v.stop();
      }
    }

    if (!this.settings.musicEnabled) {
      for (const ch of this.bgmChannels) {
        if (ch.isPlaying) ch.pause();
      }
      if (this.ambienceAudio.isPlaying) this.ambienceAudio.pause();
    } else if (this.unlocked) {
      this._startMusicIfAllowed();
      this._startAmbienceIfAllowed();
      if (this.bgm.isPlaying) fadeGain(this.bgm, this._effectiveMusicVol(), 0.25);
      if (this.ambienceAudio.isPlaying) fadeGain(this.ambienceAudio, this._effectiveAmbienceVol(), 0.25);
    }
    return this.settings;
  }

  toggleMute() {
    this.applySettings({ sfxEnabled: !this.settings.sfxEnabled });
    return this.muted;
  }

  toggleMusic() {
    this.applySettings({ musicEnabled: !this.settings.musicEnabled });
    return this.musicMuted;
  }

  setMusicTheme(themeKey) {
    const key = themeKey || 'menu';
    if (this.currentMusicTheme === key && this.bgm.isPlaying) return;
    this.currentMusicTheme = key;
    if (!this.unlocked || !this.settings.musicEnabled) return;
    this._crossfadeToTheme(key);
  }

  setAmbience(ambienceKey) {
    const key = ambienceKey || 'forest';
    if (this.currentAmbience === key && this.ambienceAudio.isPlaying) return;
    this.currentAmbience = key;
    if (!this.unlocked || !this.settings.musicEnabled) return;
    this._switchAmbience(key);
  }

  setIntensity(level = 'normal') {
    this._intensity = level;
    if (!this.unlocked) return;
    const ctx = this.listener.context;
    const f = this._bgmFilters[this._activeBgmIdx];
    if (f) {
      const hz = level === 'boss' ? 5800 : level === 'elite' ? 4900 : 4000;
      f.frequency.setTargetAtTime(hz, ctx.currentTime, 0.35);
    }
    if (this.bgm.isPlaying) {
      this.bgm.setPlaybackRate(level === 'boss' ? 1.03 : level === 'elite' ? 1.02 : 1.0);
    }
  }

  setBossMode(isBoss, fallbackLevelTheme = null, bossCategory = 'major') {
    if (isBoss) {
      this.setIntensity('boss');
      this.setMusicTheme(bossCategory === 'middle' ? 'middle_boss' : 'major_boss');
    } else {
      this.setIntensity('normal');
      if (fallbackLevelTheme) this.setMusicTheme(fallbackLevelTheme);
    }
  }

  _startMusicIfAllowed() {
    if (!this.unlocked || !this.settings.musicEnabled) return;
    if (!this.bgm.isPlaying) {
      this._crossfadeToTheme(this.currentMusicTheme);
    }
  }

  _startAmbienceIfAllowed() {
    if (!this.unlocked || !this.settings.musicEnabled) return;
    if (!this.ambienceAudio.isPlaying) {
      this._switchAmbience(this.currentAmbience);
    }
  }

  _getMusicBuffer(themeKey) {
    if (this.musicBuffers.has(themeKey)) return this.musicBuffers.get(themeKey);
    const buf = this._composeThemeBuffer(this.listener.context, themeKey);
    this.musicBuffers.set(themeKey, buf);
    return buf;
  }

  _crossfadeToTheme(themeKey) {
    const ctx = this.listener.context;
    if (!ctx || ctx.state !== 'running') return;
    const buf = this._getMusicBuffer(themeKey);

    const oldIdx = this._activeBgmIdx;
    const newIdx = 1 - oldIdx;
    const oldCh = this.bgmChannels[oldIdx];
    const newCh = this.bgmChannels[newIdx];

    if (oldCh.isPlaying) {
      fadeGain(oldCh, 0.0001, 0.75);
      setTimeout(() => {
        if (this._activeBgmIdx !== oldIdx && oldCh.isPlaying) oldCh.stop();
      }, 800);
    }

    if (newCh.isPlaying) newCh.stop();
    newCh.setBuffer(buf);
    newCh.setLoop(true);
    newCh.setPlaybackRate(1.0);
    newCh.setVolume(0.001);
    newCh.play();
    fadeGain(newCh, this._effectiveMusicVol(), 0.85);
    this._activeBgmIdx = newIdx;
  }

  _switchAmbience(ambienceKey) {
    const ctx = this.listener.context;
    if (!ctx || ctx.state !== 'running') return;
    let buf = this.ambienceBuffers.get(ambienceKey);
    if (!buf) {
      buf = this._buildAmbienceBuffer(ctx, ambienceKey);
      this.ambienceBuffers.set(ambienceKey, buf);
    }
    if (this.ambienceAudio.isPlaying) this.ambienceAudio.stop();
    this.ambienceAudio.setBuffer(buf);
    this.ambienceAudio.setLoop(true);
    this.ambienceAudio.setVolume(0.001);
    this.ambienceAudio.play();
    fadeGain(this.ambienceAudio, this._effectiveAmbienceVol(), 0.9);
  }

  // =========================================================================
  // STRUCTURED PROCEDURAL MUSIC COMPOSER (7 DISTINCT THEMES)
  // =========================================================================
  _composeThemeBuffer(ctx, themeKey) {
    const sr = ctx.sampleRate;
    const themeSpecs = {
      menu: {
        bpm: 112,
        leadInst: 'celesta',
        chords: [
          { root: 41, arp: [53, 57, 60, 65, 60, 57, 60, 65] }, // F
          { root: 48, arp: [48, 55, 60, 64, 60, 55, 60, 64] }, // C
          { root: 38, arp: [50, 53, 57, 62, 57, 53, 57, 62] }, // Dm
          { root: 46, arp: [46, 53, 58, 62, 58, 53, 58, 62] }, // Bb
          { root: 41, arp: [53, 57, 60, 65, 60, 57, 60, 65] }, // F
          { root: 48, arp: [48, 55, 60, 64, 60, 55, 60, 64] }, // C
          { root: 46, arp: [46, 53, 58, 62, 58, 53, 58, 62] }, // Bb
          { root: 48, arp: [48, 55, 60, 64, 67, 64, 60, 55] }, // C
        ],
        melody: [
          [0, 69, 1], [1, 72, 0.5], [1.5, 74, 1], [2.5, 72, 0.5], [3, 69, 1],
          [4, 72, 1.5], [5.5, 70, 0.5], [6, 67, 1.8],
          [8, 69, 1], [9, 70, 0.5], [9.5, 74, 1], [10.5, 72, 0.5], [11, 69, 1],
          [12, 70, 1.5], [13.5, 69, 0.5], [14, 65, 1.8],
          [16, 72, 1], [17, 74, 0.5], [17.5, 77, 1], [18.5, 76, 0.5], [19, 72, 1],
          [20, 74, 1], [21, 72, 0.5], [21.5, 69, 1.5], [23, 67, 0.8],
          [24, 70, 1], [25, 72, 0.5], [25.5, 74, 1], [26.5, 72, 0.5], [27, 69, 1],
          [28, 72, 2.2], [30.5, 67, 1.2],
        ],
        drumStyle: 'soft',
      },
      whiskerwood: {
        bpm: 120,
        leadInst: 'flute',
        chords: [
          { root: 43, arp: [55, 59, 62, 67, 62, 59, 62, 67] }, // G
          { root: 50, arp: [50, 57, 62, 66, 62, 57, 62, 66] }, // D
          { root: 40, arp: [52, 55, 59, 64, 59, 55, 59, 64] }, // Em
          { root: 48, arp: [48, 55, 60, 64, 60, 55, 60, 64] }, // C
          { root: 43, arp: [55, 59, 62, 67, 62, 59, 62, 67] }, // G
          { root: 50, arp: [50, 57, 62, 66, 62, 57, 62, 66] }, // D
          { root: 48, arp: [48, 55, 60, 64, 60, 55, 60, 64] }, // C
          { root: 50, arp: [50, 57, 62, 66, 69, 66, 62, 57] }, // D
        ],
        melody: [
          [0, 74, 1], [1, 76, 0.5], [1.5, 79, 1], [2.5, 78, 0.5], [3, 74, 1],
          [4, 76, 1.5], [5.5, 74, 0.5], [6, 71, 1.8],
          [8, 71, 1], [9, 74, 0.5], [9.5, 76, 1], [10.5, 79, 0.5], [11, 76, 1],
          [12, 74, 1.5], [13.5, 72, 0.5], [14, 71, 1.8],
          [16, 74, 0.75], [16.75, 76, 0.75], [17.5, 79, 1], [18.5, 81, 0.5], [19, 79, 1],
          [20, 78, 1], [21, 76, 0.5], [21.5, 74, 1.5], [23, 71, 0.8],
          [24, 72, 1], [25, 74, 0.5], [25.5, 76, 1], [26.5, 74, 0.5], [27, 72, 1],
          [28, 74, 2.2], [30.5, 71, 1.2],
        ],
        drumStyle: 'folk',
      },
      frostpaw: {
        bpm: 106,
        leadInst: 'celesta',
        chords: [
          { root: 38, arp: [50, 57, 62, 65, 69, 65, 62, 57] }, // Dm
          { root: 46, arp: [46, 53, 58, 62, 65, 62, 58, 53] }, // Bb
          { root: 48, arp: [48, 55, 60, 64, 67, 64, 60, 55] }, // C
          { root: 45, arp: [45, 52, 57, 61, 64, 61, 57, 52] }, // A
          { root: 38, arp: [50, 57, 62, 65, 69, 65, 62, 57] }, // Dm
          { root: 43, arp: [43, 50, 55, 58, 62, 58, 55, 50] }, // Gm
          { root: 46, arp: [46, 53, 58, 62, 65, 62, 58, 53] }, // Bb
          { root: 45, arp: [45, 52, 57, 64, 61, 57, 52, 49] }, // A7
        ],
        melody: [
          [0, 74, 1.5], [1.5, 77, 0.5], [2, 81, 1.5], [3.5, 79, 0.5],
          [4, 77, 1.5], [5.5, 74, 0.5], [6, 70, 1.8],
          [8, 72, 1.5], [9.5, 76, 0.5], [10, 79, 1.5], [11.5, 76, 0.5],
          [12, 73, 1.5], [13.5, 76, 0.5], [14, 69, 1.8],
          [16, 74, 1], [17, 77, 1], [18, 81, 1], [19, 82, 1],
          [20, 79, 1.5], [21.5, 77, 0.5], [22, 74, 1.8],
          [24, 70, 1], [25, 74, 1], [26, 77, 1], [27, 74, 1],
          [28, 73, 2.2], [30.5, 76, 1.2],
        ],
        drumStyle: 'soft',
      },
      emberfang: {
        bpm: 132,
        leadInst: 'brass',
        chords: [
          { root: 40, arp: [52, 52, 59, 52, 53, 52, 59, 55] }, // E Phrygian
          { root: 41, arp: [53, 53, 60, 53, 57, 53, 60, 57] }, // F
          { root: 40, arp: [52, 52, 59, 52, 55, 52, 59, 53] }, // E
          { root: 38, arp: [50, 50, 57, 50, 53, 50, 57, 55] }, // Dm
          { root: 40, arp: [52, 52, 59, 52, 53, 52, 59, 55] }, // E
          { root: 43, arp: [55, 55, 62, 55, 59, 55, 62, 59] }, // G
          { root: 41, arp: [53, 53, 60, 53, 57, 53, 60, 57] }, // F
          { root: 40, arp: [52, 56, 59, 64, 59, 56, 53, 52] }, // E major cadence
        ],
        melody: [
          [0, 64, 1], [1, 65, 0.5], [1.5, 67, 1], [2.5, 65, 0.5], [3, 64, 1],
          [4, 65, 1.5], [5.5, 69, 0.5], [6, 67, 1.5],
          [8, 64, 1], [9, 67, 0.5], [9.5, 71, 1], [10.5, 69, 0.5], [11, 67, 1],
          [12, 65, 1.5], [13.5, 64, 0.5], [14, 62, 1.5],
          [16, 64, 0.75], [16.75, 67, 0.75], [17.5, 71, 1], [18.5, 72, 0.5], [19, 71, 1],
          [20, 67, 1.5], [21.5, 69, 0.5], [22, 71, 1.5],
          [24, 69, 1], [25, 67, 0.5], [25.5, 65, 1], [26.5, 64, 0.5], [27, 65, 1],
          [28, 64, 2.5], [30.5, 68, 1.2],
        ],
        drumStyle: 'war',
      },
      moonveil: {
        bpm: 102,
        leadInst: 'flute',
        chords: [
          { root: 45, arp: [57, 60, 64, 69, 64, 60, 66, 64] }, // Am6 Dorian
          { root: 50, arp: [50, 57, 62, 66, 62, 57, 62, 66] }, // D
          { root: 48, arp: [48, 55, 60, 64, 60, 55, 60, 64] }, // C
          { root: 43, arp: [43, 50, 55, 59, 55, 50, 55, 59] }, // G
          { root: 45, arp: [57, 60, 64, 69, 64, 60, 66, 64] }, // Am
          { root: 41, arp: [53, 57, 60, 64, 60, 57, 60, 64] }, // Fmaj7
          { root: 50, arp: [50, 57, 62, 66, 69, 66, 62, 57] }, // D
          { root: 40, arp: [52, 55, 59, 64, 59, 55, 59, 62] }, // Em7
        ],
        melody: [
          [0, 76, 1.5], [1.5, 74, 0.5], [2, 72, 1.5], [3.5, 74, 0.5],
          [4, 78, 1.8], [6, 74, 1.8],
          [8, 76, 1.5], [9.5, 79, 0.5], [10, 76, 1.5], [11.5, 74, 0.5],
          [12, 71, 2.0], [14, 74, 1.8],
          [16, 76, 1], [17, 79, 1], [18, 81, 1.5], [19.5, 79, 0.5],
          [20, 76, 1.5], [21.5, 72, 0.5], [22, 69, 1.8],
          [24, 74, 1.5], [25.5, 78, 0.5], [26, 81, 1.5], [27.5, 78, 0.5],
          [28, 76, 2.4], [30.5, 74, 1.2],
        ],
        drumStyle: 'soft',
      },
      shadowclaw: {
        bpm: 126,
        leadInst: 'brass',
        chords: [
          { root: 36, arp: [48, 55, 60, 63, 67, 63, 60, 55] }, // Cm
          { root: 44, arp: [44, 51, 56, 60, 63, 60, 56, 51] }, // Ab
          { root: 41, arp: [53, 56, 60, 65, 60, 56, 60, 65] }, // Fm
          { root: 43, arp: [43, 50, 55, 59, 62, 59, 55, 50] }, // G
          { root: 36, arp: [48, 55, 60, 63, 67, 63, 60, 55] }, // Cm
          { root: 46, arp: [46, 53, 58, 62, 65, 62, 58, 53] }, // Bb
          { root: 44, arp: [44, 51, 56, 60, 63, 60, 56, 51] }, // Ab
          { root: 43, arp: [43, 50, 55, 59, 65, 62, 59, 55] }, // G7
        ],
        melody: [
          [0, 72, 1], [1, 75, 0.5], [1.5, 74, 1], [2.5, 72, 0.5], [3, 67, 1],
          [4, 68, 1.5], [5.5, 72, 0.5], [6, 75, 1.5],
          [8, 77, 1], [9, 75, 0.5], [9.5, 72, 1], [10.5, 74, 0.5], [11, 72, 1],
          [12, 71, 2.0], [14, 67, 1.5],
          [16, 72, 0.75], [16.75, 75, 0.75], [17.5, 79, 1], [18.5, 77, 0.5], [19, 75, 1],
          [20, 74, 1.5], [21.5, 70, 0.5], [22, 74, 1.5],
          [24, 72, 1], [25, 68, 0.5], [25.5, 72, 1], [26.5, 75, 0.5], [27, 74, 1],
          [28, 71, 2.2], [30.5, 74, 1.2],
        ],
        drumStyle: 'war',
      },
      middle_boss: {
        bpm: 134,
        leadInst: 'flute',
        chords: [
          { root: 40, arp: [52, 55, 59, 64, 59, 55, 59, 62] }, // Em urgent duel
          { root: 48, arp: [48, 55, 60, 64, 60, 55, 60, 64] }, // C
          { root: 45, arp: [45, 52, 57, 60, 57, 52, 57, 60] }, // Am
          { root: 47, arp: [47, 54, 59, 63, 59, 54, 59, 63] }, // B7
          { root: 40, arp: [52, 55, 59, 64, 59, 55, 59, 62] }, // Em
          { root: 43, arp: [43, 50, 55, 59, 55, 50, 55, 59] }, // G
          { root: 45, arp: [45, 52, 57, 60, 64, 60, 57, 52] }, // Am
          { root: 47, arp: [47, 51, 54, 59, 63, 59, 54, 51] }, // B7
        ],
        melody: [
          [0, 71, 0.75], [0.75, 74, 0.75], [1.5, 76, 1], [2.5, 74, 0.5], [3, 71, 1],
          [4, 72, 1], [5, 76, 0.5], [5.5, 79, 1.5],
          [8, 76, 0.75], [8.75, 74, 0.75], [9.5, 72, 1], [10.5, 71, 0.5], [11, 69, 1],
          [12, 71, 2.0], [14, 66, 1.5],
          [16, 76, 0.75], [16.75, 79, 0.75], [17.5, 83, 1], [18.5, 81, 0.5], [19, 79, 1],
          [20, 78, 1], [21, 76, 0.5], [21.5, 74, 1.5],
          [24, 72, 1], [25, 76, 0.5], [25.5, 74, 1], [26.5, 72, 0.5], [27, 71, 1],
          [28, 75, 2.2], [30.5, 71, 1.2],
        ],
        drumStyle: 'folk',
      },
      major_boss: {
        bpm: 146,
        leadInst: 'brass',
        chords: [
          { root: 38, arp: [50, 50, 57, 50, 58, 50, 57, 53] }, // Dm tension
          { root: 38, arp: [50, 50, 57, 50, 61, 50, 57, 53] }, // Dm/C#
          { root: 46, arp: [46, 46, 53, 46, 58, 46, 53, 50] }, // Bb
          { root: 45, arp: [45, 45, 52, 45, 57, 45, 55, 52] }, // A
          { root: 38, arp: [50, 50, 57, 50, 58, 50, 57, 53] }, // Dm
          { root: 43, arp: [43, 43, 50, 43, 55, 43, 53, 50] }, // Gm
          { root: 46, arp: [46, 50, 53, 58, 53, 50, 46, 50] }, // Bb
          { root: 45, arp: [45, 49, 52, 57, 61, 57, 52, 49] }, // A7
        ],
        melody: [
          [0, 62, 0.75], [0.75, 65, 0.75], [1.5, 69, 1], [2.5, 70, 0.5], [3, 69, 1],
          [4, 65, 1], [5, 64, 0.5], [5.5, 62, 1.5], [7, 61, 0.8],
          [8, 70, 1], [9, 69, 0.5], [9.5, 65, 1], [10.5, 67, 0.5], [11, 69, 1],
          [12, 69, 2.0], [14, 64, 1.5],
          [16, 74, 0.75], [16.75, 72, 0.75], [17.5, 70, 1], [18.5, 69, 0.5], [19, 65, 1],
          [20, 67, 1], [21, 70, 0.5], [21.5, 74, 1.5],
          [24, 70, 0.75], [24.75, 69, 0.75], [25.5, 65, 1], [26.5, 64, 0.5], [27, 62, 1],
          [28, 69, 2.2], [30.5, 61, 1.2],
        ],
        drumStyle: 'war',
      },
      boss: {
        bpm: 146,
        leadInst: 'brass',
        chords: [
          { root: 38, arp: [50, 50, 57, 50, 58, 50, 57, 53] },
          { root: 38, arp: [50, 50, 57, 50, 61, 50, 57, 53] },
          { root: 46, arp: [46, 46, 53, 46, 58, 46, 53, 50] },
          { root: 45, arp: [45, 45, 52, 45, 57, 45, 55, 52] },
          { root: 38, arp: [50, 50, 57, 50, 58, 50, 57, 53] },
          { root: 43, arp: [43, 43, 50, 43, 55, 43, 53, 50] },
          { root: 46, arp: [46, 50, 53, 58, 53, 50, 46, 50] },
          { root: 45, arp: [45, 49, 52, 57, 61, 57, 52, 49] },
        ],
        melody: [
          [0, 62, 0.75], [0.75, 65, 0.75], [1.5, 69, 1], [2.5, 70, 0.5], [3, 69, 1],
          [4, 65, 1], [5, 64, 0.5], [5.5, 62, 1.5], [7, 61, 0.8],
          [8, 70, 1], [9, 69, 0.5], [9.5, 65, 1], [10.5, 67, 0.5], [11, 69, 1],
          [12, 69, 2.0], [14, 64, 1.5],
          [16, 74, 0.75], [16.75, 72, 0.75], [17.5, 70, 1], [18.5, 69, 0.5], [19, 65, 1],
          [20, 67, 1], [21, 70, 0.5], [21.5, 74, 1.5],
          [24, 70, 0.75], [24.75, 69, 0.75], [25.5, 65, 1], [26.5, 64, 0.5], [27, 62, 1],
          [28, 69, 2.2], [30.5, 61, 1.2],
        ],
        drumStyle: 'war',
      },
    };

    const spec = themeSpecs[themeKey] || themeSpecs.whiskerwood;
    const beat = 60 / spec.bpm;
    const totalBeats = 32;
    const totalLen = Math.floor(sr * totalBeats * beat);

    const buf = ctx.createBuffer(2, totalLen, sr);
    const left = buf.getChannelData(0);
    const right = buf.getChannelData(1);

    const addPluck = (startBeat, midi, durBeats, amp, pan = 0, bright = 0.496) => {
      const freq = midiToHz(midi);
      const delayLen = Math.max(8, Math.round(sr / freq));
      const ring = new Float32Array(delayLen);
      let prev = 0;
      for (let i = 0; i < delayLen; i++) {
        const n = Math.random() * 2 - 1;
        prev = prev * 0.52 + n * 0.48;
        ring[i] = prev;
      }
      const startSample = Math.floor(startBeat * beat * sr);
      const count = Math.floor(durBeats * beat * sr);
      const panL = Math.cos(((pan + 1) * Math.PI) / 4);
      const panR = Math.sin(((pan + 1) * Math.PI) / 4);
      let idx = 0;
      for (let i = 0; i < count; i++) {
        const nextIdx = (idx + 1) % delayLen;
        const sample = (ring[idx] + ring[nextIdx]) * bright;
        ring[idx] = sample;
        idx = nextIdx;
        const env = i < 42 ? i / 42 : 1 - (i / count) * 0.25;
        const out = sample * amp * env;
        const dst = (startSample + i) % totalLen;
        left[dst] += out * panL;
        right[dst] += out * panR;
      }
    };

    const addLead = (startBeat, midi, durBeats, amp, inst = 'flute') => {
      const freq = midiToHz(midi);
      const startSample = Math.floor(startBeat * beat * sr);
      const count = Math.floor(durBeats * beat * sr);
      const panL = Math.cos((1.14 * Math.PI) / 4);
      const panR = Math.sin((1.14 * Math.PI) / 4);
      let phase = 0;
      for (let i = 0; i < count; i++) {
        const t = i / sr;
        const p = i / count;
        let out = 0;
        if (inst === 'celesta') {
          const env = Math.min(1, t / 0.008) * Math.exp(-t * 3.6);
          const w = 2 * Math.PI * freq * t;
          out = (Math.sin(w) * 0.72 + Math.sin(w * 2) * 0.2 + Math.sin(w * 3.98) * 0.1) * env * amp;
        } else if (inst === 'brass') {
          const attack = Math.min(1, t / 0.045);
          const release = Math.min(1, (count - i) / (sr * 0.08));
          const w = 2 * Math.PI * freq * t;
          const sig = Math.sin(w) * 0.55 + Math.sin(w * 2) * 0.3 + Math.sin(w * 3) * 0.16 + Math.sin(w * 4) * 0.08;
          out = sig * amp * attack * release;
        } else {
          const attack = Math.min(1, t / 0.055);
          const release = Math.min(1, (count - i) / (sr * 0.09));
          const vib = 1 + Math.sin(2 * Math.PI * 5.2 * t) * 0.0045 * Math.min(1, t * 2.5);
          phase += (2 * Math.PI * freq * vib) / sr;
          const tone = Math.sin(phase) * 0.78 + Math.sin(phase * 2) * 0.16 + Math.sin(phase * 3) * 0.04;
          const breath = (Math.random() * 2 - 1) * 0.02 * Math.pow(1 - p, 1.6);
          out = (tone + breath) * amp * attack * release;
        }
        const dst = (startSample + i) % totalLen;
        left[dst] += out * panL;
        right[dst] += out * panR;
      }
    };

    const addCello = (startBeat, midi, durBeats, amp) => {
      const freq = midiToHz(midi);
      const startSample = Math.floor(startBeat * beat * sr);
      const count = Math.floor(durBeats * beat * sr);
      for (let i = 0; i < count; i++) {
        const t = i / sr;
        const attack = Math.min(1, t / 0.15);
        const release = Math.min(1, (count - i) / (sr * 0.22));
        const w = 2 * Math.PI * freq * t;
        const sig = Math.sin(w) * 0.65 + Math.sin(w * 2) * 0.24 + Math.sin(w * 3) * 0.08;
        const out = sig * amp * attack * release;
        const dst = (startSample + i) % totalLen;
        left[dst] += out * 0.72;
        right[dst] += out * 0.72;
      }
    };

    const addDrum = (startBeat, amp, lowHz = 95) => {
      const startSample = Math.floor(startBeat * beat * sr);
      const count = Math.floor(sr * 0.2);
      for (let i = 0; i < count; i++) {
        const t = i / sr;
        const p = i / count;
        const f = lowHz * Math.pow(1 - p, 0.58) + 38;
        const env = Math.pow(1 - p, 2.2) * Math.min(1, t / 0.006);
        const out = Math.sin(2 * Math.PI * f * t) * env * amp;
        const dst = (startSample + i) % totalLen;
        left[dst] += out;
        right[dst] += out;
      }
    };

    for (let bar = 0; bar < spec.chords.length; bar++) {
      const b0 = bar * 4;
      const ch = spec.chords[bar];
      addCello(b0, ch.root, 3.9, 0.14);
      if (spec.drumStyle === 'war') {
        addDrum(b0, 0.2, 82);
        addDrum(b0 + 1, 0.11, 115);
        addDrum(b0 + 2, 0.17, 88);
        addDrum(b0 + 2.5, 0.11, 120);
        addDrum(b0 + 3.5, 0.12, 105);
      } else if (spec.drumStyle === 'folk') {
        addDrum(b0, 0.13, 96);
        addDrum(b0 + 2, 0.08, 118);
        addDrum(b0 + 3.5, 0.05, 118);
      } else {
        addDrum(b0, 0.08, 102);
        addDrum(b0 + 2, 0.05, 118);
      }
      for (let step = 0; step < 8; step++) {
        const pan = step % 2 === 0 ? -0.32 : 0.32;
        addPluck(b0 + step * 0.5, ch.arp[step], 1.4, step === 0 ? 0.22 : 0.16, pan);
      }
    }

    for (const [b, m, d] of spec.melody) {
      addLead(b, m, d, spec.leadInst === 'celesta' ? 0.2 : 0.145, spec.leadInst);
    }

    // Wrap-around stereo hall reflection (100% seamless loop seam!)
    const tap1 = Math.floor(sr * 0.135);
    const tap2 = Math.floor(sr * 0.215);
    const wetL = new Float32Array(totalLen);
    const wetR = new Float32Array(totalLen);
    for (let i = 0; i < totalLen; i++) {
      const i1 = (i - tap1 + totalLen) % totalLen;
      const i2 = (i - tap2 + totalLen) % totalLen;
      wetL[i] = left[i] + right[i1] * 0.18 + left[i2] * 0.11;
      wetR[i] = right[i] + left[i1] * 0.18 + right[i2] * 0.11;
    }
    for (let i = 0; i < totalLen; i++) {
      left[i] = Math.tanh(wetL[i] * 0.9);
      right[i] = Math.tanh(wetR[i] * 0.9);
    }
    return buf;
  }

  // =========================================================================
  // UNIQUE PER-LEVEL ENVIRONMENTAL AMBIENCE GENERATOR (8s seamless stereo loops)
  // =========================================================================
  _buildAmbienceBuffer(ctx, key) {
    const sr = ctx.sampleRate;
    const dur = 8.0;
    const len = Math.floor(sr * dur);
    const buf = ctx.createBuffer(2, len, sr);
    const L = buf.getChannelData(0);
    const R = buf.getChannelData(1);

    let lpL = 0;
    let lpR = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const p = i / len;
      const swell = 0.65 + 0.35 * Math.sin(2 * Math.PI * p); // Seamless cyclic modulation
      const nL = Math.random() * 2 - 1;
      const nR = Math.random() * 2 - 1;

      if (key === 'blizzard') {
        // Cold sweeping alpine wind + frosty high shimmer
        lpL += (nL - lpL) * (0.04 + 0.04 * swell);
        lpR += (nR - lpR) * (0.04 + 0.04 * swell);
        const howl = Math.sin(2 * Math.PI * (240 + 45 * Math.sin(2 * Math.PI * p)) * t) * 0.035 * swell;
        L[i] = lpL * 0.35 + howl;
        R[i] = lpR * 0.35 - howl * 0.8;
      } else if (key === 'volcano') {
        // Deep molten lava rumble + occasional soft ember pop
        lpL += (nL - lpL) * 0.018;
        lpR += (nR - lpR) * 0.018;
        const sub = Math.sin(2 * Math.PI * (44 + 8 * Math.sin(2 * Math.PI * p * 2)) * t) * 0.14;
        const pop = Math.random() < 0.00022 ? (Math.random() * 2 - 1) * 0.32 : 0;
        L[i] = lpL * 0.62 + sub + pop;
        R[i] = lpR * 0.62 + sub + pop * 0.6;
      } else if (key === 'nightforest') {
        // Soft night breeze + rhythmic gentle crickets
        lpL += (nL - lpL) * 0.025;
        lpR += (nR - lpR) * 0.025;
        const pulse = Math.pow(Math.max(0, Math.sin(2 * Math.PI * 2.5 * t)), 8);
        const cricket = Math.sin(2 * Math.PI * 3950 * t) * Math.sin(2 * Math.PI * 26 * t) * pulse * 0.045;
        L[i] = lpL * 0.2 + cricket * 0.85;
        R[i] = lpR * 0.2 + cricket * 0.45;
      } else if (key === 'fortress') {
        // Hollow gothic wind + faint distant thunder swell
        lpL += (nL - lpL) * 0.022;
        lpR += (nR - lpR) * 0.022;
        const hollow = Math.sin(2 * Math.PI * (165 + 15 * Math.sin(2 * Math.PI * p)) * t) * 0.03 * swell;
        L[i] = lpL * 0.4 + hollow;
        R[i] = lpR * 0.4 + hollow * 0.7;
      } else {
        // Whiskerwood / Menu Forest: soft leaf breeze + gentle stream + playful bird chirps!
        lpL += (nL - lpL) * 0.035;
        lpR += (nR - lpR) * 0.035;
        let bird = 0;
        for (const bt of [1.2, 3.8, 6.1]) {
          if (t >= bt && t < bt + 0.18) {
            const dtb = (t - bt) / 0.18;
            const env = Math.sin(dtb * Math.PI);
            const bf = 2400 + Math.sin(dtb * Math.PI * 2) * 520;
            bird += Math.sin(2 * Math.PI * bf * (t - bt)) * env * 0.055;
          }
        }
        L[i] = lpL * 0.24 * swell + bird * 0.9;
        R[i] = lpR * 0.24 * swell + bird * 0.45;
      }
    }
    return buf;
  }

  // =========================================================================
  // ALL UI, COMBAT, BOSS, VICTORY & DEFEAT SFX BUFFERS
  // =========================================================================
  _buildSfxBuffers(ctx) {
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

    // UI SFX (warm wooden/harp clicks, zero harsh beeps)
    this.buffers.set('ui_hover', makeBuf(0.045, (t, p) => Math.sin(2 * Math.PI * (780 + 160 * p) * t) * Math.pow(1 - p, 2.2) * 0.14, 0.72));
    this.buffers.set('ui_click', makeBuf(0.075, (t, p) => (Math.sin(2 * Math.PI * (520 + 240 * p) * t) * 0.5 + (Math.random() * 2 - 1) * 0.12) * Math.pow(1 - p, 2.4) * 0.34, 0.7));
    this.buffers.set('ui_modal', makeBuf(0.14, (t, p) => Math.sin(2 * Math.PI * (440 + 320 * p) * t) * Math.sin(p * Math.PI) * 0.26, 0.7));
    this.buffers.set('ui_card', makeBuf(0.19, (t, p) => Math.sin(2 * Math.PI * (p < 0.4 ? 659.25 : 987.77) * t) * Math.pow(1 - p, 1.8) * 0.32, 0.75));
    this.buffers.set('ui_start', makeBuf(0.32, (t, p) => {
      const f = p < 0.33 ? 523.25 : p < 0.66 ? 659.25 : 783.99;
      return (Math.sin(2 * Math.PI * f * t) + Math.sin(2 * Math.PI * f * 1.5 * t) * 0.25) * Math.pow(1 - p, 1.4) * 0.32;
    }, 0.75));
    this.buffers.set('ui_unlock', makeBuf(0.45, (t, p) => {
      const f = p < 0.25 ? 587.33 : p < 0.5 ? 739.99 : p < 0.75 ? 880 : 1174.66;
      return (Math.sin(2 * Math.PI * f * t) + Math.sin(2 * Math.PI * f * 2 * t) * 0.2) * Math.pow(1 - p, 1.3) * 0.3;
    }, 0.78));

    // Authentic Forged-Steel Broadsword Slash (sweeping bandpass whoosh + 4 inharmonic steel partials)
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
    this.buffers.set('slash', slashBuf);

    // Distinct Sword Swing Whoosh (played as blade accelerates forward!)
    this.buffers.set('sword_swing', makeBuf(0.16, (t, p) => {
      const air = (Math.random() * 2 - 1) * Math.sin(p * Math.PI) * Math.pow(1 - p, 0.75) * 0.56;
      const pitch = 780 * Math.pow(1 - p, 1.35) + 210;
      const bladeHum = Math.sin(2 * Math.PI * pitch * t) * Math.sin(p * Math.PI) * 0.22;
      return Math.tanh((air + bladeHum) * 1.15) * 0.78;
    }, 0.74));

    // Weighted Steel Blade Impact Clang (synced to exact contact frame!)
    this.buffers.set('sword_hit', makeBuf(0.19, (t, p) => {
      const thud = Math.sin(2 * Math.PI * (165 * Math.exp(-t * 14) + 52) * t) * Math.exp(-t * 19) * 0.65;
      const steelRing = (
        Math.sin(2 * Math.PI * 2180 * t) * 0.34 +
        Math.sin(2 * Math.PI * 3340 * t) * 0.24 +
        Math.sin(2 * Math.PI * 5120 * t) * 0.14
      ) * Math.exp(-t * 22) * 0.52;
      const crunch = (Math.random() * 2 - 1) * Math.exp(-t * 36) * 0.38;
      return Math.tanh((thud + steelRing + crunch) * 1.18) * 0.88;
    }, 0.82));

    // Playful Water-Slap Splash for Fish Arrow impact!
    this.buffers.set('fish_splash', makeBuf(0.15, (t, p) => {
      const slap = Math.sin(2 * Math.PI * (340 + 520 * p) * t) * Math.exp(-t * 26) * 0.45;
      const droplets = (Math.random() * 2 - 1) * Math.sin(Math.min(1, p * 1.6) * Math.PI) * Math.pow(1 - p, 1.4) * 0.48;
      return Math.tanh((slap + droplets) * 1.1) * 0.74;
    }, 0.7));

    this.buffers.set('arrow', makeBuf(0.095, (t, p) => (Math.sin(2 * Math.PI * (410 - 190 * p) * t) * Math.exp(-t * 48) * 0.38 + (Math.random() * 2 - 1) * Math.sin(p * Math.PI) * Math.pow(1 - p, 1.4) * 0.28) * 0.72, 0.65));

    // Rich Celestial Arcane Spell Cast (crystalline harp-bell shimmer + airy ethereal sweep + warm chord resonance)
    const magicDur = 0.36;
    const magicLen = Math.floor(sr * magicDur);
    const magicBuf = ctx.createBuffer(1, magicLen, sr);
    const mCh = magicBuf.getChannelData(0);
    let mLp = 0;
    let mBp = 0;
    const mNotes = [[0.0, 783.99], [0.045, 1046.5], [0.095, 1318.51], [0.145, 1567.98]];
    for (let i = 0; i < magicLen; i++) {
      const t = i / sr;
      const p = i / magicLen;
      // Sweeping airy crystal whoosh via resonant bandpass
      const cf = 1400 + 2600 * Math.sin(p * Math.PI);
      const fb = Math.min(0.82, 2 * Math.sin((Math.PI * cf) / sr));
      const wn = Math.random() * 2 - 1;
      mLp += fb * mBp;
      mBp += fb * (wn - mLp - 0.32 * mBp);
      const whoosh = mBp * Math.sin(p * Math.PI) * Math.pow(1 - p, 0.9) * 0.32;
      // Sparkling celestial pentatonic bell-harp cascade
      let chime = 0;
      for (const [st, hz] of mNotes) {
        if (t >= st) {
          const lt = t - st;
          const env = Math.min(1, lt / 0.008) * Math.exp(-lt * 10.5);
          const vib = 1 + Math.sin(2 * Math.PI * 16 * lt) * 0.005;
          chime += (Math.sin(2 * Math.PI * hz * vib * lt) * 0.45 + Math.sin(2 * Math.PI * hz * 2.0 * lt) * 0.18 + Math.sin(2 * Math.PI * hz * 3.0 * lt) * 0.07) * env;
        }
      }
      const warmSub = Math.sin(2 * Math.PI * (392 + 120 * p) * t) * Math.sin(p * Math.PI) * 0.16;
      mCh[i] = Math.tanh((whoosh + chime * 0.72 + warmSub) * 0.95) * 0.78;
    }
    this.buffers.set('magic', magicBuf);

    // Heavy Royal Black-Powder Cannon Blast (sharp muzzle crack + iron barrel resonance + deep punchy sub-bass boom)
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
    this.buffers.set('cannon', cannonBuf);

    // Distinct Mortar Shell Detonation (seismic impact thump + crackling rock/earth scatter)
    this.buffers.set('cannon_impact', makeBuf(0.46, (t, p) => {
      const thump = Math.sin(2 * Math.PI * (108 * Math.exp(-t * 11) + 32) * t) * Math.min(1, t / 0.005) * Math.exp(-t * 6.2) * 0.92;
      const blast = (Math.random() * 2 - 1) * Math.exp(-t * 9.5) * 0.72;
      const crackle = t > 0.04 ? (Math.random() < 0.03 ? (Math.random() * 2 - 1) * 0.45 : 0) * Math.pow(1 - p, 1.4) : 0;
      return Math.tanh((thump + blast + crackle) * 1.05) * 0.88;
    }, 0.34));

    this.buffers.set('explosion', makeBuf(0.36, (t, p) => (Math.sin(2 * Math.PI * (135 * Math.pow(1 - p, 0.75) + 36) * t) * 0.78 + (Math.random() * 2 - 1) * Math.exp(-t * 16) * 0.62) * Math.pow(1 - p, 1.55) * 0.74, 0.38));
    this.buffers.set('lightning', makeBuf(0.13, (t, p) => ((Math.random() * 2 - 1) * 0.48 + Math.sin(2 * Math.PI * (1480 - 920 * p) * t) * 0.28) * Math.pow(1 - p, 1.9) * 0.42, 0.78));
    this.buffers.set('hit', makeBuf(0.06, (t, p) => Math.sin(2 * Math.PI * (175 - 80 * p) * t) * Math.pow(1 - p, 2.3) * 0.36, 0.45));
    // Crisp high metallic chime for Critical Hits
    this.buffers.set('crit', makeBuf(0.15, (t, p) => (Math.sin(2 * Math.PI * 1396.9 * t) * 0.46 + Math.sin(2 * Math.PI * 2093.0 * t) * 0.36 + Math.sin(2 * Math.PI * 2793.8 * t) * 0.2) * Math.pow(1 - p, 1.9) * Math.min(1, t / 0.004) * 0.52, 0.8));
    // Crisp steel snap / arcane pulse for Trap Activations
    this.buffers.set('trap_trigger', makeBuf(0.16, (t, p) => ((Math.random() * 2 - 1) * Math.exp(-t * 32) * 0.42 + Math.sin(2 * Math.PI * (640 - 310 * p) * t) * Math.exp(-t * 22) * 0.48) * 0.62, 0.65));
    // Silky harp/wind swell for Scene & Season Transitions
    this.buffers.set('transition_whoosh', makeBuf(0.56, (t, p) => {
      const env = Math.sin(p * Math.PI);
      const chord = Math.sin(2 * Math.PI * 392.0 * t) * 0.32 + Math.sin(2 * Math.PI * 587.33 * t) * 0.24 + Math.sin(2 * Math.PI * 783.99 * t) * 0.16;
      const air = (Math.random() * 2 - 1) * 0.14;
      return Math.tanh((chord + air) * env * 0.85) * 0.56;
    }, 0.35));
    // Delicate card flutter + chime for Staggered Skill/Reward Card Reveal
    this.buffers.set('card_reveal', makeBuf(0.14, (t, p) => (Math.sin(2 * Math.PI * (740 + 480 * p) * t) * 0.36 + (Math.random() * 2 - 1) * Math.exp(-t * 34) * 0.22) * Math.pow(1 - p, 1.6) * 0.48, 0.72));
    // Ominous double war-horn alert for Boss Introduction Warning
    this.buffers.set('boss_warning', makeBuf(0.82, (t, p) => {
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
    // Heavy colossal ground-slam impact synced when Boss lands on battlefield!
    this.buffers.set('boss_impact', makeBuf(0.68, (t, p) => {
      const sub = Math.sin(2 * Math.PI * (96 * Math.exp(-t * 9.5) + 28) * t) * Math.min(1, t / 0.005) * Math.exp(-t * 4.8) * 0.95;
      const slam = (Math.random() * 2 - 1) * Math.exp(-t * 11) * 0.65;
      const gong = (Math.sin(2 * Math.PI * 196 * t) * 0.24 + Math.sin(2 * Math.PI * 293.66 * t) * 0.16) * Math.exp(-t * 5.5);
      return Math.tanh((sub + slam + gong) * (1 - p * 0.15)) * 0.92;
    }, 0.34));
    this.buffers.set('enemy_die', makeBuf(0.11, (t, p) => (Math.sin(2 * Math.PI * (260 - 150 * p) * t) * 0.5 + (Math.random() * 2 - 1) * 0.2) * Math.pow(1 - p, 2.0) * 0.34, 0.5));
    this.buffers.set('loot_drop', makeBuf(0.14, (t, p) => Math.sin(2 * Math.PI * (987 + 330 * p) * t) * Math.pow(1 - p, 2.1) * 0.22, 0.8));
    this.buffers.set('coin', makeBuf(0.17, (t, p) => (Math.sin(2 * Math.PI * 1568 * t) * 0.45 + (p > 0.22 ? Math.sin(2 * Math.PI * 2093 * t) * 0.45 : 0)) * Math.pow(1 - p, 2.0) * 0.32, 0.82));
    this.buffers.set('upgrade', makeBuf(0.24, (t, p) => {
      const f = p < 0.38 ? 587.33 : 880.0;
      return (Math.sin(2 * Math.PI * f * t) + Math.sin(2 * Math.PI * f * 2 * t) * 0.2) * Math.pow(1 - p, 1.65) * 0.32;
    }, 0.72));
    this.buffers.set('levelup', makeBuf(0.42, (t, p) => {
      const f = p < 0.26 ? 587.33 : p < 0.54 ? 739.99 : 880.0;
      return (Math.sin(2 * Math.PI * f * t) + Math.sin(2 * Math.PI * f * 1.5 * t) * 0.28) * Math.pow(1 - p, 1.4) * Math.min(1, p * 15) * 0.3;
    }, 0.75));
    this.buffers.set('boss', makeBuf(0.56, (t, p) => {
      const f = 146.8 - 18 * p;
      return (Math.sin(2 * Math.PI * f * t) * 0.6 + Math.sin(2 * Math.PI * f * 2 * t) * 0.28 + Math.sin(2 * Math.PI * f * 3 * t) * 0.14) * Math.sin(p * Math.PI) * 0.48;
    }, 0.42));

    // Wave Start (warm royal brass fifth + soft war-drum pulse)
    this.buffers.set('wave_start', makeBuf(0.68, (t, p) => {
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

    // Elite / Peak Wave Start (tense minor horn + triple war-drum roll)
    this.buffers.set('wave_elite', makeBuf(0.86, (t, p) => {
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

    // Wave Clear (uplifting harp/chime triad resolving to octave)
    this.buffers.set('wave_clear', makeBuf(0.64, (t, p) => {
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
    this.buffers.set('castle_hit', makeBuf(0.2, (t, p) => (Math.sin(2 * Math.PI * (95 - 35 * p) * t) * 0.65 + (Math.random() * 2 - 1) * 0.38) * Math.pow(1 - p, 1.8) * 0.56, 0.32));
    this.buffers.set('collapse', makeBuf(2.15, (t, p) => {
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

    // Victory Royal Fanfare Jingle & Defeat Minor Brass Sting
    this.buffers.set('victory', makeBuf(1.15, (t, p) => {
      const notes = [[0, 523.25], [0.18, 659.25], [0.36, 783.99], [0.56, 1046.5]];
      let sig = 0;
      for (const [st, hz] of notes) {
        if (t >= st) {
          const lt = t - st;
          const env = Math.min(1, lt / 0.015) * Math.exp(-lt * 2.6);
          sig += (Math.sin(2 * Math.PI * hz * lt) * 0.55 + Math.sin(2 * Math.PI * hz * 1.5 * lt) * 0.22) * env;
        }
      }
      return Math.tanh(sig * 0.6) * 0.45 * (1 - p * 0.25);
    }, 0.78));
    this.buffers.set('defeat', makeBuf(0.95, (t, p) => {
      const f = p < 0.35 ? 293.66 : p < 0.68 ? 261.63 : 220.0;
      const env = Math.min(1, t / 0.05) * Math.pow(1 - p, 1.25);
      return (Math.sin(2 * Math.PI * f * t) * 0.6 + Math.sin(2 * Math.PI * f * 2 * t) * 0.22) * env * 0.42;
    }, 0.45));
  }

  play(type) {
    if (!this.settings.sfxEnabled || !this.unlocked) return;
    const ctx = this.listener.context;
    if (!ctx || ctx.state !== 'running') return;

    // Rate-limit frequent combat SFX to avoid audio clutter during chaotic waves
    const minGap =
      type === 'arrow' || type === 'hit' || type === 'enemy_die'
        ? 75
        : type === 'ui_hover'
          ? 90
          : type === 'slash' || type === 'sword_swing' || type === 'sword_hit' || type === 'fish_splash'
            ? 85
            : 110;
    const now = performance.now();
    if (now - (this.lastPlayed.get(type) || 0) < minGap) return;
    this.lastPlayed.set(type, now);

    const buffer = this.buffers.get(type);
    if (!buffer) return;

    const voice = this.pool.find((v) => !v.isPlaying) ?? this.pool[0];
    if (voice.isPlaying) voice.stop();
    voice.setBuffer(buffer);

    const fixedPitch =
      type === 'collapse' ||
      type === 'boss' ||
      type === 'boss_warning' ||
      type === 'boss_impact' ||
      type === 'victory' ||
      type === 'defeat' ||
      type === 'wave_start' ||
      type === 'wave_elite' ||
      type === 'wave_clear' ||
      type === 'transition_whoosh' ||
      type.startsWith('ui_');
    voice.setPlaybackRate(fixedPitch ? 1.0 : 0.92 + Math.random() * 0.16);

    const baseScale =
      type === 'hit' || type === 'arrow' || type === 'enemy_die'
        ? 0.48
        : type === 'ui_hover' || type === 'card_reveal'
          ? 0.38
          : type === 'crit' || type === 'trap_trigger' || type === 'transition_whoosh'
            ? 0.66
            : type === 'slash' || type === 'sword_hit' || type === 'cannon' || type === 'cannon_impact' || type === 'boss_impact'
              ? 0.88
              : type === 'sword_swing' || type === 'fish_splash'
                ? 0.76
              : type === 'magic' || type === 'boss_warning'
                ? 0.82
                : type === 'wave_start' || type === 'wave_elite' || type === 'wave_clear'
                  ? 0.82
                  : type === 'collapse' || type === 'victory'
                    ? 0.92
                    : 0.72;
    voice.setVolume(Math.min(1.0, baseScale * this.settings.sfxVolume));
    voice.play();
  }

  dispose() {
    document.removeEventListener('visibilitychange', this._onVisibility);
    for (const ch of this.bgmChannels) {
      if (ch.isPlaying) ch.stop();
      ch.disconnect();
    }
    if (this.ambienceAudio.isPlaying) this.ambienceAudio.stop();
    this.ambienceAudio.disconnect();
    for (const v of this.pool) {
      if (v.isPlaying) v.stop();
      v.disconnect();
    }
    this.buffers.clear();
    this.musicBuffers.clear();
    this.ambienceBuffers.clear();
  }
}
