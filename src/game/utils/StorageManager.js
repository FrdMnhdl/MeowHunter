import { TOTAL_LEVELS } from '../data/levelConfigs.js';

// Safe, validated localStorage + optional Supabase cloud persistence for 50-level seasonal progression.
// Supports per-account namespaced local caching, legacy v3 migration, and monotonic cloud/local merging.

export const STORAGE_KEY = 'cat_castle_defender_save_v4';
export const LEGACY_STORAGE_KEYS = ['cat_castle_defender_save_v3'];

export function createDefaultSave() {
  return {
    version: 4,
    highestCompletedLevel: 0,
    completedLevels: [],
    unlockedLevels: [1],
    audio: {
      masterVolume: 0.8,
      musicVolume: 0.55,
      sfxVolume: 0.85,
      ambientVolume: 0.48,
      uiVolume: 0.72,
      musicEnabled: true,
      sfxEnabled: true,
    },
    quality: 'auto',
    reducedMotion: false,
    discoveredSynergies: [],
  };
}

function clamp01(val, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(1, n));
}

export function sanitizeSaveData(raw) {
  const def = createDefaultSave();
  if (!raw || typeof raw !== 'object') return def;

  const rawCompleted = Array.isArray(raw.completedLevels) ? raw.completedLevels : [];
  const validCompletedSet = new Set();
  for (const item of rawCompleted) {
    const n = Math.floor(Number(item));
    if (Number.isFinite(n) && n >= 1 && n <= TOTAL_LEVELS) {
      validCompletedSet.add(n);
    }
  }

  // Enforce sequential integrity: level N+1 can only be completed/unlocked sequentially starting from 1
  const completedLevels = [];
  let highestCompletedLevel = 0;
  for (let lv = 1; lv <= TOTAL_LEVELS; lv++) {
    if (validCompletedSet.has(lv)) {
      completedLevels.push(lv);
      highestCompletedLevel = lv;
    } else {
      break;
    }
  }

  const maxUnlocked = Math.min(TOTAL_LEVELS, highestCompletedLevel + 1);
  const unlockedLevels = [];
  for (let lv = 1; lv <= maxUnlocked; lv++) {
    unlockedLevels.push(lv);
  }

  const rawAudio = raw.audio && typeof raw.audio === 'object' ? raw.audio : {};
  const audio = {
    masterVolume: clamp01(rawAudio.masterVolume, def.audio.masterVolume),
    musicVolume: clamp01(rawAudio.musicVolume, def.audio.musicVolume),
    sfxVolume: clamp01(rawAudio.sfxVolume, def.audio.sfxVolume),
    ambientVolume: clamp01(rawAudio.ambientVolume, def.audio.ambientVolume),
    uiVolume: clamp01(rawAudio.uiVolume, def.audio.uiVolume),
    musicEnabled: typeof rawAudio.musicEnabled === 'boolean' ? rawAudio.musicEnabled : def.audio.musicEnabled,
    sfxEnabled: typeof rawAudio.sfxEnabled === 'boolean' ? rawAudio.sfxEnabled : def.audio.sfxEnabled,
  };

  const quality = raw.quality === 'low' || raw.quality === 'medium' || raw.quality === 'high' ? raw.quality : 'auto';
  const reducedMotion = typeof raw.reducedMotion === 'boolean' ? raw.reducedMotion : false;
  const rawSyn = Array.isArray(raw.discoveredSynergies) ? raw.discoveredSynergies : [];
  const discoveredSynergies = Array.from(new Set(rawSyn.filter((s) => typeof s === 'string' && s.length <= 40))).slice(0, 32);

  return {
    version: 4,
    highestCompletedLevel,
    completedLevels,
    unlockedLevels,
    audio,
    quality,
    reducedMotion,
    discoveredSynergies,
  };
}

// Merge cloud & local progress without ever losing a completed level or discovered synergy
export function mergeSaveData(localRaw, cloudRaw) {
  const loc = sanitizeSaveData(localRaw);
  const cld = sanitizeSaveData(cloudRaw);
  const combinedCompleted = Array.from(new Set([...loc.completedLevels, ...cld.completedLevels]));
  const combinedSynergies = Array.from(new Set([...(loc.discoveredSynergies || []), ...(cld.discoveredSynergies || [])]));
  return sanitizeSaveData({
    ...loc,
    ...cld,
    completedLevels: combinedCompleted,
    discoveredSynergies: combinedSynergies,
    audio: cld.audio || loc.audio,
    quality: cld.quality || loc.quality,
    reducedMotion: typeof cld.reducedMotion === 'boolean' ? cld.reducedMotion : loc.reducedMotion,
  });
}

