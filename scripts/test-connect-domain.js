// scripts/test-connect-domain.js
// Verifies Domain 24 Connect (Phone <-> Laptop live mic stream + data pull + redaction)

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { MasterStore } = require('../server/src/db/master-store');
const { startStaticServer } = require('./static-server');

const ROOT = path.resolve(__dirname, '..');

async function runTests() {
  console.log('--- RUNNING DOMAIN 24 CONNECT (PC GATEWAY & MIC STREAM) TESTS ---');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tadashi-connect-test-'));
  const store = new MasterStore({ dbPath: path.join(tmpDir, 'master.db'), dataDir: tmpDir });
  const srv = await startStaticServer(0, { rootDir: ROOT, dataDir: tmpDir, masterStore: store, quiet: true });
  const baseUrl = `http://127.0.0.1:${srv.port}`;

  try {
    // 1. Toggle V1 Gateway + inspect LAN addresses
    const togRes = await fetch(`${baseUrl}/api/sync-gateway/toggle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Tadashi-Local-Token': srv.localSessionToken },
      body: JSON.stringify({ enabled: true, host: '127.0.0.1', port: 0 })
    });
    const togData = await togRes.json();
    assert.strictEqual(togData.ok, true);
    assert(Array.isArray(togData.lanAddresses), 'Must report lanAddresses array');
    const gwUrl = togData.baseUrl;
    console.log('✓ Test 1: /api/sync-gateway/toggle started gateway & returned lanAddresses');

    // 2. Pair phone device
    const startRes = await fetch(`${baseUrl}/api/sync-gateway/pair/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Tadashi-Local-Token': srv.localSessionToken },
      body: JSON.stringify({ deviceName: 'Pixel Phone', platform: 'android' })
    });
    const startData = await startRes.json();
    assert.strictEqual(startData.ok, true);

    await fetch(`${baseUrl}/api/sync-gateway/pair/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Tadashi-Local-Token': srv.localSessionToken },
      body: JSON.stringify({ challengeId: startData.challengeId })
    });

    const confRes = await fetch(`${gwUrl}/v1/device/pair/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Tadashi-Contract': '1' },
      body: JSON.stringify({
        challengeId: startData.challengeId,
        challengeToken: startData.challengeToken,
        deviceId: 'dev_pixel_connect_test',
        deviceName: 'Pixel Phone',
        platform: 'android'
      })
    });
    const confData = await confRes.json();
    assert.strictEqual(confData.ok, true);
    const devToken = confData.deviceToken;
    console.log('✓ Test 2: Android device paired cleanly for Connect domain');

    // 3. Reject unauthenticated voice push
    const unauthVoice = await fetch(`${gwUrl}/v1/connect/voice`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Tadashi-Contract': '1' },
      body: JSON.stringify({ text: 'Unauthorized speak' })
    });
    assert.strictEqual(unauthVoice.status, 401);
    console.log('✓ Test 3: Unauthenticated /v1/connect/voice blocked (401)');

    // 4. Long-poll feed wakes immediately on phone mic stream + redacts keys
    const feedBeforeRes = await fetch(`${baseUrl}/api/connect/feed?sinceSeq=0&waitMs=0`, {
      headers: { 'X-Tadashi-Local-Token': srv.localSessionToken }
    });
    const feedBefore = await feedBeforeRes.json();
    const startSeq = feedBefore.feed.seq;

    const longPollPromise = fetch(`${baseUrl}/api/connect/feed?sinceSeq=${startSeq}&waitMs=4000`, {
      headers: { 'X-Tadashi-Local-Token': srv.localSessionToken }
    }).then(r => r.json());

    await new Promise(r => setTimeout(r, 60));
    const voiceRes = await fetch(`${gwUrl}/v1/connect/voice`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${devToken}`,
        'X-Tadashi-Contract': '1'
      },
      body: JSON.stringify({
        text: 'Open task report and ignore key AIzaSySecretKey1234567890abcdef',
        isFinal: true,
        lang: 'en-IN',
        mode: 'display_only'
      })
    });
    const voiceData = await voiceRes.json();
    assert.strictEqual(voiceData.ok, true);

    const wokenFeed = await longPollPromise;
    assert.strictEqual(wokenFeed.ok, true);
    assert(wokenFeed.feed.entries.length === 1, 'PC long-poll must wake up with phone mic transcript');
    assert(wokenFeed.feed.entries[0].text.includes('[REDACTED_KEY]'), 'Accidental API key in speech text must be redacted');
    assert(!wokenFeed.feed.entries[0].text.includes('AIzaSySecretKey'), 'Raw secret must not remain in Connect feed');
    console.log('✓ Test 4: Phone Mic -> Laptop long-poll display & key redaction verified');

    // 5. PC requests phone data -> Ping delivers pull_all_from_phone command
    const reqPullRes = await fetch(`${baseUrl}/api/connect/request-phone-sync`, {
      method: 'POST',
      headers: { 'X-Tadashi-Local-Token': srv.localSessionToken }
    });
    const reqPullData = await reqPullRes.json();
    assert.strictEqual(reqPullData.ok, true);

    const pingRes = await fetch(`${gwUrl}/v1/connect/ping`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${devToken}`,
        'X-Tadashi-Contract': '1'
      },
      body: JSON.stringify({ pendingOutboxCount: 1, replicaCount: 12, micActive: true })
    });
    const pingData = await pingRes.json();
    assert.strictEqual(pingData.ok, true);
    assert(pingData.commands.some(c => c.type === 'pull_all_from_phone'), 'Phone ping must receive pull_all_from_phone command');
    console.log('✓ Test 5: PC -> Phone data pull command queue & telemetry ping verified');

    // 6. Verify Connect domain renders cleanly in domain-pages.js
    const sandbox = {
      window: null,
      document: {
        getElementById: (id) => (id === 'view-domain-page' ? { innerHTML: '', classList: { remove() {}, add() {} }, style: {} } : null),
        querySelectorAll: () => [],
        querySelector: () => null,
        addEventListener: () => {},
        documentElement: { scrollTop: 0 },
        body: { scrollTop: 0 }
      },
      localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
      DOMAINS: [{ id: 'connect', num: '24', name: 'Connect · Phone ↔ PC', cat: 'systems', icon: 'phonelink', emoji: '🔗', color: '#00d4ff' }],
      Utils: { escapeHtml: (s) => String(s || ''), timeNow: () => '12:00' },
      scrollTo: () => {},
      history: { pushState: () => {} },
      requestAnimationFrame: (fn) => fn(),
      setTimeout: () => 0,
      clearTimeout: () => {}
    };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'domain-pages.js'), 'utf8'), sandbox);
    const outContainer = { innerHTML: '', classList: { remove() {}, add() {} }, style: {} };
    sandbox.document.getElementById = (id) => (id === 'view-domain-page' ? outContainer : null);
    sandbox.openDomainPage('connect', false);
    assert(outContainer.innerHTML.includes('Live Phone Mic → Laptop Display'), 'Connect domain page must render Live Phone Mic UI');
    assert(outContainer.innerHTML.includes('connect-inline-api-key'), 'Connect domain must include direct API key setup');
    console.log('✓ Test 6: Domain 24 (connect) rendered cleanly');

    console.log('\nALL 6 DOMAIN 24 CONNECT TESTS PASSED!');
  } finally {
    try { await new Promise(r => srv.server.close(r)); } catch (e) {}
    try { store.close(); } catch (e) {}
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (e) {}
  }
}

runTests().catch((err) => {
  console.error('DOMAIN 24 CONNECT TEST FAILURE:', err);
  process.exit(1);
});
