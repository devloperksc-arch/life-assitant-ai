// ============================================================
// TADASHI LifeOS — Android Native Lifecycle & PC-Link Bridge (M1)
// Handles Capacitor status bar, hardware back navigation,
// haptic feedback, and PC endpoint configuration (preventing the
// 127.0.0.1 loopback trap on Android devices).
// ============================================================

(function (window) {
  'use strict';

  const PC_ENDPOINT_KEY = 'tadashi_pc_endpoint';
  let _initialized = false;

  function isAndroidApp() {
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

  function isLoopbackUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return false;
    try {
      const parsed = new URL(rawUrl.trim());
      const host = parsed.hostname.toLowerCase();
      return host === '127.0.0.1' || host === 'localhost' || host === '::1' || host === '[::1]';
    } catch (e) {
      return /127\.0\.0\.1|localhost/i.test(rawUrl);
    }
  }

  function getPcEndpoint() {
    const stored = window.SecureStorage
      ? window.SecureStorage.getItem(PC_ENDPOINT_KEY)
      : (localStorage.getItem(PC_ENDPOINT_KEY) || '');
    if (stored) return stored;
    if (window.SyncEngine && typeof window.SyncEngine.getServerUrl === 'function') {
      const syncUrl = window.SyncEngine.getServerUrl();
      if (syncUrl && !(isAndroidApp() && isLoopbackUrl(syncUrl))) {
        return syncUrl;
      }
    }
    return isAndroidApp() ? '' : 'http://127.0.0.1:3000';
  }

  async function setPcEndpoint(url) {
    const clean = (url || '').trim().replace(/\/+$/, '');
    if (!clean) {
      if (window.SecureStorage) await window.SecureStorage.removeItem(PC_ENDPOINT_KEY);
      return { ok: true, url: '' };
    }

    let parsed;
    try {
      parsed = new URL(clean);
    } catch (e) {
      return { ok: false, error: 'Enter a valid http:// or https:// PC Sync URL (e.g. http://192.168.1.25:3000 or Tailscale URL).' };
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { ok: false, error: 'Only http:// (LAN/Tailscale) or https:// endpoints are supported.' };
    }

    if (isAndroidApp() && isLoopbackUrl(clean)) {
      return {
        ok: false,
        error: 'On Android, 127.0.0.1 / localhost points to the phone itself, not your PC. Use your PC LAN IP (e.g. http://192.168.x.x:3000) or Tailscale address.'
      };
    }

    if (window.SecureStorage) {
      await window.SecureStorage.setItem(PC_ENDPOINT_KEY, clean);
    } else {
      try { localStorage.setItem(PC_ENDPOINT_KEY, clean); } catch (e) { }
    }

    if (window.SyncEngine && typeof window.SyncEngine.setServerUrl === 'function') {
      window.SyncEngine.setServerUrl(clean);
    }

    return { ok: true, url: clean };
  }

  async function testPcConnection(candidateUrl) {
    const target = (candidateUrl || getPcEndpoint() || '').trim().replace(/\/+$/, '');
    if (!target) {
      return {
        ok: false,
        state: 'offline',
        error: 'No PC Sync URL configured. Running in standalone Android offline-first mode.'
      };
    }

    if (isAndroidApp() && isLoopbackUrl(target)) {
      return {
        ok: false,
        state: 'invalid_loopback',
        error: '127.0.0.1 refers to this Android phone, not your PC.'
      };
    }

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 4000) : null;
    try {
      const res = await fetch(`${target}/health`, {
        method: 'GET',
        signal: controller ? controller.signal : undefined
      });
      if (timer) clearTimeout(timer);
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        return { ok: true, state: 'pc_online', endpoint: target, health: data };
      }
      return { ok: false, state: 'offline', endpoint: target, error: `PC returned HTTP ${res.status}` };
    } catch (err) {
      if (timer) clearTimeout(timer);
      return { ok: false, state: 'offline', endpoint: target, error: err.message || 'PC unreachable' };
    }
  }

  function haptic(durationMs = 12) {
    try {
      const cap = window.Capacitor;
      if (cap && cap.Plugins && cap.Plugins.Haptics) {
        cap.Plugins.Haptics.impact({ style: durationMs >= 20 ? 'MEDIUM' : 'LIGHT' }).catch(() => {});
        return;
      }
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(durationMs);
      }
    } catch (e) { }
  }

  function _handleAndroidBackButton() {
    // 1. Close topmost open modal if visible
    const modalIds = [
      { id: 'api-key-modal', close: () => typeof window.closeApiKeyModal === 'function' && window.closeApiKeyModal() },
      { id: 'shared-voice-modal', close: () => typeof window.closeVoiceModal === 'function' && window.closeVoiceModal() },
      { id: 'mobile-domains-modal', close: () => typeof window.closeMobileDomains === 'function' && window.closeMobileDomains() },
      { id: 'quick-add-modal', close: () => typeof window.closeQuickAdd === 'function' && window.closeQuickAdd() },
      { id: 'domain-detail-modal', close: () => typeof window.closeDomainModal === 'function' && window.closeDomainModal() }
    ];

    for (const item of modalIds) {
      const el = document.getElementById(item.id);
      if (el && !el.classList.contains('hidden')) {
        item.close();
        return;
      }
    }

    // 2. Exit dedicated mobile domain detail view if visible
    const mobileDomainView = document.getElementById('mobile-domain-view');
    if (mobileDomainView && !mobileDomainView.classList.contains('hidden')) {
      if (typeof window.closeMobileDomainView === 'function') {
        window.closeMobileDomainView(false);
      } else {
        mobileDomainView.classList.add('hidden');
      }
      return;
    }

    // 3. Exit dedicated mobile sub-screen (chat / settings) back to Focus
    const mobileChatView = document.getElementById('mobile-chat-view');
    if (mobileChatView && !mobileChatView.classList.contains('hidden')) {
      if (typeof window.switchMobileNav === 'function') {
        window.switchMobileNav('focus');
        return;
      }
    }

    // 4. At root dashboard: minimize/exit cleanly via Capacitor App plugin
    try {
      const appPlugin = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
      if (appPlugin && typeof appPlugin.exitApp === 'function') {
        appPlugin.exitApp();
      }
    } catch (e) { }
  }

  async function init() {
    if (_initialized) return;
    _initialized = true;

    if (window.SecureStorage && typeof window.SecureStorage.init === 'function') {
      await window.SecureStorage.init();
    }

    if (isAndroidApp()) {
      document.documentElement.classList.add('tadashi-native-android');
      try {
        const statusBar = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.StatusBar;
        if (statusBar) {
          await statusBar.setStyle({ style: 'DARK' }).catch(() => {});
          await statusBar.setBackgroundColor({ color: '#06080e' }).catch(() => {});
        }
      } catch (e) { }

      try {
        const appPlugin = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
        if (appPlugin && typeof appPlugin.addListener === 'function') {
          appPlugin.addListener('backButton', _handleAndroidBackButton);
        }
      } catch (e) { }
    }
  }

  function getStatus() {
    return {
      isAndroidApp: isAndroidApp(),
      secureStorageMode: window.SecureStorage ? window.SecureStorage.getBackendMode() : 'unavailable',
      pcEndpoint: getPcEndpoint(),
      hasLoopbackWarning: isAndroidApp() && isLoopbackUrl(getPcEndpoint())
    };
  }

  window.TadashiAndroidBridge = {
    isAndroidApp,
    isLoopbackUrl,
    getPcEndpoint,
    setPcEndpoint,
    testPcConnection,
    haptic,
    handleBackButton: _handleAndroidBackButton,
    init,
    getStatus
  };

  if (!window.haptic) {
    window.haptic = haptic;
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => { init(); });
    } else {
      init();
    }
  }
})(typeof window !== 'undefined' ? window : global);
