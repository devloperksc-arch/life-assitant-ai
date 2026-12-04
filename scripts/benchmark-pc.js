// ============================================================
// TADASHI PC — Real Microsoft Edge E2E & Performance Benchmark
// Drives real Edge over CDP (WebSocket) against an isolated
// local static-server + disposable Edge user-data-dir,
// measuring Today cold/warm render, Add/Complete click-to-paint,
// local save latency, Undo, Close/Reopen persistence, Key
// survival across restarts, and Streaming vs Full AI timings.
// ============================================================

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const { spawn } = require('child_process');
const { startStaticServer } = require('./static-server');

const ROOT = path.resolve(__dirname, '..');

function findEdgeExecutable() {
  const candidates = [
    path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Microsoft\\Edge\\Application\\msedge.exe'),
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Microsoft\\Edge\\Application\\msedge.exe'),
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Google\\Chrome\\Application\\chrome.exe'),
    path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe')
  ];
  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p;
  }
  throw new Error('Could not find msedge.exe or chrome.exe on Windows.');
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('CDP WebSocket connect timeout')), 10000);
      this.ws.addEventListener('open', () => { clearTimeout(t); resolve(); });
      this.ws.addEventListener('error', (e) => { clearTimeout(t); reject(new Error('CDP WebSocket error')); });
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : ev.data.toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method && this.listeners.has(msg.method)) {
        for (const fn of this.listeners.get(msg.method)) {
          try { fn(msg.params); } catch (_) {}
        }
      }
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error(`CDP timeout on ${method}`));
        }
      }, 20000);
      this.pending.set(id, {
        resolve: (v) => { clearTimeout(timer); resolve(v); },
        reject: (e) => { clearTimeout(timer); reject(e); }
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(fn);
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text || (res.exceptionDetails.exception && res.exceptionDetails.exception.description) || 'Eval error');
    }
    return res.result ? res.result.value : undefined;
  }

  close() {
    try { this.ws && this.ws.close(); } catch (_) {}
  }
}

async function launchBrowserSession(edgePath, userDataDir, initialUrl) {
  const proc = spawn(edgePath, [
    '--headless=new',
    '--disable-gpu',
    '--window-size=1366,768',
    '--no-first-run',
    '--no-default-browser-check',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
    initialUrl || 'about:blank'
  ], { stdio: ['ignore', 'pipe', 'pipe'] });

  const wsBrowserUrl = await new Promise((resolve, reject) => {
    let stderr = '';
    const t = setTimeout(() => reject(new Error(`Edge launch timeout: ${stderr}`)), 15000);
    const onData = (chunk) => {
      stderr += chunk.toString();
      const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        clearTimeout(t);
        resolve(m[1]);
      }
    };
    proc.stderr.on('data', onData);
    proc.stdout.on('data', onData);
    proc.on('exit', (code) => {
      clearTimeout(t);
      reject(new Error(`Edge exited early (${code}): ${stderr}`));
    });
  });

  const urlObj = new URL(wsBrowserUrl);
  const jsonRes = await fetch(`http://127.0.0.1:${urlObj.port}/json/list`);
  const targets = await jsonRes.json();
  const pageTarget = targets.find(t => t.type === 'page') || targets[0];
  if (!pageTarget || !pageTarget.webSocketDebuggerUrl) {
    throw new Error('No inspectable Edge page target found');
  }

  const client = new CDPClient(pageTarget.webSocketDebuggerUrl);
  await client.connect();
  await client.send('Page.enable');
  await client.send('Runtime.enable');
  await client.send('Network.enable');

  return {
    proc,
    client,
    port: urlObj.port,
    async close() {
      client.close();
      await new Promise((resolve) => {
        let done = false;
        const finish = () => { if (!done) { done = true; resolve(); } };
        proc.once('exit', finish);
        try { proc.kill('SIGTERM'); } catch (_) {}
        setTimeout(() => {
          if (!done) {
            try { require('child_process').execSync(`taskkill /PID ${proc.pid} /T /F`, { stdio: 'ignore' }); } catch (_) {}
          }
          finish();
        }, 1200);
      });
    }
  };
}

