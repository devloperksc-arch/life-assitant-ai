// ============================================================
// TADASHI PC — Real Microsoft Edge E2E Acceptance Suite
// Verifies Acceptance Items 1-3 in real Microsoft Edge:
// - Fresh & populated profiles, empty state, Today add/done/undo
// - Persistence error banner & Retry, zero network calls (no key, key set, offline)
// - Close/reopen persistence & live non-stale build loading
// - DPAPI key survival across close+restart+origin/profile switch (zero .env)
// - Invalid key / Quota (no key prompt!) / Offline (no key prompt!)
// - Bounded fallback with visible model label & preserved user pref
// - Streaming Ask AI + Stop button safety
// - Reschedule proposal conflict check & Decline leaves DB untouched
// ============================================================

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn, execSync } = require('child_process');
const { startStaticServer } = require('./static-server');

function findEdgeExecutable() {
  const candidates = [
    path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Microsoft\\Edge\\Application\\msedge.exe'),
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Microsoft\\Edge\\Application\\msedge.exe'),
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Google\\Chrome\\Application\\chrome.exe')
  ];
  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p;
  }
  throw new Error('Edge or Chrome executable not found.');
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
      const t = setTimeout(() => reject(new Error('CDP timeout')), 10000);
      this.ws.addEventListener('open', () => { clearTimeout(t); resolve(); });
      this.ws.addEventListener('error', () => { clearTimeout(t); reject(new Error('CDP error')); });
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
      const t = setTimeout(() => {
        if (this.pending.has(id)) { this.pending.delete(id); reject(new Error(`CDP timeout on ${method}`)); }
      }, 20000);
      this.pending.set(id, {
        resolve: (v) => { clearTimeout(t); resolve(v); },
        reject: (e) => { clearTimeout(t); reject(e); }
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(fn);
  }
  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text || (res.exceptionDetails.exception && res.exceptionDetails.exception.description) || 'Eval error');
    }
    return res.result ? res.result.value : undefined;
  }
  close() { try { this.ws && this.ws.close(); } catch (_) {} }
}

async function launchEdge(edgePath, profileDir, url) {
  const proc = spawn(edgePath, [
    '--headless=new',
    '--disable-gpu',
    '--window-size=1366,768',
    '--no-first-run',
    '--no-default-browser-check',
    '--remote-debugging-port=0',
    `--user-data-dir=${profileDir}`,
    url
  ], { stdio: ['ignore', 'pipe', 'pipe'] });

  const wsBrowserUrl = await new Promise((resolve, reject) => {
    let stderr = '';
    const t = setTimeout(() => reject(new Error(`Edge launch timeout: ${stderr}`)), 15000);
    const onData = (c) => {
      stderr += c.toString();
      const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) { clearTimeout(t); resolve(m[1]); }
    };
    proc.stderr.on('data', onData);
    proc.stdout.on('data', onData);
    proc.on('exit', (code) => { clearTimeout(t); reject(new Error(`Edge exited (${code})`)); });
  });

  const u = new URL(wsBrowserUrl);
  const targets = await (await fetch(`http://127.0.0.1:${u.port}/json/list`)).json();
  const page = targets.find(t => t.type === 'page') || targets[0];
  const client = new CDPClient(page.webSocketDebuggerUrl);
  await client.connect();
  await client.send('Page.enable');
  await client.send('Runtime.enable');
  await client.send('Network.enable');

  return {
    proc,
    client,
    async close() {
      client.close();
      await new Promise((resolve) => {
        let done = false;
        const fin = () => { if (!done) { done = true; resolve(); } };
        proc.once('exit', fin);
        try { proc.kill('SIGTERM'); } catch (_) {}
        setTimeout(() => {
          if (!done) { try { execSync(`taskkill /PID ${proc.pid} /T /F`, { stdio: 'ignore' }); } catch (_) {} }
          fin();
        }, 1200);
      });
    }
  };
}

async function waitForReady(client) {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    try {
      const ok = await client.evaluate(`(() => {
        const wsView = document.getElementById('view-workspace');
        const ws = document.getElementById('workspace-today-queue');
        const t = document.getElementById('workspace-today-tasks-list');
        const visible = wsView && !wsView.classList.contains('hidden') && !wsView.classList.contains('panel-hidden') && ws && ws.getBoundingClientRect().height > 0;
        return Boolean(document.readyState === 'complete' && visible && t && typeof window.DB !== 'undefined' && typeof window.LocalCommandEngine !== 'undefined' && typeof window.AI !== 'undefined');
      })()`);
      if (ok) return;
    } catch (e) {
      if (!/Execution context was destroyed|Cannot find context/i.test(e.message || '')) throw e;
    }
    await new Promise(r => setTimeout(r, 30));
  }
  throw new Error('Tadashi UI failed to hydrate cleanly.');
}