export class StorageManager {
  constructor(storage = null, accountId = null) {
    this._storage = storage || (typeof window !== 'undefined' && window.localStorage ? window.localStorage : null);
    this._accountId = accountId || null;
    this._cloudSyncHandler = null;
    this._syncTimer = null;
    this.data = this.load();
  }

  _activeKey() {
    return this._accountId ? `${STORAGE_KEY}_${this._accountId}` : STORAGE_KEY;
  }

  setCloudSyncHandler(fn) {
    this._cloudSyncHandler = typeof fn === 'function' ? fn : null;
  }

  // Switch active local cache namespace when user logs in/out or restores session
  switchAccount(accountId, cloudSave = null, { mergeWithCurrent = false } = {}) {
    this._accountId = accountId || null;
    const localForAccount = this.load();
    if (cloudSave && typeof cloudSave === 'object' && Object.keys(cloudSave).length > 0) {
      this.data = mergeWithCurrent
        ? mergeSaveData(localForAccount, cloudSave)
        : sanitizeSaveData(cloudSave);
    } else {
      this.data = localForAccount;
    }
    this.save(false);
    return this.data;
  }

  load() {
    if (!this._storage) return createDefaultSave();
    try {
      const text = this._storage.getItem(this._activeKey());
      if (text) {
        return sanitizeSaveData(JSON.parse(text));
      }
      if (!this._accountId) {
        for (const oldKey of LEGACY_STORAGE_KEYS) {
          const legacyText = this._storage.getItem(oldKey);
          if (legacyText) {
            const migrated = sanitizeSaveData(JSON.parse(legacyText));
            this._storage.setItem(STORAGE_KEY, JSON.stringify(migrated));
            return migrated;
          }
        }
      }
      return createDefaultSave();
    } catch {
      return createDefaultSave();
    }
  }

  save(triggerCloud = true) {
    this.data = sanitizeSaveData(this.data);
    if (this._storage) {
      try {
        this._storage.setItem(this._activeKey(), JSON.stringify(this.data));
      } catch {
        // Ignore quota / privacy-mode storage errors
      }
    }
    if (triggerCloud && this._cloudSyncHandler) {
      clearTimeout(this._syncTimer);
      this._syncTimer = setTimeout(() => {
        this._cloudSyncHandler(this.data);
      }, 250);
    }
  }

  flushCloudNow() {
    if (!this._cloudSyncHandler) return;
    clearTimeout(this._syncTimer);
    this._cloudSyncHandler(this.data);
  }

  isLevelUnlocked(levelId) {
    return this.data.unlockedLevels.includes(levelId);
  }

  isLevelCompleted(levelId) {
    return this.data.completedLevels.includes(levelId);
  }

  getHighestUnlockedLevel() {
    return this.data.unlockedLevels[this.data.unlockedLevels.length - 1] || 1;
  }

  markLevelCompleted(levelId) {
    const lv = Math.floor(Number(levelId));
    if (!Number.isFinite(lv) || lv < 1 || lv > TOTAL_LEVELS) return false;
    if (!this.isLevelUnlocked(lv)) return false;

    if (!this.data.completedLevels.includes(lv)) {
      this.data.completedLevels.push(lv);
    }
    const prevMaxUnlocked = this.getHighestUnlockedLevel();
    this.data = sanitizeSaveData(this.data);
    this.save(false);
    this.flushCloudNow(); // Persist victory immediately to Supabase!
    return this.getHighestUnlockedLevel() > prevMaxUnlocked;
  }

  updateAudio(partial) {
    this.data.audio = { ...this.data.audio, ...partial };
    this.save(true);
    return this.data.audio;
  }

  setQuality(q) {
    this.data.quality = q === 'low' || q === 'medium' || q === 'high' ? q : 'auto';
    this.save(true);
  }

  setReducedMotion(val) {
    this.data.reducedMotion = !!val;
    this.save(true);
    return this.data.reducedMotion;
  }

  markSynergyDiscovered(synergyId) {
    if (!synergyId || typeof synergyId !== 'string') return false;
    if (!Array.isArray(this.data.discoveredSynergies)) this.data.discoveredSynergies = [];
    if (this.data.discoveredSynergies.includes(synergyId)) return false;
    this.data.discoveredSynergies.push(synergyId);
    this.save(true);
    return true;
  }

  isSynergyDiscovered(synergyId) {
    return Array.isArray(this.data.discoveredSynergies) && this.data.discoveredSynergies.includes(synergyId);
  }
}
