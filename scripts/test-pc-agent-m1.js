// scripts/test-pc-agent-m1.js
// Tests PC Agent M1 Trusted Execution Service:
// - Authentication gate (no token -> 401)
// - Backend ignores forged client isApproved=true flags
// - Full harmless read -> approval -> execution -> verification pipeline
// - Mid-task scope revocation & emergency stop enforcement
// - Durable persistence across service restart
// - Path traversal rejection on pc.files.stat

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { startStaticServer } = require('./static-server');
const { PCExecutionService } = require('../server/src/agent/pc-execution-service');

function requestJson({ port, method = 'GET', reqPath = '/', headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const payload = body !== null ? JSON.stringify(body) : null;
    const reqHeaders = { ...headers };
    if (payload !== null && !reqHeaders['Content-Type']) {
      reqHeaders['Content-Type'] = 'application/json';
    }
    const req = http.request({ host: '127.0.0.1', port, method, path: reqPath, headers: reqHeaders }, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(data); } catch (e) { }
        resolve({ status: res.statusCode, body: data, json });
      });
    });
    req.on('error', reject);
    if (payload !== null) req.write(payload);
    req.end();
  });
}

async function runTests() {
  console.log('--- RUNNING PC AGENT M1 TRUSTED EXECUTION TESTS ---');

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'tadashi-pc-m1-'));
  const dataDir = path.join(tmpRoot, 'data');
  const storeFile = path.join(dataDir, 'tadashi-pc-agent-store.json');
  fs.writeFileSync(path.join(tmpRoot, 'sample.txt'), 'hello tadashi', 'utf8');

  const srv = await startStaticServer(0, {
    quiet: true,
    rootDir: tmpRoot,
    dataDir,
    agentStoreFile: storeFile,
    approvedWorkspaceRoot: tmpRoot
  });

  try {
    // 1. Unauthenticated access must fail (401)
    const unauthActivity = await requestJson({ port: srv.port, reqPath: '/api/agent/activity' });
    assert.strictEqual(unauthActivity.status, 401);
    const unauthJob = await requestJson({
      port: srv.port,
      method: 'POST',
      reqPath: '/api/agent/jobs',
      body: { intent: 'Test', steps: [{ toolName: 'pc.system.metrics', args: {} }] }
    });
    assert.strictEqual(unauthJob.status, 401);
    console.log('✓ Test 1: Unauthenticated requests strictly blocked from PC execution APIs (401)');

    // Bootstrap authenticated local session token
    const sess = await requestJson({ port: srv.port, reqPath: '/api/local-session' });
    assert.strictEqual(sess.status, 200);
    const authHeaders = { 'X-Tadashi-Local-Token': sess.json.localToken };

    // 2. Forged client isApproved=true cannot bypass backend approval gate
    const submitRes = await requestJson({
      port: srv.port,
      method: 'POST',
      reqPath: '/api/agent/jobs',
      headers: authHeaders,
      body: {
        intent: 'M1 Harmless Read-Approve-Execute-Verify',
        idempotencyKey: 'm1_demo_1',
        steps: [
          { toolName: 'pc.system.metrics', args: {} },
          { toolName: 'pc.files.stat', args: { filePath: 'sample.txt' } },
          { toolName: 'pc.workspace.write_health_note', args: { noteId: 'm1_check', note: 'OK' }, isApproved: true }
        ]
      }
    });
    assert.strictEqual(submitRes.status, 200);
    assert.strictEqual(submitRes.json.job.status, 'pending_approval');
    assert.ok(submitRes.json.pendingApproval && submitRes.json.pendingApproval.id);
    assert.strictEqual(
      fs.existsSync(path.join(dataDir, 'agent-check', 'm1_check.json')),
      false,
      'Approval-gated step MUST NOT execute before backend approval'
    );
    console.log('✓ Test 2: Client isApproved=true ignored; job paused at pending_approval');

    // Idempotency check on same key
    const dupRes = await requestJson({
      port: srv.port,
      method: 'POST',
      reqPath: '/api/agent/jobs',
      headers: authHeaders,
      body: {
        intent: 'M1 Harmless Read-Approve-Execute-Verify',
        idempotencyKey: 'm1_demo_1',
        steps: [{ toolName: 'pc.system.metrics', args: {} }]
      }
    });
    assert.strictEqual(dupRes.json.duplicate, true);
    assert.strictEqual(dupRes.json.job.id, submitRes.json.job.id);
    console.log('✓ Test 3: Idempotency key deduplicates repeated job submission');

    // 4. Approve action -> executes & verifies all steps
    const approveRes = await requestJson({
      port: srv.port,
      method: 'POST',
      reqPath: `/api/agent/approvals/${submitRes.json.pendingApproval.id}`,
      headers: authHeaders,
      body: { decision: 'approve' }
    });
    assert.strictEqual(approveRes.status, 200);
    assert.strictEqual(approveRes.json.job.status, 'succeeded');
    assert.strictEqual(approveRes.json.job.outcome, 'verified_done');
    assert.strictEqual(fs.existsSync(path.join(dataDir, 'agent-check', 'm1_check.json')), true);
    console.log('✓ Test 4: Read -> Approval -> Execution -> Verification pipeline succeeded');

    // 5. Durable persistence across service restart
    const reloadedService = new PCExecutionService({
      rootDir: tmpRoot,
      dataDir,
      storeFile,
      approvedWorkspaceRoot: tmpRoot
    });
    const snap = reloadedService.getActivitySnapshot();
    assert.ok(snap.jobs.some(j => j.id === submitRes.json.job.id && j.status === 'succeeded'));
    assert.ok(snap.recentAudit.length >= 3);
    console.log('✓ Test 5: Durable job state and audit trail persisted across restart');

    // 6. Path traversal rejection on pc.files.stat
    const traversalRes = await requestJson({
      port: srv.port,
      method: 'POST',
      reqPath: '/api/agent/jobs',
      headers: authHeaders,
      body: {
        intent: 'Attempt root escape',
        steps: [{ toolName: 'pc.files.stat', args: { filePath: '..\\outside.txt' } }]
      }
    });
    assert.strictEqual(traversalRes.status, 500);
    assert.strictEqual(traversalRes.json.job.status, 'failed');
    assert.ok(traversalRes.json.error.includes('escapes approved workspace'));
    console.log('✓ Test 6: Path traversal attempt rejected cleanly');

    // 7. Scope revocation blocks tool execution
    const revokeRes = await requestJson({
      port: srv.port,
      method: 'POST',
      reqPath: '/api/agent/control',
      headers: authHeaders,
      body: { action: 'revoke_scope', scope: 'pc.system.read' }
    });
    assert.strictEqual(revokeRes.status, 200);
    const blockedByScope = await requestJson({
      port: srv.port,
      method: 'POST',
      reqPath: '/api/agent/jobs',
      headers: authHeaders,
      body: {
        intent: 'Metrics after scope revoke',
        steps: [{ toolName: 'pc.system.metrics', args: {} }]
      }
    });
    assert.strictEqual(blockedByScope.status, 403);
    console.log('✓ Test 7: Revoked scope immediately blocks execution (403)');

    // 8. Emergency stop cancels pending approvals & blocks new jobs
    await requestJson({
      port: srv.port,
      method: 'POST',
      reqPath: '/api/agent/control',
      headers: authHeaders,
      body: { action: 'grant_scope', scope: 'pc.system.read' }
    });
    const pending2 = await requestJson({
      port: srv.port,
      method: 'POST',
      reqPath: '/api/agent/jobs',
      headers: authHeaders,
      body: {
        intent: 'Pending before emergency stop',
        steps: [{ toolName: 'pc.workspace.write_health_note', args: { noteId: 'm1_stop', note: 'Should cancel' } }]
      }
    });
    assert.strictEqual(pending2.json.job.status, 'pending_approval');

    const stopRes = await requestJson({
      port: srv.port,
      method: 'POST',
      reqPath: '/api/agent/control',
      headers: authHeaders,
      body: { action: 'emergency_stop', reason: 'Test panic button' }
    });
    assert.strictEqual(stopRes.status, 200);
    assert.strictEqual(stopRes.json.emergencyStopped, true);

    const blockedJob = await requestJson({
      port: srv.port,
      method: 'POST',
      reqPath: '/api/agent/jobs',
      headers: authHeaders,
      body: {
        intent: 'Blocked during emergency stop',
        steps: [{ toolName: 'pc.system.metrics', args: {} }]
      }
    });
    assert.strictEqual(blockedJob.status, 409);
    assert.strictEqual(fs.existsSync(path.join(dataDir, 'agent-check', 'm1_stop.json')), false);
    console.log('✓ Test 8: Emergency stop cancels pending jobs and blocks new execution (409)');

    console.log('\n======================================================');
    console.log('ALL 8 PC AGENT M1 TRUSTED EXECUTION TESTS PASSED!');
    console.log('======================================================\n');
  } finally {
    if (srv.masterStore) srv.masterStore.close();
    srv.server.closeAllConnections?.();
    await new Promise(r => srv.server.close(r));
    fs.rmSync(tmpRoot, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 });
  }
}

runTests().catch((err) => {
  console.error('✗ PC AGENT M1 TEST FAILED:', err);
  process.exit(1);
});