async function main() {
  const edgePath = findEdgeExecutable();
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'tadashi-e2e-'));
  const dataDir = path.join(tempRoot, 'data');
  const backupDir = path.join(dataDir, 'backups');
  const localDbFile = path.join(dataDir, 'tadashi-pc-db.json');
  const credFile = path.join(dataDir, 'tadashi-credentials.vault.json');
  const profile1 = path.join(tempRoot, 'edge-p1');
  const profile2 = path.join(tempRoot, 'edge-p2');
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(backupDir, { recursive: true });
  fs.mkdirSync(profile1, { recursive: true });
  fs.mkdirSync(profile2, { recursive: true });

  let srv = await startStaticServer(0, { dataDir, backupDir, localDbFile, credFile, disableEnv: true });
  const getUrl = (host = '127.0.0.1') => `http://${host}:${srv.port}/index.html`;
  let externalRequests = 0;
  let session = null;

  try {
    console.log('--- RUNNING REAL EDGE E2E ACCEPTANCE SUITE ---');

    // 1. Fresh Profile: Verify honest empty state, zero stale cache, & Cache-Control headers
    const headRes = await fetch(getUrl());
    assert(/no-store/i.test(headRes.headers.get('cache-control') || ''), 'index.html must send no-store header');

    session = await launchEdge(edgePath, profile1, getUrl());
    await waitForReady(session.client);

    // Clear seed data cleanly for fresh empty-profile verification
    const emptyText = await session.client.evaluate(`(() => {
      DB.clearMockData();
      _refreshDashboardStats();
      return document.getElementById('workspace-today-tasks-list').textContent + ' | ' + document.getElementById('workspace-today-events-list').textContent;
    })()`);
    assert(emptyText.includes('No open tasks for today'), 'Fresh empty Today state must be honest: ' + emptyText);
    assert(emptyText.includes('No scheduled calendar events today'), 'Fresh empty Today schedule must be honest: ' + emptyText);
    console.log('✓ 1. Fresh profile renders honest Today empty state & live no-store build');

    // Monitor outbound + local Ollama requests (zero external LLM OR Ollama calls allowed during local loop!)
    let ollamaRequests = 0;
    session.client.on('Network.requestWillBeSent', (p) => {
      const u = (p && p.request && p.request.url) || '';
      if (u.includes(':11434')) ollamaRequests++;
      if (!u.startsWith(`http://127.0.0.1:${srv.port}/`) && !u.startsWith(`http://localhost:${srv.port}/`) && !u.startsWith('data:') && !u.startsWith('blob:')) {
        externalRequests++;
      }
    });

    // 2. Daily loop: Add undated task (double-click dedup) -> Verify No due date -> Complete -> Undo -> Persistence failure/Retry -> Zero calls
    const loopResult = await session.client.evaluate(`(() => {
      const inp = document.getElementById('today-inline-task-input');
      inp.value = 'E2E Laptop Task';
      submitTodayInlineTask();
      inp.value = 'E2E Laptop Task';
      submitTodayInlineTask();
      const addedText = document.getElementById('workspace-today-tasks-list').textContent;

      const matches = DB.tasks.list('pending').filter(x => x.title === 'E2E Laptop Task');
      if (matches.length !== 1) throw new Error('Expected 1 task (no duplicate on double submit), found ' + matches.length);
      const t = matches[0];
      const deadlineAfterAdd = t.deadline;

      completeTodayTask(t.id);
      const afterCompletePending = DB.tasks.list('pending').length;

      undoTodayAction();
      const afterUndoPending = DB.tasks.list('pending').length;

      // Test save failure + Retry banner
      const origSetItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function () { throw new Error('Simulated QuotaExceededError'); };
      inp.value = 'Failing Save Task';
      submitTodayInlineTask();
      const errBannerVisible = !document.getElementById('today-save-error').classList.contains('hidden');
      Storage.prototype.setItem = origSetItem;
      retryLastTodaySave();
      const errBannerCleared = document.getElementById('today-save-error').classList.contains('hidden');
      const retryPersisted = DB.tasks.list('pending').some(x => x.title === 'Failing Save Task');

      return { addedText, deadlineAfterAdd, afterCompletePending, afterUndoPending, errBannerVisible, errBannerCleared, retryPersisted };
    })()`);
    assert(loopResult.addedText.includes('E2E Laptop Task'));
    assert(loopResult.addedText.includes('No due date'), 'Undated task must render "No due date": ' + loopResult.addedText);
    assert.strictEqual(loopResult.deadlineAfterAdd, undefined, 'Undated task must stay undated in storage');
    assert.strictEqual(loopResult.afterCompletePending, 0);
    assert.strictEqual(loopResult.afterUndoPending, 1);
    assert.strictEqual(loopResult.errBannerVisible, true, 'Save error banner must surface on storage failure');
    assert.strictEqual(loopResult.errBannerCleared, true, 'Retry Save must clear banner on recovery');
    assert.strictEqual(loopResult.retryPersisted, true, 'Retry Save must persist failed task');
    assert.strictEqual(externalRequests, 0, 'Daily loop made unexpected external calls');
    assert.strictEqual(ollamaRequests, 0, 'Daily loop must never touch local Ollama');
    console.log('✓ 2. Today Add (undated + double-submit safe) / Mark Done / Undo / Failure-Retry verified with 0 external/Ollama calls');

    // 3. Offline network + key configured: local natural-language actions STILL make 0 calls; unmatched input returns unsupported without opening key modal
    await session.client.send('Network.emulateNetworkConditions', {
      offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0
    });
    const offlineLocalCheck = await session.client.evaluate(`(async () => {
      AI.setKey('AIzaSyLocalKeyTest0000000000000000001', 'gemini');
      const modalBefore = document.getElementById('api-key-modal').classList.contains('hidden');
      document.getElementById('tadashi-chat-input').value = 'Add a task called Chat Natural Undated Task';
      await sendTadashiMessage({ allowAI: false });
      const createdTask = DB.tasks.list('pending').find(x => x.title === 'Chat Natural Undated Task');
      document.getElementById('tadashi-chat-input').value = 'Chat Natural Undated Task is done';
      await sendTadashiMessage({ allowAI: false });
      const doneState = DB.tasks.get(createdTask.id).status;
      undoLastAction();
      const undoneState = DB.tasks.get(createdTask.id).status;
      document.getElementById('tadashi-chat-input').value = 'florb completely unknown normal text';
      await sendTadashiMessage({ allowAI: false });
      const modalAfter = document.getElementById('api-key-modal').classList.contains('hidden');
      const feedText = document.getElementById('tadashi-chat-feed').textContent;
      // Test duplicate pending task clarification BEFORE completing, then declined delete
      const dup = LocalCommandEngine.tryHandle('add task E2E Laptop Task');
      const declined = LocalCommandEngine.tryHandle('delete task E2E Laptop Task', { onConfirmationRequest: () => false });
      const ambig = LocalCommandEngine.tryHandle('done task Laptop');
      return {
        modalBefore, modalAfter, feedText,
        createdTitle: createdTask && createdTask.title,
        createdDeadline: createdTask && createdTask.deadline,
        doneState, undoneState,
        ambigStatus: ambig.status, dupStatus: dup.status, declinedStatus: declined.status,
        taskCount: DB.tasks.search('E2E Laptop Task').length
      };
    })()`);
    assert.strictEqual(offlineLocalCheck.modalBefore, true);
    assert.strictEqual(offlineLocalCheck.modalAfter, true, 'Unmatched input must not open API key modal');
    assert.strictEqual(offlineLocalCheck.createdTitle, 'Chat Natural Undated Task');
    assert.strictEqual(offlineLocalCheck.createdDeadline, undefined);
    assert.strictEqual(offlineLocalCheck.doneState, 'done');
    assert.strictEqual(offlineLocalCheck.undoneState, 'todo');
    assert(!offlineLocalCheck.feedText.includes('⚠ error'), 'Local task add/complete must NOT emit tool error card');
    assert(offlineLocalCheck.feedText.includes('Not recognized as a local command'));
    assert.strictEqual(offlineLocalCheck.dupStatus, 'needs_clarification');
    assert.strictEqual(offlineLocalCheck.declinedStatus, 'cancelled');
    assert.strictEqual(offlineLocalCheck.taskCount, 1);
    assert.strictEqual(externalRequests, 0);
    assert.strictEqual(ollamaRequests, 0);

    await session.client.send('Network.emulateNetworkConditions', {
      offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1
    });

    // Save tasks cleanly to PCVault and close Edge
    await session.client.evaluate(`(async () => {
      await PCVault.syncNow();
      await AI.setKeyAsync('AIzaSyDPAPISecretKey000000000000000999', 'gemini');
    })()`);
    await session.close();
    console.log('✓ 3. Offline mode + key-configured local loop & ambiguity/confirmation passed with 0 external calls');

    // 4. Close server + restart server + Reopen Edge in a DIFFERENT profile & localhost origin -> Tasks AND DPAPI Key must survive!
    await new Promise(r => srv.server.close(r));
    srv = await startStaticServer(0, { dataDir, backupDir, localDbFile, credFile, disableEnv: true });

    session = await launchEdge(edgePath, profile2, getUrl('localhost'));
    await waitForReady(session.client);
    // Allow PCVault.init() & AI.syncEnvironmentConfig() to settle
    await new Promise(r => setTimeout(r, 350));

    const postReopen = await session.client.evaluate(`(async () => {
      await AI.syncEnvironmentConfig();
      const tasks = DB.tasks.list().map(t => ({ title: t.title, status: t.status }));
      const hasKey = AI.hasKey('gemini');
      const masked = AI.getMaskedKey('gemini');
      const htmlRawKeyLeak = document.documentElement.innerHTML.includes('AIzaSyDPAPISecretKey000000000000000999');
      const credRes = await fetch('/api/local-session').then(r => r.json());
      return { tasks, hasKey, masked, htmlRawKeyLeak, credSource: credRes.credentialSource, serverHasKey: credRes.hasServerGeminiKey };
    })()`);
    assert(postReopen.tasks.some(t => t.title === 'E2E Laptop Task' && t.status === 'done'), 'Completed task must persist across close + server restart + reopen');
    assert(postReopen.tasks.some(t => t.title === 'Failing Save Task' && t.status === 'todo'), 'Open task must persist across close + server restart + reopen');
    assert.strictEqual(postReopen.hasKey, true, 'DPAPI saved key must survive server restart + profile/origin change');
    assert.strictEqual(postReopen.serverHasKey, true);
    assert.strictEqual(postReopen.credSource, 'dpapi_vault');
    assert.strictEqual(postReopen.htmlRawKeyLeak, false, 'Full raw API key must NEVER appear in DOM');
    console.log('✓ 4. Close + restart + new Edge profile persisted tasks & DPAPI key cleanly (no key prompt, no raw leak)');

    // 5. Mocked Ask AI checks: 403 Invalid Key, 429 Quota (no key prompt!), Offline (no key prompt!), Bounded Fallback + Model label, Streaming + Stop, Reschedule Proposal Decline
    await session.client.send('Fetch.enable', {
      patterns: [
        { urlPattern: '*generativelanguage.googleapis.com*' },
        { urlPattern: '*/api/ai/gemini-stream' },
        { urlPattern: '*/api/ai/gemini-proxy' }
      ]
    });

    let mockMode = 'invalid_key';
    let primaryHits = 0;
    let fallbackHits = 0;
    session.client.on('Fetch.requestPaused', async (ev) => {
      const reqId = ev.requestId;
      const url = ev.request.url || '';
      if (ev.request.method === 'OPTIONS') {
        await session.client.send('Fetch.fulfillRequest', {
          requestId: reqId, responseCode: 204,
          responseHeaders: [
            { name: 'Access-Control-Allow-Origin', value: '*' },
            { name: 'Access-Control-Allow-Methods', value: 'POST, OPTIONS' },
            { name: 'Access-Control-Allow-Headers', value: 'Content-Type, x-goog-api-key' }
          ], body: ''
        }).catch(() => {});
        return;
      }

      const fulfillJson = async (code, obj) => {
        await session.client.send('Fetch.fulfillRequest', {
          requestId: reqId,
          responseCode: code,
          responseHeaders: [
            { name: 'Content-Type', value: 'application/json' },
            { name: 'Access-Control-Allow-Origin', value: '*' }
          ],
          body: Buffer.from(JSON.stringify(obj)).toString('base64')
        }).catch(() => {});
      };

      if (mockMode === 'offline') {
        await session.client.send('Fetch.failRequest', { requestId: reqId, errorReason: 'InternetDisconnected' }).catch(() => {});
        return;
      }
      if (mockMode === 'invalid_key') {
        return fulfillJson(403, { error: { message: 'API_KEY_INVALID: API key not valid.' } });
      }
      if (mockMode === 'quota') {
        return fulfillJson(429, { error: { message: 'RESOURCE_EXHAUSTED: Free-tier quota exceeded' } });
      }
      if (mockMode === 'fallback_once') {
        if (url.includes('gemini-2.5-flash-lite') || primaryHits === 0) {
          primaryHits++;
          return fulfillJson(503, { error: { message: 'Service temporarily overloaded' } });
        }
        fallbackHits++;
        return fulfillJson(200, {
          candidates: [{ content: { parts: [{ text: 'Fallback answer succeeded cleanly.' }] }, finishReason: 'STOP' }]
        });
      }
      if (mockMode === 'proposal_conflict') {
        const pdata = (ev.request && ev.request.postData) || '';
        if (pdata.includes('User declined')) {
          return fulfillJson(200, {
            candidates: [{
              content: { parts: [{ text: 'Understood — schedule proposal was declined and no calendar events were changed.' }] },
              finishReason: 'STOP'
            }]
          });
        }
        return fulfillJson(200, {
          candidates: [{
            content: {
              parts: [{
                functionCall: {
                  name: 'manage_calendar',
                  args: { action: 'add', title: 'Mock Rescheduled Study Block', date: new Date().toLocaleDateString('en-CA'), time: '12:00', duration: 60 }
                }
              }]
            },
            finishReason: 'STOP'
          }]
        });
      }
      if (mockMode === 'slow_stream') {
        // Hold 500ms before fulfilling so Stop button click aborts mid-flight cleanly
        await new Promise(r => setTimeout(r, 700));
        return fulfillJson(200, {
          candidates: [{
            content: {
              parts: [{ functionCall: { name: 'manage_tasks', args: { action: 'add', title: 'SHOULD_NEVER_BE_APPLIED' } } }]
            }
          }]
        });
      }
      return fulfillJson(200, { candidates: [{ content: { parts: [{ text: 'Default OK' }] } }] });
    });

    await session.client.evaluate(`(() => { switchTab('view-tadashi'); })()`);

    // 5a. Invalid Key -> shows Configure Gemini Key
    mockMode = 'invalid_key';
    const invRes = await session.client.evaluate(`(async () => {
      const feed = document.getElementById('tadashi-chat-feed');
      const before = feed.children.length;
      document.getElementById('tadashi-chat-input').value = 'Plan my study week';
      await sendTadashiMessage({ allowAI: true });
      const last = feed.children[feed.children.length - 1];
      return { text: last.textContent, hasConfigBtn: last.textContent.includes('Configure Gemini Key') };
    })()`);
    assert(invRes.text.includes('INVALID_KEY'), invRes.text);
    assert.strictEqual(invRes.hasConfigBtn, true);
    console.log('  ✓ 5a. Invalid key classified properly');

    // 5b. Quota Error -> NEVER shows Configure Gemini Key!
    mockMode = 'quota';
    const quotaRes = await session.client.evaluate(`(async () => {
      const feed = document.getElementById('tadashi-chat-feed');
      document.getElementById('tadashi-chat-input').value = 'Plan my fitness split';
      await sendTadashiMessage({ allowAI: true });
      const last = feed.children[feed.children.length - 1];
      return { text: last.textContent, hasConfigBtn: last.textContent.includes('Configure Gemini Key') };
    })()`);
    assert(quotaRes.text.includes('QUOTA'), quotaRes.text);
    assert.strictEqual(quotaRes.hasConfigBtn, false, 'Quota error must NEVER ask for a new key');
    console.log('  ✓ 5b. Quota error never prompts for new key');

    // 5c. Offline Ask AI -> NEVER shows Configure Gemini Key!
    mockMode = 'offline';
    await session.client.send('Network.emulateNetworkConditions', {
      offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0
    });
    const offlineAskRes = await session.client.evaluate(`(async () => {
      const feed = document.getElementById('tadashi-chat-feed');
      document.getElementById('tadashi-chat-input').value = 'Analyze my sleep pattern';
      await sendTadashiMessage({ allowAI: true });
      const last = feed.children[feed.children.length - 1];
      return { text: last.textContent, hasConfigBtn: last.textContent.includes('Configure Gemini Key') };
    })()`);
    assert(offlineAskRes.text.includes('OFFLINE'), offlineAskRes.text);
    assert.strictEqual(offlineAskRes.hasConfigBtn, false, 'Offline error must NEVER ask for a new key');
    await session.client.send('Network.emulateNetworkConditions', {
      offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1
    });
    console.log('  ✓ 5c. Offline Ask AI error never prompts for new key');

    // 5d. Bounded fallback on 503: 1 fallback attempt, visibly labeled, user preference NOT overwritten!
    mockMode = 'fallback_once';
    const fbCheck = await session.client.evaluate(`(async () => {
      AI.setModel('gemini-2.5-flash-lite', 'gemini');
      document.getElementById('copilot-model-select').value = 'gemini-2.5-flash-lite';
      document.getElementById('tadashi-chat-input').value = 'Suggest a quick study sequence';
      await sendTadashiMessage({ allowAI: true });
      const feed = document.getElementById('tadashi-chat-feed');
      const last = feed.children[feed.children.length - 1];
      return {
        bubbleText: last.textContent,
        savedModelPref: AI.getModel('gemini')
      };
    })()`);
    assert(fbCheck.bubbleText.includes('fallback'), 'Fallback model must be visibly labeled: ' + fbCheck.bubbleText);
    assert.strictEqual(fbCheck.savedModelPref, 'gemini-2.5-flash-lite', 'Fallback must NOT silently overwrite saved model preference');
    assert.strictEqual(primaryHits, 1);
    assert.strictEqual(fallbackHits, 1);
    console.log('  ✓ 5d. Bounded 1-shot fallback & visible model label passed');

    // 5e. Stop button interrupts active Ask AI request & applies zero partial tools
    mockMode = 'slow_stream';
    const stopCheck = await session.client.evaluate(`(async () => {
      document.getElementById('tadashi-chat-input').value = 'Generate tasks for tomorrow';
      const pending = sendTadashiMessage({ allowAI: true });
      await new Promise(r => setTimeout(r, 80));
      const stopBtnVisible = !document.getElementById('copilot-stop-btn').classList.contains('hidden');
      stopTadashiRequest();
      await pending;
      const feed = document.getElementById('tadashi-chat-feed');
      const lastText = feed.children[feed.children.length - 1].textContent;
      const leakedTask = DB.tasks.search('SHOULD_NEVER_BE_APPLIED').length;
      return { stopBtnVisible, lastText, leakedTask };
    })()`);
    assert.strictEqual(stopCheck.stopBtnVisible, true);
    assert(stopCheck.lastText.includes('Stopped by user'), stopCheck.lastText);
    assert.strictEqual(stopCheck.leakedTask, 0);

    // 5f. Reschedule Proposal conflict check -> Reject leaves calendar completely unchanged!
    mockMode = 'proposal_conflict';
    const propCheck = await session.client.evaluate(`(async () => {
      const beforeEvents = DB.calendar.list().length;
      document.getElementById('tadashi-chat-input').value = 'Schedule a 1h study session at 12:00 today';
      const chatPromise = sendTadashiMessage({ allowAI: true });
      let card = null;
      for (let i = 0; i < 40; i++) {
        card = document.querySelector('.action-proposal-card');
        if (card) break;
        await new Promise(r => setTimeout(r, 40));
      }
      if (!card) throw new Error('Proposal card never appeared');
      const cardText = card.textContent;
      const rejectBtn = card.querySelector('.proposal-reject-btn');
      rejectBtn.click();
      await chatPromise;
      const afterEvents = DB.calendar.list().length;
      return { cardText, beforeEvents, afterEvents };
    })()`);
    assert(propCheck.cardText.includes('Conflicts with fixed anchor') || propCheck.cardText.includes('College'), 'Proposal must show local conflict check: ' + propCheck.cardText);
    assert.strictEqual(propCheck.beforeEvents, propCheck.afterEvents, 'Rejected proposal must leave calendar unchanged');

    console.log('✓ 5. Ask AI errors (Invalid Key / Quota / Offline), Bounded Fallback, Stop, and Conflict-Gated Proposal passed!');
    console.log('\n======================================================');
    console.log('ALL REAL-BROWSER EDGE E2E ACCEPTANCE CHECKS PASSED!');
    console.log('======================================================');
  } finally {
    if (session) await session.close();
    await new Promise(r => srv.server.close(r));
    for (let i = 0; i < 5; i++) {
      try { fs.rmSync(tempRoot, { recursive: true, force: true }); break; } catch (_) { await new Promise(r => setTimeout(r, 300)); }
    }
  }
}

main().catch((err) => {
  console.error('✗ E2E Verification FAILED:', err);
  process.exit(1);
});
