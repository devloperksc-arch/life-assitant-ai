// ============================================================
// TADASHI LifeOS — Durable PC Master Database (SQLite WAL)
// Gate G1.1: Single authoritative PC database outside dist/ and repo.
// Fails closed if node:sqlite is unavailable or schema version > supported.
// ============================================================

const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const CURRENT_SCHEMA_VERSION = 2;
const DEFAULT_USER_ID = 'user_krishna';
const DEFAULT_PC_DEVICE_ID = 'dev_pc_primary';

const SECRET_KEYS = new Set([
  'apikey',
  'apikeys',
  'secret',
  'secrets',
  'geminikey',
  'openaikey',
  'claudekey',
  'openrouterkey',
  'password',
  'oauthtoken',
  'accesstoken',
  'refreshtoken',
  'sessiontoken',
  'tokenhash',
  'privatekey'
]);

function getDefaultMasterDbPath() {
  if (process.env.TADASHI_MASTER_DB_PATH && process.env.TADASHI_MASTER_DB_PATH.trim()) {
    return path.resolve(process.env.TADASHI_MASTER_DB_PATH.trim());
  }
  const baseDir = process.env.LOCALAPPDATA || path.join(os.homedir(), '.tadashi-lifeos');
  return path.join(baseDir, 'TADASHI-LifeOS', 'master', 'tadashi-master.db');
}

function redactSecretsDeep(value) {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(redactSecretsDeep);
  if (typeof value !== 'object') return value;

  const out = {};
  for (const [k, v] of Object.entries(value)) {
    const normalized = k.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (SECRET_KEYS.has(normalized)) {
      continue;
    }
    out[k] = redactSecretsDeep(v);
  }
  return out;
}

class MasterStore {
  constructor(options = {}) {
    this.dbPath = path.resolve(options.dbPath || getDefaultMasterDbPath());
    this.migrationsDir = options.migrationsDir || path.join(__dirname, 'migrations');
    this.defaultUserId = options.defaultUserId || DEFAULT_USER_ID;
    this.defaultPcDeviceId = options.defaultPcDeviceId || DEFAULT_PC_DEVICE_ID;
    this.db = null;
    this._inTransaction = false;
    this._openAndMigrate();
  }

  _openAndMigrate() {
    fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    this.db = new DatabaseSync(this.dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec('PRAGMA busy_timeout = 5000;');
    this.db.exec('PRAGMA synchronous = NORMAL;');

    // Check existing schema version before migrating; fail closed on unknown newer version
    const hasMigrationsTable = this.db.prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='schema_migrations'"
    ).get();

    if (hasMigrationsTable) {
      const row = this.db.prepare('SELECT MAX(version) AS maxVer FROM schema_migrations').get();
      if (row && row.maxVer !== null && row.maxVer > CURRENT_SCHEMA_VERSION) {
        this.close();
        throw new Error(
          `Refusing to open database: schema version ${row.maxVer} is newer than supported version ${CURRENT_SCHEMA_VERSION}.`
        );
      }
    }

    const migrationSql = fs.readFileSync(path.join(this.migrationsDir, '002_g1_master.sql'), 'utf8');
    this.runInTransaction(() => {
      this.db.exec(migrationSql);

      const applied = this.db.prepare('SELECT version FROM schema_migrations WHERE version = ?').get(CURRENT_SCHEMA_VERSION);
      const now = new Date().toISOString();
      if (!applied) {
        this.db.prepare(
          'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)'
        ).run(CURRENT_SCHEMA_VERSION, '002_g1_master', now);
      }

      // Initialize immutable masterEpoch & monotonic serverSeq if absent
      const epochRow = this.db.prepare("SELECT value FROM app_metadata WHERE key = 'masterEpoch'").get();
      if (!epochRow) {
        this.db.prepare(
          'INSERT INTO app_metadata (key, value, updated_at) VALUES (?, ?, ?)'
        ).run('masterEpoch', crypto.randomUUID(), now);
      }
      const seqRow = this.db.prepare("SELECT value FROM app_metadata WHERE key = 'serverSeq'").get();
      if (!seqRow) {
        this.db.prepare(
          'INSERT INTO app_metadata (key, value, updated_at) VALUES (?, ?, ?)'
        ).run('serverSeq', '0', now);
      }

      // Ensure default owner user & primary PC device exist
      const userRow = this.db.prepare('SELECT id FROM users WHERE id = ?').get(this.defaultUserId);
      if (!userRow) {
        this.db.prepare(
          'INSERT INTO users (id, auth_subject, email, timezone, profile_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
        ).run(this.defaultUserId, 'local|owner', '', 'Asia/Kolkata', '{}', now, now);
      }

      const devRow = this.db.prepare('SELECT id FROM devices WHERE id = ?').get(this.defaultPcDeviceId);
      if (!devRow) {
        this.db.prepare(
          'INSERT INTO devices (id, user_id, name, platform, scopes_json, capability_json, last_seen_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        ).run(
          this.defaultPcDeviceId,
          this.defaultUserId,
          os.hostname() || 'Windows PC Master',
          'laptop',
          JSON.stringify(['sync.read', 'sync.write', 'agent.jobs.read', 'agent.jobs.submit', 'device.manage']),
          JSON.stringify({ pcHost: true }),
          now,
          now
        );
      }
    });
  }

