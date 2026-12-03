// scripts/test-connect-domain.js
// Verifies Android Domain 24 Connect, Phone Mic -> Laptop SyncEngine API, and Android API key fixes

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

async function runTests() {
  console.log('--- RUNNING ANDROID CONNECT & API KEY FIX TESTS ---');

  // 1. Verify SecureStorage async hydration + AI.getKeyAsync / AI.setKeyAsync auto-detection
  const mockLocal = new Map();
  const keystoreStore = new Map([['tadashi_gemini_key', 'AIzaSyFromAndroidKeystore123456']]);
  let bridgeDelayResolved = false;

  const sandbox = {
    window: null,
    localStorage: {
      getItem: (k) => (mockLocal.has(k) ? mockLocal.get(k) : null),
      setItem: (k, v) => mockLocal.set(k, String(v)),
      removeItem: (k) => mockLocal.delete(k)
    },
    navigator: { onLine: true },
    document: {
      readyState: 'complete',
      documentElement: { scrollTop: 0, classList: { add() {} } },
      body: { scrollTop: 0 },
      getElementById: () => null,
      addEventListener: () => {},
      dispatchEvent: () => {}
    },
    CustomEvent: function CustomEvent(type, init) { this.type = type; this.detail = init && init.detail; },
    Capacitor: {
      isNativePlatform: () => true,
      getPlatform: () => 'android',
      Plugins: {
        TadashiSecureStorage: {
          get: async ({ key }) => {
            await new Promise(r => setTimeout(r, 15));
            bridgeDelayResolved = true;
            return { value: keystoreStore.get(key) || '' };
          },
          set: async ({ key, value }) => { keystoreStore.set(key, value); return { ok: true }; },
          remove: async ({ key }) => { keystoreStore.delete(key); return { ok: true }; }
        }
      }
    },
    console,
    setTimeout,
    clearTimeout,
    URL,
    Date
  };
  sandbox.window = sandbox;
  sandbox.dispatchEvent = () => {};
  vm.createContext(sandbox);

  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'assistant', 'secure-storage.js'), 'utf8'), sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'assistant', 'android-bridge.js'), 'utf8'), sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'lib', 'ai.js'), 'utf8'), sandbox);
  assert(sandbox.AI, 'ai.js must attach AI directly onto window/sandbox');

  // Even before sync read finishes on boot, getKeyAsync awaits SecureStorage.init()
  const hydratedGemini = await sandbox.AI.getKeyAsync('gemini');
  assert.strictEqual(bridgeDelayResolved, true, 'AI.getKeyAsync must await async Keystore bridge init');
  assert.strictEqual(hydratedGemini, 'AIzaSyFromAndroidKeystore123456');
  console.log('✓ Test 1: AI.getKeyAsync hydrates AndroidKeyStore keys cleanly without boot race');

  // Calling setKeyAsync with explicit mismatched tab ('openai') + Gemini prefix must route cleanly to 'gemini'
  const setRes = await sandbox.AI.setKeyAsync('AIzaSyUpdatedPhoneKey9876543210', 'openai');
  assert.strictEqual(setRes.ok, true);
  assert.strictEqual(setRes.provider, 'gemini', 'Auto-detected Gemini key must override stale tab selection');
  assert.strictEqual(keystoreStore.get('tadashi_gemini_key'), 'AIzaSyUpdatedPhoneKey9876543210');
  assert.strictEqual(mockLocal.has('tadashi_gemini_key'), false, 'Plaintext localStorage must stay clean on Android');
  console.log('✓ Test 2: AI.setKeyAsync auto-detects Gemini key cleanly into AndroidKeyStore');

  // 2. Verify index.html modal fix & Domain 24 registration
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert(html.includes('switchApiKeyTab(\'gemini\', true)'), 'Auto-detect tab switch must preserve typed/pasted input');
  assert(html.includes('items-start sm:items-center'), 'API Key modal must scroll cleanly with soft keyboard open');
  assert(html.includes("{ id: 'connect', num: '24'"), 'DOMAINS array in index.html must register Domain 24 (connect)');
  assert(html.includes("openDomainPage('connect')"), 'Mobile Quick Screen & desktop nav must expose Connect domain');
  console.log('✓ Test 3: index.html API key modal wipe/scroll fixes & Domain 24 verified');

  // 3. Verify SyncEngine Connect methods (sendVoiceTranscript, pingConnectGateway, sendPhoneSnapshotToPc)
  sandbox.Capacitor.isNativePlatform = () => false;
  sandbox.setInterval = () => 0;
  sandbox.clearInterval = () => {};
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'assistant', 'android-local-store.js'), 'utf8'), sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'assistant', 'sync-engine.js'), 'utf8'), sandbox);
  await sandbox.TadashiLocalStore.init();
  await sandbox.TadashiLocalStore.setSyncState({
    pcEndpoint: 'http://192.168.1.50:3443',
    deviceId: 'dev_android_connect',
    state: 'up_to_date'
  });
  await sandbox.SyncEngine.setSessionToken('devtok_connect_abc');
  sandbox.DB = {
    getAll: () => ({
      tasks: [{ id: 't_phone_1', title: 'Task captured on phone', status: 'todo' }],
      memories: [{ id: 'm_phone_1', content: 'Remember to bring charger' }]
    })
  };

  const calls = [];
  const fakeFetch = async (url, opts = {}) => {
    calls.push({ url, method: opts.method || 'GET', body: opts.body ? JSON.parse(opts.body) : null });
    if (url.endsWith('/v1/connect/voice')) {
      return { ok: true, status: 200, json: async () => ({ ok: true, seq: 2, isFinal: true }) };
    }
    if (url.endsWith('/v1/connect/ping')) {
      const firstPing = calls.filter(c => c.url.endsWith('/v1/connect/ping')).length === 1;
      return {
        ok: true,
        status: 200,
        json: async () => ({ ok: true, commands: firstPing ? [{ id: 'cmd_1', type: 'pull_all_from_phone' }] : [] })
      };
    }
    return { ok: false, status: 404, json: async () => ({ ok: false }) };
  };

  const voiceOut = await sandbox.SyncEngine.sendVoiceTranscript({
    text: 'Check bike service status',
    isFinal: true,
    lang: 'en-IN',
    mode: 'display_only'
  }, fakeFetch);
  assert.strictEqual(voiceOut.ok, true);
  assert(calls.some(c => c.url === 'http://192.168.1.50:3443/v1/connect/voice' && c.body.text === 'Check bike service status'));

  sandbox.SyncEngine.syncNow = async () => ({ ok: true, pushedCount: 2, pulledCount: 0 });
  const pingOut = await sandbox.SyncEngine.pingConnectGateway({ micActive: true }, fakeFetch);
  assert.strictEqual(pingOut.ok, true);
  const opsAfterSnapshot = await sandbox.TadashiLocalStore.getPendingOutbox({ limit: 50 });
  assert(opsAfterSnapshot.operations.some(op => op.entityId === 't_phone_1'), 'Phone snapshot must stage phone tasks for PC');
  console.log('✓ Test 4: SyncEngine.sendVoiceTranscript, pingConnectGateway, and sendPhoneSnapshotToPc verified');

  // 4. Verify renderDomainPage('connect') renders cleanly in Android domain-pages.js
  const renderBox = { innerHTML: '', classList: { remove() {}, add() {} }, style: {} };
  sandbox.document.getElementById = (id) => (id === 'view-domain-page' ? renderBox : null);
  sandbox.document.querySelectorAll = () => [];
  sandbox.document.querySelector = () => null;
  sandbox.document.documentElement = { scrollTop: 0 };
  sandbox.document.body = { scrollTop: 0 };
  sandbox.scrollTo = () => {};
  sandbox.history = { pushState: () => {} };
  sandbox.requestAnimationFrame = (fn) => fn();
  sandbox.Utils = { escapeHtml: (s) => String(s || ''), timeNow: () => '12:00' };
  sandbox.DOMAINS = [{ id: 'connect', num: '24', name: 'Connect · Phone ↔ PC', cat: 'systems', icon: 'phonelink', emoji: '🔗', color: '#00d4ff' }];

  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'domain-pages.js'), 'utf8'), sandbox);
  sandbox.openDomainPage('connect', false);
  assert(renderBox.innerHTML.includes('Live Phone Mic → Laptop Display'), 'Connect domain must render Live Phone Mic controls');
  assert(renderBox.innerHTML.includes('connect-inline-api-key'), 'Connect domain must include direct API key bar');
  console.log('✓ Test 5: Android Domain 24 (connect) rendered cleanly');

  console.log('\nALL 5 ANDROID CONNECT & API KEY TESTS PASSED!');
}

runTests().catch((err) => {
  console.error('ANDROID CONNECT TEST FAILURE:', err);
  process.exit(1);
});
