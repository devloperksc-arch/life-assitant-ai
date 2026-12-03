// Hardened loopback-only static & local companion server for TADASHI LifeOS (M0/P0)
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { proxyConnectorRequest, listConfiguredConnectorSecrets } = require('../server/src/connectors');
const { PCExecutionService } = require('../server/src/agent/pc-execution-service');
const { MasterStore } = require('../server/src/db/master-store');
const { migrateLegacyToMaster } = require('../server/src/db/migrate-g1');
const { startV1Gateway } = require('../server/src/sync/v1-gateway');
const { createConnectHub } = require('../server/src/sync/connect-hub');

const DEFAULT_PORT = 8000;
const BIND_HOST = '127.0.0.1';
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const LOCAL_DB_FILE = path.join(DATA_DIR, 'tadashi-pc-db.json');
const MAX_LOCAL_DB_BYTES = 5 * 1024 * 1024;
const MAX_BACKUPS = 10;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff'
};

function readServerGeminiKey(rootDir = ROOT) {
  let geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!geminiKey) {
    try {
      const envPath = path.join(rootDir, '.env');
      if (fs.existsSync(envPath)) {
        const envText = fs.readFileSync(envPath, 'utf8');
        const m = envText.match(/^\s*GEMINI_API_KEY\s*=\s*([^\r\n#]+)/m);
        if (m) geminiKey = m[1].trim().replace(/^["']|["']$/g, '');
      }
    } catch (e) {}
  }
  return geminiKey;
}

function isLoopbackHostname(hostname) {
  if (!hostname || typeof hostname !== 'string') return false;
  const h = hostname.trim().toLowerCase();
  return h === '127.0.0.1' || h === 'localhost' || h === '[::1]';
}

function validateLoopbackRequest(req, activePort) {
  const hostHeader = req.headers.host;
  if (hostHeader) {
    try {
      const parsedHost = new URL(`http://${hostHeader}`);
      if (!isLoopbackHostname(parsedHost.hostname)) {
        return { ok: false, status: 403, error: 'Non-loopback Host header rejected.' };
      }
    } catch (e) {
      return { ok: false, status: 403, error: 'Malformed Host header rejected.' };
    }
  }

  const fetchSite = (req.headers['sec-fetch-site'] || '').toLowerCase();
  if (fetchSite === 'cross-site') {
    return { ok: false, status: 403, error: 'Cross-site request blocked by CSRF policy.' };
  }

  const origin = req.headers.origin;
  if (origin) {
    try {
      const parsedOrigin = new URL(origin);
      const validProtocol = parsedOrigin.protocol === 'http:';
      const validHost = isLoopbackHostname(parsedOrigin.hostname);
      const portNum = parsedOrigin.port ? parseInt(parsedOrigin.port, 10) : 80;
      const validPort = activePort ? portNum === activePort : (portNum === DEFAULT_PORT || portNum > 0);
      if (!validProtocol || !validHost || !validPort) {
        return { ok: false, status: 403, error: `Origin "${origin}" is not an authorized loopback origin.` };
      }
      return { ok: true, allowedOrigin: `${parsedOrigin.protocol}//${parsedOrigin.host}` };
    } catch (e) {
      return { ok: false, status: 403, error: 'Invalid Origin header.' };
    }
  }

  return { ok: true, allowedOrigin: null };
}

function validateSnapshotSchema(parsed) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Snapshot payload must be a JSON object.' };
  }
  if (!parsed.lifeosDb || typeof parsed.lifeosDb !== 'object' || Array.isArray(parsed.lifeosDb)) {
    return { ok: false, error: 'Snapshot payload missing valid lifeosDb object.' };
  }
  if (parsed.memories !== undefined && !Array.isArray(parsed.memories)) {
    return { ok: false, error: 'Snapshot memories field must be an array.' };
  }
  if (parsed.connectors !== undefined && !Array.isArray(parsed.connectors)) {
    return { ok: false, error: 'Snapshot connectors field must be an array.' };
  }
  if (parsed.chatHistory !== undefined && !Array.isArray(parsed.chatHistory)) {
    return { ok: false, error: 'Snapshot chatHistory field must be an array.' };
  }
  if (parsed.updatedAt !== undefined && typeof parsed.updatedAt !== 'number' && typeof parsed.updatedAt !== 'string') {
    return { ok: false, error: 'Snapshot updatedAt must be a timestamp.' };
  }
  return { ok: true };
}

function readJsonBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    let totalBytes = 0;
    const chunks = [];
    let aborted = false;

    req.on('data', (chunk) => {
      if (aborted) return;
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        aborted = true;
        reject(Object.assign(new Error(`Payload exceeds ${maxBytes} byte limit`), { status: 413 }));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (aborted) return;
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (e) {
        reject(Object.assign(new Error('Invalid JSON body'), { status: 400 }));
      }
    });
    req.on('error', (err) => reject(Object.assign(err, { status: 400 })));
  });
}