  runInTransaction(fn) {
    if (this._inTransaction) {
      return fn();
    }
    this._inTransaction = true;
    this.db.exec('BEGIN IMMEDIATE;');
    try {
      const result = fn();
      this.db.exec('COMMIT;');
      return result;
    } catch (err) {
      try { this.db.exec('ROLLBACK;'); } catch (e) {}
      throw err;
    } finally {
      this._inTransaction = false;
    }
  }

  getMetadata() {
    const epoch = this.db.prepare("SELECT value FROM app_metadata WHERE key = 'masterEpoch'").get()?.value || '';
    const seq = parseInt(this.db.prepare("SELECT value FROM app_metadata WHERE key = 'serverSeq'").get()?.value || '0', 10);
    const ver = this.db.prepare('SELECT MAX(version) AS v FROM schema_migrations').get()?.v || 0;
    return { masterEpoch: epoch, serverSeq: seq, schemaVersion: ver, dbPath: this.dbPath };
  }

  _nextServerSeq(nowIso) {
    const row = this.db.prepare("SELECT value FROM app_metadata WHERE key = 'serverSeq'").get();
    const next = (row ? parseInt(row.value, 10) : 0) + 1;
    this.db.prepare("UPDATE app_metadata SET value = ?, updated_at = ? WHERE key = 'serverSeq'").run(String(next), nowIso);
    return next;
  }

  upsertRecord({ userId = this.defaultUserId, domain, entityId, kind = 'item', sortIndex = 0, content, originDeviceId = this.defaultPcDeviceId, privacyClass = 'standard', expectedVersion = null }) {
    if (!domain || !entityId) throw new Error('domain and entityId are required');
    const cleanContent = redactSecretsDeep(content);
    const now = new Date().toISOString();

    return this.runInTransaction(() => {
      const existing = this.db.prepare(
        'SELECT canonical_version, created_at, deleted_at FROM lifeos_records WHERE user_id = ? AND domain = ? AND entity_id = ?'
      ).get(userId, domain, entityId);

      if (expectedVersion !== null && existing && existing.canonical_version !== expectedVersion) {
        return { conflict: true, serverVersion: existing.canonical_version };
      }

      const seq = this._nextServerSeq(now);
      const nextVersion = existing ? existing.canonical_version + 1 : 1;
      const op = existing ? 'update' : 'create';
      const contentJson = cleanContent === undefined ? null : JSON.stringify(cleanContent);

      this.db.prepare(`
        INSERT INTO lifeos_records (
          entity_id, domain, user_id, kind, sort_index, content_json,
          canonical_version, server_seq, origin_device_id, created_at, updated_at, deleted_at, privacy_class
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)
        ON CONFLICT(user_id, domain, entity_id) DO UPDATE SET
          kind = excluded.kind,
          sort_index = excluded.sort_index,
          content_json = excluded.content_json,
          canonical_version = excluded.canonical_version,
          server_seq = excluded.server_seq,
          origin_device_id = excluded.origin_device_id,
          updated_at = excluded.updated_at,
          deleted_at = NULL,
          privacy_class = excluded.privacy_class
      `).run(entityId, domain, userId, kind, sortIndex, contentJson, nextVersion, seq, originDeviceId, existing?.created_at || now, now, privacyClass);

      this.db.prepare(`
        INSERT INTO change_log (server_seq, user_id, entity_id, domain, operation, canonical_version, origin_device_id, deleted_at, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?)
      `).run(seq, userId, entityId, domain, op, nextVersion, originDeviceId, now);

      return { conflict: false, canonicalVersion: nextVersion, serverSeq: seq, operation: op };
    });
  }

