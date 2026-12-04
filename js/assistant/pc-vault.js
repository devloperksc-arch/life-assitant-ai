// ============================================================
// TADASHI LifeOS — Dedicated PC Database Vault
// Mirrors all 23 domains, user memories, connectors, and chat history
// to BOTH browser IndexedDB (tadashi_dedicated_pc_db) AND local PC disk
// (data/tadashi-pc-db.json via /api/local-db) so nothing is ever forgotten
// if browser cache clears or across PC launches. Never stores API keys.
// ============================================================

(function (window) {
  'use strict';

  const IDB_NAME = 'tadashi_dedicated_pc_db';
  const IDB_VERSION = 1;
  const STORE_NAME = 'vault';
  const SNAPSHOT_KEY = 'primary_snapshot';
  const UPDATED_AT_KEY = 'tadashi_db_updated_at';

  let _dbPromise = null;
  let _syncTimer = null;
  let _isBuildingSnapshot = false;
  let _localTokenCache = '';
  let _status = {
    indexedDbReady: false,
    diskDbReady: false,
    lastSavedAt: null,
    lastRestoredFrom: null
  };

  async function _getLocalToken() {
    if (_localTokenCache) return _localTokenCache;
    if (typeof fetch !== 'function' || !window.location || window.location.protocol === 'file:') {
      return '';
    }
    try {
      const res = await fetch('/api/local-session', { cache: 'no-store' });
      if (res && res.ok) {
        const data = await res.json();
        if (data && data.localToken) {
          _localTokenCache = String(data.localToken);
          return _localTokenCache;
        }
      }
    } catch (e) { }
    return '';
  }

  function _openIdb() {
    if (_dbPromise) return _dbPromise;
    _dbPromise = new Promise((resolve) => {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      try {
        const req = indexedDB.open(IDB_NAME, IDB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => {
          _status.indexedDbReady = true;
          resolve(req.result);
        };
        req.onerror = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
    return _dbPromise;
  }

  async function _readFromIdb() {
    const db = await _openIdb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(SNAPSHOT_KEY);
        req.onsuccess = () => resolve(req.result ? req.result.data : null);
        req.onerror = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
  }

  async function _writeToIdb(snapshot) {
    const db = await _openIdb();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.put({ id: SNAPSHOT_KEY, data: snapshot });
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (e) {
        resolve(false);
      }
    });
  }

  function _safeReadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function _buildSnapshot() {
    const updatedAt = Number(localStorage.getItem(UPDATED_AT_KEY)) || Date.now();
    const rawDb = (typeof window.DB !== 'undefined')
      ? (typeof window.DB.getRawState === 'function' ? window.DB.getRawState() : (typeof window.DB.getAll === 'function' ? window.DB.getAll() : null))
      : _safeReadJson('tadashi_lifeos_db', null);
    return {
      version: 1,
      updatedAt,
      lifeosDb: rawDb,
      memories: _safeReadJson('tadashi_user_memories', []),
      connectors: _safeReadJson('tadashi_connectors_v1', []),
      chatHistory: _safeReadJson('tadashi_chat_history', [])
    };
  }

  async function _writeToDisk(snapshot) {
    if (typeof fetch !== 'function' || !window.location || window.location.protocol === 'file:') {
      return false;
    }
    try {
      const token = await _getLocalToken();
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['X-Tadashi-Local-Token'] = token;
      const res = await fetch('/api/local-db', {
        method: 'POST',
        headers,
        body: JSON.stringify(snapshot),
        keepalive: true
      });
      if (res && res.ok) {
        _status.diskDbReady = true;
        return true;
      }
    } catch (e) { }
    return false;
  }

  async function _readFromDisk() {
    if (typeof fetch !== 'function' || !window.location || window.location.protocol === 'file:') {
      return null;
    }
    try {
      const token = await _getLocalToken();
      const headers = {};
      if (token) headers['X-Tadashi-Local-Token'] = token;
      const res = await fetch('/api/local-db', { cache: 'no-store', headers });
      if (!res || !res.ok) return null;
      const data = await res.json();
      if (data && data.ok) {
        _status.diskDbReady = true;
        return data.exists ? data.snapshot : null;
      }
    } catch (e) { }
    return null;
  }

  function _applySnapshot(snapshot, sourceName) {
    if (!snapshot || !snapshot.lifeosDb || typeof snapshot.lifeosDb !== 'object') return false;
    try {
      localStorage.setItem('tadashi_lifeos_db', JSON.stringify(snapshot.lifeosDb));
      if (Array.isArray(snapshot.memories)) {
        localStorage.setItem('tadashi_user_memories', JSON.stringify(snapshot.memories));
      }
      if (Array.isArray(snapshot.connectors)) {
        localStorage.setItem('tadashi_connectors_v1', JSON.stringify(snapshot.connectors));
      }
      if (Array.isArray(snapshot.chatHistory)) {
        localStorage.setItem('tadashi_chat_history', JSON.stringify(snapshot.chatHistory));
      }
      localStorage.setItem(UPDATED_AT_KEY, String(snapshot.updatedAt || Date.now()));
    } catch (e) {
      return false;
    }

    if (typeof window.DB !== 'undefined' && typeof window.DB.init === 'function') {
      window.DB.init();
    }
    if (typeof window.restoreChatFeedUI === 'function') {
      try {
        window.chatHistory = _safeReadJson('tadashi_chat_history', []);
        window.restoreChatFeedUI();
      } catch (e) { }
    }
    if (typeof window.renderDomainPage === 'function' && window.currentDomainId) {
      try { window.renderDomainPage(window.currentDomainId); } catch (e) { }
    }
    _status.lastRestoredFrom = sourceName;
    return true;
  }

  const PCVault = {
    async syncNow() {
      if (_syncTimer) {
        clearTimeout(_syncTimer);
        _syncTimer = null;
      }
      _isBuildingSnapshot = true;
      let snap;
      try {
        snap = _buildSnapshot();
      } finally {
        _isBuildingSnapshot = false;
      }
      if (!snap || !snap.lifeosDb) return { ok: false };
      const [idbOk, diskOk] = await Promise.all([
        _writeToIdb(snap),
        _writeToDisk(snap)
      ]);
      _status.lastSavedAt = new Date().toISOString();
      return { ok: idbOk || diskOk, idbOk, diskOk, updatedAt: snap.updatedAt };
    },

    scheduleSync() {
      if (_isBuildingSnapshot) return;
      if (_syncTimer) clearTimeout(_syncTimer);
      _syncTimer = setTimeout(() => {
        _syncTimer = null;
        this.syncNow();
      }, 400);
    },

    async init() {
      const localUpdatedAt = Number(localStorage.getItem(UPDATED_AT_KEY)) || 0;
      const [idbSnap, diskSnap] = await Promise.all([
        _readFromIdb(),
        _readFromDisk()
      ]);

      // Pick the newest snapshot among disk, IndexedDB, and localStorage.
      // When localUpdatedAt === 0 (fresh profile or cleared browser cache), NEVER overwrite existing PC disk DB!
      let best = null;
      let bestSource = null;
      if (diskSnap && diskSnap.lifeosDb && (localUpdatedAt === 0 || Number(diskSnap.updatedAt || 0) > localUpdatedAt)) {
        best = diskSnap;
        bestSource = 'PC Disk DB (data/tadashi-pc-db.json)';
      }
      if (idbSnap && idbSnap.lifeosDb && (Number(idbSnap.updatedAt || 0) > Math.max(localUpdatedAt, best ? Number(best.updatedAt || 0) : 0))) {
        best = idbSnap;
        bestSource = 'Dedicated IndexedDB';
      }

      if (best) {
        _applySnapshot(best, bestSource);
        await Promise.all([_writeToIdb(best), _writeToDisk(best)]);
      } else {
        await this.syncNow();
      }
      return _status;
    },

    getStatus() {
      return { ..._status };
    }
  };

  window.PCVault = PCVault;

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('pagehide', () => { PCVault.syncNow(); });
    window.addEventListener('beforeunload', () => { PCVault.syncNow(); });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => { PCVault.init(); });
    } else {
      PCVault.init();
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PCVault;
  }
})(typeof window !== 'undefined' ? window : global);
