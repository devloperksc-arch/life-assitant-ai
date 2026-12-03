// ============================================================
// TADASHI LifeOS — Dedicated /v1 Cross-Device Sync Gateway (G1.2)
// Isolated from loopback-only static-server (:8000).
// Supports explicit bind host (default 127.0.0.1), optional TLS,
// QR challenge pairing + owner approval, hashed device tokens,
// immediate revocation, rate limiting, and Contract V1 /v1/* API.
// ============================================================

const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const { createConnectHub } = require('./connect-hub');

function resolveLocalApkPath() {
  const candidates = [
    path.resolve(__dirname, '..', '..', '..', 'android', 'dist-android', 'TADASHI-LifeOS-debug.apk'),
    path.resolve(__dirname, '..', '..', 'dist-android', 'TADASHI-LifeOS-debug.apk'),
    path.resolve(__dirname, '..', '..', '..', '..', 'tadashi complete architet', 'android', 'dist-android', 'TADASHI-LifeOS-debug.apk')
  ];
  return candidates.find(p => fs.existsSync(p)) || null;
}

const DEFAULT_GATEWAY_PORT = 3443;
const DEFAULT_GATEWAY_HOST = '127.0.0.1';
const CONTRACT_VERSION = '1';

const BODY_LIMITS = {
  pair: 16 * 1024,
  push: 1024 * 1024,
  job: 256 * 1024,
  default: 64 * 1024
};

function isLoopbackRemoteAddress(addr) {
  if (!addr) return false;
  const clean = String(addr).trim().toLowerCase();
  return clean === '127.0.0.1' || clean === '::1' || clean === '::ffff:127.0.0.1';
}