  deleteRecord({ userId = this.defaultUserId, domain, entityId, originDeviceId = this.defaultPcDeviceId }) {
    const now = new Date().toISOString();
    return this.runInTransaction(() => {
      const existing = this.db.prepare(
        'SELECT canonical_version, kind, sort_index, created_at FROM lifeos_records WHERE user_id = ? AND domain = ? AND entity_id = ?'
      ).get(userId, domain, entityId);

      const seq = this._nextServerSeq(now);
      const nextVersion = existing ? existing.canonical_version + 1 : 1;

      this.db.prepare(`
        INSERT INTO lifeos_records (
          entity_id, domain, user_id, kind, sort_index, content_json,
          canonical_version, server_seq, origin_device_id, created_at, updated_at, deleted_at, privacy_class
        ) VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, 'standard')
        ON CONFLICT(user_id, domain, entity_id) DO UPDATE SET
          content_json = NULL,
          canonical_version = excluded.canonical_version,
          server_seq = excluded.server_seq,
          origin_device_id = excluded.origin_device_id,
          updated_at = excluded.updated_at,
          deleted_at = excluded.deleted_at
      `).run(entityId, domain, userId, existing?.kind || 'item', existing?.sort_index || 0, nextVersion, seq, originDeviceId, existing?.created_at || now, now, now);

      this.db.prepare(`
        INSERT INTO change_log (server_seq, user_id, entity_id, domain, operation, canonical_version, origin_device_id, deleted_at, created_at)
        VALUES (?, ?, ?, ?, 'delete', ?, ?, ?, ?)
      `).run(seq, userId, entityId, domain, nextVersion, originDeviceId, now, now);

      return { canonicalVersion: nextVersion, serverSeq: seq, deletedAt: now };
    });
  }

  listActiveRecords(userId = this.defaultUserId, domain = null) {
    if (domain) {
      return this.db.prepare(
        'SELECT * FROM lifeos_records WHERE user_id = ? AND domain = ? AND deleted_at IS NULL ORDER BY sort_index ASC, created_at ASC'
      ).all(userId, domain);
    }
    return this.db.prepare(
      'SELECT * FROM lifeos_records WHERE user_id = ? AND deleted_at IS NULL ORDER BY domain ASC, sort_index ASC, created_at ASC'
    ).all(userId);
  }

  /**
   * Reconstructs the legacy PCVault snapshot shape (with secrets strictly redacted)
   * so the existing desktop UI and /api/local-db remain 100% compatible.
   */
  exportFullSnapshot(userId = this.defaultUserId) {
    const rows = this.listActiveRecords(userId);
    if (rows.length === 0) return null;

    const lifeosDb = {};
    const memories = [];
    const connectors = [];
    const chatHistory = [];
    let updatedAt = Date.now();

    for (const row of rows) {
      let parsed = null;
      try { parsed = row.content_json ? JSON.parse(row.content_json) : null; } catch (e) { parsed = null; }
      parsed = redactSecretsDeep(parsed);

      if (row.domain === '__meta_snapshot') {
        if (parsed && parsed.updatedAt) updatedAt = parsed.updatedAt;
        continue;
      }
      if (row.domain === 'memories') {
        if (parsed !== null) memories.push(parsed);
        continue;
      }
      if (row.domain === 'connectors') {
        if (parsed !== null) connectors.push(parsed);
        continue;
      }
      if (row.domain === 'chatHistory') {
        if (parsed !== null) chatHistory.push(parsed);
        continue;
      }

      if (row.kind === 'empty_array') {
        if (!Array.isArray(lifeosDb[row.domain])) lifeosDb[row.domain] = [];
        continue;
      }
      if (row.kind === 'scalar') {
        lifeosDb[row.domain] = parsed && parsed.value !== undefined ? parsed.value : parsed;
      } else if (row.kind === 'root') {
        lifeosDb[row.domain] = parsed;
      } else {
        if (!Array.isArray(lifeosDb[row.domain])) lifeosDb[row.domain] = [];
        lifeosDb[row.domain].push(parsed);
      }
    }

    return redactSecretsDeep({
      version: 1,
      updatedAt,
      lifeosDb,
      memories,
      connectors,
      chatHistory
    });
  }

