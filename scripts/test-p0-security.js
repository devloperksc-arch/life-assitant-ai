// scripts/test-p0-security.js
// P0 Security Regression Suite for TADASHI PC Standalone Server & Connector Proxy

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { startStaticServer, BIND_HOST } = require('./static-server');
const { isPrivateOrReservedIp, validateResolvedTarget, proxyConnectorRequest } = require('../server/src/connectors');

function rawHttpRequest({ port, method = 'GET', reqPath = '/', headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: reqPath, headers }, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
    });
    req.on('error', reject);
    if (body !== null) req.write(body);
    req.end();
  });
}

async function runTests() {
  console.log('--- RUNNING P0 SECURITY REGRESSION SUITE ---');

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'tadashi-p0-test-'));
  const dataDir = path.join(tmpRoot, 'data');
  const backupDir = path.join(dataDir, 'backups');
  const localDbFile = path.join(dataDir, 'tadashi-pc-db.json');

  // Copy real index.html or create minimal static file for root check
  fs.writeFileSync(path.join(tmpRoot, 'index.html'), '<html><body>TADASHI</body></html>', 'utf8');
  fs.writeFileSync(path.join(tmpRoot, '.env'), 'GEMINI_API_KEY=AIzaSyTestSecretShouldNeverLeak\n', 'utf8');

  const prevEnvKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'AIzaSyTestSecretShouldNeverLeak';

  const srv = await startStaticServer(0, {
    quiet: true,
    rootDir: tmpRoot,
    dataDir,
    backupDir,
    localDbFile
  });

  try {
    const addr = srv.server.address();
    assert.strictEqual(BIND_HOST, '127.0.0.1');
    assert.strictEqual(addr.address, '127.0.0.1', 'Static server MUST bind strictly to 127.0.0.1');
    console.log('✓ Test 1: Server binds strictly to loopback 127.0.0.1 (never 0.0.0.0)');

    // 2. /api/config & /api/env-config never expose geminiKey
    const cfgRes = await rawHttpRequest({ port: srv.port, reqPath: '/api/config' });
    assert.strictEqual(cfgRes.status, 410);
    assert.strictEqual(cfgRes.body.includes('AIzaSyTestSecretShouldNeverLeak'), false);
    assert.strictEqual(cfgRes.headers['access-control-allow-origin'], undefined);
    console.log('✓ Test 2: Raw geminiKey disclosure endpoint (/api/config) disabled');

    // 3. Foreign Origin & cross-site requests blocked with 403
    const evilOrigin = await rawHttpRequest({
      port: srv.port,
      reqPath: '/api/local-session',
      headers: { Origin: 'https://evil.example.com' }
    });
    assert.strictEqual(evilOrigin.status, 403);

    const crossSite = await rawHttpRequest({
      port: srv.port,
      reqPath: '/api/local-session',
      headers: { 'Sec-Fetch-Site': 'cross-site' }
    });
    assert.strictEqual(crossSite.status, 403);

    const badHost = await rawHttpRequest({
      port: srv.port,
      reqPath: '/health',
      headers: { Host: '192.168.1.50:8000' }
    });
    assert.strictEqual(badHost.status, 403);
    console.log('✓ Test 3: Foreign Origin, cross-site Sec-Fetch-Site, and non-loopback Host rejected (403)');

    // 4. Protected routes reject unauthenticated calls with 401
    for (const p of ['/api/local-db', '/api/connectors/secrets']) {
      const r = await rawHttpRequest({ port: srv.port, reqPath: p });
      assert.strictEqual(r.status, 401, `${p} GET must require X-Tadashi-Local-Token`);
    }
    for (const p of ['/api/local-db', '/api/connectors/fetch', '/api/ai/gemini-proxy']) {
      const r = await rawHttpRequest({ port: srv.port, method: 'POST', reqPath: p, body: '{}' });
      assert.strictEqual(r.status, 401, `${p} POST must require X-Tadashi-Local-Token`);
    }
    console.log('✓ Test 4: Sensitive local API routes strictly enforce X-Tadashi-Local-Token (401)');

    // 5. Same-origin session bootstrap succeeds without exposing GEMINI_API_KEY
    const sessRes = await rawHttpRequest({
      port: srv.port,
      reqPath: '/api/local-session',
      headers: { Origin: `http://127.0.0.1:${srv.port}` }
    });
    assert.strictEqual(sessRes.status, 200);
    assert.strictEqual(sessRes.headers['access-control-allow-origin'], `http://127.0.0.1:${srv.port}`);
    const sessData = JSON.parse(sessRes.body);
    assert.strictEqual(sessData.ok, true);
    assert.strictEqual(sessData.hasServerGeminiKey, true);
    assert.ok(sessData.localToken && sessData.localToken.length >= 32);
    assert.strictEqual(sessRes.body.includes('AIzaSyTestSecretShouldNeverLeak'), false);
    console.log('✓ Test 5: /api/local-session issues ephemeral token without disclosing API key');

    // 6. /api/local-db schema validation, secret stripping, and atomic backups
    const badSnap = await rawHttpRequest({
      port: srv.port,
      method: 'POST',
      reqPath: '/api/local-db',
      headers: { 'Content-Type': 'application/json', 'X-Tadashi-Local-Token': sessData.localToken },
      body: JSON.stringify({ lifeosDb: 'not-an-object' })
    });
    assert.strictEqual(badSnap.status, 400);

    const goodSnap1 = await rawHttpRequest({
      port: srv.port,
      method: 'POST',
      reqPath: '/api/local-db',
      headers: { 'Content-Type': 'application/json', 'X-Tadashi-Local-Token': sessData.localToken },
      body: JSON.stringify({
        version: 1,
        updatedAt: 1000,
        apiKeys: { gemini: 'should_be_stripped' },
        lifeosDb: { tasks: [{ id: 1, title: 'Verify P0' }] }
      })
    });
    assert.strictEqual(goodSnap1.status, 200);

    const goodSnap2 = await rawHttpRequest({
      port: srv.port,
      method: 'POST',
      reqPath: '/api/local-db',
      headers: { 'Content-Type': 'application/json', 'X-Tadashi-Local-Token': sessData.localToken },
      body: JSON.stringify({
        version: 1,
        updatedAt: 2000,
        lifeosDb: { tasks: [{ id: 1, title: 'Verify P0 v2' }] }
      })
    });
    assert.strictEqual(goodSnap2.status, 200);

    const savedDisk = JSON.parse(fs.readFileSync(localDbFile, 'utf8'));
    assert.strictEqual(savedDisk.apiKeys, undefined, 'apiKeys must be stripped before disk write');
    assert.strictEqual(savedDisk.updatedAt, 2000);
    const backups = fs.readdirSync(backupDir);
    assert.ok(backups.length >= 1, 'Atomic rolling backup must be created before overwrite');
    console.log('✓ Test 6: /api/local-db enforces schema, strips secrets, and rotates backups');

    // 7. Connector SSRF private IP & redirect blocking
    for (const ip of ['127.0.0.1', '10.0.0.5', '172.16.4.2', '192.168.1.1', '169.254.169.254', '100.64.0.1', '::1', 'fc00::1', 'fe80::1']) {
      assert.strictEqual(isPrivateOrReservedIp(ip), true, `Expected ${ip} to be blocked`);
    }
    assert.strictEqual(isPrivateOrReservedIp('8.8.8.8'), false);
    const loopbackCheck = await validateResolvedTarget('http://127.0.0.1:8000/api/local-db');
    assert.strictEqual(loopbackCheck.ok, false, 'Default connector proxy must block loopback targets');

    // Spin up tiny redirect server to test redirect blocking with explicit allowLoopback
    const redirectSrv = http.createServer((req, res) => {
      res.writeHead(302, { Location: 'http://169.254.169.254/latest/meta-data/' });
      res.end();
    });
    await new Promise(r => redirectSrv.listen(0, '127.0.0.1', r));
    const rPort = redirectSrv.address().port;
    try {
      const redirRes = await proxyConnectorRequest({
        url: `http://127.0.0.1:${rPort}/start`,
        method: 'GET',
        allowLoopback: true
      });
      assert.strictEqual(redirRes.ok, false);
      assert.ok(redirRes.error.includes('redirect'));
    } finally {
      redirectSrv.close();
    }
    console.log('✓ Test 7: Connector SSRF private IP detection & 3xx redirect blocking verified');

    console.log('\n======================================================');
    console.log('ALL 7 P0 SECURITY REGRESSION TESTS PASSED!');
    console.log('======================================================\n');
  } finally {
    if (prevEnvKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevEnvKey;
    if (srv.masterStore) srv.masterStore.close();
    srv.server.closeAllConnections?.();
    await new Promise(r => srv.server.close(r));
    fs.rmSync(tmpRoot, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 });
  }
}

runTests().catch((err) => {
  console.error('✗ P0 SECURITY TEST FAILED:', err);
  process.exit(1);
});
