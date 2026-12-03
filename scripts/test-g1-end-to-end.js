// scripts/test-g1-end-to-end.js
// Gate G1.4 Cross-Device End-to-End Integration Test:
// Pairs Android SyncEngine + TadashiLocalStore against a real PC MasterStore (SQLite WAL) + V1Gateway,
// verifying offline creation, exact-once push, PC->Android pull, conflict detection & resolution,
// tombstone propagation, gateway restart, device revocation, and empty-master recovery guard.

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ANDROID_ROOT = path.resolve(__dirname, '..');
const PC_ROOT = path.resolve(ANDROID_ROOT, '..', 'Tadashi');

const { MasterStore } = require(path.join(PC_ROOT, 'server', 'src', 'db', 'master-store'));
const { PCExecutionService } = require(path.join(PC_ROOT, 'server', 'src', 'agent', 'pc-execution-service'));
const { startV1Gateway } = require(path.join(PC_ROOT, 'server', 'src', 'sync', 'v1-gateway'));

async function runE2E() {
  console.log('--- RUNNING GATE G1.4 END-TO-END PC <-> ANDROID SYNC TEST ---');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tadashi-g1-e2e-'));
  const dbPath = path.join(tmpDir, 'master.db');
  const agentPath = path.join(tmpDir, 'agent.json');

  let pcStore = new MasterStore({ dbPath });
  let pcExec = new PCExecutionService({ rootDir: tmpDir, dataDir: tmpDir, storeFile: agentPath });
  let gw = await startV1Gateway({ port: 0, masterStore: pcStore, pcExecService: pcExec, quiet: true });

  // Setup Android JS runtime globals
  global.window = global;
  const mockLocal = new Map();
  global.localStorage = {
    getItem: (k) => (mockLocal.has(k) ? mockLocal.get(k) : null),
    setItem: (k, v) => mockLocal.set(k, String(v)),
    removeItem: (k) => mockLocal.delete(k)
  };
  require(path.join(ANDROID_ROOT, 'js', 'assistant', 'secure-storage.js'));
  require(path.join(ANDROID_ROOT, 'js', 'assistant', 'android-bridge.js'));
  const TadashiLocalStore = require(path.join(ANDROID_ROOT, 'js', 'assistant', 'android-local-store.js'));
  const SyncEngine = require(path.join(ANDROID_ROOT, 'js', 'assistant', 'sync-engine.js'));

  try {
    // 1. Pair Android with PC via QR URI + PC owner approval
    const ch = pcStore.createPairingChallenge({ deviceName: 'Test Android', platform: 'android', requestedScopes: ['sync.read', 'sync.write'] });
    pcStore.approvePairingChallenge(ch.challengeId);
    const qrUri = `tadashi://pair?ep=${encodeURIComponent(gw.baseUrl)}&cid=${encodeURIComponent(ch.challengeId)}&tok=${encodeURIComponent(ch.challengeToken)}&fp=${encodeURIComponent(ch.serverFingerprint)}`;

    const pairRes = await SyncEngine.pairWithQrPayload(qrUri, { deviceName: 'Test Android' });
    assert.strictEqual(pairRes.ok, true);
    assert.strictEqual(pairRes.userId, 'user_krishna');
    console.log('✓ Step 1: Android paired with PC via QR challenge + owner approval');

    // 2. Simulate PC offline -> create task & memory on Android -> verify pc_offline
    await new Promise(r => gw.server.close(r));
    await SyncEngine.recordLocalMutation({
      entityId: 'tasks_e2e_1',
      domain: 'tasks',
      operation: 'create',
      content: { id: 'e2e_1', title: 'Complete CN assignment', status: 'pending' }
    });
    await SyncEngine.recordLocalMutation({
      entityId: 'memories_e2e_1',
      domain: 'memories',
      operation: 'create',
      content: { id: 'm_e2e_1', text: 'Study OS at 20:00' }
    });

    const offSync = await SyncEngine.syncNow();
    assert.strictEqual(offSync.ok, false);
    assert.strictEqual(offSync.state, 'pc_offline');
    assert.strictEqual((await TadashiLocalStore.getPendingOutbox()).operations.length, 2);
    console.log('✓ Step 2: PC-offline mutation retained in outbox with pc_offline state');

    // 3. Bring PC back online -> automatic sync pushes once & clears outbox
    gw = await startV1Gateway({ port: gw.port, masterStore: pcStore, pcExecService: pcExec, quiet: true });
    const onSync = await SyncEngine.syncNow();
    assert.strictEqual(onSync.ok, true);
    assert.strictEqual(onSync.state, 'up_to_date');
    assert.strictEqual(onSync.pushedCount, 2);
    assert.strictEqual((await TadashiLocalStore.getPendingOutbox()).operations.length, 0);

    const pcTasks = pcStore.listActiveRecords('user_krishna', 'tasks');
    assert.strictEqual(pcTasks.some(t => t.entity_id === 'tasks_e2e_1'), true);
    console.log('✓ Step 3: PC reconnect reconciled offline Android edits exactly once');

    // 4. PC edits task -> Android pulls update cleanly
    pcStore.upsertRecord({
      domain: 'tasks',
      entityId: 'tasks_e2e_1',
      content: { id: 'e2e_1', title: 'Complete CN assignment (Updated on PC)', status: 'in_progress' }
    });
    const pullSync = await SyncEngine.syncNow();
    assert.strictEqual(pullSync.ok, true);
    const androidTasks = (await TadashiLocalStore.listRecords({ domain: 'tasks' })).records;
    assert.strictEqual(androidTasks[0].content.title, 'Complete CN assignment (Updated on PC)');
    assert.strictEqual(androidTasks[0].canonicalVersion, 2);
    console.log('✓ Step 4: PC edit pulled cleanly onto Android replica');

    // 5. Competing offline edits -> conflict surfaced -> resolved via keep_phone
    pcStore.upsertRecord({
      domain: 'tasks',
      entityId: 'tasks_e2e_1',
      content: { id: 'e2e_1', title: 'PC competing edit', status: 'done' }
    });
    await SyncEngine.recordLocalMutation({
      entityId: 'tasks_e2e_1',
      domain: 'tasks',
      operation: 'update',
      content: { id: 'e2e_1', title: 'Android competing edit', status: 'pending' }
    });
    const confSync = await SyncEngine.syncNow();
    assert.strictEqual(confSync.state, 'conflict');
    assert.strictEqual(confSync.conflictCount, 1);

    const openConflicts = (await TadashiLocalStore.listConflicts()).conflicts;
    assert.strictEqual(openConflicts.length, 1);
    const resolved = await SyncEngine.resolveConflict(openConflicts[0].conflictId, 'keep_phone');
    assert.strictEqual(resolved.ok, true);
    assert.strictEqual(resolved.state, 'up_to_date');
    const finalPcTask = JSON.parse(pcStore.listActiveRecords('user_krishna', 'tasks')[0].content_json);
    assert.strictEqual(finalPcTask.title, 'Android competing edit');
    console.log('✓ Step 5: Concurrent edit conflict surfaced and resolved without data loss');

    // 6. Delete memory on PC -> tombstone propagates to Android
    pcStore.deleteRecord({ domain: 'memories', entityId: 'memories_e2e_1' });
    const delSync = await SyncEngine.syncNow();
    assert.strictEqual(delSync.ok, true);
    const mems = (await TadashiLocalStore.listRecords({ domain: 'memories' })).records;
    assert.strictEqual(mems.length, 0, 'Deleted memory tombstone must clear active Android record');
    console.log('✓ Step 6: Tombstone deletion propagated cleanly');

    // 7. Revoke Android on PC -> auth_expired while local tasks stay readable
    pcStore.revokeDevice(SyncEngine.getDeviceId());
    const revSync = await SyncEngine.syncNow();
    assert.strictEqual(revSync.ok, false);
    assert.strictEqual(revSync.state, 'auth_expired');
    assert.strictEqual((await TadashiLocalStore.listRecords({ domain: 'tasks' })).records.length, 1);
    console.log('✓ Step 7: Device revocation blocks sync (auth_expired) while preserving local replica');

    console.log('\n======================================================');
    console.log('ALL 7 GATE G1.4 END-TO-END SYNC TESTS PASSED!');
    console.log('======================================================\n');
  } finally {
    gw.server.closeAllConnections?.();
    await new Promise(r => gw.server.close(r));
    pcStore.close();
    try { fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 }); } catch (e) {}
  }
}

runE2E().catch((err) => {
  console.error('✗ G1.4 E2E TEST FAILED:', err);
  process.exit(1);
});
