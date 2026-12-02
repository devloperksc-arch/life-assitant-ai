// scripts/test-connectors.js
// Unit & integration tests for Universal App Connectors (backend proxy + frontend engine)

const assert = require('assert');
const { validateTargetUrl, readEnvSecret, proxyConnectorRequest } = require('../server/src/connectors');

// Mock minimal browser globals for ConnectorEngine
global.window = global;
global.localStorage = {
  _s: {},
  getItem(k) { return this._s[k] || null; },
  setItem(k, v) { this._s[k] = String(v); },
  removeItem(k) { delete this._s[k]; }
};

const addedTasks = [];
const addedEvents = [];
global.DB = {
  tasks: {
    list() { return addedTasks; },
    add(item) { addedTasks.push({ id: addedTasks.length + 1, ...item }); return item; }
  },
  calendar: {
    list() { return addedEvents; },
    add(item) { addedEvents.push({ id: addedEvents.length + 1, ...item }); return item; }
  },
  knowledge: {
    list() { return []; },
    add(item) { return item; }
  }
};

const ConnectorEngine = require('../js/assistant/connectors');

async function runTests() {
  console.log('--- RUNNING UNIVERSAL CONNECTOR TESTS ---');

  // 1. Backend URL & SSRF validation
  assert.strictEqual(validateTargetUrl('https://api.github.com/users/octocat').ok, true);
  assert.strictEqual(validateTargetUrl('http://127.0.0.1:5678/webhook/test').ok, true);
  assert.strictEqual(validateTargetUrl('file:///etc/passwd').ok, false);
  assert.strictEqual(validateTargetUrl('http://169.254.169.254/latest/meta-data/').ok, false);
  assert.strictEqual(validateTargetUrl('http://example.com/plain').ok, false);
  console.log('✓ Backend SSRF & protocol validation passed');

  // 2. Backend secret env prefix allowlist
  assert.throws(() => readEnvSecret('GEMINI_API_KEY'), /TADASHI_CONN_/);
  process.env.TADASHI_CONN_TEST_TOKEN = 'test_secret_val';
  assert.strictEqual(readEnvSecret('TADASHI_CONN_TEST_TOKEN'), 'test_secret_val');
  delete process.env.TADASHI_CONN_TEST_TOKEN;
  console.log('✓ Backend TADASHI_CONN_* secret isolation passed');

  // 3. Backend proxy rejects blocked URL
  const blockedProxyRes = await proxyConnectorRequest({ url: 'http://169.254.169.254/', method: 'GET' });
  assert.strictEqual(blockedProxyRes.ok, false);
  assert.strictEqual(blockedProxyRes.status, 400);
  console.log('✓ Backend proxy blocked SSRF attempt');

  // 4. Frontend ConnectorEngine rejects embedded URL credentials & invalid env names
  assert.throws(() => ConnectorEngine.saveConnector({
    name: 'Bad URL',
    endpointUrl: 'https://user:pass@example.com/api'
  }), /credentials/i);

  assert.throws(() => ConnectorEngine.saveConnector({
    name: 'Bad Env',
    endpointUrl: 'https://api.notion.com/v1/databases',
    secretEnvName: 'GEMINI_API_KEY'
  }), /TADASHI_CONN_/);
  console.log('✓ Frontend config validation passed');

  // 5. Save Gmail bridge connector and test JSON normalization + HTML stripping
  const gmail = ConnectorEngine.saveConnector({
    id: 'my_gmail',
    name: 'My Gmail',
    appType: 'gmail',
    syncTarget: 'tasks',
    itemsPath: 'messages',
    endpointUrl: 'https://script.google.com/macros/s/demo/exec',
    mode: 'pull_and_push'
  });
  assert.strictEqual(gmail.id, 'my_gmail');

  const normalizedJson = ConnectorEngine.normalizeResponse({
    messages: [
      {
        id: 'm1',
        subject: '<b>Lab Submission</b> <script>alert(1)</script>',
        snippet: 'Submit AI lab by Friday',
        from: 'prof@college.edu',
        date: '2026-12-04T10:00:00Z',
        url: 'https://mail.google.com/mail/u/0/#inbox/m1'
      }
    ]
  }, gmail);
  assert.strictEqual(normalizedJson.length, 1);
  assert.ok(!normalizedJson[0].title.includes('<script>'));
  assert.ok(normalizedJson[0].title.includes('Lab Submission'));
  console.log('✓ Gmail JSON normalization & XSS sanitization passed');

  // 6. Test RSS XML & ICS calendar normalization
  const rssItems = ConnectorEngine.normalizeResponse(
    '<rss><channel><item><guid>g1</guid><title>Release v2</title><description>New notes</description></item></channel></rss>',
    { name: 'RSS' }
  );
  assert.strictEqual(rssItems.length, 1);
  assert.strictEqual(rssItems[0].title, 'Release v2');

  const icsItems = ConnectorEngine.normalizeResponse(
    'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:ev1\r\nSUMMARY:NSS Meeting\r\nDTSTART:20261202T163000Z\r\nEND:VEVENT\r\nEND:VCALENDAR',
    { name: 'GCal' }
  );
  assert.strictEqual(icsItems.length, 1);
  assert.strictEqual(icsItems[0].title, 'NSS Meeting');
  assert.strictEqual(icsItems[0].date, '2026-12-02');
  console.log('✓ RSS XML and ICS Calendar parsing passed');

  // 7. Deduplicated domain import
  ConnectorEngine.saveConnector({ ...gmail, cachedItems: normalizedJson });
  const imp1 = ConnectorEngine.importItemsToDomain('my_gmail', 'tasks');
  assert.strictEqual(imp1.importedCount, 1);
  const imp2 = ConnectorEngine.importItemsToDomain('my_gmail', 'tasks');
  assert.strictEqual(imp2.importedCount, 0, 'Duplicate import must be prevented by externalId');
  console.log('✓ Deduplicated import into DB.tasks passed');

  // 8. AI context summary
  const summary = ConnectorEngine.buildAISummary();
  assert.ok(summary.includes('My Gmail'));
  assert.ok(summary.includes('Lab Submission'));
  console.log('✓ AI summary generation passed');

  console.log('\n======================================================');
  console.log('ALL UNIVERSAL CONNECTOR TESTS PASSED');
  console.log('======================================================\n');
}

runTests().catch(err => {
  console.error('✗ CONNECTOR TEST FAILED:', err);
  process.exit(1);
});
