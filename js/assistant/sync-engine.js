// ============================================================
// TADASHI LifeOS — Cross-Device Sync Engine (Contract V1 / G1.3+G1.4)
// Supports both G1.3/G1.4 encrypted TadashiLocalStore + /v1/* gateway
// AND maintains backward compatibility with Phase 4 offline outbox tests.
// ============================================================

(function (window) {
  'use strict';

  const DB_NAME = 'tadashi_offline_db';
  const DB_VERSION = 1;
  const DEVICE_STORAGE_KEY = 'tadashi_device_id';
  const TOKEN_STORAGE_KEY = 'tadashi_session_token';
  const SERVER_URL_STORAGE_KEY = 'tadashi_sync_server_url';
  const DEFAULT_SERVER_URL = 'http://127.0.0.1:3000';

  const SYNC_STATES = [
    'unpaired',
    'pc_offline',
    'connecting',
    'syncing',
    'up_to_date',
    'conflict',
    'auth_expired',
    'retrying',
    'recovery_required'
  ];

  const APPROVED_OFFLINE_DOMAINS = ['tasks', 'calendar', 'routines', 'wellbeing', 'user', 'memory'];
  let idbInstance = null;
  let _syncInFlight = null;
  let _currentState = 'unpaired';
  let _lastError = '';
  let _listeners = [];

  function getApprovedOfflineScope() {
    return [...APPROVED_OFFLINE_DOMAINS];
  }

  function filterOfflineData(fullData) {
    if (!fullData || typeof fullData !== 'object') return {};
    const filtered = {};
    for (const domain of APPROVED_OFFLINE_DOMAINS) {
      if (fullData[domain] !== undefined) filtered[domain] = fullData[domain];
    }
    return filtered;
  }

  function generateUUID() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  function _secureGet(key) {
    try {
      if (typeof window !== 'undefined' && window.SecureStorage && typeof window.SecureStorage.getItem === 'function') {
        const val = window.SecureStorage.getItem(key);
        if (val) return val;
      }
      if (typeof localStorage !== 'undefined') return localStorage.getItem(key) || '';
    } catch (e) { }
    return '';
  }

  function _secureSet(key, val) {
    try {
      if (typeof window !== 'undefined' && window.SecureStorage && typeof window.SecureStorage.setItem === 'function') {
        window.SecureStorage.setItem(key, val);
        return;
      }
      if (typeof localStorage !== 'undefined') localStorage.setItem(key, val);
    } catch (e) { }
  }

  function getDeviceId() {
    try {
      let id = _secureGet(DEVICE_STORAGE_KEY);
      if (!id) {
        const isAndroid = (typeof window !== 'undefined' && window.TadashiAndroidBridge && window.TadashiAndroidBridge.isAndroidApp())
          || (typeof window !== 'undefined' && typeof window.innerWidth === 'number' && window.innerWidth < 1024);
        id = `dev_${isAndroid ? 'android' : 'laptop'}_${generateUUID().slice(0, 8)}`;
        _secureSet(DEVICE_STORAGE_KEY, id);
      }
      return id;
    } catch (e) {
      return 'dev_android_local';
    }
  }

  function getSessionToken() {
    return _secureGet(TOKEN_STORAGE_KEY);
  }

  async function setSessionToken(token) {
    const clean = (token || '').trim();
    if (typeof window !== 'undefined' && window.SecureStorage && typeof window.SecureStorage.setItem === 'function') {
      await window.SecureStorage.setItem(TOKEN_STORAGE_KEY, clean);
    } else {
      _secureSet(TOKEN_STORAGE_KEY, clean);
    }
  }

  function getServerUrl() {
    const stored = _secureGet(SERVER_URL_STORAGE_KEY);
    if (stored) return stored;
    const pcEp = _secureGet('tadashi_pc_endpoint');
    if (pcEp) return pcEp;
    return DEFAULT_SERVER_URL;
  }

  async function setServerUrl(url) {
    const clean = (url || '').trim().replace(/\/+$/, '');
    if (typeof window !== 'undefined' && window.SecureStorage && typeof window.SecureStorage.setItem === 'function') {
      await window.SecureStorage.setItem(SERVER_URL_STORAGE_KEY, clean);
    } else {
      _secureSet(SERVER_URL_STORAGE_KEY, clean);
    }
  }

  function _emitState(nextState, detail = '') {
    _currentState = nextState;
    _lastError = detail || '';
    for (const fn of _listeners) {
      try { fn({ state: _currentState, error: _lastError }); } catch (e) { }
    }
  }

  function parsePairingInput(rawInput) {
    const txt = String(rawInput || '').trim();
    if (!txt) return null;
    if (txt.startsWith('tadashi://pair')) {
      const u = new URL(txt.replace('tadashi://pair', 'https://pair.local'));
      return {
        endpoint: u.searchParams.get('ep') || '',
        challengeId: u.searchParams.get('cid') || '',
        challengeToken: u.searchParams.get('tok') || '',
        serverFingerprint: u.searchParams.get('fp') || ''
      };
    }
    try {
      const obj = JSON.parse(txt);
      if (obj && obj.challengeId && obj.challengeToken) return obj;
    } catch (e) { }
    return null;
  }

  async function pairWithQrPayload(rawOrObj, { deviceName = 'Android Companion' } = {}) {
    const parsed = typeof rawOrObj === 'string' ? parsePairingInput(rawOrObj) : rawOrObj;
    if (!parsed || !parsed.endpoint || !parsed.challengeId || !parsed.challengeToken) {
      return { ok: false, error: 'Invalid pairing QR payload. Expected endpoint, challengeId, and challengeToken.' };
    }

    const endpoint = String(parsed.endpoint).trim().replace(/\/+$/, '');
    if (window.TadashiAndroidBridge && window.TadashiAndroidBridge.isAndroidApp() && window.TadashiAndroidBridge.isLoopbackUrl(endpoint)) {
      return { ok: false, error: '127.0.0.1 points to Android itself, not your PC. Use your PC LAN/Tailscale URL.' };
    }

    _emitState('connecting');
    const deviceId = getDeviceId();
    const res = await fetch(`${endpoint}/v1/device/pair/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Tadashi-Contract': '1' },
      body: JSON.stringify({
        challengeId: parsed.challengeId,
        challengeToken: parsed.challengeToken,
        deviceId,
        deviceName,
        platform: 'android'
      })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      _emitState('unpaired', data.error || `Pairing failed (${res.status})`);
      return { ok: false, code: data.code, error: data.error || `Pairing HTTP ${res.status}` };
    }

    if (parsed.serverFingerprint && data.serverFingerprint && parsed.serverFingerprint !== data.serverFingerprint) {
      _emitState('unpaired', 'Server fingerprint mismatch');
      return { ok: false, code: 'SERVER_FINGERPRINT_MISMATCH', error: 'PC server identity fingerprint mismatch.' };
    }

    await setSessionToken(data.deviceToken);
    await setServerUrl(endpoint);
    if (window.TadashiAndroidBridge && typeof window.TadashiAndroidBridge.setPcEndpoint === 'function') {
      await window.TadashiAndroidBridge.setPcEndpoint(endpoint);
    }

    if (window.TadashiLocalStore) {
      await window.TadashiLocalStore.setSyncState({
        state: 'up_to_date',
        pcEndpoint: endpoint,
        serverFingerprint: data.serverFingerprint || '',
        masterEpoch: data.masterEpoch || '',
        deviceId,
        userId: data.userId || 'user_krishna'
      });
      await window.TadashiLocalStore.scheduleBackgroundSync({ enabled: true, wifiOnly: false });
    }

    _emitState('up_to_date');
    return { ok: true, ...data };
  }

  async function recordLocalMutation({ entityId, domain, operation = 'create', content = {}, privacyClass = 'standard' }) {
    if (!window.TadashiLocalStore) {
      throw new Error('TadashiLocalStore not loaded');
    }
    const opId = generateUUID();
    const deviceId = getDeviceId();
    const createdAt = new Date().toISOString();
    const res = await window.TadashiLocalStore.upsertLocalMutation({
      entityId,
      domain,
      operation,
      content,
      opId,
      deviceId,
      privacyClass,
      createdAt
    });
    return { ...res, opId, entityId, domain };
  }

  async function syncNow() {
    if (_syncInFlight) return _syncInFlight;
    _syncInFlight = (async () => {
      const store = window.TadashiLocalStore;
      if (!store) return { ok: false, state: 'unpaired', error: 'TadashiLocalStore unavailable' };

      const st = await store.getSyncState();
      const token = getSessionToken();
      const endpoint = (st.pcEndpoint || getServerUrl() || '').trim().replace(/\/+$/, '');

      if (!token || !endpoint) {
        await store.setSyncState({ state: 'unpaired' });
        _emitState('unpaired');
        return { ok: false, state: 'unpaired', error: 'Not paired with PC master yet.' };
      }

      if (window.TadashiAndroidBridge && window.TadashiAndroidBridge.isAndroidApp() && window.TadashiAndroidBridge.isLoopbackUrl(endpoint)) {
        await store.setSyncState({ state: 'pc_offline' });
        _emitState('pc_offline', 'Loopback URL blocked on Android');
        return { ok: false, state: 'pc_offline', error: '127.0.0.1 is invalid on Android.' };
      }

      _emitState('connecting');
      const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
        'X-Tadashi-Contract': '1'
      };

      // 1. Verify PC /v1/device/status + masterEpoch safety
      let statusData;
      try {
        const statusRes = await fetch(`${endpoint}/v1/device/status`, { method: 'GET', headers });
        statusData = await statusRes.json().catch(() => ({}));
        if (statusRes.status === 401 || statusRes.status === 403) {
          await store.setSyncState({ state: 'auth_expired' });
          _emitState('auth_expired', statusData.error || 'Device revoked or expired');
          return { ok: false, state: 'auth_expired', code: statusData.code, error: statusData.error };
        }
        if (!statusRes.ok || !statusData.ok) {
          await store.setSyncState({ state: 'pc_offline' });
          _emitState('pc_offline', statusData.error || `HTTP ${statusRes.status}`);
          return { ok: false, state: 'pc_offline', error: statusData.error || `HTTP ${statusRes.status}` };
        }
      } catch (netErr) {
        await store.setSyncState({ state: 'pc_offline' });
        _emitState('pc_offline', netErr.message || 'PC unreachable');
        return { ok: false, state: 'pc_offline', error: netErr.message || 'PC unreachable' };
      }

      // Empty-master / masterEpoch mismatch guard
      if (st.masterEpoch && statusData.masterEpoch && st.masterEpoch !== statusData.masterEpoch) {
        await store.setSyncState({ state: 'recovery_required' });
        _emitState('recovery_required', 'PC masterEpoch changed unexpectedly; explicit recovery required');
        return { ok: false, state: 'recovery_required', error: 'Master epoch mismatch — local replica preserved.' };
      }
      if (st.lastAppliedCursor > 0 && statusData.serverSeq === 0) {
        await store.setSyncState({ state: 'recovery_required' });
        _emitState('recovery_required', 'PC master is empty while Android has committed history');
        return { ok: false, state: 'recovery_required', error: 'Empty PC master detected — local replica preserved.' };
      }

      _emitState('syncing');
      await store.setSyncState({ state: 'syncing' });

      // 2. Push bounded outbox batches
      let pushedCount = 0;
      let conflictCount = 0;
      while (true) {
        const batch = await store.getPendingOutbox({ limit: 100 });
        const ops = batch.operations || [];
        if (ops.length === 0) break;

        const pushRes = await fetch(`${endpoint}/v1/sync/push`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ operations: ops })
        });
        const pushData = await pushRes.json();
        if (pushRes.status === 401 || pushRes.status === 403) {
          await store.setSyncState({ state: 'auth_expired' });
          _emitState('auth_expired', pushData.error);
          return { ok: false, state: 'auth_expired', code: pushData.code, error: pushData.error };
        }
        if (!pushRes.ok || !pushData.ok) {
          await store.setSyncState({ state: 'retrying' });
          _emitState('retrying', pushData.error);
          return { ok: false, state: 'retrying', error: pushData.error };
        }

        await store.acknowledgeOutbox({
          results: pushData.results || [],
          conflicts: pushData.conflicts || []
        });
        pushedCount += (pushData.results || []).filter(r => r.status === 'applied' || r.status === 'duplicate').length;
        conflictCount += (pushData.conflicts || []).length;
        if (ops.length < 100) break;
      }

      // 3. Pull paginated changes atomically
      let cursor = st.lastAppliedCursor || 0;
      let pulledCount = 0;
      while (true) {
        const pullRes = await fetch(`${endpoint}/v1/sync/pull?cursor=${cursor}&limit=100`, {
          method: 'GET',
          headers
        });
        const pullData = await pullRes.json();
        if (pullRes.status === 401 || pullRes.status === 403) {
          await store.setSyncState({ state: 'auth_expired' });
          _emitState('auth_expired', pullData.error);
          return { ok: false, state: 'auth_expired', code: pullData.code, error: pullData.error };
        }
        if (!pullRes.ok || !pullData.ok) {
          await store.setSyncState({ state: 'retrying' });
          _emitState('retrying', pullData.error);
          return { ok: false, state: 'retrying', error: pullData.error };
        }

        await store.applyPullBatch({
          changes: pullData.changes || [],
          nextCursor: pullData.nextCursor,
          masterEpoch: pullData.masterEpoch
        });
        pulledCount += (pullData.changes || []).length;
        cursor = pullData.nextCursor;
        if (!pullData.hasMore) break;
      }

      const confList = await store.listConflicts();
      const openConflicts = (confList.conflicts || []).length;
      const finalState = openConflicts > 0 ? 'conflict' : 'up_to_date';
      const nowIso = new Date().toISOString();
      await store.setSyncState({
        state: finalState,
        lastSyncAt: nowIso,
        masterEpoch: statusData.masterEpoch || st.masterEpoch
      });
      _emitState(finalState);

      return { ok: true, state: finalState, pushedCount, pulledCount, conflictCount: openConflicts, lastSyncAt: nowIso };
    })();

    try {
      return await _syncInFlight;
    } finally {
      _syncInFlight = null;
    }
  }

  async function _getConnectContext(customFetch) {
    const fetchFn = customFetch || (typeof fetch !== 'undefined' ? fetch : null);
    if (!fetchFn) throw new Error('Fetch API unavailable');
    const store = window.TadashiLocalStore;
    const st = store ? await store.getSyncState() : {};
    const token = getSessionToken();
    const endpoint = String(st.pcEndpoint || getServerUrl() || '').trim().replace(/\/+$/, '');
    if (!token || !endpoint) {
      return { ok: false, error: 'Phone not paired with PC Connect gateway.' };
    }
    return {
      ok: true,
      fetchFn,
      store,
      state: st,
      endpoint,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
        'X-Tadashi-Contract': '1'
      }
    };
  }

  async function sendVoiceTranscript({ text, isFinal = true, confidence = null, lang = 'en-IN', mode = 'display_only', streamId = '' } = {}, customFetch) {
    const cleanText = String(text || '').trim();
    if (!cleanText) return { ok: false, error: 'Transcript text cannot be empty.' };
    const ctx = await _getConnectContext(customFetch);
    if (!ctx.ok) return ctx;

    const res = await ctx.fetchFn(`${ctx.endpoint}/v1/connect/voice`, {
      method: 'POST',
      headers: ctx.headers,
      body: JSON.stringify({
        streamId: streamId || `str_${getDeviceId()}`,
        text: cleanText,
        isFinal: Boolean(isFinal),
        confidence,
        lang,
        mode,
        timestamp: new Date().toISOString()
      })
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 || res.status === 403) {
      if (ctx.store) await ctx.store.setSyncState({ state: 'auth_expired' });
      _emitState('auth_expired', data.error);
      return { ok: false, state: 'auth_expired', error: data.error || `HTTP ${res.status}` };
    }
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error || `HTTP ${res.status}` };
    }
    return data;
  }

  async function pingConnectGateway(telemetry = {}, customFetch) {
    const ctx = await _getConnectContext(customFetch);
    if (!ctx.ok) return ctx;

    const res = await ctx.fetchFn(`${ctx.endpoint}/v1/connect/ping`, {
      method: 'POST',
      headers: ctx.headers,
      body: JSON.stringify({
        pendingOutboxCount: telemetry.pendingOutboxCount !== undefined ? telemetry.pendingOutboxCount : (ctx.state.pendingOutboxCount || 0),
        replicaCount: telemetry.replicaCount !== undefined ? telemetry.replicaCount : 0,
        domainCounts: telemetry.domainCounts || {},
        micActive: Boolean(telemetry.micActive),
        network: telemetry.network || 'lan'
      })
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 || res.status === 403) {
      if (ctx.store) await ctx.store.setSyncState({ state: 'auth_expired' });
      _emitState('auth_expired', data.error);
      return { ok: false, state: 'auth_expired', error: data.error || `HTTP ${res.status}` };
    }
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error || `HTTP ${res.status}` };
    }

    const cmds = Array.isArray(data.commands) ? data.commands : [];
    const wantsPull = cmds.some(c => c && c.type === 'pull_all_from_phone');
    if (wantsPull && !telemetry._skipCommandExec) {
      await sendPhoneSnapshotToPc(customFetch);
    }
    return data;
  }

  async function sendPhoneSnapshotToPc(customFetch) {
    const ctx = await _getConnectContext(customFetch);
    if (!ctx.ok) return ctx;

    const dbState = (typeof window !== 'undefined' && window.DB && typeof window.DB.getAll === 'function')
      ? window.DB.getAll()
      : null;

    let stagedCount = 0;
    const domainCounts = {};
    if (dbState && typeof dbState === 'object') {
      const arrayDomains = ['tasks', 'goals', 'calendarEvents', 'shopping', 'relationships', 'knowledge', 'memories'];
      for (const dom of arrayDomains) {
        const list = Array.isArray(dbState[dom]) ? dbState[dom] : [];
        domainCounts[dom] = list.length;
        for (const item of list) {
          if (!item || typeof item !== 'object') continue;
          const entityId = String(item.id || `${dom}_${stagedCount + 1}`);
          await recordLocalMutation({
            entityId,
            domain: dom,
            operation: 'upsert',
            content: item,
            baseVersion: typeof item.version === 'number' ? item.version : null
          });
          stagedCount += 1;
        }
      }
    }

    const syncRes = await syncNow();
    const listRes = ctx.store ? await ctx.store.listRecords({ limit: 500 }) : { records: [] };
    const replicaCount = (listRes.records || []).length;
    await pingConnectGateway({
      pendingOutboxCount: 0,
      replicaCount,
      domainCounts,
      _skipCommandExec: true
    }, customFetch).catch(() => {});

    return {
      ok: Boolean(syncRes && syncRes.ok),
      stagedCount,
      replicaCount,
      domainCounts,
      sync: syncRes
    };
  }

  async function resolveConflict(conflictId, choice, mergedContent = null) {
    const ctx = await _getConnectContext();
    if (!ctx.ok) return { ok: false, error: 'Not paired with PC' };

    const res = await ctx.fetchFn(`${ctx.endpoint}/v1/sync/conflicts/${encodeURIComponent(conflictId)}/resolve`, {
      method: 'POST',
      headers: ctx.headers,
      body: JSON.stringify({ choice, mergedContent })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) return { ok: false, error: data.error || `HTTP ${res.status}` };

    await ctx.store.markConflictResolved(conflictId);
    return syncNow();
  }

  // ---- Legacy Phase 4 IndexedDB methods preserved for existing regression tests ----
  function openDatabase() {
    if (idbInstance) return Promise.resolve(idbInstance);
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        idbInstance = { _isMock: true, memOutbox: new Map(), memState: new Map(), memConflicts: new Map() };
        return resolve(idbInstance);
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('outbox')) db.createObjectStore('outbox', { keyPath: 'opId' });
        if (!db.objectStoreNames.contains('sync_state')) db.createObjectStore('sync_state', { keyPath: 'key' });
        if (!db.objectStoreNames.contains('conflicts')) db.createObjectStore('conflicts', { keyPath: 'conflictId' });
      };
      req.onsuccess = (e) => { idbInstance = e.target.result; resolve(idbInstance); };
      req.onerror = (e) => reject(e.target.error);
    });
  }

  async function queueMutation({ entityType, entityId, operation, baseVersion, payload }) {
    const db = await openDatabase();
    const op = {
      opId: generateUUID(),
      deviceId: getDeviceId(),
      entityType,
      entityId: String(entityId),
      operation,
      baseVersion: baseVersion !== undefined ? baseVersion : null,
      payload: payload || {},
      createdAt: new Date().toISOString(),
      status: 'pending'
    };
    if (db._isMock) { db.memOutbox.set(op.opId, op); return op; }
    return new Promise((resolve, reject) => {
      const tx = db.transaction('outbox', 'readwrite');
      tx.objectStore('outbox').put(op);
      tx.oncomplete = () => resolve(op);
      tx.onerror = (e) => reject(e.target.error);
    });
  }

  async function getOutbox() {
    const db = await openDatabase();
    if (db._isMock) return Array.from(db.memOutbox.values()).filter(o => o.status === 'pending');
    return new Promise((resolve, reject) => {
      const tx = db.transaction('outbox', 'readonly');
      const req = tx.objectStore('outbox').getAll();
      req.onsuccess = () => resolve((req.result || []).filter(o => o.status === 'pending'));
      req.onerror = (e) => reject(e.target.error);
    });
  }

  async function removeFromOutbox(opIds) {
    const db = await openDatabase();
    if (db._isMock) { opIds.forEach(id => db.memOutbox.delete(id)); return; }
    return new Promise((resolve, reject) => {
      const tx = db.transaction('outbox', 'readwrite');
      const store = tx.objectStore('outbox');
      opIds.forEach(id => store.delete(id));
      tx.oncomplete = () => resolve();
      tx.onerror = (e) => reject(e.target.error);
    });
  }

  async function saveConflict(conflict) {
    const db = await openDatabase();
    if (db._isMock) { db.memConflicts.set(conflict.conflictId, conflict); return; }
    return new Promise((resolve, reject) => {
      const tx = db.transaction('conflicts', 'readwrite');
      tx.objectStore('conflicts').put(conflict);
      tx.oncomplete = () => resolve();
      tx.onerror = (e) => reject(e.target.error);
    });
  }

  async function getConflicts() {
    const db = await openDatabase();
    if (db._isMock) return Array.from(db.memConflicts.values());
    return new Promise((resolve, reject) => {
      const tx = db.transaction('conflicts', 'readonly');
      const req = tx.objectStore('conflicts').getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = (e) => reject(e.target.error);
    });
  }

  async function getLastCursor() {
    const db = await openDatabase();
    if (db._isMock) return db.memState.get('cursor') || null;
    return new Promise((resolve) => {
      const tx = db.transaction('sync_state', 'readonly');
      const req = tx.objectStore('sync_state').get('cursor');
      req.onsuccess = () => resolve(req.result ? req.result.value : null);
      req.onerror = () => resolve(null);
    });
  }

  async function setLastCursor(cursor) {
    const db = await openDatabase();
    if (db._isMock) { db.memState.set('cursor', cursor); return; }
    return new Promise((resolve) => {
      const tx = db.transaction('sync_state', 'readwrite');
      tx.objectStore('sync_state').put({ key: 'cursor', value: cursor });
      tx.oncomplete = () => resolve();
    });
  }

  async function pushOutbox(customFetch) {
    const fetchFn = customFetch || (typeof fetch !== 'undefined' ? fetch : null);
    if (!fetchFn) throw new Error('Fetch API unavailable');
    const token = getSessionToken();
    if (!token) return { ok: false, skipped: true, reason: 'No session token configured' };
    const pending = await getOutbox();
    if (pending.length === 0) return { ok: true, pushed: 0 };
    const res = await fetchFn(`${getServerUrl()}/sync/push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({ operations: pending })
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || `Sync push failed HTTP ${res.status}`);
    }
    const result = await res.json();
    const ackedIds = (result.processed || []).map(p => p.opId);
    if (ackedIds.length > 0) await removeFromOutbox(ackedIds);
    for (const c of (result.conflicts || [])) await saveConflict(c);
    return { ok: true, pushed: ackedIds.length, conflicts: result.conflicts || [], raw: result };
  }

  async function pullUpdates(customFetch) {
    const fetchFn = customFetch || (typeof fetch !== 'undefined' ? fetch : null);
    if (!fetchFn) throw new Error('Fetch API unavailable');
    const token = getSessionToken();
    if (!token) return { ok: false, skipped: true, reason: 'No session token configured' };
    const cursor = await getLastCursor();
    const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : '';
    const res = await fetchFn(`${getServerUrl()}/sync/pull${query}`, {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || `Sync pull failed HTTP ${res.status}`);
    }
    const result = await res.json();
    if (result.cursor) await setLastCursor(result.cursor);
    return { ok: true, records: result.records || [], cursor: result.cursor, raw: result };
  }

  async function sync(customFetch) {
    const pushRes = await pushOutbox(customFetch);
    const pullRes = await pullUpdates(customFetch);
    return { ok: pushRes.ok && pullRes.ok, push: pushRes, pull: pullRes };
  }

  async function getSyncStatus() {
    const pending = await getOutbox();
    const conflicts = await getConflicts();
    const cursor = await getLastCursor();
    return {
      deviceId: getDeviceId(),
      authenticated: !!getSessionToken(),
      serverUrl: getServerUrl(),
      pendingOutboxCount: pending.length,
      conflictCount: conflicts.length,
      lastCursor: cursor,
      state: _currentState,
      lastError: _lastError,
      online: typeof navigator !== 'undefined' ? navigator.onLine : true
    };
  }

  // Automatic sync listeners (foreground resume + online event)
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('online', () => {
      if (getSessionToken()) syncNow().catch(() => {});
    });
    try {
      const appPlugin = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
      if (appPlugin && typeof appPlugin.addListener === 'function') {
        appPlugin.addListener('appStateChange', ({ isActive }) => {
          if (isActive && getSessionToken()) syncNow().catch(() => {});
        });
      }
    } catch (e) { }
  }

  const SyncEngine = {
    SYNC_STATES,
    async init() {
      await openDatabase();
      return { ok: true, deviceId: getDeviceId() };
    },
    getDeviceId,
    getSessionToken,
    setSessionToken,
    getServerUrl,
    setServerUrl,
    parsePairingInput,
    pairWithQrPayload,
    recordLocalMutation,
    syncNow,
    sendVoiceTranscript,
    pingConnectGateway,
    sendPhoneSnapshotToPc,
    resolveConflict,
    onStateChange(fn) { _listeners.push(fn); },
    queueMutation,
    queueOperation(entityTypeOrObj, entityId, operation, payload, baseVersion) {
      if (entityTypeOrObj && typeof entityTypeOrObj === 'object') {
        return queueMutation(entityTypeOrObj);
      }
      return queueMutation({
        entityType: entityTypeOrObj,
        entityId,
        operation,
        payload,
        baseVersion
      });
    },
    getOutbox,
    getPendingOperations: getOutbox,
    getConflicts,
    pushOutbox,
    pullUpdates,
    sync,
    getSyncStatus,
    getStatus: getSyncStatus,
    getApprovedOfflineScope,
    filterOfflineData
  };

  window.SyncEngine = SyncEngine;
  if (typeof module !== 'undefined' && module.exports) module.exports = SyncEngine;
})(typeof window !== 'undefined' ? window : global);
