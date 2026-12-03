// scripts/backup-restore-drill.js
// Gate G0: Verifies PC master data backup integrity, domain counts, SHA256,
// and executes a non-destructive restore drill in a temporary directory.

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const DB_FILE = path.join(DATA_DIR, 'tadashi-pc-db.json');

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex').toUpperCase();
}

function summarizeDomains(snapshot) {
  const counts = {};
  const lifeosDb = (snapshot && snapshot.lifeosDb) || {};
  for (const [k, v] of Object.entries(lifeosDb)) {
    if (Array.isArray(v)) counts[k] = v.length;
    else if (v && typeof v === 'object') counts[k] = Object.keys(v).length;
    else counts[k] = v === undefined || v === null ? 0 : 1;
  }
  return {
    version: snapshot.version || 1,
    updatedAt: snapshot.updatedAt || null,
    memoriesCount: Array.isArray(snapshot.memories) ? snapshot.memories.length : 0,
    connectorsCount: Array.isArray(snapshot.connectors) ? snapshot.connectors.length : 0,
    chatHistoryCount: Array.isArray(snapshot.chatHistory) ? snapshot.chatHistory.length : 0,
    domainCounts: counts
  };
}

function runDrill() {
  console.log('--- GATE G0: PC MASTER DB BACKUP & RESTORE DRILL ---');
  assert(fs.existsSync(DB_FILE), `Live PC DB not found: ${DB_FILE}`);

  const liveSha = sha256File(DB_FILE);
  const liveJson = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  const liveSummary = summarizeDomains(liveJson);

  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const drillBackupPath = path.join(BACKUP_DIR, 'tadashi-pc-db.g0-verified.json');
  const tmpWrite = `${drillBackupPath}.tmp`;
  fs.copyFileSync(DB_FILE, tmpWrite);
  fs.renameSync(tmpWrite, drillBackupPath);

  const backupSha = sha256File(drillBackupPath);
  assert.strictEqual(backupSha, liveSha, 'Backup SHA256 mismatch');

  // Non-destructive restore drill into isolated temp directory
  const restoreTmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tadashi-g0-restore-'));
  try {
    const restoredPath = path.join(restoreTmpDir, 'tadashi-pc-db.restored.json');
    fs.copyFileSync(drillBackupPath, restoredPath);
    const restoredSha = sha256File(restoredPath);
    const restoredJson = JSON.parse(fs.readFileSync(restoredPath, 'utf8'));
    const restoredSummary = summarizeDomains(restoredJson);

    assert.strictEqual(restoredSha, liveSha, 'Restored SHA256 mismatch');
    assert.deepStrictEqual(restoredSummary, liveSummary, 'Restored domain summary mismatch');

    console.log(`Live DB bytes: ${fs.statSync(DB_FILE).size}`);
    console.log(`Live & Backup SHA256: ${liveSha}`);
    console.log(`Schema version: ${liveSummary.version}`);
    console.log(`Memories: ${liveSummary.memoriesCount}, Connectors: ${liveSummary.connectorsCount}, Chat turns: ${liveSummary.chatHistoryCount}`);
    console.log('Domain counts:', JSON.stringify(liveSummary.domainCounts));
    console.log('✓ Backup & non-destructive restore drill passed with exact SHA256 & count match!');
  } finally {
    fs.rmSync(restoreTmpDir, { recursive: true, force: true });
  }
}

runDrill();
