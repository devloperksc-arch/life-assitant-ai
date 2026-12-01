// Lightweight, rock-solid static server for TADASHI LifeOS
const http = require('http');
const fs = require('fs');
const path = require('path');
const { proxyConnectorRequest, listConfiguredConnectorSecrets } = require('../server/src/connectors');

const PORT = 8000;
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const LOCAL_DB_FILE = path.join(DATA_DIR, 'tadashi-pc-db.json');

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

const server = http.createServer((req, res) => {
  // Health check endpoint
  if (req.url === '/health' || req.url === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', uptime: process.uptime() }));
    return;
  }

  // Local environment configuration bridge (reads gitignored .env / process.env)
  if (req.url === '/api/config' || req.url === '/api/env-config') {
    let geminiKey = process.env.GEMINI_API_KEY || '';
    if (!geminiKey) {
      try {
        const envPath = path.join(ROOT, '.env');
        if (fs.existsSync(envPath)) {
          const envText = fs.readFileSync(envPath, 'utf8');
          const m = envText.match(/^\s*GEMINI_API_KEY\s*=\s*([^\r\n#]+)/m);
          if (m) geminiKey = m[1].trim();
        }
      } catch(e) {}
    }
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-cache, no-store, must-revalidate'
    });
    res.end(JSON.stringify({ geminiKey }));
    return;
  }

  // Universal Connector env-secret discovery (returns key names ONLY, never values)
  if (req.method === 'GET' && req.url === '/api/connectors/secrets') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
    res.end(JSON.stringify({ ok: true, secretEnvNames: listConfiguredConnectorSecrets() }));
    return;
  }

  // Dedicated PC Database persistence (data/tadashi-pc-db.json, gitignored, no secrets)
  if (req.url === '/api/local-db') {
    if (req.method === 'GET') {
      try {
        if (!fs.existsSync(LOCAL_DB_FILE)) {
          res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
          res.end(JSON.stringify({ ok: true, exists: false, snapshot: null }));
          return;
        }
        const raw = fs.readFileSync(LOCAL_DB_FILE, 'utf8');
        const snapshot = JSON.parse(raw);
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ ok: true, exists: true, snapshot }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      }
      return;
    }

    if (req.method === 'POST') {
      let rawBody = '';
      req.on('data', chunk => {
        rawBody += chunk;
        if (rawBody.length > 8 * 1024 * 1024) rawBody = '';
      });
      req.on('end', () => {
        try {
          const parsed = rawBody ? JSON.parse(rawBody) : null;
          if (!parsed || typeof parsed !== 'object') {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'Invalid database snapshot payload' }));
            return;
          }
          // Strip any accidental key/secret fields before writing to disk
          delete parsed.apiKeys;
          delete parsed.secrets;
          if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
          const tmpFile = LOCAL_DB_FILE + '.tmp';
          fs.writeFileSync(tmpFile, JSON.stringify(parsed, null, 2), 'utf8');
          fs.renameSync(tmpFile, LOCAL_DB_FILE);
          res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
          res.end(JSON.stringify({ ok: true, savedAt: parsed.updatedAt || new Date().toISOString() }));
        } catch (err) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: err.message }));
        }
      });
      return;
    }
  }

  // Universal Connector server-side proxy (keeps TADASHI_CONN_* tokens out of browser)
  if (req.method === 'POST' && req.url === '/api/connectors/fetch') {
    let rawBody = '';
    req.on('data', chunk => {
      rawBody += chunk;
      if (rawBody.length > 2 * 1024 * 1024) rawBody = '';
    });
    req.on('end', async () => {
      try {
        const body = rawBody ? JSON.parse(rawBody) : {};
        const result = await proxyConnectorRequest(body);
        res.writeHead(result.ok ? 200 : (result.status || 400), { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(result));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message || 'Invalid JSON body' }));
      }
    });
    return;
  }

  const parsedUrl = new URL(req.url, `http://127.0.0.1:${PORT}`);
  let pathname = decodeURIComponent(parsedUrl.pathname);
  if (pathname === '/') pathname = '/index.html';

  const filePath = path.normalize(path.join(ROOT, pathname));

  // Security: prevent path traversal outside root
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('403 Forbidden');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('404 Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    const isHtmlOrJs = ext === '.html' || ext === '.js';
    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stats.size,
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': isHtmlOrJs ? 'no-cache, no-store, must-revalidate' : 'public, max-age=3600',
      'Pragma': 'no-cache',
      'Expires': '0'
    });

    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`TADASHI Static Server listening on http://127.0.0.1:${PORT}`);
});
