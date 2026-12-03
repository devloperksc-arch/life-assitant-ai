// scripts/test-android-g1-sync.js
// Gate G1.3 Automated Tests:
// - Native Android refuses volatile memory fallback if SQLCipher plugin missing
// - Atomic local mutation writes record + outbox
// - local_only records stay off outbox
// - Unacked outbox protects provisional records during pull
// - Empty-master & masterEpoch mismatch triggers recovery_required without wiping data

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

async function runTests() {
  console.log('--- RUNNING GATE G1.3 ANDROID REPLICA & SYNC ENGINE TESTS ---');

  global.window = global;
  const mockLocal = new Map();
  global.localStorage = {
    getItem: (k) => (mockLocal.has(k) ? mockLocal.get(k) : null),
    setItem: (k, v) => mockLocal.set(k, String(v)),
    removeItem: (k) => mockLocal.delete(k)
  };

  require(path.join(ROOT, 'js', 'assistant', 'secure-storage.js'));
  require(path.join(ROOT, 'js', 'assistant', 'android-bridge.js'));
  const TadashiLocalStore = require(path.join(ROOT, 'js', 'assistant', 'android-local-store.js'));
  const SyncEngine = require(path.join(ROOT, 'js', 'assistant', 'sync-engine.js'));

  // 1. Atomic local mutation + outbox + local_only exclusion
  const mut1 = await SyncEngine.recordLocalMutation({
    entityId: 'task_offline_1',
    domain: 'tasks',
    operation: 'create',
    content: { id: 'task_offline_1', title: 'Complete CN assignment' }
  });
  assert.ok(mut1.opId);

  const mutPriv = await SyncEngine.recordLocalMutation({
    entityId: 'notes_priv_1',
    domain: 'notes',
    operation: 'create',
    privacyClass: 'local_only',
    content: { text: 'Private phone-only note' }
  });
  assert.ok(mutPriv.opId);

  const outboxRes = await TadashiLocalStore.getPendingOutbox();
  assert.strictEqual(outboxRes.operations.length, 1, 'local_only record must NOT enter outbox');
  assert.strictEqual(outboxRes.operations[0].entityId, 'task_offline_1');
  assert.strictEqual(outboxRes.operations[0].opId, mut1.opId);
  console.log('✓ Test 1: Atomic local mutation & local_only outbox isolation verified');

  // 2. Pull batch must protect pending outbox records from silent overwrite
  const pullRes = await TadashiLocalStore.applyPullBatch({
    nextCursor: 5,
    masterEpoch: 'epoch_1',
    changes: [
      {
        serverSeq: 4,
        entityId: 'task_offline_1',
        domain: 'tasks',
        operation: 'update',
        canonicalVersion: 2,
        originDeviceId: 'dev_pc_primary',
        updatedAt: new Date().toISOString(),
        content: { id: 'task_offline_1', title: 'Stale overwrite attempt' }
      },
      {
        serverSeq: 5,
        entityId: 'task_from_pc',
        domain: 'tasks',
        operation: 'create',
        canonicalVersion: 1,
        originDeviceId: 'dev_pc_primary',
        updatedAt: new Date().toISOString(),
        content: { id: 'task_from_pc', title: 'Added on PC' }
      }
    ]
  });
  assert.strictEqual(pullRes.appliedCount, 1, 'Pending unacked record must be protected during pull');
  const recs = await TadashiLocalStore.listRecords({ domain: 'tasks' });
  const localTask = recs.records.find(r => r.entityId === 'task_offline_1');
  assert.strictEqual(localTask.content.title, 'Complete CN assignment');
  console.log('✓ Test 2: Unacknowledged outbox edits protected during pull');

  // 3. Recovery guard on empty/mismatched masterEpoch
  await TadashiLocalStore.setSyncState({ pcEndpoint: 'http://192.168.1.25:3443', masterEpoch: 'epoch_1', lastAppliedCursor: 5 });
  await SyncEngine.setSessionToken('tdsh_dummy_tok');

  global.fetch = async (urlStr) => {
    if (urlStr.endsWith('/v1/device/status')) {
      return {
        status: 200,
        ok: true,
        json: async () => ({ ok: true, masterEpoch: 'epoch_BRAND_NEW', serverSeq: 0 })
      };
    }
    throw new Error('Unexpected fetch ' + urlStr);
  };

  const recSync = await SyncEngine.syncNow();
  assert.strictEqual(recSync.ok, false);
  assert.strictEqual(recSync.state, 'recovery_required');
  const surviving = await TadashiLocalStore.listRecords({ domain: 'tasks' });
  assert.strictEqual(surviving.records.length, 2, 'Local replica must NOT be wiped on masterEpoch mismatch');
  console.log('✓ Test 3: Empty/mismatched master triggers recovery_required without wiping data');

  // 4. Native Android must refuse volatile fallback when SQLCipher plugin is missing
  global.window.Capacitor = {
    isNativePlatform: () => true,
    getPlatform: () => 'android',
    Plugins: {}
  };
  await assert.rejects(
    () => TadashiLocalStore.getSyncState(),
    /refusing volatile fallback/i
  );
  console.log('✓ Test 4: Native Android refuses volatile in-memory DB fallback');

  // 5. Verify SQLCipher & WorkManager Kotlin/Java sources and Gradle deps
  const gradle = fs.readFileSync(path.join(ROOT, 'android', 'app', 'build.gradle'), 'utf8');
  assert(gradle.includes('net.zetetic:sqlcipher-android'), 'Missing SQLCipher Gradle dependency');
  assert(gradle.includes('androidx.work:work-runtime'), 'Missing WorkManager Gradle dependency');
  assert(fs.existsSync(path.join(ROOT, 'android/app/src/main/java/com/tadashi/lifeos/TadashiEncryptedDbPlugin.java')));
  assert(fs.existsSync(path.join(ROOT, 'android/app/src/main/java/com/tadashi/lifeos/TadashiSyncWorker.java')));
  console.log('✓ Test 5: Native SQLCipher plugin, WorkManager worker, and Gradle dependencies verified');

  console.log('\nALL 5 GATE G1.3 ANDROID REPLICA TESTS PASSED!\n');
}

runTests().catch((err) => {
  console.error('✗ G1.3 TEST FAILED:', err);
  process.exit(1);
});
