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

const CURRENT_SCHEMA_VERSION = 3;
const DEFAULT_USER_ID = 'user_krishna';
const DEFAULT_PC_DEVICE_ID = 'dev_pc_primary';
const ALLOWED_SYNC_DOMAINS = new Set([
  'tasks', 'goals', 'calendarEvents', 'reminders', 'notes', 'memories', 'knowledge',
  'routines', 'wellbeing', 'fitness', 'nutrition', 'finance', 'shopping',
  'relationships', 'homeModule', 'vehicle', 'travel', 'documents', 'digitalLife',
  'entertainment', 'analytics', 'updates', 'notifications', 'tadashiMessages',
  'chatHistory', 'user', 'lifeState', 'scheduleTemplate', 'connectors', '__meta_snapshot'
]);
const ALLOWED_PRIVACY_CLASSES = new Set(['standard', 'sensitive', 'local_only']);
const ALLOWED_SYNC_SCOPES = ['sync.read', 'sync.write', 'agent.jobs.read', 'agent.jobs.submit'];
const DEVICE_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const ENTITY_ID_RE = /^[a-z0-9_]+_[a-zA-Z0-9_-]{3,64}$/;
const DEVICE_ID_RE = /^dev_[a-z]+_[a-zA-Z0-9_-]{4,48}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalizeUserId(userId) {
  const clean = String(userId || '').trim();
  if (!clean || clean === 'user_owner' || clean === 'user_owner_krishna') {
    return DEFAULT_USER_ID;
  }
  return clean;
}