function readJsonWithLimit(req, maxBytes) {
  return new Promise((resolve, reject) => {
    let bytes = 0;
    const chunks = [];
    let exceeded = false;
    req.on('data', (chunk) => {
      if (exceeded) return;
      bytes += chunk.length;
      if (bytes > maxBytes) {
        exceeded = true;
        reject(Object.assign(new Error(`Payload exceeds ${maxBytes} bytes`), { status: 413, code: 'PAYLOAD_TOO_LARGE' }));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (exceeded) return;
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (e) {
        reject(Object.assign(new Error('Invalid JSON payload'), { status: 400, code: 'INVALID_CONTRACT_PAYLOAD' }));
      }
    });
    req.on('error', (err) => reject(Object.assign(err, { status: 400, code: 'INVALID_CONTRACT_PAYLOAD' })));
  });
}

function createV1GatewayHandler(options = {}) {
  const masterStore = options.masterStore;
  if (!masterStore) {
    throw new Error('MasterStore instance is required for V1SyncGateway');
  }
  const pcExecService = options.pcExecService || null;
  const connectHub = options.connectHub || createConnectHub();
  const rateBuckets = new Map();
  const maxReqPerWindow = options.rateLimitMax || 120;
  const rateWindowMs = options.rateLimitWindowMs || 60 * 1000;
  const tlsEnabled = Boolean(options.tlsEnabled);

  function checkRateLimit(bucketKey) {
    const now = Date.now();
    let rec = rateBuckets.get(bucketKey);
    if (!rec || now - rec.windowStart >= rateWindowMs) {
      rec = { windowStart: now, count: 0 };
    }
    rec.count += 1;
    rateBuckets.set(bucketKey, rec);
    return rec.count <= maxReqPerWindow;
  }

  function send(res, status, payload) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Tadashi-Contract', CONTRACT_VERSION);
    res.writeHead(status, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store'
    });
    res.end(JSON.stringify(payload));
  }

  function sendErr(res, status, code, message) {
    return send(res, status, { ok: false, code, message, error: message });
  }

  function requireScope(auth, scope) {
    return Array.isArray(auth.scopes) && auth.scopes.includes(scope);
  }

  return async (req, res) => {
    const remoteIp = req.socket?.remoteAddress || 'unknown';
    if (!checkRateLimit(`ip:${remoteIp}`)) {
      return sendErr(res, 429, 'RATE_LIMIT_EXCEEDED', 'Too many sync requests. Retry later.');
    }

    // Validate contract header if supplied
    const reqContract = req.headers['x-tadashi-contract'];
    if (reqContract !== undefined && String(reqContract).trim() !== CONTRACT_VERSION) {
      return sendErr(res, 400, 'INVALID_CONTRACT_PAYLOAD', `Unsupported X-Tadashi-Contract "${reqContract}". Expected "${CONTRACT_VERSION}".`);
    }

    // Never accept desktop local-only token as a mobile credential
    if (req.headers['x-tadashi-local-token'] && !req.headers.authorization) {
      return sendErr(res, 401, 'AUTH_TOKEN_INVALID_OR_EXPIRED', 'Desktop local token cannot be used as a remote sync credential.');
    }

    const parsedUrl = new URL(req.url || '/', 'http://127.0.0.1');
    const pathname = parsedUrl.pathname || '/';
    const query = Object.fromEntries(parsedUrl.searchParams.entries());
    const method = req.method;

    try {
      // 0. Direct read-only Android APK download over LAN with exact Android Package MIME type
      if (method === 'GET' && (pathname === '/apk' || pathname === '/download/tadashi.apk')) {
        const apkPath = resolveLocalApkPath();
        if (!apkPath) {
          return sendErr(res, 404, 'APK_NOT_FOUND', 'TADASHI-LifeOS-debug.apk not built on this host yet.');
        }
        const stat = fs.statSync(apkPath);
        res.writeHead(200, {
          'Content-Type': 'application/vnd.android.package-archive',
          'Content-Disposition': 'attachment; filename="TADASHI-LifeOS-debug.apk"',
          'Content-Length': stat.size,
          'Cache-Control': 'no-store'
        });
        fs.createReadStream(apkPath).pipe(res);
        return;
      }

      // 1. Minimal safe healthcheck (zero PII or secrets)
      if (method === 'GET' && pathname === '/v1/health') {
        const meta = masterStore.getMetadata();
        return send(res, 200, {
          ok: true,
          service: 'tadashi-v1-sync-gateway',
          contractVersion: 1,
          tlsEnabled,
          serverFingerprint: masterStore.getServerFingerprint(),
          masterEpoch: meta.masterEpoch,
          timestamp: new Date().toISOString()
        });
      }

      // 2. PC-local pairing start & owner approval (loopback-only unless explicit loopback caller)
      if (method === 'POST' && pathname === '/v1/device/pair/start') {
        if (!isLoopbackRemoteAddress(remoteIp)) {
          return sendErr(res, 403, 'INSUFFICIENT_SCOPE', 'Pairing challenges can only be initiated from the PC host.');
        }
        const body = await readJsonWithLimit(req, BODY_LIMITS.pair);
        const challenge = masterStore.createPairingChallenge(body);
        return send(res, 200, { ok: true, ...challenge });
      }

      if (method === 'POST' && pathname === '/v1/device/pair/approve') {
        if (!isLoopbackRemoteAddress(remoteIp)) {
          return sendErr(res, 403, 'INSUFFICIENT_SCOPE', 'Pairing approval must occur on the PC host.');
        }
        const body = await readJsonWithLimit(req, BODY_LIMITS.pair);
        const resAppr = masterStore.approvePairingChallenge(body.challengeId, body);
        if (!resAppr.ok) return sendErr(res, resAppr.status || 400, resAppr.code, resAppr.error);
        return send(res, 200, resAppr);
      }

      // 3. Mobile device completes pairing with single-use challenge + token after PC owner approved
      if (method === 'POST' && pathname === '/v1/device/pair/confirm') {
        const body = await readJsonWithLimit(req, BODY_LIMITS.pair);
        const confirmed = masterStore.confirmPairingChallenge(body);
        if (!confirmed.ok) {
          return sendErr(res, confirmed.status || 400, confirmed.code, confirmed.error);
        }
        return send(res, 200, confirmed);
      }

      // Authenticated device bearer endpoints below
      const authHeader = String(req.headers.authorization || '');
      if (!authHeader.startsWith('Bearer ')) {
        return sendErr(res, 401, 'AUTH_TOKEN_INVALID_OR_EXPIRED', 'Missing Authorization: Bearer <deviceToken> header.');
      }
      const token = authHeader.slice(7).trim();
      const auth = masterStore.authenticateDeviceToken(token);
      if (!auth.ok) {
        return sendErr(res, auth.status || 401, auth.code, auth.error);
      }

      if (!checkRateLimit(`dev:${auth.deviceId}`)) {
        return sendErr(res, 429, 'RATE_LIMIT_EXCEEDED', 'Device rate limit exceeded.');
      }

      // 4. Device status
      if (method === 'GET' && pathname === '/v1/device/status') {
        const meta = masterStore.getMetadata();
        return send(res, 200, {
          ok: true,
          userId: auth.userId,
          deviceId: auth.deviceId,
          deviceName: auth.deviceName,
          platform: auth.platform,
          scopes: auth.scopes,
          expiresAt: auth.expiresAt,
          masterEpoch: meta.masterEpoch,
          serverSeq: meta.serverSeq,
          serverFingerprint: masterStore.getServerFingerprint()
        });
      }

      // 5. Push outbox batch
      if (method === 'POST' && pathname === '/v1/sync/push') {
        if (!requireScope(auth, 'sync.write')) {
          return sendErr(res, 403, 'INSUFFICIENT_SCOPE', 'Missing sync.write scope.');
        }
        const body = await readJsonWithLimit(req, BODY_LIMITS.push);
        const ops = Array.isArray(body) ? body : body.operations;
        const pushRes = masterStore.processSyncPush(auth.userId, auth.deviceId, ops);
        if (!pushRes.ok) {
          return sendErr(res, pushRes.status || 400, pushRes.code, pushRes.error);
        }
        return send(res, 200, pushRes);
      }

      // 6. Pull paginated changes
      if (method === 'GET' && pathname === '/v1/sync/pull') {
        if (!requireScope(auth, 'sync.read')) {
          return sendErr(res, 403, 'INSUFFICIENT_SCOPE', 'Missing sync.read scope.');
        }
        const cursor = query.cursor !== undefined ? parseInt(query.cursor, 10) : 0;
        const limit = query.limit !== undefined ? parseInt(query.limit, 10) : 100;
        const pullRes = masterStore.pullChanges(auth.userId, auth.deviceId, { cursor, limit });
        return send(res, 200, pullRes);
      }

      // 7. Conflicts list & resolution
      if (method === 'GET' && pathname === '/v1/sync/conflicts') {
        if (!requireScope(auth, 'sync.read')) {
          return sendErr(res, 403, 'INSUFFICIENT_SCOPE', 'Missing sync.read scope.');
        }
        return send(res, 200, {
          ok: true,
          conflicts: masterStore.listConflicts(auth.userId)
        });
      }

      if (method === 'POST' && pathname.startsWith('/v1/sync/conflicts/') && pathname.endsWith('/resolve')) {
        if (!requireScope(auth, 'sync.write')) {
          return sendErr(res, 403, 'INSUFFICIENT_SCOPE', 'Missing sync.write scope.');
        }
        const conflictId = pathname.slice('/v1/sync/conflicts/'.length, -('/resolve'.length)).trim();
        const body = await readJsonWithLimit(req, BODY_LIMITS.default);
        const resolved = masterStore.resolveConflict(auth.userId, conflictId, {
          choice: body.choice,
          mergedContent: body.mergedContent,
          deviceId: auth.deviceId
        });
        if (!resolved.ok) {
          return sendErr(res, resolved.status || 400, resolved.code, resolved.error);
        }
        return send(res, 200, resolved);
      }

      // 8. Scoped PC Agent Job delegation (G1 status/queue; never bypasses PC approvals)
      if (method === 'POST' && pathname === '/v1/agent/jobs') {
        if (!requireScope(auth, 'agent.jobs.submit')) {
          return sendErr(res, 403, 'INSUFFICIENT_SCOPE', 'Missing agent.jobs.submit scope.');
        }
        if (!pcExecService) {
          return sendErr(res, 503, 'PC_AGENT_UNAVAILABLE', 'PC execution service is not attached.');
        }
        const body = await readJsonWithLimit(req, BODY_LIMITS.job);
        const jobRes = await pcExecService.submitJob({
          intent: body.intent,
          steps: body.steps,
          idempotencyKey: body.idempotencyKey,
          userId: auth.userId,
          deviceId: auth.deviceId
        });
        if (!jobRes.ok) {
          return sendErr(res, jobRes.status || 400, jobRes.status === 409 ? 'EMERGENCY_STOP_ACTIVE' : 'INVALID_CONTRACT_PAYLOAD', jobRes.error);
        }
        return send(res, 200, jobRes);
      }

      if (method === 'GET' && pathname.startsWith('/v1/agent/jobs/')) {
        if (!requireScope(auth, 'agent.jobs.read')) {
          return sendErr(res, 403, 'INSUFFICIENT_SCOPE', 'Missing agent.jobs.read scope.');
        }
        if (!pcExecService) {
          return sendErr(res, 503, 'PC_AGENT_UNAVAILABLE', 'PC execution service is not attached.');
        }
        const jobId = pathname.slice('/v1/agent/jobs/'.length).trim();
        const snap = pcExecService.getActivitySnapshot();
        const found = (snap.jobs || []).find(j => j.id === jobId);
        if (!found) {
          return sendErr(res, 404, 'JOB_NOT_FOUND', `Job "${jobId}" not found.`);
        }
        return send(res, 200, { ok: true, job: found });
      }

      // 9. Connect Domain: Live Phone Mic -> PC Transcript stream & bidirectional commands
      if (method === 'POST' && pathname === '/v1/connect/voice') {
        if (!requireScope(auth, 'sync.write')) {
          return sendErr(res, 403, 'INSUFFICIENT_SCOPE', 'Missing sync.write scope.');
        }
        const body = await readJsonWithLimit(req, BODY_LIMITS.default);
        const voiceRes = connectHub.pushVoiceTranscript(auth, body);
        if (!voiceRes.ok) {
          return sendErr(res, voiceRes.status || 400, voiceRes.code || 'INVALID_CONTRACT_PAYLOAD', voiceRes.error);
        }
        return send(res, 200, voiceRes);
      }

      if (method === 'GET' && pathname === '/v1/connect/feed') {
        if (!requireScope(auth, 'sync.read')) {
          return sendErr(res, 403, 'INSUFFICIENT_SCOPE', 'Missing sync.read scope.');
        }
        const feed = await connectHub.waitForUpdate(query.sinceSeq, query.waitMs);
        return send(res, 200, { ok: true, feed });
      }

      if (method === 'POST' && pathname === '/v1/connect/ping') {
        if (!requireScope(auth, 'sync.read')) {
          return sendErr(res, 403, 'INSUFFICIENT_SCOPE', 'Missing sync.read scope.');
        }
        const body = await readJsonWithLimit(req, BODY_LIMITS.default);
        const peer = connectHub.touchPeer(auth, body);
        const commands = connectHub.consumeCommands(auth.deviceId);
        const meta = masterStore.getMetadata();
        return send(res, 200, {
          ok: true,
          peer,
          commands,
          masterEpoch: meta.masterEpoch,
          serverSeq: meta.serverSeq,
          timestamp: new Date().toISOString()
        });
      }

      if (method === 'POST' && pathname === '/v1/connect/clear') {
        if (!requireScope(auth, 'sync.write')) {
          return sendErr(res, 403, 'INSUFFICIENT_SCOPE', 'Missing sync.write scope.');
        }
        return send(res, 200, connectHub.clearVoiceFeed());
      }

      if (method === 'POST' && pathname === '/v1/connect/command') {
        if (!requireScope(auth, 'sync.write')) {
          return sendErr(res, 403, 'INSUFFICIENT_SCOPE', 'Missing sync.write scope.');
        }
        const body = await readJsonWithLimit(req, BODY_LIMITS.default);
        const queued = connectHub.queueCommand(body.type, body.payload);
        if (!queued.ok) {
          return sendErr(res, 400, 'INVALID_CONTRACT_PAYLOAD', queued.error);
        }
        return send(res, 200, queued);
      }

      return sendErr(res, 404, 'NOT_FOUND', `Route not found: ${method} ${pathname}`);
    } catch (err) {
      return sendErr(res, err.status || 500, err.code || 'INTERNAL_ERROR', err.message || 'Internal Server Error');
    }
  };
}

