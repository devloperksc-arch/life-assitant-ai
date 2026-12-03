// scripts/test-g1-master-migration.js
// Gate G1.1 Automated Tests:
// - Dry-run import leaves DB untouched
// - Transactional import preserves all domains, memories, connectors, chat, and M1 jobs/audit
// - Secrets redacted during import & export
// - Restart persistence, idempotent repeat migration, monotonic serverSeq, rollback, fail-closed schema check, and backup

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { MasterStore, CURRENT_SCHEMA_VERSION } = require('../server/src/db/master-store');
const { migrateLegacyToMaster } = require('../server/src/db/migrate-g1');

function runTests() {
  console.log('--- RUNNING GATE G1.1 DURABLE PC MASTER & MIGRATION TESTS ---');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tadashi-g1-master-'));
  const legacyDbFile = path.join(tmpDir, 'tadashi-pc-db.json');
  const legacyAgentFile = path.join(tmpDir, 'tadashi-pc-agent-store.json');
  const masterDbPath = path.join(tmpDir, 'master', 'tadashi-master.db');
  const openStores = [];
  const track = (s) => { openStores.push(s); return s; };

  try {
    const sampleLegacyDb = {
      version: 1,
      updatedAt: 1796290000000,
      geminiKey: 'SECRET_SHOULD_NOT_MIGRATE',
      lifeosDb: {
        _profileSeedVersion: 1,
        user: { name: 'Krishna', timezone: 'Asia/Kolkata', password: 'SECRET_PASSWORD' },
        tasks: [
          { id: 't1', title: 'Complete CN assignment', status: 'pending' },
          { id: 't2', title: 'Review A* heuristics', status: 'done' }
        ],
        goals: [],
        vehicle: { make: 'Honda', odometer: 4200, notes: 'Keep service log' },
        customUnknownField: { extraKey: 'preserved_compat' }
      },
      memories: [{ id: 'm1', text: 'Prefers evening study after 18:00', source: 'chat' }],
      connectors: [{ id: 'c1', name: 'GitHub', secretEnvName: 'TADASHI_CONN_GITHUB', oauthToken: 'SECRET_TOKEN' }],
      chatHistory: [{ role: 'user', content: 'Hello Tadashi' }]
    };

    const sampleAgentStore = {
      version: 1,
      agent_jobs: [
        {
          id: 'job_1',
          idempotencyKey: 'idem_1',
          deviceId: 'dev_pc_primary',
          intent: 'Read host metrics',
          planVersion: 1,
          status: 'succeeded',
          outcome: 'verified_done',
          grantedScopes: ['pc.system.read'],
          stepIds: ['step_1'],
          createdAt: '2026-12-03T10:00:00.000Z',
          updatedAt: '2026-12-03T10:00:01.000Z'
        }
      ],
      agent_steps: [
        {
          id: 'step_1',
          stepIndex: 0,
          toolName: 'pc.system.metrics',
          args: {},
          scope: 'pc.system.read',
          riskTier: 'read',
          requiresApproval: false,
          status: 'succeeded',
          evidence: { cpus: 8 }
        }
      ],
      action_approvals: [],
      tool_audit: [
        {
          id: 'aud_1',
          jobId: 'job_1',
          toolName: 'pc.system.metrics',
          scope: 'pc.system.read',
          riskTier: 'read',
          status: 'succeeded',
          summary: 'Host verified',
          timestamp: '2026-12-03T10:00:01.000Z'
        }
      ]
    };

    fs.writeFileSync(legacyDbFile, JSON.stringify(sampleLegacyDb, null, 2), 'utf8');
    fs.writeFileSync(legacyAgentFile, JSON.stringify(sampleAgentStore, null, 2), 'utf8');

    // 1. Dry-run import makes zero DB writes
    const dry = migrateLegacyToMaster({ legacyDbFile, legacyAgentFile, dbPath: masterDbPath, dryRun: true });
    assert.strictEqual(dry.ok, true);
    assert.strictEqual(dry.dryRun, true);
    assert.strictEqual(fs.existsSync(masterDbPath), false, 'Dry-run must not create SQLite DB');
    assert.strictEqual(dry.summary.domainCounts.tasks, 2);
    assert.strictEqual(dry.summary.agentJobsCount, 1);
    console.log('✓ Test 1: Dry-run migration verified (zero writes, accurate counts)');

    // 2. Transactional import
    const imp1 = migrateLegacyToMaster({ legacyDbFile, legacyAgentFile, dbPath: masterDbPath });
    assert.strictEqual(imp1.ok, true);
    assert.strictEqual(imp1.importedDb, true);
    assert.strictEqual(imp1.importedAgent, true);
    assert.strictEqual(imp1.postCounts.jobCount, 1);
    assert.strictEqual(imp1.postCounts.auditCount, 1);
    const epoch1 = imp1.metadata.masterEpoch;
    assert.ok(epoch1 && epoch1.length > 10);
    console.log('✓ Test 2: Transactional import migrated all domains and M1 agent records');

    // 3. Verify persistence across process restart & secret exclusion
    const reopened = track(new MasterStore({ dbPath: masterDbPath }));
    const exported = reopened.exportFullSnapshot();
    assert.strictEqual(exported.lifeosDb.tasks.length, 2);
    assert.strictEqual(exported.lifeosDb.tasks[0].title, 'Complete CN assignment');
    assert.strictEqual(exported.lifeosDb.vehicle.make, 'Honda');
    assert.deepStrictEqual(exported.lifeosDb.customUnknownField, { extraKey: 'preserved_compat' });
    assert.deepStrictEqual(exported.lifeosDb.goals, []);
    assert.strictEqual(exported.memories.length, 1);
    assert.strictEqual(exported.connectors[0].secretEnvName, 'TADASHI_CONN_GITHUB');
    assert.strictEqual(exported.connectors[0].oauthToken, undefined, 'Raw oauthToken must be redacted');
    assert.strictEqual(exported.lifeosDb.user.password, undefined, 'Raw password must be redacted');
    assert.strictEqual(JSON.stringify(exported).includes('SECRET_SHOULD_NOT_MIGRATE'), false);
    console.log('✓ Test 3: Restart persistence, domain fidelity, compat fields, and secret redaction verified');

    // 4. Idempotent repeat migration
    reopened.close();
    const imp2 = migrateLegacyToMaster({ legacyDbFile, legacyAgentFile, dbPath: masterDbPath });
    assert.strictEqual(imp2.importedDb, false, 'Repeat migration must not re-import identical snapshot');
    assert.strictEqual(imp2.importedAgent, false);
    assert.strictEqual(imp2.metadata.masterEpoch, epoch1, 'masterEpoch must remain immutable');
    assert.strictEqual(imp2.postCounts.recordCount, imp1.postCounts.recordCount);
    console.log('✓ Test 4: Idempotent repeat migration produced zero duplicates');

    // 5. Monotonic serverSeq & tombstone deletion
    const store = track(new MasterStore({ dbPath: masterDbPath }));
    const sBefore = store.getMetadata().serverSeq;
    const u1 = store.upsertRecord({ domain: 'tasks', entityId: 'task_new_1', content: { id: 'task_new_1', title: 'Test seq' } });
    const u2 = store.upsertRecord({ domain: 'tasks', entityId: 'task_new_2', content: { id: 'task_new_2', title: 'Test seq 2' } });
    const d1 = store.deleteRecord({ domain: 'tasks', entityId: 'task_new_1' });
    assert.ok(u1.serverSeq > sBefore && u2.serverSeq > u1.serverSeq && d1.serverSeq > u2.serverSeq, 'serverSeq must strictly increase');
    const activeTasks = store.listActiveRecords(undefined, 'tasks');
    assert.strictEqual(activeTasks.some(r => r.entity_id === 'task_new_1'), false, 'Deleted record must be tombstoned');
    console.log('✓ Test 5: Monotonic serverSeq and tombstone deletion verified');

    // 6. Transaction rollback on failure
    assert.throws(() => {
      store.runInTransaction(() => {
        store.upsertRecord({ domain: 'tasks', entityId: 'task_rollback_test', content: { title: 'Should rollback' } });
        throw new Error('Simulated crash mid-transaction');
      });
    }, /Simulated crash/);
    assert.strictEqual(
      store.listActiveRecords(undefined, 'tasks').some(r => r.entity_id === 'task_rollback_test'),
      false,
      'Aborted transaction must roll back completely'
    );
    console.log('✓ Test 6: Transaction rollback on failure verified');

    // 7. SQLite backup & restore verification
    const backupFile = path.join(tmpDir, 'backups', 'tadashi-master-backup.db');
    store.backupToFile(backupFile);
    assert.ok(fs.existsSync(backupFile) && fs.statSync(backupFile).size > 0);
    const restoredStore = track(new MasterStore({ dbPath: backupFile }));
    assert.strictEqual(restoredStore.getMetadata().masterEpoch, epoch1);
    restoredStore.close();
    console.log('✓ Test 7: SQLite VACUUM INTO backup & restore verified');

    // 8. Fail-closed on unknown future schema version
    store.db.prepare('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)').run(
      CURRENT_SCHEMA_VERSION + 5,
      'future_unknown',
      new Date().toISOString()
    );
    store.close();
    assert.throws(() => track(new MasterStore({ dbPath: masterDbPath })), /newer than supported version/);
    console.log('✓ Test 8: Fail-closed behavior on unknown newer schema version verified');

    console.log('\n======================================================');
    console.log('ALL 8 GATE G1.1 MASTER DB & MIGRATION TESTS PASSED!');
    console.log('======================================================\n');
  } finally {
    for (const s of openStores) {
      try { s.close(); } catch (e) {}
    }
    try { fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 }); } catch (e) {}
  }
}

runTests();
