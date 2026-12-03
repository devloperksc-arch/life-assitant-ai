// ============================================================
// TADASHI LifeOS — Live Connect Hub (Domain 24: Phone <-> PC)
// Coordinates real-time Phone Mic -> PC Transcript streaming,
// phone health telemetry, and PC -> Phone data pull commands.
// ============================================================

const crypto = require('crypto');

const MAX_TRANSCRIPT_ENTRIES = 100;
const MAX_PENDING_COMMANDS = 25;

function redactSensitiveText(input) {
  const raw = String(input || '');
  return raw
    .replace(/\b(AIza[0-9A-Za-z_-]{16,})\b/g, '[REDACTED_KEY]')
    .replace(/\b(sk-(?:proj-|ant-|or-v1-|or-)?[0-9A-Za-z_-]{16,})\b/g, '[REDACTED_KEY]')
    .replace(/\b(AQ\.[0-9A-Za-z._-]{16,})\b/g, '[REDACTED_KEY]');
}

function createConnectHub() {
  let feedSeq = 0;
  let interim = null; // { deviceId, deviceName, streamId, text, lang, mode, updatedAt }
  const entries = []; // Finalized transcript utterances (newest last)
  const peerTelemetry = new Map(); // deviceId -> { deviceId, deviceName, platform, lastSeenAt, pendingOutboxCount, replicaCount, domainCounts, micActive, network }
  const pendingCommands = []; // { id, type, requestedAt, payload }
  const waiters = new Set();

  function notifyWaiters() {
    if (waiters.size === 0) return;
    const snap = getSnapshot();
    for (const resolve of Array.from(waiters)) {
      waiters.delete(resolve);
      try {
        resolve(snap);
      } catch (e) { }
    }
  }

  function touchPeer(deviceInfo = {}, telemetry = {}, silent = false) {
    const deviceId = String(deviceInfo.deviceId || 'unknown');
    const prev = peerTelemetry.get(deviceId) || {};
    const next = {
      deviceId,
      deviceName: String(deviceInfo.deviceName || prev.deviceName || deviceId),
      platform: String(deviceInfo.platform || prev.platform || 'android'),
      lastSeenAt: new Date().toISOString(),
      pendingOutboxCount: telemetry.pendingOutboxCount !== undefined
        ? Number(telemetry.pendingOutboxCount) || 0
        : (prev.pendingOutboxCount || 0),
      replicaCount: telemetry.replicaCount !== undefined
        ? Number(telemetry.replicaCount) || 0
        : (prev.replicaCount || 0),
      domainCounts: telemetry.domainCounts && typeof telemetry.domainCounts === 'object'
        ? telemetry.domainCounts
        : (prev.domainCounts || {}),
      micActive: telemetry.micActive !== undefined ? Boolean(telemetry.micActive) : Boolean(prev.micActive),
      network: telemetry.network !== undefined ? String(telemetry.network).slice(0, 40) : (prev.network || 'lan')
    };
    peerTelemetry.set(deviceId, next);
    if (!silent) {
      feedSeq += 1;
      notifyWaiters();
    }
    return next;
  }

  function pushVoiceTranscript(deviceInfo = {}, body = {}) {
    const text = redactSensitiveText(String(body.text || '').trim()).slice(0, 4000);
    if (!text) {
      return { ok: false, status: 400, code: 'INVALID_CONTRACT_PAYLOAD', error: 'Voice text cannot be empty.' };
    }
    const now = new Date().toISOString();
    const isFinal = body.isFinal !== false;
    const mode = body.mode === 'send_to_assistant' ? 'send_to_assistant' : 'display_only';
    const lang = String(body.lang || 'en-IN').slice(0, 24);
    const streamId = String(body.streamId || `str_${crypto.randomBytes(4).toString('hex')}`).slice(0, 64);

    touchPeer(deviceInfo, { micActive: !isFinal || Boolean(body.micActive) }, true);

    if (!isFinal) {
      interim = {
        deviceId: String(deviceInfo.deviceId || 'unknown'),
        deviceName: String(deviceInfo.deviceName || 'Android Phone'),
        streamId,
        text,
        lang,
        mode,
        updatedAt: now
      };
      feedSeq += 1;
      notifyWaiters();
      return { ok: true, seq: feedSeq, isFinal: false, interim };
    }

    const entry = {
      id: `vtx_${crypto.randomBytes(6).toString('hex')}`,
      seq: feedSeq + 1,
      deviceId: String(deviceInfo.deviceId || 'unknown'),
      deviceName: String(deviceInfo.deviceName || 'Android Phone'),
      streamId,
      text,
      lang,
      mode,
      confidence: typeof body.confidence === 'number' ? Number(body.confidence) : null,
      createdAt: now
    };

    entries.push(entry);
    if (entries.length > MAX_TRANSCRIPT_ENTRIES) {
      entries.splice(0, entries.length - MAX_TRANSCRIPT_ENTRIES);
    }
    interim = null;
    feedSeq += 1;
    notifyWaiters();
    return { ok: true, seq: feedSeq, isFinal: true, entry };
  }

  function clearVoiceFeed() {
    entries.length = 0;
    interim = null;
    feedSeq += 1;
    notifyWaiters();
    return { ok: true, seq: feedSeq };
  }

  function queueCommand(type, payload = {}) {
    const cleanType = String(type || '').trim();
    if (!cleanType) {
      return { ok: false, error: 'Command type is required.' };
    }
    const cmd = {
      id: `cmd_${crypto.randomBytes(6).toString('hex')}`,
      type: cleanType,
      payload: payload && typeof payload === 'object' ? payload : {},
      requestedAt: new Date().toISOString()
    };
    pendingCommands.push(cmd);
    if (pendingCommands.length > MAX_PENDING_COMMANDS) {
      pendingCommands.splice(0, pendingCommands.length - MAX_PENDING_COMMANDS);
    }
    feedSeq += 1;
    notifyWaiters();
    return { ok: true, command: cmd, seq: feedSeq };
  }

  function consumeCommands(deviceId) {
    if (pendingCommands.length === 0) return [];
    const list = pendingCommands.splice(0, pendingCommands.length);
    if (deviceId) {
      touchPeer({ deviceId }, {});
    }
    return list;
  }

  function getSnapshot() {
    return {
      seq: feedSeq,
      interim,
      entries: entries.slice(),
      peers: Array.from(peerTelemetry.values()),
      pendingCommandsCount: pendingCommands.length,
      updatedAt: new Date().toISOString()
    };
  }

  function waitForUpdate(sinceSeq, waitMs = 0) {
    const current = getSnapshot();
    const cleanSince = Number(sinceSeq);
    const cleanWait = Math.max(0, Math.min(20000, Number(waitMs) || 0));
    if (!Number.isFinite(cleanSince) || current.seq > cleanSince || cleanWait <= 0) {
      return Promise.resolve(current);
    }
    return new Promise((resolve) => {
      const done = (snap) => {
        clearTimeout(timer);
        waiters.delete(done);
        resolve(snap);
      };
      const timer = setTimeout(() => {
        waiters.delete(done);
        resolve(getSnapshot());
      }, cleanWait);
      waiters.add(done);
    });
  }

  return {
    touchPeer,
    pushVoiceTranscript,
    clearVoiceFeed,
    queueCommand,
    consumeCommands,
    getSnapshot,
    waitForUpdate,
    redactSensitiveText
  };
}

module.exports = {
  createConnectHub,
  redactSensitiveText
};
