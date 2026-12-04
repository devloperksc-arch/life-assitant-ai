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
    const assertChat = async (prompt, mustContain, domainCheck, opts = {}) => {
      const reply = await AI.chat(prompt, [], {
        onConfirmationRequest: () => true,
        ...opts
      });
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
    await assertChat('show home', 'Today Dashboard', () => {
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
        await AI.chat(gp, [], { allowAI: true });
      } catch (e) {
        threwMissingKey = /generative|API key/i.test(e.message);
      }
      assert.strictEqual(threwMissingKey, true, `Generative prompt without key should ask for API key: "${gp}"`);
    }

    // Normal unmatched input MUST return unsupported (no auto-Gemini, no key prompt, zero network calls)
    const unmatchedRes = LCE.tryHandle('blorpxyz totally unrecognized input');
    assert.strictEqual(unmatchedRes.handled, false);
    assert.strictEqual(unmatchedRes.status, 'unsupported');
    const unmatchedReply = await AI.chat('blorpxyz totally unrecognized input', []);
    assert(/not recognized as a local action|Ask AI/i.test(unmatchedReply));

    // Active-domain non-guessing + clarification + confirmation checks
    const guessTask = LCE.tryHandle('random unstructured text', { activeDomainId: 'tasks' });
    assert.strictEqual(guessTask.handled, false, 'Scoped fallback must not guess-and-add arbitrary text as task');
    assert.strictEqual(guessTask.status, 'unsupported');

    // Duplicate task title triggers clarification instead of blind duplicate creation
    const dup1 = LCE.tryHandle('add task Clean Laptop Fan');
    assert.strictEqual(dup1.status, 'handled');
    const dup2 = LCE.tryHandle('add task Clean Laptop Fan');
    assert.strictEqual(dup2.status, 'needs_clarification');
    assert.strictEqual(DB.tasks.search('Clean Laptop Fan').length, 1);

    // Multiple matches trigger clarification rather than picking first blindly
    LCE.tryHandle('add task Weekly Report Alpha');
    LCE.tryHandle('add task Weekly Report Beta');
    const ambigDone = LCE.tryHandle('done task Weekly Report');
    assert.strictEqual(ambigDone.status, 'needs_clarification');

    // Ambiguous date triggers clarification
    const ambigDate = LCE.tryHandle('add task Submit Essay next week');
    assert.strictEqual(ambigDate.status, 'needs_clarification');

    // Declined delete leaves data untouched; confirmed delete removes cleanly
    const beforeCount = DB.tasks.search('Weekly Report Alpha').length;
    const declined = LCE.tryHandle('delete task Weekly Report Alpha', { onConfirmationRequest: () => false });
    assert.strictEqual(declined.status, 'cancelled');
    assert.strictEqual(DB.tasks.search('Weekly Report Alpha').length, beforeCount);

    const reqConf = LCE.tryHandle('delete task Weekly Report Alpha');
    assert.strictEqual(reqConf.status, 'confirmation_required');
    assert.strictEqual(DB.tasks.search('Weekly Report Alpha').length, beforeCount);

    const confirmedDel = LCE.tryHandle('delete task Weekly Report Alpha', { onConfirmationRequest: () => true });
    assert.strictEqual(confirmedDel.status, 'handled');
    assert.strictEqual(DB.tasks.search('Weekly Report Alpha').length, 0);

    // Zero network calls even when a key IS saved for normal daily actions
    AI.setKey('AIzaSyLocalOnlyTestKey0000000000000001234', 'gemini');
    await assertChat('show today', 'My Day');
    await assertChat('add task Verify Offline Key Configured', 'Verify Offline Key Configured');
    await assertChat('done task Verify Offline Key Configured', 'Marked task done');
    AI.clearKey('gemini');

    // Clear earlier calendar test items on 2026-12-05 so we explicitly verify empty vs populated Dec 5
    (DB.calendar.list('2026-12-05') || []).forEach(e => DB.calendar.delete(e.id));

    // Calendar Asia/Kolkata weekdays (Dec 5 = Saturday, Dec 6 = Sunday), tomorrow, empty vs populated, conflicting weekday
    const dec5 = LCE.tryHandle('Saturday, December 5, 2026');
    assert.strictEqual(dec5.handled, true);
    assert(dec5.reply.includes('Saturday, Dec 5, 2026'), 'Dec 5 must be Saturday: ' + dec5.reply);
    assert(dec5.reply.includes('No calendar events scheduled'), 'Empty Dec 5 calendar message required: ' + dec5.reply);
    assert(dec5.reply.includes('usual timetable'), 'Usual timetable section required: ' + dec5.reply);

    const dec6 = LCE.tryHandle('what is my schedule on 2026-12-06');
    assert.strictEqual(dec6.handled, true);
    assert(dec6.reply.includes('Sunday, Dec 6, 2026'), 'Dec 6 must be Sunday: ' + dec6.reply);

    const conflictWd = LCE.tryHandle('Friday, December 5, 2026');
    assert.strictEqual(conflictWd.status, 'needs_clarification', 'Conflicting weekday/date must clarify: ' + JSON.stringify(conflictWd));
    assert(conflictWd.reply.includes('Saturday') && conflictWd.reply.includes('Friday'));

    const istTomorrowIso = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(Date.now() + 24 * 60 * 60 * 1000));
    const tomorrowRes = LCE.tryHandle('show schedule for tomorrow');
    assert.strictEqual(tomorrowRes.handled, true);
    assert(tomorrowRes.reply.includes(istTomorrowIso), `Tomorrow lookup must resolve Asia/Kolkata date ${istTomorrowIso}: ${tomorrowRes.reply}`);

    // Populated calendar shows saved event separately from usual timetable
    LCE.tryHandle('add event Team Sync at 17:00 on 2026-12-05');
    DB.calendar.add({ title: 'Evening Club Session', date: '2026-12-05', time: '18:30', type: 'personal' });
    const dec5Populated = LCE.tryHandle('show schedule for December 5, 2026');
    assert(dec5Populated.reply.includes('Evening Club Session') && dec5Populated.reply.includes('usual timetable'));

    // Strip "called" + quotes, leave undated unless asked
    const addCalled = LCE.tryHandle('Add a task called "Review CN Sockets"');
    assert.strictEqual(addCalled.status, 'handled');
    assert.strictEqual(addCalled.data.title, 'Review CN Sockets');
    assert.strictEqual(addCalled.data.deadline, undefined, 'Undated task must not invent deadline');

    // Greeting must not swallow reads; Hinglish reads work offline with 0 AI
    const heyTasks = LCE.tryHandle('Hey, show my tasks');
    assert.strictEqual(heyTasks.handled, true);
    assert.strictEqual(heyTasks.domain, 'tasks');
    assert(heyTasks.reply.includes('Review CN Sockets'));

    const tmrTasks = LCE.tryHandle('Please show me my tasks for tomorrow');
    assert.strictEqual(tmrTasks.handled, true);
    assert(tmrTasks.reply.includes(istTomorrowIso));

    const kalTasks = LCE.tryHandle('Kal ke tasks dikhao');
    assert.strictEqual(kalTasks.handled, true);
    assert(kalTasks.reply.includes(istTomorrowIso));

    // Normal English & Hinglish completion phrases + typo + selected vs unselected "this task"
    LCE.tryHandle('Add a task called Buy Coffee Beans');
    const markComp = LCE.tryHandle('mark Buy Coffee Beans complete');
    assert.strictEqual(markComp.status, 'handled');

    LCE.tryHandle('Add a task called Submit Compiler Lab');
    const isDoneRes = LCE.tryHandle('Submit Compiler Lab is done');
    assert.strictEqual(isDoneRes.status, 'handled');

    LCE.tryHandle('Add a task called Finish Maths Sheet');
    const hinglishDone = LCE.tryHandle('Finish Maths Sheet ho gaya');
    assert.strictEqual(hinglishDone.status, 'handled');

    LCE.tryHandle('Add a task called Organize Linux Notes');
    const typoDone = LCE.tryHandle('done task Organize Linx Nots');
    assert.strictEqual(typoDone.status, 'handled', 'Clear small typo should complete unambiguous task: ' + JSON.stringify(typoDone));

    const unselThis = LCE.tryHandle('this task is done');
    assert.strictEqual(unselThis.status, 'needs_clarification', 'Unselected "this task" must clarify instead of guessing');

    const selTaskAdd = LCE.tryHandle('Add a task called Call Mechanic');
    const selDone = LCE.tryHandle('this task is done', { selectedTaskId: selTaskAdd.data.id });
    assert.strictEqual(selDone.status, 'handled');
    assert.strictEqual(DB.tasks.get(selTaskAdd.data.id).status, 'done');

    console.log('✓ Zero-API All-24-Domains IN/OUT + Calendar IST + Hinglish/Typo/Selected + Generative AI separation verified (0 network calls)!');
  })();
}

runZeroApiTestSuite().catch((err) => {
  console.error('✗ Zero-API Domain Test FAILED:', err);
  process.exit(1);
});