  /**
   * Syncs a full snapshot payload from /api/local-db into normalized master tables
   * inside one atomic transaction (tombstoning removed items cleanly).
   */
  saveFullSnapshot(snapshot, { userId = this.defaultUserId, originDeviceId = this.defaultPcDeviceId } = {}) {
    const cleanSnap = redactSecretsDeep(snapshot);
    if (!cleanSnap || typeof cleanSnap.lifeosDb !== 'object') {
      throw new Error('Invalid snapshot payload');
    }

    return this.runInTransaction(() => {
      const activeKeys = new Set();

      const writeEntry = (domain, entityId, kind, sortIndex, content) => {
        activeKeys.add(`${domain}::${entityId}`);
        this.upsertRecord({ userId, domain, entityId, kind, sortIndex, content, originDeviceId });
      };

      writeEntry('__meta_snapshot', 'snapshot_meta', 'root', 0, {
        version: cleanSnap.version || 1,
        updatedAt: cleanSnap.updatedAt || Date.now()
      });

      for (const [domain, val] of Object.entries(cleanSnap.lifeosDb)) {
        if (Array.isArray(val)) {
          if (val.length === 0) {
            writeEntry(domain, `${domain}_empty`, 'empty_array', 0, { empty: true });
          } else {
            val.forEach((item, idx) => {
              const rawId = item && (item.id || item.entityId || item.uid) ? String(item.id || item.entityId || item.uid) : `idx_${idx}`;
              const safeId = `${domain}_${rawId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48)}`;
              writeEntry(domain, safeId, 'item', idx, item);
            });
          }
        } else if (val !== null && typeof val === 'object') {
          writeEntry(domain, `${domain}_root`, 'root', 0, val);
        } else {
          writeEntry(domain, `${domain}_scalar`, 'scalar', 0, { value: val });
        }
      }

      (cleanSnap.memories || []).forEach((m, idx) => {
        const safeId = `mem_${String((m && m.id) || `idx_${idx}`).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48)}`;
        writeEntry('memories', safeId, 'item', idx, m);
      });

      (cleanSnap.connectors || []).forEach((c, idx) => {
        const safeId = `conn_${String((c && c.id) || `idx_${idx}`).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48)}`;
        writeEntry('connectors', safeId, 'item', idx, c);
      });

      (cleanSnap.chatHistory || []).forEach((msg, idx) => {
        const safeId = `chat_${idx}_${crypto.createHash('sha1').update(JSON.stringify(msg)).digest('hex').slice(0, 10)}`;
        writeEntry('chatHistory', safeId, 'item', idx, msg);
      });

      // Tombstone previously active rows absent from this snapshot
      const existing = this.listActiveRecords(userId);
      for (const row of existing) {
        if (!activeKeys.has(`${row.domain}::${row.entity_id}`)) {
          this.deleteRecord({ userId, domain: row.domain, entityId: row.entity_id, originDeviceId });
        }
      }

      return this.getMetadata();
    });
  }

  backupToFile(destPath) {
    const resolved = path.resolve(destPath);
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
    if (fs.existsSync(resolved)) fs.unlinkSync(resolved);
    const tmp = `${resolved}.tmp`;
    if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    const escaped = tmp.replace(/'/g, "''");
    this.db.exec(`VACUUM INTO '${escaped}';`);
    fs.renameSync(tmp, resolved);
    return resolved;
  }

  close() {
    if (this.db) {
      try { this.db.close(); } catch (e) {}
      this.db = null;
    }
  }
}

module.exports = {
  MasterStore,
  CURRENT_SCHEMA_VERSION,
  DEFAULT_USER_ID,
  DEFAULT_PC_DEVICE_ID,
  getDefaultMasterDbPath,
  redactSecretsDeep
};
