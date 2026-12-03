// scripts/test-cross-device-contract.js
// Validates Gate G0 shared cross-device contract docs and JSON schemas

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

function runContractTests() {
  console.log('--- VERIFYING CROSS-DEVICE CONTRACT V1 (GATE G0) ---');

  const requiredDocs = [
    'docs/INTEGRATION_DECISIONS.md',
    'docs/CROSS_DEVICE_CONTRACT_V1.md',
    'docs/IMPLEMENTATION_PROGRESS.md',
    'schemas/cross-device-sync-v1.schema.json',
    'schemas/agent-tool-envelope-v1.schema.json'
  ];

  for (const rel of requiredDocs) {
    assert(fs.existsSync(path.join(ROOT, rel)), `Missing shared contract file: ${rel}`);
  }

  const syncSchema = JSON.parse(fs.readFileSync(path.join(ROOT, 'schemas/cross-device-sync-v1.schema.json'), 'utf8'));
  const toolSchema = JSON.parse(fs.readFileSync(path.join(ROOT, 'schemas/agent-tool-envelope-v1.schema.json'), 'utf8'));

  assert(syncSchema.definitions && syncSchema.definitions.SyncRecord && syncSchema.definitions.SyncMutation);
  assert(toolSchema.definitions && toolSchema.definitions.ToolCallProposal && toolSchema.definitions.ToolReceipt);

  const entityIdRe = new RegExp(syncSchema.definitions.SyncRecord.properties.entityId.pattern);
  const deviceIdRe = new RegExp(syncSchema.definitions.SyncRecord.properties.originDeviceId.pattern);
  const opIdRe = new RegExp(syncSchema.definitions.SyncMutation.properties.opId.pattern);

  assert(entityIdRe.test('task_01jf0abc123'));
  assert(deviceIdRe.test('dev_android_8f31a2'));
  assert(deviceIdRe.test('dev_pc_primary01'));
  assert(opIdRe.test('550e8400-e29b-41d4-a716-446655440000'));
  assert.strictEqual(entityIdRe.test('INVALID ID'), false);
  assert.strictEqual(deviceIdRe.test('phone1'), false);

  const contractDoc = fs.readFileSync(path.join(ROOT, 'docs/CROSS_DEVICE_CONTRACT_V1.md'), 'utf8');
  for (const state of ['unpaired', 'pc_offline', 'connecting', 'syncing', 'up_to_date', 'conflict', 'auth_expired', 'retrying', 'recovery_required']) {
    assert(contractDoc.includes(state), `Missing sync state "${state}" in CROSS_DEVICE_CONTRACT_V1.md`);
  }

  console.log('✓ All shared Gate G0 contract docs, schemas, and identifier invariants verified!');
}

runContractTests();