function rotateAndWriteBackup(dataDir, backupDir, dbFile) {
  if (!fs.existsSync(dbFile)) return null;
  fs.mkdirSync(backupDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(backupDir, `tadashi-pc-db.${stamp}.json`);
  const tmpBackup = `${backupPath}.tmp`;
  fs.copyFileSync(dbFile, tmpBackup);
  fs.renameSync(tmpBackup, backupPath);

  const backups = fs.readdirSync(backupDir)
    .filter(f => f.startsWith('tadashi-pc-db.') && f.endsWith('.json') && !f.endsWith('.pre-m0.json'))
    .sort();
  while (backups.length > MAX_BACKUPS) {
    const oldest = backups.shift();
    try { fs.unlinkSync(path.join(backupDir, oldest)); } catch (e) {}
  }
  return backupPath;
}

function createServerHandler(options = {}) {
  const rootDir = options.rootDir || ROOT;
  const dataDir = options.dataDir || path.join(rootDir, 'data');
  const backupDir = options.backupDir || path.join(dataDir, 'backups');
  const localDbFile = options.localDbFile || path.join(dataDir, 'tadashi-pc-db.json');
  const agentStoreFile = options.agentStoreFile || path.join(dataDir, 'tadashi-pc-agent-store.json');
  const masterDbPath = options.masterDbPath || (options.dataDir ? path.join(dataDir, 'tadashi-master.db') : undefined);
  const localSessionToken = options.localSessionToken || crypto.randomBytes(32).toString('hex');
  const getPort = typeof options.getPort === 'function' ? options.getPort : () => DEFAULT_PORT;
  const masterStore = options.masterStore || new MasterStore({ dbPath: masterDbPath });
  // One-time idempotent import if legacy JSON vault exists and hasn't been imported yet
  if (fs.existsSync(localDbFile)) {
    try {
      migrateLegacyToMaster({
        rootDir,
        legacyDbFile: localDbFile,
        legacyAgentFile: agentStoreFile,
        store: masterStore
      });
    } catch (e) {
      console.error('G1 legacy migration check failed:', e.message);
    }
  }
  const pcExecService = options.pcExecService || new PCExecutionService({
    rootDir,
    dataDir,
    storeFile: agentStoreFile,
    approvedWorkspaceRoot: options.approvedWorkspaceRoot || rootDir
  });
  const connectHub = options.connectHub || createConnectHub();
  let gatewayInstance = null;

  function getLanAddresses(gwPort = 3443, tlsEnabled = false) {
    const results = [];
    const proto = tlsEnabled ? 'https' : 'http';
    try {
      const nets = os.networkInterfaces() || {};
      for (const [iface, addrs] of Object.entries(nets)) {
        for (const entry of (addrs || [])) {
          if (entry && entry.family === 'IPv4' && !entry.internal) {
            results.push({
              iface,
              address: entry.address,
              url: `${proto}://${entry.address}:${gwPort}`,
              isTailscale: /^100\./.test(entry.address)
            });
          }
        }
      }
    } catch (e) { }
    // Sort LAN/Wi-Fi and Tailscale addresses cleanly first
    results.sort((a, b) => Number(b.isTailscale) - Number(a.isTailscale));
    return results;
  }

  function hasValidLocalToken(req) {
    const provided = String(req.headers['x-tadashi-local-token'] || '').trim();
    if (!provided) return false;
    const a = Buffer.from(provided);
    const b = Buffer.from(localSessionToken);
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  function applySecurityHeaders(res, allowedOrigin) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (allowedOrigin) {
      res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Tadashi-Local-Token');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Vary', 'Origin');
    }
  }

  function sendJson(res, status, payload, allowedOrigin) {
    applySecurityHeaders(res, allowedOrigin);
    res.writeHead(status, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store'
    });
    res.end(JSON.stringify(payload));
  }

  const handler = async (req, res) => {
    const activePort = getPort();
    const originCheck = validateLoopbackRequest(req, activePort);
    if (!originCheck.ok) {
      return sendJson(res, originCheck.status || 403, { ok: false, error: originCheck.error }, null);
    }
    const allowedOrigin = originCheck.allowedOrigin;

    if (req.method === 'OPTIONS') {
      applySecurityHeaders(res, allowedOrigin);
      res.writeHead(204);
      res.end();
      return;
    }

    const parsedUrl = new URL(req.url, `http://${BIND_HOST}:${activePort || DEFAULT_PORT}`);
    const pathname = decodeURIComponent(parsedUrl.pathname);

    // Public read-only liveness check for Windows launcher
    if (req.method === 'GET' && (pathname === '/health' || pathname === '/api/health')) {
      return sendJson(res, 200, { status: 'ok', uptime: process.uptime(), host: BIND_HOST }, allowedOrigin);
    }

    // Legacy raw-key disclosure endpoint permanently disabled (P0 remediation)
    if (pathname === '/api/config' || pathname === '/api/env-config') {
      return sendJson(res, 410, {
        ok: false,
        keyExposed: false,
        error: 'Raw API key disclosure has been removed. Use /api/local-session and /api/ai/gemini-proxy.'
      }, allowedOrigin);
    }

    // Same-origin loopback session token bootstrap (never returns secret keys)
    if (req.method === 'GET' && pathname === '/api/local-session') {
      const hasServerGeminiKey = Boolean(readServerGeminiKey(rootDir));
      return sendJson(res, 200, {
        ok: true,
        localToken: localSessionToken,
        hasServerGeminiKey
      }, allowedOrigin);
    }

    // Authenticated local API routes below
    if (pathname.startsWith('/api/')) {
      if (!hasValidLocalToken(req)) {
        return sendJson(res, 401, { ok: false, error: 'Missing or invalid X-Tadashi-Local-Token.' }, allowedOrigin);
      }
    }

    // Server-side authenticated Gemini proxy (keeps GEMINI_API_KEY out of browser JS)
    if (req.method === 'POST' && pathname === '/api/ai/gemini-proxy') {
      const geminiKey = readServerGeminiKey(rootDir);
      if (!geminiKey) {
        return sendJson(res, 503, { ok: false, error: 'Server GEMINI_API_KEY is not configured in .env.' }, allowedOrigin);
      }
      try {
        const body = await readJsonBody(req, 2 * 1024 * 1024);
        const cleanModel = String(body.model || 'gemini-flash-lite-latest').trim().replace(/^models\//, '');
        if (!/^[a-zA-Z0-9._-]{2,64}$/.test(cleanModel)) {
          return sendJson(res, 400, { ok: false, error: 'Invalid Gemini model identifier.' }, allowedOrigin);
        }
        const upstreamBody = body.payload && typeof body.payload === 'object' ? body.payload : {};
        const upstreamRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cleanModel)}:generateContent`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': geminiKey
            },
            body: JSON.stringify(upstreamBody)
          }
        );
        const text = await upstreamRes.text();
        let json;
        try { json = JSON.parse(text); } catch (e) { json = { rawText: text }; }
        return sendJson(res, upstreamRes.status, json, allowedOrigin);
      } catch (err) {
        return sendJson(res, err.status || 502, { ok: false, error: err.message || 'Gemini proxy failed.' }, allowedOrigin);
      }
    }

    // Universal Connector env-secret discovery (returns key names ONLY, never values)
    if (req.method === 'GET' && pathname === '/api/connectors/secrets') {
      return sendJson(res, 200, { ok: true, secretEnvNames: listConfiguredConnectorSecrets() }, allowedOrigin);
    }

    // Universal Connector server-side proxy
    if (req.method === 'POST' && pathname === '/api/connectors/fetch') {
      try {
        const body = await readJsonBody(req, 2 * 1024 * 1024);
        const result = await proxyConnectorRequest(body);
        return sendJson(res, result.ok ? 200 : (result.status || 400), result, allowedOrigin);
      } catch (err) {
        return sendJson(res, err.status || 400, { ok: false, error: err.message || 'Invalid JSON body' }, allowedOrigin);
      }
    }

    // Trusted PC Execution Service routes (PC Agent M1)
    if (req.method === 'GET' && pathname === '/api/agent/activity') {
      return sendJson(res, 200, pcExecService.getActivitySnapshot(), allowedOrigin);
    }

    if (req.method === 'POST' && pathname === '/api/agent/jobs') {
      try {
        const body = await readJsonBody(req, 512 * 1024);
        const result = await pcExecService.submitJob(body);
        return sendJson(res, result.ok ? 200 : (result.status || 400), result, allowedOrigin);
      } catch (err) {
        return sendJson(res, err.status || 400, { ok: false, error: err.message || 'Invalid job request' }, allowedOrigin);
      }
    }

    if (req.method === 'POST' && pathname.startsWith('/api/agent/approvals/')) {
      const approvalId = pathname.slice('/api/agent/approvals/'.length).trim();
      try {
        const body = await readJsonBody(req, 64 * 1024);
        const result = await pcExecService.resolveApproval(approvalId, body.decision);
        return sendJson(res, result.ok ? 200 : (result.status || 400), result, allowedOrigin);
      } catch (err) {
        return sendJson(res, err.status || 400, { ok: false, error: err.message || 'Invalid approval payload' }, allowedOrigin);
      }
    }

    if (req.method === 'POST' && pathname.startsWith('/api/agent/jobs/') && pathname.endsWith('/cancel')) {
      const jobId = pathname.slice('/api/agent/jobs/'.length, -('/cancel'.length)).trim();
      const result = pcExecService.cancelJob(jobId);
      return sendJson(res, result.ok ? 200 : (result.status || 400), result, allowedOrigin);
    }

    if (req.method === 'POST' && pathname === '/api/agent/control') {
      try {
        const body = await readJsonBody(req, 64 * 1024);
        let result;
        switch (body.action) {
          case 'pause':
            result = pcExecService.setPaused(true);
            break;
          case 'resume':
            result = pcExecService.setPaused(false);
            break;
          case 'emergency_stop':
            result = pcExecService.emergencyStop(body.reason || 'User initiated emergency stop');
            break;
          case 'resume_emergency':
            result = pcExecService.resumeEmergencyStop();
            break;
          case 'grant_scope':
            result = pcExecService.grantScope(body.scope);
            break;
          case 'revoke_scope':
            result = pcExecService.revokeScope(body.scope);
            break;
          default:
            return sendJson(res, 400, { ok: false, error: `Unknown control action "${body.action}"` }, allowedOrigin);
        }
        return sendJson(res, result.ok ? 200 : 400, result, allowedOrigin);
      } catch (err) {
        return sendJson(res, err.status || 400, { ok: false, error: err.message || 'Invalid control payload' }, allowedOrigin);
      }
    }

    // Dedicated /v1 Sync Gateway management routes (PC loopback-only, X-Tadashi-Local-Token required)
    if (req.method === 'GET' && pathname === '/api/sync-gateway/status') {
      const meta = masterStore.getMetadata();
      const gwPort = gatewayInstance ? gatewayInstance.port : 3443;
      const gwTls = gatewayInstance ? gatewayInstance.tlsEnabled : false;
      return sendJson(res, 200, {
        ok: true,
        running: Boolean(gatewayInstance),
        baseUrl: gatewayInstance ? gatewayInstance.baseUrl : null,
        host: gatewayInstance ? gatewayInstance.host : '127.0.0.1',
        port: gwPort,
        tlsEnabled: gwTls,
        lanAddresses: getLanAddresses(gwPort, gwTls),
        serverFingerprint: masterStore.getServerFingerprint(),
        masterEpoch: meta.masterEpoch,
        serverSeq: meta.serverSeq,
        devices: masterStore.listDevices(),
        pendingChallenges: masterStore.listPendingChallenges(),
        conflicts: masterStore.listConflicts()
      }, allowedOrigin);
    }

    if (req.method === 'POST' && pathname === '/api/sync-gateway/toggle') {
      try {
        const body = await readJsonBody(req, 32 * 1024);
        if (body.enabled) {
          if (gatewayInstance) {
            await new Promise(r => gatewayInstance.server.close(r));
            gatewayInstance = null;
          }
          const gwHost = String(body.host || '127.0.0.1').trim();
          const gwPort = body.port !== undefined ? parseInt(body.port, 10) : 3443;
          gatewayInstance = await startV1Gateway({
            host: gwHost,
            port: gwPort,
            masterStore,
            pcExecService,
            connectHub,
            quiet: true
          });
          return sendJson(res, 200, {
            ok: true,
            running: true,
            baseUrl: gatewayInstance.baseUrl,
            host: gatewayInstance.host,
            port: gatewayInstance.port,
            tlsEnabled: gatewayInstance.tlsEnabled,
            lanAddresses: getLanAddresses(gatewayInstance.port, gatewayInstance.tlsEnabled),
            serverFingerprint: masterStore.getServerFingerprint()
          }, allowedOrigin);
        } else {
          if (gatewayInstance) {
            await new Promise(r => gatewayInstance.server.close(r));
            gatewayInstance = null;
          }
          return sendJson(res, 200, { ok: true, running: false, baseUrl: null, lanAddresses: getLanAddresses(3443, false) }, allowedOrigin);
        }
      } catch (err) {
        return sendJson(res, 400, { ok: false, error: err.message || 'Failed to toggle sync gateway' }, allowedOrigin);
      }
    }

    if (req.method === 'POST' && pathname === '/api/sync-gateway/pair/start') {
      try {
        const body = await readJsonBody(req, 16 * 1024);
        const challenge = masterStore.createPairingChallenge(body);
        const gwPort = gatewayInstance ? gatewayInstance.port : 3443;
        const gwTls = gatewayInstance ? gatewayInstance.tlsEnabled : false;
        const lans = getLanAddresses(gwPort, gwTls);
        const fallbackLan = lans.length > 0 ? lans[0].url : 'http://127.0.0.1:3443';
        let endpoint = String(body.endpointHint || '').trim();
        if (!endpoint) {
          if (gatewayInstance && gatewayInstance.host !== '0.0.0.0') {
            endpoint = gatewayInstance.baseUrl;
          } else {
            endpoint = fallbackLan;
          }
        }
        const qrPayload = `tadashi://pair?ep=${encodeURIComponent(endpoint)}&cid=${encodeURIComponent(challenge.challengeId)}&tok=${encodeURIComponent(challenge.challengeToken)}&fp=${encodeURIComponent(challenge.serverFingerprint)}`;
        return sendJson(res, 200, { ok: true, ...challenge, endpoint, lanAddresses: lans, qrPayload }, allowedOrigin);
      } catch (err) {
        return sendJson(res, 400, { ok: false, error: err.message }, allowedOrigin);
      }
    }

    // Live Connect Domain endpoints (Phone Mic stream, peer telemetry, Pull Data From Phone trigger)
    if (req.method === 'GET' && pathname === '/api/connect/feed') {
      const sinceSeq = parsedUrl.searchParams.get('sinceSeq');
      const waitMs = parsedUrl.searchParams.get('waitMs');
      const feed = await connectHub.waitForUpdate(sinceSeq, waitMs);
      const meta = masterStore.getMetadata();
      const gwPort = gatewayInstance ? gatewayInstance.port : 3443;
      const gwTls = gatewayInstance ? gatewayInstance.tlsEnabled : false;
      return sendJson(res, 200, {
        ok: true,
        running: Boolean(gatewayInstance),
        baseUrl: gatewayInstance ? gatewayInstance.baseUrl : null,
        lanAddresses: getLanAddresses(gwPort, gwTls),
        serverSeq: meta.serverSeq,
        masterEpoch: meta.masterEpoch,
        devices: masterStore.listDevices(),
        feed
      }, allowedOrigin);
    }

    if (req.method === 'POST' && pathname === '/api/connect/request-phone-sync') {
      const queued = connectHub.queueCommand('pull_all_from_phone', { requestedBy: 'pc_connect_ui' });
      return sendJson(res, 200, { ok: true, ...queued }, allowedOrigin);
    }

    if (req.method === 'POST' && pathname === '/api/connect/clear') {
      return sendJson(res, 200, { ok: true, ...connectHub.clearVoiceFeed() }, allowedOrigin);
    }

    if (req.method === 'POST' && pathname === '/api/sync-gateway/pair/approve') {
      try {
        const body = await readJsonBody(req, 16 * 1024);
        const appr = masterStore.approvePairingChallenge(body.challengeId, body);
        return sendJson(res, appr.ok ? 200 : (appr.status || 400), appr, allowedOrigin);
      } catch (err) {
        return sendJson(res, 400, { ok: false, error: err.message }, allowedOrigin);
      }
    }

    if (req.method === 'POST' && pathname.startsWith('/api/sync-gateway/devices/') && pathname.endsWith('/revoke')) {
      const deviceId = pathname.slice('/api/sync-gateway/devices/'.length, -('/revoke'.length)).trim();
      const rev = masterStore.revokeDevice(deviceId);
      return sendJson(res, rev.ok ? 200 : (rev.status || 400), rev, allowedOrigin);
    }

    if (req.method === 'POST' && pathname.startsWith('/api/sync-gateway/conflicts/') && pathname.endsWith('/resolve')) {
      try {
        const conflictId = pathname.slice('/api/sync-gateway/conflicts/'.length, -('/resolve'.length)).trim();
        const body = await readJsonBody(req, 64 * 1024);
        const resolved = masterStore.resolveConflict(masterStore.defaultUserId, conflictId, body);
        return sendJson(res, resolved.ok ? 200 : (resolved.status || 400), resolved, allowedOrigin);
      } catch (err) {
        return sendJson(res, 400, { ok: false, error: err.message }, allowedOrigin);
      }
    }

    // Dedicated PC Database persistence (SQLite WAL master + rolling JSON rollback mirror)
    if (pathname === '/api/local-db') {
      if (req.method === 'GET') {
        try {
          const masterSnap = masterStore.exportFullSnapshot();
          if (masterSnap) {
            return sendJson(res, 200, { ok: true, exists: true, snapshot: masterSnap, source: 'sqlite_wal_master' }, allowedOrigin);
          }
          if (!fs.existsSync(localDbFile)) {
            return sendJson(res, 200, { ok: true, exists: false, snapshot: null, source: 'sqlite_wal_master' }, allowedOrigin);
          }
          const raw = fs.readFileSync(localDbFile, 'utf8');
          const snapshot = JSON.parse(raw);
          return sendJson(res, 200, { ok: true, exists: true, snapshot, source: 'legacy_json_fallback' }, allowedOrigin);
        } catch (err) {
          return sendJson(res, 500, { ok: false, error: err.message }, allowedOrigin);
        }
      }

      if (req.method === 'POST') {
        try {
          const parsed = await readJsonBody(req, MAX_LOCAL_DB_BYTES);
          const schemaCheck = validateSnapshotSchema(parsed);
          if (!schemaCheck.ok) {
            return sendJson(res, 400, { ok: false, error: schemaCheck.error }, allowedOrigin);
          }

          delete parsed.apiKeys;
          delete parsed.secrets;
          delete parsed.geminiKey;
          delete parsed.openaiKey;
          delete parsed.claudeKey;
          delete parsed.openrouterKey;

          const meta = masterStore.saveFullSnapshot(parsed);

          fs.mkdirSync(dataDir, { recursive: true });
          rotateAndWriteBackup(dataDir, backupDir, localDbFile);

          const tmpFile = `${localDbFile}.tmp`;
          fs.writeFileSync(tmpFile, JSON.stringify(parsed, null, 2), { encoding: 'utf8', mode: 0o600 });
          fs.renameSync(tmpFile, localDbFile);
          return sendJson(res, 200, { ok: true, savedAt: parsed.updatedAt || new Date().toISOString(), serverSeq: meta.serverSeq }, allowedOrigin);
        } catch (err) {
          return sendJson(res, err.status || 500, { ok: false, error: err.message }, allowedOrigin);
        }
      }

      return sendJson(res, 405, { ok: false, error: 'Method Not Allowed' }, allowedOrigin);
    }

    // Static file serving
    let fileReqPath = pathname === '/' ? '/index.html' : pathname;
    const filePath = path.normalize(path.join(rootDir, fileReqPath));
    const resolvedRoot = path.resolve(rootDir);
    if (filePath !== resolvedRoot && !filePath.startsWith(resolvedRoot + path.sep)) {
      applySecurityHeaders(res, allowedOrigin);
      res.writeHead(403, { 'Content-Type': 'text/plain' });
      res.end('403 Forbidden');
      return;
    }

    fs.stat(filePath, (err, stats) => {
      if (err || !stats.isFile()) {
        applySecurityHeaders(res, allowedOrigin);
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('404 Not Found');
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      const isHtmlOrJs = ext === '.html' || ext === '.js';

      applySecurityHeaders(res, allowedOrigin);
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': stats.size,
        'Cache-Control': isHtmlOrJs ? 'no-cache, no-store, must-revalidate' : 'public, max-age=3600',
        'Pragma': 'no-cache',
        'Expires': '0'
      });

      fs.createReadStream(filePath).pipe(res);
    });
  };

  return { handler, localSessionToken, masterStore, closeGateway: () => gatewayInstance && gatewayInstance.server.close() };
}

