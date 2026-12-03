// ============================================================
// TADASHI LifeOS — Backend Secret-Safe Universal Connector Proxy
// Proxies connector requests server-side using env-stored secrets
// (strictly prefixed with TADASHI_CONN_*) so OAuth/API tokens
// never touch browser storage or frontend code.
// ============================================================

const fs = require('fs');
const path = require('path');
const dns = require('dns').promises;
const net = require('net');

const ALLOWED_SECRET_ENV_RE = /^TADASHI_CONN_[A-Z0-9_]{2,48}$/;
const ROOT_DIR = path.resolve(__dirname, '..', '..');

function isPrivateOrReservedIp(ip) {
  if (!ip || typeof ip !== 'string') return true;
  let clean = ip.trim().toLowerCase();
  if (clean.startsWith('::ffff:')) {
    clean = clean.slice(7);
  }
  const version = net.isIP(clean);
  if (version === 4) {
    const parts = clean.split('.').map(n => parseInt(n, 10));
    if (parts.length !== 4 || parts.some(n => Number.isNaN(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT / Tailscale
    if (a >= 224) return true;
    return false;
  }
  if (version === 6) {
    if (clean === '::' || clean === '::1') return true;
    if (clean.startsWith('fc') || clean.startsWith('fd')) return true; // ULA
    if (clean.startsWith('fe80')) return true; // Link-local
    if (clean.startsWith('ff')) return true; // Multicast
    return false;
  }
  return true;
}

async function validateResolvedTarget(rawUrl, options = {}) {
  const baseCheck = validateTargetUrl(rawUrl);
  if (!baseCheck.ok) return baseCheck;

  const parsed = new URL(baseCheck.url);
  const host = parsed.hostname.toLowerCase();

  // Optional configured hostname allowlist (comma-separated in env or options)
  const allowlistRaw = options.allowedHosts || process.env.TADASHI_CONN_ALLOWED_HOSTS || '';
  const allowedHosts = String(allowlistRaw)
    .split(',')
    .map(h => h.trim().toLowerCase())
    .filter(Boolean);
  if (allowedHosts.length > 0 && !allowedHosts.includes(host)) {
    return { ok: false, error: `Host "${host}" is not on TADASHI_CONN_ALLOWED_HOSTS allowlist.` };
  }

  const isLoopbackHost = host === '127.0.0.1' || host === 'localhost' || host === '[::1]' || host === '::1';
  if (isLoopbackHost && options.allowLoopback !== true) {
    return { ok: false, error: 'Loopback targets require explicit local opt-in and cannot be proxied by default.' };
  }

  if (net.isIP(host.replace(/^\[|\]$/g, ''))) {
    const ipClean = host.replace(/^\[|\]$/g, '');
    if (!isLoopbackHost && isPrivateOrReservedIp(ipClean)) {
      return { ok: false, error: 'Private or reserved IP destinations are blocked by SSRF policy.' };
    }
    return { ok: true, url: baseCheck.url };
  }

  if (!isLoopbackHost) {
    try {
      const records = await dns.lookup(host, { all: true });
      if (!records || records.length === 0) {
        return { ok: false, error: `DNS resolution failed for "${host}".` };
      }
      for (const rec of records) {
        if (isPrivateOrReservedIp(rec.address)) {
          return { ok: false, error: `DNS resolved "${host}" to blocked private/reserved address.` };
        }
      }
    } catch (e) {
      return { ok: false, error: `DNS lookup failed for "${host}": ${e.message}` };
    }
  }

  return { ok: true, url: baseCheck.url };
}

function validateTargetUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch (e) {
    return { ok: false, error: 'Invalid URL format.' };
  }

  const host = parsed.hostname.toLowerCase();
  const isLoopback = host === '127.0.0.1' || host === 'localhost' || host === '[::1]';

  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLoopback)) {
    return { ok: false, error: 'Only HTTPS URLs (or http://127.0.0.1 / localhost) are permitted.' };
  }

  // Block link-local / cloud metadata IPs and unspecified bind addresses
  if (
    host.startsWith('169.254.') ||
    host === '0.0.0.0' ||
    host === 'metadata.google.internal' ||
    host.endsWith('.internal')
  ) {
    return { ok: false, error: 'Target host is blocked by SSRF policy.' };
  }

  return { ok: true, url: parsed.toString() };
}

