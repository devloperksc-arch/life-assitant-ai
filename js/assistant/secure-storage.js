// ============================================================
// TADASHI LifeOS — Keystore-Backed Secure Storage Adapter (M1)
// Uses native Android Keystore plugin (TadashiSecureStorage) in
// Capacitor Android builds; keeps in-memory cache for sync reads
// and falls back to localStorage only in non-native web browsers.
// ============================================================

(function (window) {
  'use strict';

  const SENSITIVE_KEYS = [
    'tadashi_session_token',
    'tadashi_sync_server_url',
    'tadashi_pc_endpoint',
    'tadashi_device_id',
    'tadashi_gemini_key',
    'tadashi_openai_key',
    'tadashi_claude_key',
    'tadashi_openrouter_key',
    'tadashi_ai_proxy_url'
  ];

  const _memCache = new Map();
  let _initialized = false;
  let _initPromise = null;

  function _getNativePlugin() {
    try {
      const cap = window.Capacitor;
      if (cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform()) {
        if (cap.Plugins && cap.Plugins.TadashiSecureStorage) {
          return cap.Plugins.TadashiSecureStorage;
        }
        if (typeof cap.registerPlugin === 'function') {
          return cap.registerPlugin('TadashiSecureStorage');
        }
      }
    } catch (e) { }
    return null;
  }

  function isNativeAndroid() {
    try {
      const cap = window.Capacitor;
      return Boolean(
        cap &&
        typeof cap.isNativePlatform === 'function' &&
        cap.isNativePlatform() &&
        typeof cap.getPlatform === 'function' &&
        cap.getPlatform() === 'android'
      );
    } catch (e) {
      return false;
    }
  }

  function getBackendMode() {
    if (isNativeAndroid() && _getNativePlugin()) {
      return 'android_keystore';
    }
    return 'browser_localstorage_fallback';
  }

  async function init() {
    if (_initialized) return { ok: true, mode: getBackendMode() };
    if (_initPromise) return _initPromise;

    _initPromise = (async () => {
      const plugin = _getNativePlugin();
      if (plugin && isNativeAndroid()) {
        for (const key of SENSITIVE_KEYS) {
          try {
            const res = await plugin.get({ key });
            const val = res && typeof res.value === 'string' ? res.value : '';
            if (val) {
              _memCache.set(key, val);
              // Scrub legacy plaintext localStorage copy on native Android
              try { localStorage.removeItem(key); } catch (e) { }
            } else {
              // Migrate any pre-existing localStorage value into Android Keystore
              let legacyVal = '';
              try { legacyVal = (localStorage.getItem(key) || '').trim(); } catch (e) { }
              if (legacyVal) {
                await plugin.set({ key, value: legacyVal });
                _memCache.set(key, legacyVal);
                try { localStorage.removeItem(key); } catch (e) { }
              }
            }
          } catch (e) {
            // Keep resilient if a specific key read fails
          }
        }
      } else {
        for (const key of SENSITIVE_KEYS) {
          try {
            const val = localStorage.getItem(key);
            if (val !== null && val !== '') _memCache.set(key, val);
          } catch (e) { }
        }
      }
      _initialized = true;
      const mode = getBackendMode();
      try {
        if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
          window.dispatchEvent(new CustomEvent('tadashi:secure-storage-ready', { detail: { mode } }));
        }
      } catch (e) { }
      return { ok: true, mode };
    })();

    return _initPromise;
  }

  function getItem(key) {
    if (!key) return '';
    if (_memCache.has(key)) return _memCache.get(key) || '';
    if (isNativeAndroid() && _getNativePlugin()) {
      return '';
    }
    try {
      return localStorage.getItem(key) || '';
    } catch (e) {
      return '';
    }
  }

  async function getItemAsync(key) {
    if (!key) return '';
    await init();
    const plugin = _getNativePlugin();
    if (plugin && isNativeAndroid()) {
      try {
        const res = await plugin.get({ key });
        const val = res && typeof res.value === 'string' ? res.value : '';
        if (val) _memCache.set(key, val);
        return val;
      } catch (e) { }
    }
    return getItem(key);
  }

  async function setItem(key, value) {
    if (!key) return false;
    const strVal = value === undefined || value === null ? '' : String(value);
    if (!strVal) {
      return removeItem(key);
    }
    _memCache.set(key, strVal);
    const plugin = _getNativePlugin();
    if (plugin && isNativeAndroid()) {
      try {
        await plugin.set({ key, value: strVal });
        try { localStorage.removeItem(key); } catch (e) { }
        return true;
      } catch (e) {
        console.warn('[SecureStorage] Native Keystore set failed:', e && e.message);
        return false;
      }
    }
    try {
      localStorage.setItem(key, strVal);
      return true;
    } catch (e) {
      return false;
    }
  }

  async function removeItem(key) {
    if (!key) return false;
    _memCache.delete(key);
    try { localStorage.removeItem(key); } catch (e) { }
    const plugin = _getNativePlugin();
    if (plugin && isNativeAndroid()) {
      try {
        await plugin.remove({ key });
        return true;
      } catch (e) {
        return false;
      }
    }
    return true;
  }

  function listStoredKeys() {
    return SENSITIVE_KEYS.map((key) => ({
      key,
      present: Boolean(getItem(key)),
      backend: getBackendMode()
    }));
  }

  window.SecureStorage = {
    SENSITIVE_KEYS,
    isNativeAndroid,
    getBackendMode,
    init,
    getItem,
    getItemAsync,
    setItem,
    removeItem,
    listStoredKeys
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => { init(); });
    } else {
      init();
    }
  }
})(typeof window !== 'undefined' ? window : global);