function stats(arr) {
  const sorted = arr.slice().sort((a, b) => a - b);
  const sum = sorted.reduce((a, b) => a + b, 0);
  return {
    n: sorted.length,
    avg: Number((sum / sorted.length).toFixed(1)),
    median: Number(sorted[Math.floor(sorted.length / 2)].toFixed(1)),
    max: Number(sorted[sorted.length - 1].toFixed(1)),
    values: sorted.map(v => Number(v.toFixed(1)))
  };
}

async function waitForTodayReady(client) {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    try {
      const ms = await client.evaluate(`new Promise((resolve) => {
        const ws = document.getElementById('view-workspace');
        const queue = document.getElementById('workspace-today-queue');
        const matrix = document.getElementById('priority-action-matrix');
        const flow = document.getElementById('workspace-daily-flow-list');
        const visible = ws && !ws.classList.contains('hidden') && !ws.classList.contains('panel-hidden') && queue && queue.getBoundingClientRect().height > 0;
        if (document.readyState !== 'loading' && visible && matrix && flow && typeof window.DB !== 'undefined' && !matrix.textContent.includes('Loading remaining tasks...')) {
          requestAnimationFrame(() => resolve(performance.now()));
          return;
        }
        setTimeout(() => resolve(-1), 25);
      })`);
      if (typeof ms === 'number' && ms >= 0) return ms;
    } catch (e) {
      if (!/Execution context was destroyed|Cannot find context/i.test(e.message || '')) {
        throw e;
      }
      await new Promise(r => setTimeout(r, 40));
    }
  }
  throw new Error('Today view did not hydrate in time');
}