function startV1Gateway(options = {}) {
  const port = options.port !== undefined ? options.port : parseInt(process.env.TADASHI_SYNC_PORT || String(DEFAULT_GATEWAY_PORT), 10);
  const host = options.host || process.env.TADASHI_SYNC_HOST || DEFAULT_GATEWAY_HOST;

  let tlsOptions = null;
  if (options.tls && options.tls.key && options.tls.cert) {
    tlsOptions = { key: options.tls.key, cert: options.tls.cert };
  } else if (process.env.TADASHI_SYNC_TLS_KEY && process.env.TADASHI_SYNC_TLS_CERT) {
    if (fs.existsSync(process.env.TADASHI_SYNC_TLS_KEY) && fs.existsSync(process.env.TADASHI_SYNC_TLS_CERT)) {
      tlsOptions = {
        key: fs.readFileSync(process.env.TADASHI_SYNC_TLS_KEY),
        cert: fs.readFileSync(process.env.TADASHI_SYNC_TLS_CERT)
      };
    }
  }

  const tlsEnabled = Boolean(tlsOptions);
  const connectHub = options.connectHub || createConnectHub();
  const handler = createV1GatewayHandler({ ...options, tlsEnabled, connectHub });
  const server = tlsEnabled ? https.createServer(tlsOptions, handler) : http.createServer(handler);

  return new Promise((resolve, reject) => {
    server.listen(port, host, () => {
      const addr = server.address();
      const activePort = addr && typeof addr === 'object' ? addr.port : port;
      const protocol = tlsEnabled ? 'https' : 'http';
      if (!options.quiet) {
        console.log(`TADASHI /v1 Sync Gateway listening on ${protocol}://${host}:${activePort}`);
      }
      resolve({
        server,
        host,
        port: activePort,
        protocol,
        tlsEnabled,
        baseUrl: `${protocol}://${host}:${activePort}`,
        connectHub
      });
    });
    server.on('error', reject);
  });
}

module.exports = {
  DEFAULT_GATEWAY_PORT,
  DEFAULT_GATEWAY_HOST,
  CONTRACT_VERSION,
  createV1GatewayHandler,
  startV1Gateway
};