function startStaticServer(port = DEFAULT_PORT, options = {}) {
  let activePort = port;
  const { handler, localSessionToken, masterStore, closeGateway } = createServerHandler({
    ...options,
    getPort: () => activePort
  });

  const server = http.createServer(handler);
  server.on('close', () => {
    try { closeGateway(); } catch (e) {}
    if (!options.masterStore && masterStore) {
      masterStore.close();
    }
  });
  return new Promise((resolve, reject) => {
    server.listen(port, BIND_HOST, () => {
      const addr = server.address();
      activePort = addr && typeof addr === 'object' ? addr.port : port;
      if (!options.quiet) {
        console.log(`TADASHI Static Server listening strictly on http://${BIND_HOST}:${activePort}`);
      }
      resolve({ server, port: activePort, host: BIND_HOST, localSessionToken, masterStore });
    });
    server.on('error', reject);
  });
}

if (require.main === module) {
  const port = parseInt(process.env.PORT || String(DEFAULT_PORT), 10);
  startStaticServer(port).catch((err) => {
    console.error('Failed to start TADASHI Static Server:', err);
    process.exit(1);
  });
}

module.exports = {
  BIND_HOST,
  DEFAULT_PORT,
  createServerHandler,
  startStaticServer,
  validateLoopbackRequest,
  validateSnapshotSchema
};