function sha256Hex(raw) {
  return crypto.createHash('sha256').update(String(raw || ''), 'utf8').digest('hex');
}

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

    const migrations = [
      { version: 2, name: '002_g1_master', file: '002_g1_master.sql' },
      { version: 3, name: '003_g1_sync_gateway', file: '003_g1_sync_gateway.sql' }
    ];

    this.runInTransaction(() => {
      const now = new Date().toISOString();
      for (const mig of migrations) {
        const tableExists = this.db.prepare(
          "SELECT name FROM sqlite_master WHERE type='table' AND name='schema_migrations'"
        ).get();
        const applied = tableExists
          ? this.db.prepare('SELECT version FROM schema_migrations WHERE version = ?').get(mig.version)
          : null;
        if (!applied) {
          const sql = fs.readFileSync(path.join(this.migrationsDir, mig.file), 'utf8');
          this.db.exec(sql);
          this.db.prepare(
            'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)'
          ).run(mig.version, mig.name, now);
        }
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

  getServerFingerprint() {
    const meta = this.getMetadata();
    return `tadashi-fp-${sha256Hex(meta.masterEpoch).slice(0, 16)}`;
  }

  _recordGatewayAudit(eventType, status, { userId = null, deviceId = null, detail = '' } = {}) {
    this.db.prepare(`
      INSERT INTO sync_gateway_audit (id, user_id, device_id, event_type, status, detail, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(`gwa_${crypto.randomUUID()}`, userId, deviceId, eventType, status, String(detail || '').slice(0, 300), new Date().toISOString());
  }

  createPairingChallenge({ userId = this.defaultUserId, deviceName = 'Android Device', platform = 'android', requestedScopes = ['sync.read', 'sync.write'], ttlSec = 180 } = {}) {
    const ownerId = normalizeUserId(userId);
    const boundedTtl = Math.min(Math.max(parseInt(ttlSec, 10) || 180, 30), 180);
    const scopes = (Array.isArray(requestedScopes) ? requestedScopes : ['sync.read', 'sync.write'])
      .filter(s => ALLOWED_SYNC_SCOPES.includes(s));
    if (scopes.length === 0) scopes.push('sync.read', 'sync.write');

    const challengeId = `pair_${crypto.randomUUID()}`;
    const challengeToken = crypto.randomBytes(24).toString('base64url');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + boundedTtl * 1000).toISOString();
    const fingerprint = this.getServerFingerprint();

    this.runInTransaction(() => {
      this.db.prepare(`
        INSERT INTO pairing_challenges (
          id, user_id, challenge_hash, device_name, platform, requested_scopes_json, status, expires_at, created_at, server_fingerprint
        ) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)
      `).run(
        challengeId,
        ownerId,
        sha256Hex(challengeToken),
        String(deviceName || 'Android Device').slice(0, 80),
        String(platform || 'android').slice(0, 32),
        JSON.stringify(scopes),
        expiresAt,
        now.toISOString(),
        fingerprint
      );
      this._recordGatewayAudit('pair_start', 'ok', { userId: ownerId, detail: `Challenge ${challengeId} created` });
    });

    return {
      challengeId,
      challengeToken,
      expiresAt,
      expiresInSec: boundedTtl,
      requestedScopes: scopes,
      serverFingerprint: fingerprint,
      masterEpoch: this.getMetadata().masterEpoch
    };
  }

  approvePairingChallenge(challengeId, { userId = this.defaultUserId, approvedScopes = null, approvedBy = 'pc_owner' } = {}) {
    const ownerId = normalizeUserId(userId);
    return this.runInTransaction(() => {
      const row = this.db.prepare('SELECT * FROM pairing_challenges WHERE id = ? AND user_id = ?').get(challengeId, ownerId);
      if (!row) return { ok: false, status: 404, code: 'PAIRING_NOT_FOUND', error: 'Pairing challenge not found.' };
      if (row.status === 'used') return { ok: false, status: 409, code: 'PAIRING_ALREADY_USED', error: 'Pairing challenge already used.' };
      if (new Date(row.expires_at).getTime() <= Date.now()) {
        this.db.prepare("UPDATE pairing_challenges SET status = 'expired' WHERE id = ?").run(challengeId);
        return { ok: false, status: 410, code: 'PAIRING_EXPIRED', error: 'Pairing challenge expired.' };
      }

      const requested = JSON.parse(row.requested_scopes_json || '["sync.read","sync.write"]');
      const finalScopes = Array.isArray(approvedScopes)
        ? approvedScopes.filter(s => ALLOWED_SYNC_SCOPES.includes(s))
        : requested;
      const now = new Date().toISOString();

      this.db.prepare(`
        UPDATE pairing_challenges
        SET status = 'approved', requested_scopes_json = ?, approved_at = ?, approved_by = ?
        WHERE id = ?
      `).run(JSON.stringify(finalScopes), now, String(approvedBy || 'pc_owner'), challengeId);

      this._recordGatewayAudit('pair_approve', 'ok', { userId: ownerId, detail: `Approved ${challengeId} scopes=${finalScopes.join(',')}` });
      return { ok: true, challengeId, status: 'approved', approvedScopes: finalScopes, approvedAt: now };
    });
  }

  listPendingChallenges(userId = this.defaultUserId) {
    const ownerId = normalizeUserId(userId);
    return this.db.prepare(
      "SELECT id, device_name, platform, requested_scopes_json, status, expires_at, created_at, approved_at FROM pairing_challenges WHERE user_id = ? AND status IN ('pending', 'approved') ORDER BY created_at DESC LIMIT 20"
    ).all(ownerId).map(r => ({
      id: r.id,
      deviceName: r.device_name,
      platform: r.platform,
      requestedScopes: JSON.parse(r.requested_scopes_json || '[]'),
      status: r.status,
      expiresAt: r.expires_at,
      createdAt: r.created_at,
      approvedAt: r.approved_at
    }));
  }

  confirmPairingChallenge({ challengeId, challengeToken, deviceId, deviceName, platform = 'android', capabilities = {} } = {}) {
    if (!challengeId || !challengeToken) {
      return { ok: false, status: 400, code: 'INVALID_CONTRACT_PAYLOAD', error: 'challengeId and challengeToken are required.' };
    }
    const cleanDeviceId = String(deviceId || '').trim();
    if (!DEVICE_ID_RE.test(cleanDeviceId)) {
      return { ok: false, status: 400, code: 'INVALID_CONTRACT_PAYLOAD', error: 'Invalid deviceId format (expected dev_<platform>_<id>).' };
    }

    return this.runInTransaction(() => {
      const row = this.db.prepare('SELECT * FROM pairing_challenges WHERE id = ?').get(challengeId);
      if (!row) {
        return { ok: false, status: 404, code: 'PAIRING_NOT_FOUND', error: 'Pairing challenge not found.' };
      }
      if (row.status === 'used' || row.used_at) {
        this._recordGatewayAudit('pair_confirm', 'rejected', { userId: row.user_id, deviceId: cleanDeviceId, detail: 'Replay attempt on used challenge' });
        return { ok: false, status: 409, code: 'PAIRING_ALREADY_USED', error: 'Pairing challenge already consumed.' };
      }
      if (new Date(row.expires_at).getTime() <= Date.now()) {
        this.db.prepare("UPDATE pairing_challenges SET status = 'expired' WHERE id = ?").run(challengeId);
        return { ok: false, status: 410, code: 'PAIRING_EXPIRED', error: 'Pairing challenge expired.' };
      }

      const providedHash = Buffer.from(sha256Hex(challengeToken), 'hex');
      const expectedHash = Buffer.from(row.challenge_hash, 'hex');
      if (providedHash.length !== expectedHash.length || !crypto.timingSafeEqual(providedHash, expectedHash)) {
        this._recordGatewayAudit('pair_confirm', 'rejected', { userId: row.user_id, deviceId: cleanDeviceId, detail: 'Invalid challengeToken' });
        return { ok: false, status: 401, code: 'AUTH_TOKEN_INVALID_OR_EXPIRED', error: 'Invalid pairing challenge token.' };
      }

      if (row.status !== 'approved') {
        return { ok: false, status: 403, code: 'PAIRING_OWNER_APPROVAL_REQUIRED', error: 'PC owner approval is required before completing pairing.' };
      }

      // Prevent device swap: if challenge already bound to another deviceId, deny
      if (row.device_id && row.device_id !== cleanDeviceId) {
        return { ok: false, status: 403, code: 'DEVICE_MISMATCH', error: 'Challenge bound to a different device.' };
      }

      const now = new Date();
      const nowIso = now.toISOString();
      const scopes = JSON.parse(row.requested_scopes_json || '["sync.read","sync.write"]');
      const rawToken = `tdsh_${crypto.randomBytes(32).toString('base64url')}`;
      const sessionId = `sess_${crypto.randomUUID()}`;
      const expiresAt = new Date(now.getTime() + DEVICE_TOKEN_TTL_MS).toISOString();
      const finalName = String(deviceName || row.device_name || 'Android Companion').slice(0, 80);
      const finalPlatform = String(platform || row.platform || 'android').slice(0, 32);

      this.db.prepare(`
        UPDATE pairing_challenges SET status = 'used', used_at = ?, device_id = ? WHERE id = ?
      `).run(nowIso, cleanDeviceId, challengeId);

      this.db.prepare(`
        INSERT INTO devices (id, user_id, name, platform, scopes_json, capability_json, last_seen_at, revoked_at, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?)
        ON CONFLICT(id) DO UPDATE SET
          user_id = excluded.user_id,
          name = excluded.name,
          platform = excluded.platform,
          scopes_json = excluded.scopes_json,
          capability_json = excluded.capability_json,
          last_seen_at = excluded.last_seen_at,
          revoked_at = NULL
      `).run(cleanDeviceId, row.user_id, finalName, finalPlatform, JSON.stringify(scopes), JSON.stringify(capabilities || {}), nowIso, nowIso);

      this.db.prepare(`
        INSERT INTO device_sessions (id, device_id, user_id, token_hash, scopes_json, expires_at, revoked_at, created_at, last_used_at)
        VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?)
      `).run(sessionId, cleanDeviceId, row.user_id, sha256Hex(rawToken), JSON.stringify(scopes), expiresAt, nowIso, nowIso);

      this._recordGatewayAudit('pair_confirm', 'ok', { userId: row.user_id, deviceId: cleanDeviceId, detail: `Paired ${finalName}` });

      return {
        ok: true,
        userId: row.user_id,
        deviceId: cleanDeviceId,
        deviceName: finalName,
        platform: finalPlatform,
        deviceToken: rawToken,
        expiresAt,
        scopes,
        masterEpoch: this.getMetadata().masterEpoch,
        serverFingerprint: this.getServerFingerprint()
      };
    });
  }

  authenticateDeviceToken(rawToken) {
    if (!rawToken || typeof rawToken !== 'string') {
      return { ok: false, status: 401, code: 'AUTH_TOKEN_INVALID_OR_EXPIRED', error: 'Missing bearer token.' };
    }
    const tokenHash = sha256Hex(rawToken.trim());
    const row = this.db.prepare(`
      SELECT s.id AS session_id, s.device_id, s.user_id, s.scopes_json, s.expires_at, s.revoked_at AS session_revoked,
             d.name AS device_name, d.platform, d.revoked_at AS device_revoked
      FROM device_sessions s
      JOIN devices d ON d.id = s.device_id
      WHERE s.token_hash = ?
    `).get(tokenHash);

    if (!row) {
      return { ok: false, status: 401, code: 'AUTH_TOKEN_INVALID_OR_EXPIRED', error: 'Invalid session token.' };
    }
    if (row.device_revoked || row.session_revoked) {
      return { ok: false, status: 403, code: 'DEVICE_REVOKED', error: 'Device access has been revoked.' };
    }
    if (new Date(row.expires_at).getTime() <= Date.now()) {
      return { ok: false, status: 401, code: 'AUTH_TOKEN_INVALID_OR_EXPIRED', error: 'Device session token expired.' };
    }

    const now = new Date().toISOString();
    this.db.prepare('UPDATE device_sessions SET last_used_at = ? WHERE id = ?').run(now, row.session_id);
    this.db.prepare('UPDATE devices SET last_seen_at = ? WHERE id = ?').run(now, row.device_id);

    return {
      ok: true,
      userId: row.user_id,
      deviceId: row.device_id,
      deviceName: row.device_name,
      platform: row.platform,
      scopes: JSON.parse(row.scopes_json || '[]'),
      expiresAt: row.expires_at
    };
  }

  revokeDevice(deviceId, { userId = this.defaultUserId } = {}) {
    const ownerId = normalizeUserId(userId);
    const now = new Date().toISOString();
    return this.runInTransaction(() => {
      const dev = this.db.prepare('SELECT id FROM devices WHERE id = ? AND user_id = ?').get(deviceId, ownerId);
      if (!dev) return { ok: false, status: 404, code: 'DEVICE_NOT_FOUND', error: 'Device not found.' };

      this.db.prepare('UPDATE devices SET revoked_at = ? WHERE id = ?').run(now, deviceId);
      this.db.prepare('UPDATE device_sessions SET revoked_at = ? WHERE device_id = ? AND revoked_at IS NULL').run(now, deviceId);
      this._recordGatewayAudit('device_revoke', 'ok', { userId: ownerId, deviceId, detail: `Revoked ${deviceId}` });
      return { ok: true, deviceId, revokedAt: now };
    });
  }

  listDevices(userId = this.defaultUserId) {
    const ownerId = normalizeUserId(userId);
    return this.db.prepare(
      'SELECT id, user_id, name, platform, scopes_json, last_seen_at, revoked_at, created_at FROM devices WHERE user_id = ? ORDER BY created_at DESC'
    ).all(ownerId).map(d => ({
      deviceId: d.id,
      userId: d.user_id,
      name: d.name,
      platform: d.platform,
      scopes: JSON.parse(d.scopes_json || '[]'),
      lastSeenAt: d.last_seen_at,
      revokedAt: d.revoked_at,
      createdAt: d.created_at
    }));
  }

  processSyncPush(userId, deviceId, operations) {
    const ownerId = normalizeUserId(userId);
    if (!Array.isArray(operations)) {
      return { ok: false, status: 400, code: 'INVALID_CONTRACT_PAYLOAD', error: 'operations must be an array.' };
    }
    if (operations.length > 100) {
      return { ok: false, status: 413, code: 'PAYLOAD_TOO_LARGE', error: 'Max 100 operations per push batch.' };
    }

    return this.runInTransaction(() => {
      const results = [];
      const conflicts = [];
      const now = new Date().toISOString();

      for (const op of operations) {
        const opId = op && op.opId ? String(op.opId).trim() : '';
        const domain = op && op.domain ? String(op.domain).trim() : '';
        const entityId = op && op.entityId ? String(op.entityId).trim() : '';
        const operation = op && op.operation ? String(op.operation).trim() : '';
        const baseVersion = op && typeof op.baseVersion === 'number' ? op.baseVersion : null;
        const privacyClass = op && op.privacyClass ? String(op.privacyClass) : 'standard';

        if (!UUID_RE.test(opId) || !ALLOWED_SYNC_DOMAINS.has(domain) || !ENTITY_ID_RE.test(entityId) || !['create', 'update', 'delete'].includes(operation) || baseVersion === null || baseVersion < 0) {
          results.push({ opId: opId || 'invalid', status: 'rejected', code: 'INVALID_CONTRACT_PAYLOAD', error: 'Malformed sync operation envelope.' });
          continue;
        }
        if (!ALLOWED_PRIVACY_CLASSES.has(privacyClass) || privacyClass === 'local_only') {
          results.push({ opId, status: 'rejected', code: 'LOCAL_ONLY_BLOCKED', error: 'local_only records cannot transit sync.' });
          continue;
        }

        // 1. Atomic durable idempotency check
        const existingOp = this.db.prepare('SELECT * FROM sync_operations WHERE op_id = ? AND user_id = ?').get(opId, ownerId);
        if (existingOp) {
          const parsedRes = JSON.parse(existingOp.result_json || '{}');
          results.push({
            opId,
            entityId: existingOp.entity_id,
            domain: existingOp.domain,
            status: 'duplicate',
            canonicalVersion: existingOp.canonical_version,
            serverSeq: existingOp.server_seq,
            result: parsedRes
          });
          continue;
        }

        const current = this.db.prepare(
          'SELECT * FROM lifeos_records WHERE user_id = ? AND domain = ? AND entity_id = ?'
        ).get(ownerId, domain, entityId);

        // 2. Strict compare-and-swap version check
        const cleanPayload = redactSecretsDeep(op.payload || {});
        const isConflict =
          (operation === 'create' && current && !current.deleted_at) ||
          ((operation === 'update' || operation === 'delete') && current && current.canonical_version !== baseVersion);

        if (isConflict) {
          const conflictId = `conf_${crypto.randomUUID()}`;
          const serverPayload = current.content_json ? JSON.parse(current.content_json) : null;
          this.db.prepare(`
            INSERT INTO sync_conflicts (
              id, user_id, op_id, entity_id, domain, server_version, client_base_version,
              server_payload_json, client_payload_json, status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)
          `).run(
            conflictId,
            ownerId,
            opId,
            entityId,
            domain,
            current.canonical_version,
            baseVersion,
            JSON.stringify(serverPayload),
            JSON.stringify(cleanPayload),
            now
          );

          const conflictResult = { conflictId, serverVersion: current.canonical_version, clientBaseVersion: baseVersion };
          this.db.prepare(`
            INSERT INTO sync_operations (op_id, user_id, device_id, entity_id, domain, operation, base_version, status, canonical_version, server_seq, result_json, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'conflict', ?, ?, ?, ?)
          `).run(opId, ownerId, deviceId, entityId, domain, operation, baseVersion, current.canonical_version, current.server_seq, JSON.stringify(conflictResult), now);

          results.push({ opId, entityId, domain, status: 'conflict', conflictId, serverVersion: current.canonical_version });
          conflicts.push({ conflictId, opId, entityId, domain, serverVersion: current.canonical_version, clientBaseVersion: baseVersion, serverPayload, clientPayload: cleanPayload });
          continue;
        }

        // 3. Apply mutation or tombstone atomically
        let appliedMeta;
        if (operation === 'delete') {
          appliedMeta = this.deleteRecord({ userId: ownerId, domain, entityId, originDeviceId: deviceId });
        } else {
          appliedMeta = this.upsertRecord({
            userId: ownerId,
            domain,
            entityId,
            kind: 'item',
            content: cleanPayload,
            originDeviceId: deviceId,
            privacyClass
          });
        }

        const opResult = { canonicalVersion: appliedMeta.canonicalVersion, serverSeq: appliedMeta.serverSeq };
        this.db.prepare(`
          INSERT INTO sync_operations (op_id, user_id, device_id, entity_id, domain, operation, base_version, status, canonical_version, server_seq, result_json, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, 'applied', ?, ?, ?, ?)
        `).run(opId, ownerId, deviceId, entityId, domain, operation, baseVersion, appliedMeta.canonicalVersion, appliedMeta.serverSeq, JSON.stringify(opResult), now);

        results.push({
          opId,
          entityId,
          domain,
          status: 'applied',
          canonicalVersion: appliedMeta.canonicalVersion,
          serverSeq: appliedMeta.serverSeq
        });
      }

      const meta = this.getMetadata();
      return {
        ok: true,
        masterEpoch: meta.masterEpoch,
        serverSeq: meta.serverSeq,
        results,
        conflicts
      };
    });
  }

  pullChanges(userId, deviceId, { cursor = 0, limit = 100 } = {}) {
    const ownerId = normalizeUserId(userId);
    const startSeq = Math.max(0, parseInt(cursor, 10) || 0);
    const boundedLimit = Math.min(Math.max(parseInt(limit, 10) || 100, 1), 200);
    const meta = this.getMetadata();

    const rows = this.db.prepare(`
      SELECT c.server_seq, c.entity_id, c.domain, c.operation, c.canonical_version, c.origin_device_id, c.deleted_at, c.created_at,
             r.content_json, r.privacy_class, r.updated_at
      FROM change_log c
      LEFT JOIN lifeos_records r
        ON r.user_id = c.user_id AND r.domain = c.domain AND r.entity_id = c.entity_id
      WHERE c.user_id = ? AND c.server_seq > ?
      ORDER BY c.server_seq ASC
      LIMIT ?
    `).all(ownerId, startSeq, boundedLimit + 1);

    const hasMore = rows.length > boundedLimit;
    const page = hasMore ? rows.slice(0, boundedLimit) : rows;

    const changes = [];
    let nextCursor = startSeq;
    for (const r of page) {
      nextCursor = r.server_seq;
      if (r.privacy_class === 'local_only') continue;
      let content = null;
      if (!r.deleted_at && r.content_json) {
        try { content = redactSecretsDeep(JSON.parse(r.content_json)); } catch (e) { content = null; }
      }
      changes.push({
        serverSeq: r.server_seq,
        entityId: r.entity_id,
        domain: r.domain,
        operation: r.operation,
        canonicalVersion: r.canonical_version,
        originDeviceId: r.origin_device_id,
        deletedAt: r.deleted_at,
        updatedAt: r.updated_at || r.created_at,
        privacyClass: r.privacy_class || 'standard',
        content
      });
    }

    if (deviceId) {
      const devExists = this.db.prepare('SELECT id FROM devices WHERE id = ?').get(deviceId);
      if (devExists) {
        this.db.prepare(`
          INSERT INTO sync_cursors (user_id, device_id, last_seq, updated_at)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(user_id, device_id) DO UPDATE SET last_seq = excluded.last_seq, updated_at = excluded.updated_at
        `).run(ownerId, deviceId, nextCursor, new Date().toISOString());
      }
    }

    return {
      ok: true,
      masterEpoch: meta.masterEpoch,
      serverSeq: meta.serverSeq,
      nextCursor,
      hasMore,
      changes
    };
  }

  listConflicts(userId = this.defaultUserId) {
    const ownerId = normalizeUserId(userId);
    return this.db.prepare(
      "SELECT * FROM sync_conflicts WHERE user_id = ? AND status = 'open' ORDER BY created_at DESC"
    ).all(ownerId).map(c => ({
      conflictId: c.id,
      opId: c.op_id,
      entityId: c.entity_id,
      domain: c.domain,
      serverVersion: c.server_version,
      clientBaseVersion: c.client_base_version,
      serverPayload: JSON.parse(c.server_payload_json || 'null'),
      clientPayload: JSON.parse(c.client_payload_json || 'null'),
      status: c.status,
      createdAt: c.created_at
    }));
  }

  resolveConflict(userId, conflictId, { choice, mergedContent = null, deviceId = this.defaultPcDeviceId } = {}) {
    const ownerId = normalizeUserId(userId);
    if (!['keep_pc', 'keep_phone', 'merge'].includes(choice)) {
      return { ok: false, status: 400, code: 'INVALID_CONTRACT_PAYLOAD', error: 'choice must be keep_pc, keep_phone, or merge.' };
    }

    return this.runInTransaction(() => {
      const c = this.db.prepare("SELECT * FROM sync_conflicts WHERE id = ? AND user_id = ? AND status = 'open'").get(conflictId, ownerId);
      if (!c) return { ok: false, status: 404, code: 'CONFLICT_NOT_FOUND', error: 'Open conflict not found.' };

      const serverPayload = JSON.parse(c.server_payload_json || '{}');
      const clientPayload = JSON.parse(c.client_payload_json || '{}');
      let nextContent = serverPayload;
      if (choice === 'keep_phone') nextContent = clientPayload;
      else if (choice === 'merge') {
        nextContent = mergedContent && typeof mergedContent === 'object'
          ? redactSecretsDeep(mergedContent)
          : { ...(serverPayload || {}), ...(clientPayload || {}) };
      }

      const applied = this.upsertRecord({
        userId: ownerId,
        domain: c.domain,
        entityId: c.entity_id,
        content: nextContent,
        originDeviceId: deviceId
      });

      const now = new Date().toISOString();
      this.db.prepare(`
        UPDATE sync_conflicts
        SET status = 'resolved', resolved_choice = ?, resolved_by_device = ?, resolution_json = ?, resolved_at = ?
        WHERE id = ?
      `).run(choice, deviceId, JSON.stringify({ canonicalVersion: applied.canonicalVersion, serverSeq: applied.serverSeq }), now, conflictId);

      return {
        ok: true,
        conflictId,
        choice,
        canonicalVersion: applied.canonicalVersion,
        serverSeq: applied.serverSeq,
        content: nextContent
      };
    });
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
  ALLOWED_SYNC_DOMAINS,
  ALLOWED_SYNC_SCOPES,
  getDefaultMasterDbPath,
  normalizeUserId,
  redactSecretsDeep
};