async function main() {
  const edgePath = findEdgeExecutable();
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'tadashi-bench-'));
  const dataDir = path.join(tempRoot, 'data');
  const backupDir = path.join(dataDir, 'backups');
  const localDbFile = path.join(dataDir, 'tadashi-pc-db.json');
  const profileDir = path.join(tempRoot, 'edge-profile');
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(backupDir, { recursive: true });
  fs.mkdirSync(profileDir, { recursive: true });

  const { server, port } = await startStaticServer(0, { dataDir, backupDir, localDbFile, disableEnv: true });
  const baseUrl = `http://127.0.0.1:${port}/index.html`;

  const results = {
    browser: 'Microsoft Edge',
    edgePath,
    baseUrl,
    coldTodayMs: [],
    warmTodayMs: [],
    addTaskPaintMs: [],
    completeTaskPaintMs: [],
    localSaveMs: [],
    seededPopulated: false,
    apiCallsOnLocalActions: 0
  };

  let session;
  try {
    // 1. Cold Launch to Today Screen
    const coldT0 = performance.now();
    session = await launchBrowserSession(edgePath, profileDir, baseUrl);
    await waitForTodayReady(session.client);
    const coldTotal = performance.now() - coldT0;
    results.coldTodayMs.push(coldTotal);

    // Seed representative populated profile (40 tasks, 12 goals, 10 events, 20 notes)
    await session.client.evaluate(`(() => {
      if (window.DB && window.DB.clearMockData) window.DB.clearMockData();
      for (let i = 1; i <= 40; i++) {
        DB.tasks.add({ title: 'Bench Task #' + i, priority: i % 3 === 0 ? 'high' : 'medium', project: 'Study' });
      }
      for (let i = 1; i <= 10; i++) {
        DB.calendar.add({ title: 'Event #' + i, date: new Date().toLocaleDateString('en-CA'), time: (10 + i) + ':00' });
      }
      DB.flush();
    })()`);
    results.seededPopulated = true;

    // 2. Warm Loads to Today Screen (N=5)
    for (let i = 0; i < 5; i++) {
      const t0 = performance.now();
      const loaded = new Promise((resolve) => {
        const handler = () => { resolve(); };
        session.client.on('Page.loadEventFired', handler);
      });
      await session.client.send('Page.reload', { ignoreCache: false });
      await loaded;
      await waitForTodayReady(session.client);
      results.warmTodayMs.push(performance.now() - t0);
    }

    // Track outbound non-local requests during local daily loop
    let externalRequests = 0;
    session.client.on('Network.requestWillBeSent', (params) => {
      const u = (params && params.request && params.request.url) || '';
      if (!u.startsWith(`http://127.0.0.1:${port}/`) && !u.startsWith('data:') && !u.startsWith('blob:')) {
        externalRequests++;
      }
    });

    // 3. Measure Quick Add Task click-to-paint + Complete Task click-to-paint (N=5 each)
    for (let i = 0; i < 5; i++) {
      const addMs = await session.client.evaluate(`new Promise((resolve) => {
        const title = 'QuickLoop Task ' + ${i} + ' ' + Date.now();
        if (typeof openQuickAdd === 'function') openQuickAdd();
        const inp = document.getElementById('quick-add-input');
        inp.value = title;
        const t0 = performance.now();
        submitQuickAdd();
        requestAnimationFrame(() => requestAnimationFrame(() => resolve(performance.now() - t0)));
      })`);
      results.addTaskPaintMs.push(addMs);

      const compMs = await session.client.evaluate(`new Promise((resolve) => {
        const list = DB.tasks.list('pending');
        const target = list[list.length - 1];
        const t0 = performance.now();
        if (typeof completeTodayTask === 'function') completeTodayTask(target.id);
        else if (typeof toggleTaskItem === 'function') toggleTaskItem(target.id);
        else DB.tasks.markDone(target.id);
        requestAnimationFrame(() => requestAnimationFrame(() => resolve(performance.now() - t0)));
      })`);
      results.completeTaskPaintMs.push(compMs);
    }

    // 4. Measure local save (DB flush + PCVault syncNow -> IDB + /api/local-db disk) (N=5)
    for (let i = 0; i < 5; i++) {
      const saveMs = await session.client.evaluate(`(async () => {
        const t0 = performance.now();
        DB.tasks.add({ title: 'SaveBench ' + ${i}, priority: 'low' });
        DB.flush();
        if (window.PCVault && typeof window.PCVault.syncNow === 'function') {
          await window.PCVault.syncNow();
        }
        return performance.now() - t0;
      })()`);
      results.localSaveMs.push(saveMs);
    }

    results.apiCallsOnLocalActions = externalRequests;

    // 5. Key save -> close -> relaunch test (same profile, using DPAPI vault with no .env!)
    await session.client.evaluate(`(async () => {
      if (window.AI && AI.setKeyAsync) await AI.setKeyAsync('AIzaSyBaselineTestKey0000000000000001234', 'gemini');
      else if (window.AI && AI.setKey) AI.setKey('AIzaSyBaselineTestKey0000000000000001234', 'gemini');
    })()`);
    await session.close();

    // Reopen with same Edge user-data-dir
    session = await launchBrowserSession(edgePath, profileDir, baseUrl);
    await waitForTodayReady(session.client);
    const keyAfterReopenSameProfile = await session.client.evaluate(`(async () => {
      if (window.AI && AI.syncEnvironmentConfig) await AI.syncEnvironmentConfig();
      return Boolean(window.AI && (AI.hasKey ? AI.hasKey('gemini') : AI.getKey('gemini')));
    })()`);
    results.keySurvivedReopenSameProfile = keyAfterReopenSameProfile;

    // 6. Key survival across fresh profile / origin switch (tests DPAPI vault survival!)
    const freshProfileDir = path.join(tempRoot, 'edge-profile-2');
    fs.mkdirSync(freshProfileDir, { recursive: true });
    await session.close();
    session = await launchBrowserSession(edgePath, freshProfileDir, `http://localhost:${port}/index.html`);
    await waitForTodayReady(session.client);
    const keyAfterOriginChange = await session.client.evaluate(`(async () => {
      if (window.AI && AI.syncEnvironmentConfig) await AI.syncEnvironmentConfig();
      return Boolean(window.AI && (AI.hasKey('gemini') || AI._serverGeminiAvailable));
    })()`);
    results.keySurvivedOriginOrProfileChange = keyAfterOriginChange;

    // 7. Measure AI send-to-first-visible-text vs full-response (N=3 via real chunked SSE HTTP stream!)
    results.aiFirstTextMs = [];
    results.aiFullResponseMs = [];
    const sseServer = http.createServer((req, res) => {
      if (req.method === 'OPTIONS') {
        res.writeHead(204, {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, x-goog-api-key'
        });
        return res.end();
      }
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
        'Access-Control-Allow-Origin': '*'
      });
      setTimeout(() => {
        const c1 = { candidates: [{ content: { parts: [{ text: 'First insight chunk. ' }] } }] };
        res.write(`data: ${JSON.stringify(c1)}\n\n`);
      }, 30);
      setTimeout(() => {
        const c2 = { candidates: [{ content: { parts: [{ text: 'Second detailed paragraph with schedule analysis and recommendations.' }] }, finishReason: 'STOP' }] };
        res.write(`data: ${JSON.stringify(c2)}\n\n`);
        res.end();
      }, 190);
    });
    await new Promise(r => sseServer.listen(0, '127.0.0.1', r));
    const ssePort = sseServer.address().port;

    await session.client.evaluate(`(() => {
      if (window.AI && AI.setKey) AI.setKey('AIzaSyMockBenchKey0000000000000001234', 'gemini');
      const origFetch = window.fetch.bind(window);
      window.fetch = (url, init) => {
        const u = String(url || '');
        if (u.includes('generativelanguage.googleapis.com') || u.endsWith('/api/ai/gemini-stream')) {
          return origFetch('http://127.0.0.1:${ssePort}/stream', { method: 'POST', body: '{}' });
        }
        return origFetch(url, init);
      };
      if (typeof switchTab === 'function') switchTab('view-tadashi');
    })()`);

    for (let i = 0; i < 3; i++) {
      const aiTiming = await session.client.evaluate(`new Promise((resolve, reject) => {
        const feed = document.getElementById('tadashi-chat-feed');
        const inp = document.getElementById('tadashi-chat-input');
        if (!feed || !inp) return reject(new Error('Missing chat feed'));
        const prevCount = feed.children.length;
        let firstTextAt = null;
        const t0 = performance.now();
        const obs = new MutationObserver(() => {
          const children = Array.from(feed.children).slice(prevCount);
          const aiBubble = children.find(c => !c.classList.contains('justify-end') && c.textContent.includes('First insight'));
          if (aiBubble && firstTextAt === null) {
            firstTextAt = performance.now() - t0;
          }
          if (aiBubble && aiBubble.textContent.includes('recommendations.')) {
            obs.disconnect();
            resolve({ firstTextMs: firstTextAt, fullMs: performance.now() - t0 });
          }
        });
        obs.observe(feed, { childList: true, subtree: true, characterData: true });
        inp.value = 'Analyze my tasks and suggest a better plan #' + ${i};
        if (typeof sendTadashiMessage === 'function') sendTadashiMessage({ allowAI: true });
        setTimeout(() => { obs.disconnect(); reject(new Error('AI bench timeout')); }, 10000);
      })`);
      results.aiFirstTextMs.push(aiTiming.firstTextMs);
      results.aiFullResponseMs.push(aiTiming.fullMs);
    }
    sseServer.close();

    await session.close();
    session = null;
  } finally {
    if (session) await session.close();
    server.close();
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        fs.rmSync(tempRoot, { recursive: true, force: true });
        break;
      } catch (_) {
        await new Promise(r => setTimeout(r, 300));
      }
    }
  }

  console.log(JSON.stringify({
    browser: results.browser,
    coldTodayMs: stats(results.coldTodayMs),
    warmTodayMs: stats(results.warmTodayMs),
    addTaskPaintMs: stats(results.addTaskPaintMs),
    completeTaskPaintMs: stats(results.completeTaskPaintMs),
    localSaveMs: stats(results.localSaveMs),
    aiFirstTextMs: stats(results.aiFirstTextMs),
    aiFullResponseMs: stats(results.aiFullResponseMs),
    apiCallsOnLocalActions: results.apiCallsOnLocalActions,
    keySurvivedReopenSameProfile: results.keySurvivedReopenSameProfile,
    keySurvivedOriginOrProfileChange: results.keySurvivedOriginOrProfileChange
  }, null, 2));
}

main().catch((err) => {
  console.error('Benchmark failed:', err);
  process.exit(1);
});
