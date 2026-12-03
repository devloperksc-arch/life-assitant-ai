// ============================================================
// TADASHI LifeOS — Encrypted Local Replica Facade (G1.3)
// On native Android: routes strictly through TadashiEncryptedDb
// (SQLCipher AES-256 + AndroidKeyStore wrapped key), refusing volatile
// fallback. In browser/Node tests: provides matching typed adapter.
// ============================================================

(function (window) {
  'use strict';

  function _getNativeDbPlugin() {
    try {
      const cap = window.Capacitor;
      if (cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform()) {
        if (cap.Plugins && cap.Plugins.TadashiEncryptedDb) {
          return cap.Plugins.TadashiEncryptedDb;
        }
        if (typeof cap.registerPlugin === 'function') {
          return cap.registerPlugin('TadashiEncryptedDb');
        }
      }
    } catch (e) { }
    return null;
  }

  function _isNativeAndroid() {
    return Boolean(
      typeof window !== 'undefined' &&
      window.TadashiAndroidBridge &&
      typeof window.TadashiAndroidBridge.isAndroidApp === 'function' &&
      window.TadashiAndroidBridge.isAndroidApp()
    );
  }

  // Test/browser adapter (never used on native Android)
  function createMemoryReplica() {
    const state = {
      state: 'unpaired',
      masterEpoch: '',
      lastAppliedCursor: 0,
      lastAckedPush: '',
      lastSyncAt: '',
      pcEndpoint: '',
      serverFingerprint: '',
      deviceId: '',
      userId: 'user_krishna',
      wifiOnly: false,
      autoSync: true
    };
    const records = new Map(); // `${domain}::${entityId}` -> row
    const outbox = new Map();  // opId -> op
    const conflicts = new Map(); // conflictId -> conflict

    return {
      async initReplica() {
        return { ok: true, encrypted: false, cipher: 'test-memory-adapter', dbName: 'memory' };
      },
      async getSyncState() {
        const pendingOutboxCount = Array.from(outbox.values()).filter(o => o.status === 'pending').length;
        const openConflictsCount = Array.from(conflicts.values()).filter(c => c.status === 'open').length;
        return { ok: true, ...state, pendingOutboxCount, openConflictsCount };
      },
      async setSyncState(patch = {}) {
        Object.assign(state, patch);
        return { ok: true };
      },
      async upsertLocalMutation({ entityId, domain, operation = 'create', baseVersion, content, opId, deviceId, userId = 'user_krishna', privacyClass = 'standard', createdAt }) {
        if (!entityId || !domain || !opId) throw new Error('entityId, domain, and opId are required');
        const key = `${domain}::${entityId}`;
        const existing = records.get(key);
        const resolvedBase = baseVersion !== undefined ? baseVersion : (existing ? existing.canonicalVersion : 0);
        const now = createdAt || new Date().toISOString();

        records.set(key, {
          entityId,
          domain,
          userId,
          content: operation === 'delete' ? null : content,
          canonicalVersion: resolvedBase,
          serverSeq: existing ? existing.serverSeq : 0,
          originDeviceId: deviceId || state.deviceId || 'dev_android_local',
          createdAt: existing ? existing.createdAt : now,
          updatedAt: now,
          deletedAt: operation === 'delete' ? now : null,
          privacyClass,
          dirty: true
        });

        if (privacyClass !== 'local_only' && !outbox.has(opId)) {
          outbox.set(opId, {
            opId,
            deviceId: deviceId || state.deviceId || 'dev_android_local',
            userId,
            entityId,
            domain,
            operation,
            baseVersion: resolvedBase,
            payload: content || {},
            privacyClass,
            createdAt: now,
            retryCount: 0,
            status: 'pending'
          });
        }
        return { ok: true, opId, baseVersion: resolvedBase };
      },
      async getPendingOutbox({ limit = 100 } = {}) {
        const ops = Array.from(outbox.values())
          .filter(o => o.status === 'pending')
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
          .slice(0, limit);
        return { ok: true, operations: ops };
      },
      async acknowledgeOutbox({ results = [], conflicts: newConflicts = [] } = {}) {
        for (const r of results) {
          if (r.status === 'applied' || r.status === 'duplicate') {
            outbox.delete(r.opId);
            const rec = records.get(`${r.domain}::${r.entityId}`);
            if (rec) {
              rec.canonicalVersion = r.canonicalVersion || rec.canonicalVersion;
              rec.serverSeq = r.serverSeq || rec.serverSeq;
              rec.dirty = false;
            }
          } else if (r.status === 'conflict') {
            outbox.delete(r.opId);
          }
        }
        for (const cf of newConflicts) {
          conflicts.set(cf.conflictId, { ...cf, status: 'open', createdAt: new Date().toISOString() });
        }
        state.lastAckedPush = String(Date.now());
        return { ok: true };
      },
      async applyPullBatch({ changes = [], nextCursor = 0, masterEpoch = '' } = {}) {
        const pendingKeys = new Set(Array.from(outbox.values()).filter(o => o.status === 'pending').map(o => `${o.domain}::${o.entityId}`));
        let appliedCount = 0;
        for (const ch of changes) {
          const key = `${ch.domain}::${ch.entityId}`;
          if (pendingKeys.has(key)) continue;
          records.set(key, {
            entityId: ch.entityId,
            domain: ch.domain,
            userId: state.userId,
            content: ch.deletedAt ? null : ch.content,
            canonicalVersion: ch.canonicalVersion,
            serverSeq: ch.serverSeq,
            originDeviceId: ch.originDeviceId,
            createdAt: ch.updatedAt,
            updatedAt: ch.updatedAt,
            deletedAt: ch.deletedAt || null,
            privacyClass: ch.privacyClass || 'standard',
            dirty: false
          });
          appliedCount++;
        }
        state.lastAppliedCursor = nextCursor;
        if (masterEpoch) state.masterEpoch = masterEpoch;
        return { ok: true, appliedCount, nextCursor };
      },
      async listRecords({ domain = null, includeDeleted = false } = {}) {
        const list = Array.from(records.values()).filter(r => {
          if (domain && r.domain !== domain) return false;
          if (!includeDeleted && r.deletedAt) return false;
          return true;
        });
        return { ok: true, records: list };
      },
      async listConflicts() {
        return { ok: true, conflicts: Array.from(conflicts.values()).filter(c => c.status === 'open') };
      },
      async markConflictResolved({ conflictId }) {
        conflicts.delete(conflictId);
        return { ok: true };
      },
      async wipeForRecovery({ confirmed = false } = {}) {
        if (!confirmed) throw new Error('Explicit confirmation required');
        records.clear();
        outbox.clear();
        conflicts.clear();
        state.lastAppliedCursor = 0;
        state.masterEpoch = '';
        return { ok: true };
      },
      async scheduleBackgroundSync() {
        return { ok: true, scheduled: false };
      }
    };
  }

  let _fallbackAdapter = null;
  let _initPromise = null;

  function _getAdapter() {
    const plugin = _getNativeDbPlugin();
    if (_isNativeAndroid()) {
      if (!plugin) {
        throw new Error('Native encrypted SQLite plugin (TadashiEncryptedDb) unavailable; refusing volatile fallback on Android.');
      }
      return plugin;
    }
    if (plugin) return plugin;
    if (!_fallbackAdapter) _fallbackAdapter = createMemoryReplica();
    return _fallbackAdapter;
  }

  const TadashiLocalStore = {
    createMemoryReplica,
    setTestAdapter(adapter) {
      _fallbackAdapter = adapter;
    },
    async init() {
      if (_initPromise) return _initPromise;
      _initPromise = (async () => {
        const adapter = _getAdapter();
        const res = await adapter.initReplica();
        await this.migrateLegacyIfNeeded();
        return res;
      })();
      return _initPromise;
    },
    async migrateLegacyIfNeeded() {
      try {
        if (typeof localStorage === 'undefined') return { skipped: true };
        if (localStorage.getItem('tadashi_g1_replica_migrated') === '1') return { alreadyMigrated: true };
        const rawDb = localStorage.getItem('tadashi_lifeos_db');
        if (!rawDb) {
          localStorage.setItem('tadashi_g1_replica_migrated', '1');
          return { migrated: 0 };
        }
        const parsed = JSON.parse(rawDb);
        let count = 0;
        const adapter = _getAdapter();
        const tasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];
        for (const t of tasks) {
          const eid = `tasks_${String(t.id || count + 1).replace(/[^a-zA-Z0-9_-]/g, '_')}`;
          await adapter.upsertLocalMutation({
            entityId: eid,
            domain: 'tasks',
            operation: 'create',
            baseVersion: 0,
            content: t,
            opId: (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : `00000000-0000-4000-8000-${String(Date.now()).slice(-12)}`,
            createdAt: new Date().toISOString()
          });
          count++;
        }
        localStorage.setItem('tadashi_g1_replica_migrated', '1');
        return { migrated: count };
      } catch (e) {
        return { error: e.message };
      }
    },
    async getSyncState() {
      await this.init();
      return _getAdapter().getSyncState();
    },
    async setSyncState(patch) {
      await this.init();
      return _getAdapter().setSyncState(patch);
    },
    async upsertLocalMutation(mut) {
      await this.init();
      return _getAdapter().upsertLocalMutation(mut);
    },
    async getPendingOutbox(opts) {
      await this.init();
      return _getAdapter().getPendingOutbox(opts || {});
    },
    async acknowledgeOutbox(ack) {
      await this.init();
      return _getAdapter().acknowledgeOutbox(ack);
    },
    async applyPullBatch(batch) {
      await this.init();
      return _getAdapter().applyPullBatch(batch);
    },
    async listRecords(opts) {
      await this.init();
      return _getAdapter().listRecords(opts || {});
    },
    async listConflicts() {
      await this.init();
      return _getAdapter().listConflicts();
    },
    async markConflictResolved(conflictId) {
      await this.init();
      return _getAdapter().markConflictResolved({ conflictId });
    },
    async wipeForRecovery(confirmed) {
      await this.init();
      return _getAdapter().wipeForRecovery({ confirmed: Boolean(confirmed) });
    },
    async scheduleBackgroundSync(opts) {
      await this.init();
      return _getAdapter().scheduleBackgroundSync(opts || {});
    }
  };

  window.TadashiLocalStore = TadashiLocalStore;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TadashiLocalStore;
  }
})(typeof window !== 'undefined' ? window : global);
