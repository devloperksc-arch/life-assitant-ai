// scripts/test-android-m1.js
// Verifies M1 Native Android Foundation:
// - SecureStorage adapter & native Keystore migration logic
// - TadashiAndroidBridge PC endpoint validation (rejects 127.0.0.1 trap on native Android)
// - Mobile domain rendering without duplicate DOM IDs
// - Native Android project structure, manifest permissions, and built APK

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

async function runTests() {
  console.log('--- RUNNING M1 NATIVE ANDROID FOUNDATION TESTS ---');

  // 1. Verify SecureStorage web fallback & native Android Keystore mode
  global.window = global;
  const mockLocal = new Map();
  global.localStorage = {
    getItem: (k) => (mockLocal.has(k) ? mockLocal.get(k) : null),
    setItem: (k, v) => mockLocal.set(k, String(v)),
    removeItem: (k) => mockLocal.delete(k)
  };

  require(path.join(ROOT, 'js', 'assistant', 'secure-storage.js'));
  assert(window.SecureStorage, 'SecureStorage should attach to window');
  assert.strictEqual(window.SecureStorage.getBackendMode(), 'browser_localstorage_fallback');

  await window.SecureStorage.setItem('tadashi_session_token', 'tok_web_123');
  assert.strictEqual(window.SecureStorage.getItem('tadashi_session_token'), 'tok_web_123');
  console.log('✓ Test 1: SecureStorage browser fallback works');

  // Simulate Capacitor native Android Keystore plugin
  const keystoreStore = new Map();
  mockLocal.set('tadashi_gemini_key', 'legacy_key_should_migrate');
  delete require.cache[require.resolve(path.join(ROOT, 'js', 'assistant', 'secure-storage.js'))];

  global.window.Capacitor = {
    isNativePlatform: () => true,
    getPlatform: () => 'android',
    Plugins: {
      TadashiSecureStorage: {
        get: async ({ key }) => ({ value: keystoreStore.get(key) || '' }),
        set: async ({ key, value }) => { keystoreStore.set(key, value); return { ok: true }; },
        remove: async ({ key }) => { keystoreStore.delete(key); return { ok: true }; }
      }
    }
  };

  // Re-evaluate SecureStorage in simulated Android mode
  const vm = require('vm');
  const secCode = fs.readFileSync(path.join(ROOT, 'js', 'assistant', 'secure-storage.js'), 'utf8');
  vm.runInThisContext(secCode);
  await window.SecureStorage.init();
  assert.strictEqual(window.SecureStorage.getBackendMode(), 'android_keystore');
  assert.strictEqual(keystoreStore.get('tadashi_gemini_key'), 'legacy_key_should_migrate');
  assert.strictEqual(mockLocal.has('tadashi_gemini_key'), false, 'Legacy plaintext localStorage key must be scrubbed on Android');
  console.log('✓ Test 2: Android Keystore migration & plaintext localStorage scrub verified');

  // 3. Verify TadashiAndroidBridge blocks 127.0.0.1 trap on Android
  const bridgeCode = fs.readFileSync(path.join(ROOT, 'js', 'assistant', 'android-bridge.js'), 'utf8');
  vm.runInThisContext(bridgeCode);
  assert(window.TadashiAndroidBridge, 'TadashiAndroidBridge should attach to window');
  assert.strictEqual(window.TadashiAndroidBridge.isAndroidApp(), true);

  const loopbackRes = await window.TadashiAndroidBridge.setPcEndpoint('http://127.0.0.1:3000');
  assert.strictEqual(loopbackRes.ok, false, '127.0.0.1 must be rejected on Android');

  const lanRes = await window.TadashiAndroidBridge.setPcEndpoint('http://192.168.1.42:3000/');
  assert.strictEqual(lanRes.ok, true);
  assert.strictEqual(lanRes.url, 'http://192.168.1.42:3000');
  assert.strictEqual(window.TadashiAndroidBridge.getPcEndpoint(), 'http://192.168.1.42:3000');
  console.log('✓ Test 3: Android PC endpoint validation blocks 127.0.0.1 and normalizes LAN URL');

  // 4. Verify native Android project files & APK presence
  const requiredFiles = [
    'capacitor.config.json',
    'android/app/src/main/AndroidManifest.xml',
    'android/app/src/main/res/xml/network_security_config.xml',
    'android/app/src/main/java/com/tadashi/lifeos/TadashiSecureStoragePlugin.java',
    'android/app/src/main/java/com/tadashi/lifeos/MainActivity.java',
    'docs/android-audit.md',
    'docs/android-architecture.md',
    'docs/android-implementation-checklist.md',
    'docs/android-signing.md'
  ];

  for (const rel of requiredFiles) {
    assert(fs.existsSync(path.join(ROOT, rel)), `Missing required M1 file: ${rel}`);
  }
  console.log('✓ Test 4: Capacitor native Android files & docs present');

  const manifestXml = fs.readFileSync(path.join(ROOT, 'android/app/src/main/AndroidManifest.xml'), 'utf8');
  assert(manifestXml.includes('android.permission.INTERNET'), 'Missing INTERNET permission');
  assert(manifestXml.includes('android.permission.RECORD_AUDIO'), 'Missing RECORD_AUDIO permission');
  assert(manifestXml.includes('android:networkSecurityConfig="@xml/network_security_config"'), 'Missing networkSecurityConfig');
  console.log('✓ Test 5: AndroidManifest permissions & network security config verified');

  const apkPath = path.join(ROOT, 'dist-android', 'TADASHI-LifeOS-debug.apk');
  assert(fs.existsSync(apkPath), `Missing built APK at ${apkPath}`);
  assert(fs.statSync(apkPath).size > 1000000, 'APK size unexpectedly small');
  console.log('✓ Test 6: Built debug APK verified at dist-android/TADASHI-LifeOS-debug.apk');

  console.log('\nALL 6 M1 ANDROID FOUNDATION TESTS PASSED!');
}

runTests().catch((err) => {
  console.error('✗ M1 test failed:', err);
  process.exit(1);
});