function readEnvSecret(envName) {
  if (!envName) return null;
  const clean = String(envName).trim();
  if (!ALLOWED_SECRET_ENV_RE.test(clean)) {
    throw new Error('Secret env name must match TADASHI_CONN_<NAME> (e.g. TADASHI_CONN_NOTION_TOKEN).');
  }
  if (process.env[clean]) return process.env[clean];

  try {
    const envPath = path.join(ROOT_DIR, '.env');
    if (fs.existsSync(envPath)) {
      const text = fs.readFileSync(envPath, 'utf8');
      const re = new RegExp(`^\\s*${clean}\\s*=\\s*([^\\r\\n#]+)`, 'm');
      const match = text.match(re);
      if (match) return match[1].trim().replace(/^["']|["']$/g, '');
    }
  } catch (e) {}

  return null;
}

function listConfiguredConnectorSecrets() {
  const keys = new Set();
  for (const k of Object.keys(process.env)) {
    if (ALLOWED_SECRET_ENV_RE.test(k) && process.env[k]) keys.add(k);
  }
  try {
    const envPath = path.join(ROOT_DIR, '.env');
    if (fs.existsSync(envPath)) {
      const text = fs.readFileSync(envPath, 'utf8');
      const lines = text.split(/\r?\n/);
      for (const line of lines) {
        const m = line.match(/^\s*(TADASHI_CONN_[A-Z0-9_]{2,48})\s*=\s*\S+/);
        if (m) keys.add(m[1]);
      }
    }
  } catch (e) {}
  return Array.from(keys);
}

async function proxyConnectorRequest(options = {}) {
  const urlCheck = await validateResolvedTarget(options.url, {
    allowLoopback: options.allowLoopback === true,
    allowedHosts: options.allowedHosts
  });
  if (!urlCheck.ok) {
    return { ok: false, status: 400, error: urlCheck.error };
  }

  const method = String(options.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'POST') {
    return { ok: false, status: 400, error: 'Only GET and POST connector requests are supported.' };
  }

  const headers = {
    'Accept': 'application/json, application/xml, text/xml, text/calendar, text/plain;q=0.9',
    'User-Agent': 'TADASHI-LifeOS-Connector/1.0'
  };

  if (options.extraHeaders && typeof options.extraHeaders === 'object') {
    for (const [k, v] of Object.entries(options.extraHeaders)) {
      const lower = k.toLowerCase();
      if (lower === 'authorization' || lower === 'cookie' || lower === 'host') continue;
      if (typeof v === 'string' && v.length < 256) {
        headers[k] = v;
      }
    }
  }

  if (options.secretEnvName) {
    const secretVal = readEnvSecret(options.secretEnvName);
    if (!secretVal) {
      return {
        ok: false,
        status: 400,
        error: `Environment secret "${options.secretEnvName}" is not set in .env or process.env.`
      };
    }
    const headerName = String(options.authHeaderName || 'Authorization').trim();
    const scheme = options.authScheme === undefined ? 'Bearer' : String(options.authScheme).trim();
    headers[headerName] = scheme ? `${scheme} ${secretVal}` : secretVal;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const fetchOpts = {
      method,
      headers,
      redirect: 'manual',
      signal: controller.signal
    };
    if (method === 'POST' && options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      fetchOpts.body = typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
    }

    const res = await fetch(urlCheck.url, fetchOpts);
    clearTimeout(timer);

    if (res.status >= 300 && res.status < 400) {
      return {
        ok: false,
        status: 400,
        error: `HTTP redirects (${res.status}) are blocked by connector SSRF policy.`
      };
    }

    const contentType = res.headers.get('content-type') || 'text/plain';
    const rawText = await res.text();
    const truncated = rawText.length > 512 * 1024 ? rawText.slice(0, 512 * 1024) : rawText;

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: `Upstream returned HTTP ${res.status}`,
        contentType,
        rawText: truncated.slice(0, 500)
      };
    }

    return {
      ok: true,
      status: res.status,
      contentType,
      rawText: truncated
    };
  } catch (err) {
    clearTimeout(timer);
    return {
      ok: false,
      status: 502,
      error: err.name === 'AbortError' ? 'Upstream connector timed out (12s).' : (err.message || 'Connector request failed.')
    };
  }
}

module.exports = {
  validateTargetUrl,
  validateResolvedTarget,
  isPrivateOrReservedIp,
  readEnvSecret,
  listConfiguredConnectorSecrets,
  proxyConnectorRequest
};
