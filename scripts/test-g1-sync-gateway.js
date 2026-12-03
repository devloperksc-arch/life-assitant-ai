// scripts/test-g1-sync-gateway.js
// Gate G1.2 Comprehensive Tests for /v1 Sync Gateway & QR Device Pairing

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { MasterStore } = require('../server/src/db/master-store');
const { PCExecutionService } = require('../server/src/agent/pc-execution-service');
const { startV1Gateway } = require('../server/src/sync/v1-gateway');

function reqJson(baseUrl, { method = 'GET', reqPath = '/v1/health', headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const u = new URL(reqPath, baseUrl);
    const payload = body !== null ? (typeof body === 'string' ? body : JSON.stringify(body)) : null;
    const h = { 'X-Tadashi-Contract': '1', ...headers };
    if (payload !== null && !h['Content-Type']) h['Content-Type'] = 'application/json';
    const req = http.request({
      hostname: u.hostname,
      port: u.port,
      method,
      path: u.pathname + u.search,
      headers: h
    }, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(data); } catch (e) {}
        resolve({ status: res.statusCode, headers: res.headers, body: data, json });
      });
    });
    req.on('error', reject);
    if (payload !== null) req.write(payload);
    req.end();
  });
}

async function runTests() {
  console.log('--- RUNNING GATE G1.2 /v1 SYNC GATEWAY & PAIRING TESTS ---');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tadashi-g1-gw-'));
  const dbPath = path.join(tmpDir, 'master.db');
  const agentStorePath = path.join(tmpDir, 'agent.json');

  let store = new MasterStore({ dbPath });
  let pcExec = new PCExecutionService({ rootDir: tmpDir, dataDir: tmpDir, storeFile: agentStorePath });
  let gw = await startV1Gateway({ port: 0, masterStore: store, pcExecService: pcExec, quiet: true });

  try {
    // 1. Minimal healthcheck exposes zero secrets
    const health = await reqJson(gw.baseUrl, { reqPath: '/v1/health' });
    assert.strictEqual(health.status, 200);
    assert.strictEqual(health.json.contractVersion, 1);
    assert.ok(health.json.serverFingerprint.startsWith('tadashi-fp-'));
    console.log('✓ Test 1: /v1/health returns minimal safe metadata');

    // 2. Reject desktop-only local token & wrong contract version
    const localTokAttempt = await reqJson(gw.baseUrl, {
      reqPath: '/v1/device/status',
      headers: { 'X-Tadashi-Local-Token': 'desktop_local_tok' }
    });
    assert.strictEqual(localTokAttempt.status, 401);

    const badContract = await reqJson(gw.baseUrl, {
      reqPath: '/v1/health',
      headers: { 'X-Tadashi-Contract': '99' }
    });
    assert.strictEqual(badContract.status, 400);
    console.log('✓ Test 2: Desktop local token rejected and X-Tadashi-Contract enforced');

    // 3. Pairing lifecycle requires PC owner approval & is single-use
    const startRes = await reqJson(gw.baseUrl, {
      method: 'POST',
      reqPath: '/v1/device/pair/start',
      body: { deviceName: 'Pixel 9', platform: 'android', requestedScopes: ['sync.read', 'sync.write'] }
    });
    assert.strictEqual(startRes.status, 200);
    const { challengeId, challengeToken } = startRes.json;

    // Confirm before owner approval MUST fail
    const unapprovedConfirm = await reqJson(gw.baseUrl, {
      method: 'POST',
      reqPath: '/v1/device/pair/confirm',
      body: { challengeId, challengeToken, deviceId: 'dev_android_pixel9', deviceName: 'Pixel 9' }
    });
    assert.strictEqual(unapprovedConfirm.status, 403);
    assert.strictEqual(unapprovedConfirm.json.code, 'PAIRING_OWNER_APPROVAL_REQUIRED');

    // Approve on PC
    const approveRes = await reqJson(gw.baseUrl, {
      method: 'POST',
      reqPath: '/v1/device/pair/approve',
      body: { challengeId }
    });
    assert.strictEqual(approveRes.status, 200);

    // Confirm succeeds
    const confirmRes = await reqJson(gw.baseUrl, {
      method: 'POST',
      reqPath: '/v1/device/pair/confirm',
      body: { challengeId, challengeToken, deviceId: 'dev_android_pixel9', deviceName: 'Pixel 9' }
    });
    assert.strictEqual(confirmRes.status, 200);
    assert.strictEqual(confirmRes.json.userId, 'user_krishna');
    const deviceToken = confirmRes.json.deviceToken;
    assert.ok(deviceToken && deviceToken.startsWith('tdsh_'));

    // Double-use / replay rejected
    const replayConfirm = await reqJson(gw.baseUrl, {
      method: 'POST',
      reqPath: '/v1/device/pair/confirm',
      body: { challengeId, challengeToken, deviceId: 'dev_android_other' }
    });
    assert.strictEqual(replayConfirm.status, 409);
    assert.strictEqual(replayConfirm.json.code, 'PAIRING_ALREADY_USED');
    console.log('✓ Test 3: Owner-approved QR pairing & single-use replay protection verified');

    const authHeaders = { Authorization: `Bearer ${deviceToken}` };

    // 4. Scope enforcement (agent.jobs.submit was NOT granted)
    const scopeDenied = await reqJson(gw.baseUrl, {
      method: 'POST',
      reqPath: '/v1/agent/jobs',
      headers: authHeaders,
      body: { intent: 'Metrics', steps: [{ toolName: 'pc.system.metrics', args: {} }] }
    });
    assert.strictEqual(scopeDenied.status, 403);
    assert.strictEqual(scopeDenied.json.code, 'INSUFFICIENT_SCOPE');

    // Batch overflow (>100 ops) -> 413
    const tooManyOps = Array.from({ length: 101 }, () => ({
      opId: crypto.randomUUID(),
      deviceId: 'dev_android_pixel9',
      entityId: 'task_overflow',
      domain: 'tasks',
      operation: 'create',
      baseVersion: 0,
      payload: { title: 'x' },
      createdAt: new Date().toISOString()
    }));
    const overflowRes = await reqJson(gw.baseUrl, {
      method: 'POST',
      reqPath: '/v1/sync/push',
      headers: authHeaders,
      body: { operations: tooManyOps }
    });
    assert.strictEqual(overflowRes.status, 413);
    console.log('✓ Test 4: Scope check (403) and batch size overflow (413) verified');

    // 5. Push create + local_only block + duplicate opId dedupe
    const opCreateId = crypto.randomUUID();
    const opLocalOnlyId = crypto.randomUUID();
    const push1 = await reqJson(gw.baseUrl, {
      method: 'POST',
      reqPath: '/v1/sync/push',
      headers: authHeaders,
      body: {
        operations: [
          {
            opId: opCreateId,
            deviceId: 'dev_android_pixel9',
            entityId: 'task_g1_sync_1',
            domain: 'tasks',
            operation: 'create',
            baseVersion: 0,
            payload: { id: 'task_g1_sync_1', title: 'Sync from Pixel', geminiKey: 'SHOULD_STRIP' },
            createdAt: new Date().toISOString()
          },
          {
            opId: opLocalOnlyId,
            deviceId: 'dev_android_pixel9',
            entityId: 'notes_priv_1',
            domain: 'notes',
            operation: 'create',
            baseVersion: 0,
            privacyClass: 'local_only',
            payload: { text: 'Stay on phone' },
            createdAt: new Date().toISOString()
          }
        ]
      }
    });
    assert.strictEqual(push1.status, 200);
    assert.strictEqual(push1.json.results[0].status, 'applied');
    assert.strictEqual(push1.json.results[0].canonicalVersion, 1);
    assert.strictEqual(push1.json.results[1].status, 'rejected');
    assert.strictEqual(push1.json.results[1].code, 'LOCAL_ONLY_BLOCKED');

    // Replay same opCreateId -> duplicate, same canonicalVersion
    const seqBeforeReplay = store.getMetadata().serverSeq;
    const pushDup = await reqJson(gw.baseUrl, {
      method: 'POST',
      reqPath: '/v1/sync/push',
      headers: authHeaders,
      body: {
        operations: [
          {
            opId: opCreateId,
            deviceId: 'dev_android_pixel9',
            entityId: 'task_g1_sync_1',
            domain: 'tasks',
            operation: 'create',
            baseVersion: 0,
            payload: { id: 'task_g1_sync_1', title: 'Sync from Pixel' },
            createdAt: new Date().toISOString()
          }
        ]
      }
    });
    assert.strictEqual(pushDup.json.results[0].status, 'duplicate');
    assert.strictEqual(store.getMetadata().serverSeq, seqBeforeReplay, 'Replay must not advance serverSeq');
    console.log('✓ Test 5: Exact-once opId deduplication, secret redaction, and local_only blocking verified');

    // 6. Version conflict + resolution + tombstone delete
    // Update on PC directly (advances canonicalVersion to 2)
    store.upsertRecord({ domain: 'tasks', entityId: 'task_g1_sync_1', content: { id: 'task_g1_sync_1', title: 'Edited on PC' } });

    // Android pushes stale baseVersion: 1 -> conflict!
    const pushConflict = await reqJson(gw.baseUrl, {
      method: 'POST',
      reqPath: '/v1/sync/push',
      headers: authHeaders,
      body: {
        operations: [{
          opId: crypto.randomUUID(),
          deviceId: 'dev_android_pixel9',
          entityId: 'task_g1_sync_1',
          domain: 'tasks',
          operation: 'update',
          baseVersion: 1,
          payload: { id: 'task_g1_sync_1', title: 'Edited offline on Android' },
          createdAt: new Date().toISOString()
        }]
      }
    });
    assert.strictEqual(pushConflict.json.results[0].status, 'conflict');
    assert.strictEqual(pushConflict.json.conflicts.length, 1);
    const conflictId = pushConflict.json.conflicts[0].conflictId;

    const listConf = await reqJson(gw.baseUrl, { reqPath: '/v1/sync/conflicts', headers: authHeaders });
    assert.strictEqual(listConf.json.conflicts.length, 1);

    const resolveConf = await reqJson(gw.baseUrl, {
      method: 'POST',
      reqPath: `/v1/sync/conflicts/${conflictId}/resolve`,
      headers: authHeaders,
      body: { choice: 'keep_phone' }
    });
    assert.strictEqual(resolveConf.status, 200);
    assert.strictEqual(resolveConf.json.content.title, 'Edited offline on Android');
    const latestVersion = resolveConf.json.canonicalVersion;

    // Tombstone delete
    const pushDelete = await reqJson(gw.baseUrl, {
      method: 'POST',
      reqPath: '/v1/sync/push',
      headers: authHeaders,
      body: {
        operations: [{
          opId: crypto.randomUUID(),
          deviceId: 'dev_android_pixel9',
          entityId: 'task_g1_sync_1',
          domain: 'tasks',
          operation: 'delete',
          baseVersion: latestVersion,
          payload: {},
          createdAt: new Date().toISOString()
        }]
      }
    });
    assert.strictEqual(pushDelete.json.results[0].status, 'applied');

    // Paginated pull verifies ordered changes & tombstone
    const pull1 = await reqJson(gw.baseUrl, { reqPath: '/v1/sync/pull?cursor=0&limit=2', headers: authHeaders });
    const pull2 = await reqJson(gw.baseUrl, { reqPath: `/v1/sync/pull?cursor=${pull1.json.nextCursor}&limit=10`, headers: authHeaders });
    const allChanges = [...pull1.json.changes, ...pull2.json.changes];
    assert.ok(allChanges.some(c => c.entityId === 'task_g1_sync_1' && c.operation === 'delete' && c.deletedAt));
    assert.strictEqual(JSON.stringify(allChanges).includes('SHOULD_STRIP'), false);
    console.log('✓ Test 6: Compare-and-swap conflict, resolution, paginated pull, and tombstone verified');

    // 7. Restart persistence & immediate device revocation
    await new Promise(r => gw.server.close(r));
    store.close();

    store = new MasterStore({ dbPath });
    pcExec = new PCExecutionService({ rootDir: tmpDir, dataDir: tmpDir, storeFile: agentStorePath });
    gw = await startV1Gateway({ port: 0, masterStore: store, pcExecService: pcExec, quiet: true });

    const statusAfterRestart = await reqJson(gw.baseUrl, { reqPath: '/v1/device/status', headers: authHeaders });
    assert.strictEqual(statusAfterRestart.status, 200);
    assert.strictEqual(statusAfterRestart.json.deviceId, 'dev_android_pixel9');

    const revRes = store.revokeDevice('dev_android_pixel9');
    assert.strictEqual(revRes.ok, true);

    const deniedAfterRevoke = await reqJson(gw.baseUrl, { reqPath: '/v1/sync/pull?cursor=0', headers: authHeaders });
    assert.strictEqual(deniedAfterRevoke.status, 403);
    assert.strictEqual(deniedAfterRevoke.json.code, 'DEVICE_REVOKED');
    console.log('✓ Test 7: Restart persistence and immediate device revocation verified');

    console.log('\n======================================================');
    console.log('ALL 7 GATE G1.2 /v1 SYNC GATEWAY & PAIRING TESTS PASSED!');
    console.log('======================================================\n');
  } finally {
    gw.server.closeAllConnections?.();
    await new Promise(r => gw.server.close(r));
    store.close();
    try { fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 }); } catch (e) {}
  }
}

runTests().catch((err) => {
  console.error('✗ G1.2 TEST FAILED:', err);
  process.exit(1);
});
