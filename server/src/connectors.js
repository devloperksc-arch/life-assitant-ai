// ============================================================
// TADASHI LifeOS — Backend Secret-Safe Universal Connector Proxy
// Proxies connector requests server-side using env-stored secrets
// (strictly prefixed with TADASHI_CONN_*) so OAuth/API tokens
// never touch browser storage or frontend code.
// ============================================================

const fs = require('fs');
const path = require('path');

const ALLOWED_SECRET_ENV_RE = /^TADASHI_CONN_[A-Z0-9_]{2,48}$/;
const ROOT_DIR = path.resolve(__dirname, '..', '..');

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
  const urlCheck = validateTargetUrl(options.url);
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
      signal: controller.signal
    };
    if (method === 'POST' && options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      fetchOpts.body = typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
    }

    const res = await fetch(urlCheck.url, fetchOpts);
    clearTimeout(timer);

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
  readEnvSecret,
  listConfiguredConnectorSecrets,
  proxyConnectorRequest
};
