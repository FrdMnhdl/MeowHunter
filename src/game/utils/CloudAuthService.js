import { createClient } from '@supabase/supabase-js';

// Persistent Username + Password Auth & Cloud Progress Sync backed by Supabase Postgres RPCs.
// Sessions use a 90-day sliding server token persisted in localStorage + SameSite cookie so
// refreshing or reopening the browser NEVER forces the player to log in again.

export const SESSION_STORAGE_KEY = 'meowhunter_session_v1';
const COOKIE_NAME = 'meowhunter_token';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 90; // 90 days

const SUPABASE_URL = import.meta.env?.VITE_SUPABASE_URL || '';
const SUPABASE_KEY =
  import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env?.VITE_SUPABASE_ANON_KEY ||
  '';

function readCookie(name) {
  if (typeof document === 'undefined') return '';
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : '';
}

function writeCookie(name, value, maxAgeSec) {
  if (typeof document === 'undefined') return;
  try {
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${name}=${encodeURIComponent(value)}; Max-Age=${maxAgeSec}; Path=/; SameSite=Lax${secure}`;
  } catch {
    // Ignore cookie restrictions in sandboxed environments
  }
}

export class CloudAuthService {
  constructor(storage = null) {
    this._storage = storage || (typeof window !== 'undefined' && window.localStorage ? window.localStorage : null);
    this.client = SUPABASE_URL && SUPABASE_KEY
      ? createClient(SUPABASE_URL, SUPABASE_KEY, {
          auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        })
      : null;
    this.session = this._readCachedSession();
    this.syncState = 'idle'; // 'idle' | 'syncing' | 'synced' | 'offline'
  }

  isConfigured() {
    return !!this.client;
  }

  getSession() {
    return this.session;
  }

  isLoggedIn() {
    return !!(this.session && this.session.token);
  }

  _readCachedSession() {
    let parsed = null;
    if (this._storage) {
      try {
        const raw = this._storage.getItem(SESSION_STORAGE_KEY);
        if (raw) {
          const obj = JSON.parse(raw);
          if (obj && typeof obj.token === 'string' && obj.token.length >= 16) {
            parsed = {
              token: obj.token,
              username: typeof obj.username === 'string' ? obj.username : 'Komandan',
              playerId: typeof obj.playerId === 'string' ? obj.playerId : '',
            };
          }
        }
      } catch {
        // Ignore malformed local cache
      }
    }
    if (!parsed) {
      const cookieToken = readCookie(COOKIE_NAME);
      if (cookieToken && cookieToken.length >= 16) {
        parsed = { token: cookieToken, username: 'Komandan', playerId: '' };
      }
    }
    return parsed;
  }

  _persistSession(sess) {
    this.session = sess;
    if (sess && sess.token) {
      if (this._storage) {
        try {
          this._storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(sess));
        } catch {
          // Ignore storage quota errors
        }
      }
      writeCookie(COOKIE_NAME, sess.token, COOKIE_MAX_AGE);
    } else {
      if (this._storage) {
        try {
          this._storage.removeItem(SESSION_STORAGE_KEY);
        } catch {
          // Ignore
        }
      }
      writeCookie(COOKIE_NAME, '', 0);
    }
  }

  async register(username, password, initialSave = {}) {
    if (!this.client) {
      return { ok: false, error: 'Koneksi server Supabase belum dikonfigurasi.' };
    }
    try {
      const { data, error } = await this.client.rpc('register_player', {
        p_username: username,
        p_password: password,
        p_initial_save: initialSave,
      });
      if (error) return { ok: false, error: 'Gagal menghubungi server. Coba lagi.' };
      if (!data || !data.ok) {
        return { ok: false, error: data?.error || 'Pendaftaran gagal.' };
      }
      const sess = { token: data.token, username: data.username, playerId: data.playerId };
      this._persistSession(sess);
      this.syncState = 'synced';
      return { ok: true, session: sess, saveData: data.saveData || initialSave };
    } catch {
      return { ok: false, error: 'Koneksi internet bermasalah. Coba beberapa saat lagi.' };
    }
  }

  async login(username, password) {
    if (!this.client) {
      return { ok: false, error: 'Koneksi server Supabase belum dikonfigurasi.' };
    }
    try {
      const { data, error } = await this.client.rpc('login_player', {
        p_username: username,
        p_password: password,
      });
      if (error) return { ok: false, error: 'Gagal menghubungi server. Coba lagi.' };
      if (!data || !data.ok) {
        return { ok: false, error: data?.error || 'Nama atau password salah.' };
      }
      const sess = { token: data.token, username: data.username, playerId: data.playerId };
      this._persistSession(sess);
      this.syncState = 'synced';
      return { ok: true, session: sess, saveData: data.saveData || null };
    } catch {
      return { ok: false, error: 'Koneksi internet bermasalah. Coba beberapa saat lagi.' };
    }
  }

  // Called silently on app boot: extends 90-day server session & fetches latest cloud progress.
  // Never logs out user on transient network errors; only clears session on explicit invalid_session.
  async restoreSession() {
    if (!this.session || !this.session.token) {
      return { ok: false, reason: 'no_session' };
    }
    if (!this.client) {
      this.syncState = 'offline';
      return { ok: true, offline: true, session: this.session, saveData: null };
    }
    this.syncState = 'syncing';
    try {
      const { data, error } = await this.client.rpc('verify_session', {
        p_token: this.session.token,
      });
      if (error) {
        this.syncState = 'offline';
        return { ok: true, offline: true, session: this.session, saveData: null };
      }
      if (!data || !data.ok) {
        if (data?.reason === 'invalid_session') {
          this._persistSession(null);
          this.syncState = 'idle';
          return { ok: false, reason: 'invalid_session' };
        }
        this.syncState = 'offline';
        return { ok: true, offline: true, session: this.session, saveData: null };
      }
      const refreshed = {
        token: this.session.token,
        username: data.username,
        playerId: data.playerId,
      };
      this._persistSession(refreshed);
      this.syncState = 'synced';
      return { ok: true, session: refreshed, saveData: data.saveData || null };
    } catch {
      this.syncState = 'offline';
      return { ok: true, offline: true, session: this.session, saveData: null };
    }
  }

  async saveProgress(saveData) {
    if (!this.client || !this.session?.token) return { ok: false };
    this.syncState = 'syncing';
    try {
      const { data, error } = await this.client.rpc('save_player_progress', {
        p_token: this.session.token,
        p_save_data: saveData,
      });
      if (error) {
        this.syncState = 'offline';
        return { ok: false, offline: true };
      }
      if (!data || !data.ok) {
        if (data?.reason === 'invalid_session') {
          this._persistSession(null);
        }
        return { ok: false, reason: data?.reason || 'error' };
      }
      this.syncState = 'synced';
      return { ok: true };
    } catch {
      this.syncState = 'offline';
      return { ok: false, offline: true };
    }
  }

  async logout() {
    const token = this.session?.token;
    this._persistSession(null);
    this.syncState = 'idle';
    if (this.client && token) {
      try {
        await this.client.rpc('logout_player', { p_token: token });
      } catch {
        // Local session already cleared
      }
    }
  }
}
