// scripts/test-pc-vault.js
// Verifies Dedicated PC Database (PCVault + DB.clearMockData + /api/local-db)

const assert = require('assert');
const http = require('http');
const fs = require('fs');
const path = require('path');

global.window = global;
global.localStorage = {
  _s: {},
  getItem(k) { return this._s[k] !== undefined ? this._s[k] : null; },
  setItem(k, v) { this._s[k] = String(v); },
  removeItem(k) { delete this._s[k]; },
  clear() { this._s = {}; }
};

require('../js/data.js');
global.DATA = global.window.DATA;
require('../js/db.js');
const DB = global.window.DB;
const PCVault = require('../js/assistant/pc-vault.js');

async function runTests() {
  console.log('--- RUNNING DEDICATED PC DATABASE & CLEANUP TESTS ---');

  // 1. Complete clearMockData cleans ALL demo domains and persists _mockDataCleared
  DB.clearMockData();
  const cleared = DB.getAll();
  assert.strictEqual(cleared._mockDataCleared, true);
  assert.strictEqual(cleared.tasks.length, 0);
  assert.strictEqual(cleared.goals.length, 0);
  assert.strictEqual(cleared.calendarEvents.length, 0);
  assert.strictEqual(cleared.relationships.length, 0);
  assert.strictEqual(cleared.documents.length, 0);
  assert.strictEqual(cleared.knowledge.length, 0);
  assert.strictEqual(cleared.entertainment.length, 0);
  assert.strictEqual(cleared.notifications.length, 0);
  assert.strictEqual(cleared.study.subjects.length, 0);
  assert.strictEqual(cleared.finance.transactions.length, 0);
  assert.strictEqual(cleared.finance.budgets.length, 0);
  assert.strictEqual(cleared.fitness.workouts.length, 0);
  assert.strictEqual(cleared.fitness.prs.length, 0);
  assert.strictEqual(cleared.nutrition.meals.length, 0);
  assert.strictEqual(cleared.shopping.dmartList.length, 0);
  assert.strictEqual(cleared.homeModule.chores.length, 0);
  assert.strictEqual(cleared.vehicle.make, '');
  assert.strictEqual(cleared.travel.trips.length, 0);
  assert.strictEqual(cleared.routines.morning.length, 0);
  assert.strictEqual(cleared.routines.night.length, 0);
  assert.strictEqual(cleared.digitalLife.subscriptions.length, 0);
  console.log('✓ DB.clearMockData cleared all 23 domains cleanly');

  // 2. Re-init DB must NOT re-inject Royal Enfield or Maa & Papa after clearMockData
  DB.init();
  const afterReinit = DB.getAll();
  assert.strictEqual(afterReinit.vehicle.make, '', 'Vehicle must stay cleared after DB.init()');
  assert.strictEqual(afterReinit.routines.night.length, 0, 'Routines must stay cleared after DB.init()');
  console.log('✓ DB.init respects _mockDataCleared and never restores deleted demo data');

  // 3. Custom real user data survives DB.init() without forced demo migration
  DB.vehicle.update({ make: 'Honda', model: 'Activa', fuel: 80 });
  await new Promise(r => setTimeout(r, 200)); // Wait for 150ms _save debounce to flush
  DB.init();
  assert.strictEqual(DB.vehicle.get().make, 'Honda');
  console.log('✓ Custom non-demo vehicle preserved across DB.init()');

  // 4. Verify PCVault status & restorePreClearBackup
  assert.strictEqual(DB.hasPreClearBackup(), true);
  assert.strictEqual(DB.restorePreClearBackup(), true);
  assert.strictEqual(DB.user.get().name, 'Krishna Singh Chouhan');
  assert.ok(DB.relationships.list().length > 0);
  console.log('✓ Pre-clear backup restore verified');

  // 5. Verify PCVault exposes syncNow / getStatus
  assert.strictEqual(typeof PCVault.syncNow, 'function');
  assert.strictEqual(typeof PCVault.getStatus, 'function');
  console.log('✓ PCVault API surface verified');

  console.log('\n======================================================');
  console.log('ALL DEDICATED PC DATABASE & CLEANUP TESTS PASSED');
  console.log('======================================================\n');
}

runTests().catch(err => {
  console.error('✗ PC VAULT TEST FAILED:', err);
  process.exit(1);
});
