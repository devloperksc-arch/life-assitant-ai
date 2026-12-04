// ============================================================
// TADASHI LifeOS — Zero-API All-24-Domains Data IN & OUT Test
// Ensures simple reads/writes across ALL 24 domains run locally
// with zero API key & zero fetch(), while generative/complex
// thinking & rescheduling continue routing to AI providers.
// ============================================================

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

function runZeroApiTestSuite() {
  const storage = {};
  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    Date,
    Math,
    JSON,
    URL,
    localStorage: {
      getItem: (k) => (Object.prototype.hasOwnProperty.call(storage, k) ? storage[k] : null),
      setItem: (k, v) => { storage[k] = String(v); },
      removeItem: (k) => { delete storage[k]; }
    },
    navigator: { onLine: true },
    fetch: () => {
      throw new Error('Unexpected outbound network fetch during zero-API local test!');
    },
    TadashiLocalStore: {
      getItem: (k) => (Object.prototype.hasOwnProperty.call(storage, k) ? storage[k] : null),
      setItem: (k, v) => { storage[k] = String(v); },
      removeItem: (k) => { delete storage[k]; }
    },
    Voice: {
      _enabled: true,
      isEnabled() { return this._enabled; },
      setEnabled(v) { this._enabled = Boolean(v); },
      speak() {}
    }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;

  const scriptsToLoad = [
    'js/data.js',
    'js/db.js',
    'js/utils.js',
    'js/assistant/memory.js',
    'js/assistant/local-command-engine.js',
    'js/lib/ai.js'
  ];

  for (const rel of scriptsToLoad) {
    const full = path.join(ROOT, rel);
    if (!fs.existsSync(full)) throw new Error(`Missing runtime file: ${rel}`);
    const code = fs.readFileSync(full, 'utf8');
    vm.runInNewContext(code, sandbox, { filename: rel });
  }

  let lastOpenedDomain = null;
  sandbox.openDomainPage = (id) => { lastOpenedDomain = id; };

  const AI = sandbox.AI;
  const DB = sandbox.DB;
  const LCE = sandbox.LocalCommandEngine;
  assert(AI && DB && LCE, 'AI, DB, and LocalCommandEngine must all load cleanly');
  AI._serverGeminiAvailable = false;

  // Verify 24 domains are registered
  assert.strictEqual(LCE.ALL_24_DOMAINS.length, 24, 'Expected exactly 24 domains in ALL_24_DOMAINS');

  return (async () => {
    // Verify Data IN + Data OUT across ALL 24 domains via AI.chat() with NO API key!
    const assertChat = async (prompt, mustContain, domainCheck) => {
      const reply = await AI.chat(prompt, []);
      assert(typeof reply === 'string' && reply.length > 0, `Empty reply for "${prompt}"`);
      if (mustContain) {
        assert(
          reply.toLowerCase().includes(mustContain.toLowerCase()),
          `Reply for "${prompt}" did not contain "${mustContain}". Got:\n${reply}`
        );
      }
      if (domainCheck) domainCheck(reply);
    };

    // 01 Home
    await assertChat('set motto Consistency Beats Intensity', 'Consistency Beats Intensity');
    await assertChat('show home', 'Home Dashboard', () => {
      assert.strictEqual(DB.user.get().motto, 'Consistency Beats Intensity');
    });

    // 02 Tadashi Memory
    await assertChat('remember Exam week begins Monday morning', 'Exam week begins Monday morning');
    await assertChat('show memory', 'Exam week begins Monday morning');

    // 03 Calendar
    await assertChat('add event DBMS Viva at 14:30 tomorrow', 'DBMS Viva');
    await assertChat('show calendar', 'DBMS Viva');

    // 04 Tasks
    await assertChat('add task Submit Network Lab', 'Submit Network Lab');
    await assertChat('show tasks', 'Submit Network Lab');
    await assertChat('done task Submit Network Lab', 'Marked task done');
    await assertChat('delete task Submit Network Lab', 'Deleted task');

    // 05 Goals
    await assertChat('add goal Master System Design', 'Master System Design');
    await assertChat('goal progress 55% for Master System Design', '55%');
    await assertChat('show goals', 'Master System Design');

    // 06 Study
    await assertChat('add subject Operating Systems', 'Operating Systems');
    await assertChat('log 45m study Operating Systems', '45m');
    await assertChat('show study', 'Operating Systems');

    // 07 Fitness
    await assertChat('log workout Upper Push 50m', 'Upper Push');
    await assertChat('weight 71.5 kg', '71.5');
    await assertChat('show fitness', '71.5 kg');

    // 08 Nutrition
    await assertChat('water 2.5L', '2.5L');
    await assertChat('add 500ml water', '3L');
    await assertChat('log meal Paneer Wrap 460 kcal 32g protein', 'Paneer Wrap');
    await assertChat('show nutrition', 'Paneer Wrap');

    // 09 Finance
    await assertChat('spent 320 on Coffee under Food category', '320');
    await assertChat('income 2500 Freelance Bonus', '2,500');
    await assertChat('show finance', 'Coffee');

    // 10 Wellbeing
    await assertChat('mood 4', '4/5');
    await assertChat('stress 2', '2/5');
    await assertChat('log 15m break Walk outside', 'Walk outside');
    await assertChat('show wellbeing', 'Walk outside');

    // 11 Shopping
    await assertChat('buy Rolled Oats', 'Rolled Oats');
    await assertChat('wishlist Riding Jacket ₹5500', 'Riding Jacket');
    await assertChat('show shopping', 'Rolled Oats');

    // 12 Relationships
    await assertChat('add contact Aarav', 'Aarav');
    await assertChat('called Aarav', 'Logged touchpoint');
    await assertChat('show contacts', 'Aarav');

    // 13 Home Care
    await assertChat('add chore Vacuum Desk', 'Vacuum Desk');
    await assertChat('mark Vacuum Desk cleaning done', 'Vacuum Desk');
    await assertChat('show chores', 'Vacuum Desk');

    // 14 Vehicle
    await assertChat('odometer 9850', '9,850');
    await assertChat('log fuel 4.5L 480', '4.5L');
    await assertChat('bike washed', 'washed');
    await assertChat('show vehicle', '9850');

    // 15 Travel
    await assertChat('add trip Mount Abu Ride', 'Mount Abu Ride');
    await assertChat('pack Thermal Liner', 'Thermal Liner');
    await assertChat('show trips', 'Mount Abu Ride');

    // 16 Entertainment
    await assertChat('add book Designing Data-Intensive Applications', 'Designing Data-Intensive Applications');
    await assertChat('log reading 25 pages in Designing Data-Intensive Applications', '25 pages');
    await assertChat('show entertainment', 'Designing Data-Intensive Applications');

    // 17 Documents
    await assertChat('add document Aadhaar Card', 'Aadhaar Card');
    await assertChat('show documents', 'Aadhaar Card');

    // 18 Knowledge
    await assertChat('save note B-Tree Indexing: Keeps sorted keys balanced', 'B-Tree Indexing');
    await assertChat('search notes balanced', 'B-Tree Indexing');

    // 19 Routines
    await assertChat('add morning routine step Cold Shower', 'Cold Shower');
    await assertChat('morning done Cold Shower', 'Cold Shower');
    await assertChat('show routines', 'Cold Shower');

    // 20 Digital Life
    await assertChat('add subscription GitHub Pro ₹350', 'GitHub Pro');
    await assertChat('show subscriptions', 'GitHub Pro');

    // 21 Analytics
    await assertChat('set lifescore 91', '91/100');
    await assertChat('show analytics', '91/100');

    // 22 Settings
    await assertChat('disable voice', 'muted');
    await assertChat('enable voice', 'enabled');
    await assertChat('show settings', 'Enabled');

    // 23 Updates
    await assertChat('record update Zero-API domain engine active', 'Zero-API domain engine active');
    await assertChat('show updates', 'Zero-API domain engine active');

    // 24 Connect
    await assertChat('set gateway url http://192.168.1.44:3443', '192.168.1.44:3443');
    await assertChat('show connect', '192.168.1.44:3443');

    // Navigation, Export, Undo
    await assertChat('open connect', 'connect', () => {
      assert.strictEqual(lastOpenedDomain, 'connect');
    });
    await assertChat('export goals', 'Master System Design');
    await assertChat('undo', 'undone');

    // Generative / complex thinking MUST NOT be swallowed by local engine
    const generativePrompts = [
      'Reschedule my week around DBMS exams',
      'Suggest a 7-day revision plan for Artificial Intelligence',
      'Analyze my monthly expenses and recommend where to cut costs'
    ];
    for (const gp of generativePrompts) {
      const check = LCE.tryHandle(gp);
      assert.strictEqual(check.handled, false, `Generative prompt should NOT run locally: "${gp}"`);
      assert.strictEqual(check.reason, 'generative_or_complex');
      let threwMissingKey = false;
      try {
        await AI.chat(gp, []);
      } catch (e) {
        threwMissingKey = /generative|API key/i.test(e.message);
      }
      assert.strictEqual(threwMissingKey, true, `Generative prompt without key should ask for API key: "${gp}"`);
    }

    // Active-domain scoped shorthand check
    const scopedTask = LCE.tryHandle('Clean laptop fan', { activeDomainId: 'tasks' });
    assert.strictEqual(scopedTask.handled, true);
    assert(DB.tasks.search('Clean laptop fan').length === 1);

    console.log('✓ Zero-API All-24-Domains IN/OUT + Generative AI separation verified (0 network calls, all 24 domains passed)!');
  })();
}

runZeroApiTestSuite().catch((err) => {
  console.error('✗ Zero-API Domain Test FAILED:', err);
  process.exit(1);
});
