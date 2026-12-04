// ============================================================
// TADASHI LifeOS — Local Deterministic Command & Data Engine
// Executes Data IN (create/log/update/toggle/delete) and
// Data OUT (read/list/search/status/export) across all 24 domains
// with ZERO AI API key or LLM dependency.
//
// Generative / complex thinking requests (rescheduling, planning,
// deep analysis, recommendations, drafting, brainstorming) are
// intentionally passed through to AI / LLM providers.
// ============================================================

(function (globalScope) {
  'use strict';

  const ALL_24_DOMAINS = [
    'home', 'tadashi', 'calendar', 'tasks', 'goals', 'study',
    'fitness', 'nutrition', 'finance', 'wellbeing', 'shopping', 'relationships',
    'home-module', 'vehicle', 'travel', 'entertainment', 'documents', 'knowledge',
    'routines', 'digital-life', 'analytics', 'settings', 'updates', 'connect'
  ];

  const DOMAIN_ALIASES = {
    'home': 'home',
    'dashboard': 'home',
    'workspace': 'home',
    'overview': 'home',
    'lifeos': 'home',
    'tadashi': 'tadashi',
    'memory': 'tadashi',
    'memories': 'tadashi',
    'ai': 'tadashi',
    'calendar': 'calendar',
    'schedule': 'calendar',
    'event': 'calendar',
    'events': 'calendar',
    'tasks': 'tasks',
    'task': 'tasks',
    'todo': 'tasks',
    'todos': 'tasks',
    'projects': 'tasks',
    'goals': 'goals',
    'goal': 'goals',
    'okr': 'goals',
    'okrs': 'goals',
    'milestone': 'goals',
    'milestones': 'goals',
    'study': 'study',
    'subject': 'study',
    'subjects': 'study',
    'exam': 'study',
    'exams': 'study',
    'learning': 'study',
    'fitness': 'fitness',
    'workout': 'fitness',
    'workouts': 'fitness',
    'gym': 'fitness',
    'exercise': 'fitness',
    'heavy': 'fitness',
    'pr': 'fitness',
    'prs': 'fitness',
    'nutrition': 'nutrition',
    'diet': 'nutrition',
    'meal': 'nutrition',
    'meals': 'nutrition',
    'food': 'nutrition',
    'calories': 'nutrition',
    'macros': 'nutrition',
    'protein': 'nutrition',
    'water': 'nutrition',
    'hydration': 'nutrition',
    'finance': 'finance',
    'finances': 'finance',
    'money': 'finance',
    'expense': 'finance',
    'expenses': 'finance',
    'budget': 'finance',
    'budgets': 'finance',
    'transactions': 'finance',
    'transaction': 'finance',
    'balance': 'finance',
    'savings': 'finance',
    'wellbeing': 'wellbeing',
    'mood': 'wellbeing',
    'stress': 'wellbeing',
    'mental': 'wellbeing',
    'breaks': 'wellbeing',
    'shopping': 'shopping',
    'grocery': 'shopping',
    'groceries': 'shopping',
    'dmart': 'shopping',
    'd-mart': 'shopping',
    'pantry': 'shopping',
    'wishlist': 'shopping',
    'inventory': 'shopping',
    'relationships': 'relationships',
    'relationship': 'relationships',
    'contacts': 'relationships',
    'contact': 'relationships',
    'family': 'relationships',
    'friends': 'relationships',
    'birthdays': 'relationships',
    'birthday': 'relationships',
    'home-module': 'home-module',
    'homecare': 'home-module',
    'home care': 'home-module',
    'chore': 'home-module',
    'chores': 'home-module',
    'utility': 'home-module',
    'utilities': 'home-module',
    'vehicle': 'vehicle',
    'bike': 'vehicle',
    'enfield': 'vehicle',
    'classic 350': 'vehicle',
    'fuel': 'vehicle',
    'odometer': 'vehicle',
    'odo': 'vehicle',
    'wash': 'vehicle',
    'travel': 'travel',
    'trip': 'travel',
    'trips': 'travel',
    'packing': 'travel',
    'entertainment': 'entertainment',
    'books': 'entertainment',
    'book': 'entertainment',
    'movies': 'entertainment',
    'movie': 'entertainment',
    'shows': 'entertainment',
    'watchlist': 'entertainment',
    'games': 'entertainment',
    'documents': 'documents',
    'document': 'documents',
    'vault': 'documents',
    'docs': 'documents',
    'knowledge': 'knowledge',
    'notes': 'knowledge',
    'note': 'knowledge',
    'second brain': 'knowledge',
    'routines': 'routines',
    'routine': 'routines',
    'habit': 'routines',
    'habits': 'routines',
    'morning': 'routines',
    'night': 'routines',
    'digital-life': 'digital-life',
    'digital life': 'digital-life',
    'digital': 'digital-life',
    'subscriptions': 'digital-life',
    'subscription': 'digital-life',
    'subs': 'digital-life',
    'analytics': 'analytics',
    'telemetry': 'analytics',
    'lifescore': 'analytics',
    'life score': 'analytics',
    'stats': 'analytics',
    'settings': 'settings',
    'voice': 'settings',
    'config': 'settings',
    'updates': 'updates',
    'update center': 'updates',
    'update-center': 'updates',
    'ota': 'updates',
    'changelog': 'updates',
    'connect': 'connect',
    'phone-connect': 'connect',
    'pc-connect': 'connect',
    'bridge': 'connect',
    'phone bridge': 'connect',
    'gateway': 'connect'
  };

  function getDB() {
    return globalScope.DB || (typeof DB !== 'undefined' ? DB : null);
  }

  function todayIso() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function tomorrowIso() {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function timeNowHHMM() {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function resolveDomainId(raw) {
    if (!raw) return null;
    const key = String(raw).toLowerCase().trim();
    if (DOMAIN_ALIASES[key]) return DOMAIN_ALIASES[key];
    const compact = key.replace(/^domain\s*\d+[:\s-]*/i, '').trim();
    if (DOMAIN_ALIASES[compact]) return DOMAIN_ALIASES[compact];
    for (const [alias, id] of Object.entries(DOMAIN_ALIASES)) {
      if (key === id || key.includes(alias)) return id;
    }
    return null;
  }

  function emitTool(onToolCall, toolName, args, result) {
    if (typeof onToolCall === 'function') {
      try { onToolCall(toolName, args, result); } catch (_) {}
    }
  }

  // Explicitly detect prompts that require LLM thinking / generation / rescheduling.
  function isGenerativeOrComplex(text) {
    const raw = (text || '').trim();
    if (!raw) return false;
    const lower = raw.toLowerCase();

    // Strong explicit generative / complex planning triggers
    const generativePatterns = [
      /\b(reschedule|rebalance|re-?prioritize|replan|optimize|time-?block|auto-?block|resolve\s+.*collisions|align\s+schedule|find\s+(?:the\s+)?(?:optimal|free)\s+(?:time|slot|slots|block))\b/i,
      /\b(plan\s+my|create\s+(?:a\s+)?(?:\d+-?day|study|workout|meal|revision|travel)\s+plan|day-by-day|itinerary|progressive\s+overload)\b/i,
      /\b(analyze|analysis|holistic|audit|feasibility|cognitive\s+load|value\s+audit|stress\s+mitigation|cleanup\s+guide)\b/i,
      /\b(brainstorm|suggest|recommend|recommendations|propose|advise|advice|guide\s+me|talking\s+points|draft\s+|write\s+(?:me|an|a)\b|synthesize|flashcard|predict|forecast)\b/i,
      /\b(why\s+(?:am|is|are|did|do)|how\s+(?:can|should|do)\s+i|help\s+me\s+(?:decide|figure|improve|fix))\b/i,
      /\b(generate\s+(?:\d+|a|an|my|some|actionable|high-impact)|create\s+\d+\s+(?:flashcard|milestone|task|subtask))\b/i
    ];

    for (const re of generativePatterns) {
      if (re.test(lower)) return true;
    }
    return false;
  }

  function extractAmount(str) {
    if (!str) return null;
    const m = String(str).match(/(?:₹|rs\.?|inr)?\s*(-?\d+(?:[.,]\d+)?)\s*(k)?\b/i);
    if (!m) return null;
    let num = parseFloat(m[1].replace(/,/g, ''));
    if (isNaN(num)) return null;
    if (m[2] && m[2].toLowerCase() === 'k') num *= 1000;
    return num;
  }

  function extractTime(str) {
    if (!str) return null;
    const m = String(str).match(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i);
    if (!m) return null;
    let h = parseInt(m[1], 10);
    const min = m[2] ? parseInt(m[2], 10) : 0;
    const mer = m[3] ? m[3].toLowerCase() : null;
    if (!m[2] && !mer && !/\bat\s+\d{1,2}\b/i.test(str)) return null;
    if (mer === 'pm' && h < 12) h += 12;
    if (mer === 'am' && h === 12) h = 0;
    if (h < 0 || h > 23 || min < 0 || min > 59) return null;
    return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
  }

  function extractDate(str) {
    if (!str) return null;
    const lower = String(str).toLowerCase();
    const iso = lower.match(/\b(\d{4}-\d{2}-\d{2})\b/);
    if (iso) return iso[1];
    if (/\btoday\b/.test(lower)) return todayIso();
    if (/\btomorrow\b/.test(lower)) return tomorrowIso();
    return null;
  }

  function extractDurationMinutes(str) {
    if (!str) return null;
    const m = String(str).match(/\b(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|min|m)\b/i);
    if (!m) return null;
    const val = parseFloat(m[1]);
    const unit = m[2].toLowerCase();
    if (unit.startsWith('h')) return Math.round(val * 60);
    return Math.round(val);
  }

  // ---- DATA OUT FORMATTERS (ALL 24 DOMAINS) ----
  function readDomainData(domainId, options = {}) {
    const db = getDB();
    if (!db) return 'Database not initialized.';
    const state = typeof db.getAll === 'function' ? db.getAll() : {};
    const q = (options.query || '').trim().toLowerCase();

    switch (domainId) {
      case 'home': {
        const u = db.user ? db.user.get() : {};
        const pending = (db.tasks ? db.tasks.list('pending') : []).length;
        const fin = db.finance ? db.finance.get() : {};
        const nut = db.nutrition ? (db.nutrition.get().today || {}) : {};
        const fit = db.fitness ? db.fitness.get() : {};
        const evts = db.calendar ? db.calendar.list(todayIso()) : [];
        return [
          `### 01 · Home Dashboard (${u.preferredName || 'Master'})`,
          `- **LifeScore:** ${u.lifeScore ?? 80}/100 | **Energy:** ${u.energyScore ?? 75}/100`,
          `- **Pending Tasks:** ${pending} | **Today Events:** ${evts.length}`,
          `- **Finance Balance:** ₹${(fin.balance ?? 0).toLocaleString()} (Spent this month: ₹${(fin.monthlyExpenses ?? 0).toLocaleString()})`,
          `- **Nutrition Today:** ${nut.calories || 0}/${nut.target || 2400} kcal · Protein ${nut.protein || 0}g · Water ${nut.water || 0}L`,
          `- **Fitness:** ${fit.weekDone || 0}/${fit.weeklyGoal || 6} workouts this week (Streak: ${fit.currentStreak || 0})`
        ].join('\n');
      }

      case 'tadashi': {
        const mems = (globalScope.Memory && typeof globalScope.Memory.list === 'function')
          ? globalScope.Memory.list()
          : (state.memories || []);
        const filtered = q ? mems.filter(m => (m.content || '').toLowerCase().includes(q)) : mems;
        if (!filtered.length) return '### 02 · TADASHI Memory\nNo saved memory facts match yet. Say `"remember <fact>"` to save one locally.';
        return `### 02 · TADASHI Memory (${filtered.length})\n` +
          filtered.slice(0, 20).map(m => `- [${m.type || 'fact'}] ${m.content} *(id: ${m.id})*`).join('\n');
      }

      case 'calendar': {
        const evts = db.calendar ? db.calendar.list() : [];
        const list = q ? evts.filter(e => (e.title || '').toLowerCase().includes(q) || (e.date || '').includes(q)) : evts;
        const blocks = (state.scheduleTemplate && state.scheduleTemplate.weekdayBlocks) || [];
        const lines = list.length
          ? list.slice(0, 20).map(e => `- **${e.date || 'Today'} ${e.time || ''}** — ${e.title} *(id: ${e.id})*`)
          : ['- No custom calendar events scheduled yet.'];
        const blockText = blocks.length
          ? '\n**Default Weekday Blocks:**\n' + blocks.map(b => `- ${b.time}: ${b.title}`).join('\n')
          : '';
        return `### 03 · Schedule & Calendar (${list.length} events)\n` + lines.join('\n') + blockText;
      }

      case 'tasks': {
        const filter = options.filter || (q === 'done' ? 'done' : q === 'pending' ? 'pending' : null);
        let list = filter ? db.tasks.list(filter) : db.tasks.list();
        if (q && q !== 'done' && q !== 'pending' && q !== 'all') {
          list = db.tasks.search(q);
        }
        if (!list.length) return '### 04 · Tasks & Projects\nNo tasks found. Say `"add task <title>"` to add one locally.';
        return `### 04 · Tasks & Projects (${list.length})\n` + list.slice(0, 25).map(t => {
          const check = t.status === 'done' ? '[x]' : '[ ]';
          return `- ${check} **${t.title}** · ${t.priority || 'medium'}${t.deadline ? ' · due ' + t.deadline : ''} *(id: ${t.id})*`;
        }).join('\n');
      }

      case 'goals': {
        const list = db.goals ? db.goals.list() : [];
        if (!list.length) return '### 05 · Goals & OKRs\nNo goals tracked yet. Say `"add goal <title>"` to add one.';
        return `### 05 · Goals & OKRs (${list.length})\n` + list.map(g =>
          `- ${g.emoji || '🎯'} **${g.title}** — **${g.progress || 0}%** (${g.status || 'active'}, target: ${g.target || 'TBD'}) *(id: ${g.id})*`
        ).join('\n');
      }

      case 'study': {
        const list = db.study ? db.study.list() : [];
        const sessions = (state.study && Array.isArray(state.study.sessions)) ? state.study.sessions : [];
        const lines = list.length
          ? list.map(s => `- **${s.name}** ${s.code ? '[' + s.code + ']' : ''} — ${s.progress || 0}%${s.examDate ? ' (Exam: ' + s.examDate + ')' : ''} *(id: ${s.id})*`)
          : ['- No subjects added yet. Say `"add subject <name>"` to add one.'];
        const sessText = sessions.length
          ? `\n**Recent Study Sessions (${sessions.length}):**\n` + sessions.slice(-5).reverse().map(s => `- ${s.subject}: ${s.duration || 45}m (${s.topic || 'Focus'})`).join('\n')
          : '';
        return `### 06 · Study & Learning (${list.length} subjects)\n` + lines.join('\n') + sessText;
      }

      case 'fitness': {
        const f = db.fitness ? db.fitness.get() : {};
        const workouts = f.workouts || [];
        const m = f.measurements || {};
        const prs = f.prs || [];
        return [
          `### 07 · Fitness & Workout`,
          `- **Week Progress:** ${f.weekDone || 0}/${f.weeklyGoal || 6} sessions | **Streak:** ${f.currentStreak || 0}`,
          `- **Body:** Weight ${m.weight ?? '--'} kg | Height ${m.height ?? '--'} cm${m.bodyFat ? ` | Body Fat ${m.bodyFat}%` : ''}`,
          `- **Recent Workouts (${workouts.length}):**\n` + (workouts.slice(-5).reverse().map(w => `  - ${w.date || ''}: **${w.name}** (${w.duration || 45}m)`).join('\n') || '  - None logged yet.'),
          prs.length ? `- **PRs (${prs.length}):** ${prs.slice(0, 5).map(p => `${p.exercise}: ${p.value}`).join(', ')}` : '- **PRs:** None logged yet.'
        ].join('\n');
      }

      case 'nutrition': {
        const n = db.nutrition ? db.nutrition.get() : {};
        const t = n.today || {};
        const meals = n.meals || [];
        return [
          `### 08 · Nutrition & Diet`,
          `- **Calories:** ${t.calories || 0} / ${t.target || 2400} kcal`,
          `- **Protein:** ${t.protein || 0}g / ${t.proteinTarget || 130}g | **Carbs:** ${t.carbs || 0}g | **Fat:** ${t.fats || t.fat || 0}g`,
          `- **Water:** ${t.water || 0}L / ${t.waterTarget || 3.0}L`,
          `- **Meals Logged (${meals.length}):**\n` + (meals.slice(-6).reverse().map(m => `  - ${m.name} (${m.calories || 0} kcal, ${m.protein || 0}g P)`).join('\n') || '  - None today.')
        ].join('\n');
      }

      case 'finance': {
        const fin = db.finance ? db.finance.get() : {};
        const tx = fin.transactions || [];
        const budgets = fin.budgets || [];
        return [
          `### 09 · Finance & Wealth`,
          `- **Balance:** ₹${(fin.balance ?? 0).toLocaleString()} | **Monthly Expenses:** ₹${(fin.monthlyExpenses ?? 0).toLocaleString()} | **Savings:** ₹${(fin.savings ?? 0).toLocaleString()}`,
          `- **Travel Fund:** ₹${(fin.travelSavingsFund ?? 0).toLocaleString()}`,
          budgets.length ? `- **Budgets:** ${budgets.map(b => `${b.category}: ₹${b.spent || 0}/₹${b.limit || 0}`).join(' · ')}` : '- **Budgets:** None set',
          `- **Recent Transactions (${tx.length}):**\n` + (tx.slice(0, 8).map(t => `  - ${t.date || ''} **${t.name}**: ${t.amount >= 0 ? '+' : '-'}₹${Math.abs(t.amount || 0)} (${t.category || 'General'})`).join('\n') || '  - None recorded.')
        ].join('\n');
      }

      case 'wellbeing': {
        const w = db.wellbeing ? db.wellbeing.get() : {};
        const breaks = w.breaks || [];
        return [
          `### 10 · Wellbeing & Mood`,
          `- **Today Mood:** ${w.todayMood ?? '--'}/5 | **Stress Level:** ${w.stressLevel ?? '--'}/5`,
          `- **Recent Mood History:** ${(w.moodHistory || []).slice(-7).join(', ') || 'None'}`,
          `- **Breaks Logged (${breaks.length}):** ${breaks.slice(-8).map(b => {
            const label = b.type || b.name || 'Break';
            const dur = b.duration == null ? '10m' : (String(b.duration).includes('min') || String(b.duration).endsWith('m') ? b.duration : `${b.duration}m`);
            return `${label} (${dur})`;
          }).join(', ') || 'None'}`
        ].join('\n');
      }

      case 'shopping': {
        const sh = db.shopping ? db.shopping.get() : {};
        const dmart = sh.dmartList || [];
        const wish = sh.wishlist || [];
        const pantry = sh.pantryStock || [];
        return [
          `### 11 · Shopping & Inventory`,
          `- **Buy List (${dmart.length}):**\n` + (dmart.slice(0, 15).map(i => `  - ${i.checked ? '[x]' : '[ ]'} ${i.item}${i.qty ? ' (' + i.qty + ')' : ''}${i.estPrice ? ' ~₹' + i.estPrice : ''}`).join('\n') || '  - Empty'),
          `- **Wishlist (${wish.length}):** ` + (wish.map(w => `${w.item}${w.price ? ' (₹' + w.price + ')' : ''}`).join(', ') || 'Empty'),
          `- **Pantry Items:** ${pantry.length}`
        ].join('\n');
      }

      case 'relationships': {
        const list = db.relationships ? db.relationships.list() : [];
        const filtered = q ? list.filter(r => (r.name || '').toLowerCase().includes(q)) : list;
        if (!filtered.length) return '### 12 · Relationships\nNo contacts added yet. Say `"add contact <name>"`.';
        return `### 12 · Relationships (${filtered.length})\n` + filtered.map(r =>
          `- **${r.name}** (${r.category || r.role || 'Contact'}) · Last contact: ${r.lastContact || 'Unknown'}${r.birthday ? ' · Bday: ' + r.birthday : ''}`
        ).join('\n');
      }

      case 'home-module': {
        const hm = db.homeModule ? db.homeModule.get() : {};
        const chores = hm.chores || [];
        const utils = hm.utilities || [];
        return [
          `### 13 · Home Care`,
          `- **Chores (${chores.length}):**\n` + (chores.map(c => `  - [${c.status === 'ok' || c.status === 'done' ? 'x' : ' '}] **${c.task}**${c.lastDone ? ' (last: ' + c.lastDone + ')' : ''}`).join('\n') || '  - None'),
          `- **Utilities (${utils.length}):** ` + (utils.map(u => `${u.name}${u.amount ? ' ₹' + u.amount : ''}`).join(', ') || 'None')
        ].join('\n');
      }

      case 'vehicle': {
        const v = db.vehicle ? db.vehicle.get() : {};
        const logs = v.fuelLogs || [];
        let washInfo = v.lastWashDate || 'Never logged';
        if (v.lastWashDate) {
          const daysAgo = Math.max(0, Math.floor((Date.now() - new Date(v.lastWashDate).getTime()) / 86400000));
          const daysLeft = Math.max(0, 15 - daysAgo);
          washInfo = `${v.lastWashDate} (${daysAgo}d ago · next wash/lube in ${daysLeft}d)`;
        }
        const serviceLeft = (v.nextServiceOdo || 10000) - (v.odometer || 0);
        return [
          `### 14 · Vehicle Care (${v.make || 'Royal Enfield'} ${v.model || 'Classic 350'})`,
          `- **Odometer:** ${v.odometer || 0} km | **Next Service:** ${v.nextServiceOdo || 10000} km (${serviceLeft >= 0 ? serviceLeft + ' km remaining' : 'Overdue'})`,
          `- **Last Wash & Chain Lube:** ${washInfo}`,
          `- **Estimated Mileage:** ${v.estimatedMileageKmpl || 25} km/L | **Fuel Logs:** ${logs.length}`,
          logs.length ? `- **Last Fuel Fill:** ${logs[0].date || ''} — ${logs[0].liters || '?'}L (₹${logs[0].cost || '?'})` : ''
        ].filter(Boolean).join('\n');
      }

      case 'travel': {
        const trips = db.travel ? db.travel.list() : [];
        const fund = (state.finance && state.finance.travelSavingsFund) || 0;
        if (!trips.length) return `### 15 · Travel & Trips\n- **Travel Fund:** ₹${fund.toLocaleString()}\n- No trips planned yet. Say \`"add trip <name>"\`.`;
        return `### 15 · Travel & Trips (${trips.length}) · Fund: ₹${fund.toLocaleString()}\n` + trips.map(t => {
          const packed = (t.packing || []).filter(p => p.done).length;
          const totalPack = (t.packing || []).length;
          return `- ✈️ **${t.name}** (${t.dates || t.status || 'planned'}) · Packing: ${packed}/${totalPack}`;
        }).join('\n');
      }

      case 'entertainment': {
        const list = db.entertainment ? db.entertainment.list() : [];
        if (!list.length) return '### 16 · Entertainment\nQueue is empty. Say `"add book <title>"` or `"add movie <title>"`.';
        return `### 16 · Entertainment (${list.length})\n` + list.map(e =>
          `- [${e.type || 'media'}] **${e.title}** — ${e.progress || 0}%`
        ).join('\n');
      }

      case 'documents': {
        const docs = db.documents ? db.documents.list() : [];
        if (!docs.length) return '### 17 · Document Vault\nVault is empty. Say `"add document <title>"` to register a record.';
        return `### 17 · Document Vault (${docs.length})\n` + docs.map(d =>
          `- 📄 **${d.title || d.name}** (${d.category || 'General'})${d.expires ? ' · Expires: ' + d.expires : ''}`
        ).join('\n');
      }

      case 'knowledge': {
        const notes = q && q !== 'list' && q !== 'all' ? db.knowledge.search(q) : db.knowledge.list();
        if (!notes.length) return '### 18 · Knowledge Base\nNo matching notes. Say `"save note <title>: <content>"`.';
        return `### 18 · Knowledge Base (${notes.length})\n` + notes.slice(0, 15).map(n =>
          `- 💡 **${n.title}**${n.preview || n.content ? ': ' + (n.preview || n.content).slice(0, 90) : ''} *(id: ${n.id})*`
        ).join('\n');
      }

      case 'routines': {
        const r = db.routines ? db.routines.get() : {};
        const morning = r.morning || [];
        const night = r.night || [];
        return [
          `### 19 · Routines & Habits`,
          `**Morning (${morning.filter(x => x.done).length}/${morning.length}):**\n` + (morning.map(x => `  - [${x.done ? 'x' : ' '}] ${x.task}${x.time ? ' (' + x.time + ')' : ''}`).join('\n') || '  - None'),
          `**Night (${night.filter(x => x.done).length}/${night.length}):**\n` + (night.map(x => `  - [${x.done ? 'x' : ' '}] ${x.task}${x.time ? ' (' + x.time + ')' : ''}`).join('\n') || '  - None')
        ].join('\n');
      }

      case 'digital-life': {
        const dl = db.digitalLife ? db.digitalLife.get() : {};
        const subs = dl.subscriptions || [];
        if (!subs.length) return '### 20 · Digital Life\nNo subscriptions tracked. Say `"add subscription <name> ₹<amount>"`.';
        return `### 20 · Digital Life (${subs.length} subscriptions)\n` + subs.map(s =>
          `- **${s.name}** — ₹${s.amount ?? s.cost ?? 0}/${s.period || s.cycle || 'mo'} (${s.status || 'active'})`
        ).join('\n');
      }

      case 'analytics': {
        const a = db.analytics ? db.analytics.get() : {};
        const u = db.user ? db.user.get() : {};
        const keys = Object.keys(a);
        return [
          `### 21 · System Analytics`,
          `- **LifeScore:** ${u.lifeScore ?? 80}/100 | **Energy:** ${u.energyScore ?? 75}/100`,
          keys.length ? keys.map(k => `- **${k}:** ${Array.isArray(a[k]) ? a[k].join(', ') : JSON.stringify(a[k])}`).join('\n') : '- Telemetry series ready.'
        ].join('\n');
      }

      case 'settings': {
        const ai = globalScope.AI;
        const providers = (ai && typeof ai.getConfiguredProviders === 'function') ? ai.getConfiguredProviders() : [];
        const voiceOn = (globalScope.Voice && typeof globalScope.Voice.isEnabled === 'function') ? globalScope.Voice.isEnabled() : true;
        return [
          `### 22 · Settings & Voice`,
          `- **Voice Synthesis:** ${voiceOn ? 'Enabled' : 'Muted'}`,
          `- **Configured AI Providers (Generative only):** ${providers.length ? providers.join(', ') : 'None configured (All 24-domain Data IN/OUT works offline!)'}`,
          `- **Active Model:** ${(ai && typeof ai.getModel === 'function') ? ai.getModel() : 'gemini-2.5-flash'}`
        ].join('\n');
      }

      case 'updates': {
        const st = (db.updates && db.updates.getStatus) ? db.updates.getStatus() : { systemVersion: '5.9.0', currentBuild: 'local', historyCount: 0 };
        const hist = (db.updates && db.updates.getHistory) ? db.updates.getHistory() : [];
        return [
          `### 23 · Update Center`,
          `- **Version:** v${st.systemVersion} | **Build:** \`${st.currentBuild}\` | **Updates Applied:** ${st.historyCount}`,
          hist.length ? `**Recent Updates:**\n` + hist.slice(0, 5).map(h => `- v${h.version}: ${h.description} (${h.status})`).join('\n') : '- No patch history recorded yet.'
        ].join('\n');
      }

      case 'connect': {
        let gwUrl = '';
        let devId = '';
        try {
          if (globalScope.TadashiLocalStore) {
            gwUrl = globalScope.TadashiLocalStore.getItem('tadashi_pc_gateway_url') || '';
            devId = globalScope.TadashiLocalStore.getItem('tadashi_device_id') || '';
          } else if (globalScope.localStorage) {
            gwUrl = globalScope.localStorage.getItem('tadashi_pc_gateway_url') || '';
            devId = globalScope.localStorage.getItem('tadashi_device_id') || '';
          }
        } catch (_) {}
        const syncStatus = (globalScope.SyncEngine && typeof globalScope.SyncEngine.getStatus === 'function')
          ? globalScope.SyncEngine.getStatus()
          : null;
        return [
          `### 24 · Connect · Phone ↔ PC Bridge`,
          `- **PC Gateway URL:** ${gwUrl || 'Not paired yet'}`,
          `- **Device ID:** ${devId || 'Default Local Device'}`,
          `- **Sync Status:** ${syncStatus ? (syncStatus.state || (syncStatus.paired ? 'Paired' : 'Standby')) : 'Ready'}`
        ].join('\n');
      }

      default:
        return `Unknown domain: ${domainId}`;
    }
  }

  function exportData(domainId) {
    const db = getDB();
    if (!db) return { ok: false, text: 'Database unavailable.' };
    let payload;
    let label = 'all-domains';
    if (domainId && domainId !== 'all') {
      label = domainId;
      const s = db.getAll();
      const map = {
        home: s.user,
        tadashi: (globalScope.Memory && globalScope.Memory.list) ? globalScope.Memory.list() : [],
        calendar: s.calendarEvents,
        tasks: s.tasks,
        goals: s.goals,
        study: s.study,
        fitness: s.fitness,
        nutrition: s.nutrition,
        finance: s.finance,
        wellbeing: s.wellbeing,
        shopping: s.shopping,
        relationships: s.relationships,
        'home-module': s.homeModule,
        vehicle: s.vehicle,
        travel: s.travel,
        entertainment: s.entertainment,
        documents: s.documents,
        knowledge: s.knowledge,
        routines: s.routines,
        'digital-life': s.digitalLife,
        analytics: s.analytics,
        updates: s.updates
      };
      payload = map[domainId] !== undefined ? map[domainId] : s;
    } else {
      payload = db.getAll();
    }
    const json = JSON.stringify(payload, null, 2);
    return {
      ok: true,
      label,
      json,
      text: `### Exported \`${label}\` Data (Local — Zero API)\n\`\`\`json\n${json.slice(0, 3500)}${json.length > 3500 ? '\n... (truncated preview)' : ''}\n\`\`\``
    };
  }

  // ---- MUTATION & INTENT MATCHER ----
  function tryHandle(rawMessage, options = {}) {
    const raw = (rawMessage || '').trim();
    if (!raw) return { handled: false };
    const lower = raw.toLowerCase();
    const activeDomain = options.activeDomainId ? (resolveDomainId(options.activeDomainId) || options.activeDomainId) : null;
    const onToolCall = options.onToolCall;
    const db = getDB();

    // 1. Greetings / Help / Built-in Intro & Summary (always zero-API)
    if (/^(hi|hello|hey|greetings|hola|howdy|sup|good (morning|afternoon|evening))\b/i.test(lower)) {
      return {
        handled: true,
        mode: 'greeting',
        reply: 'Ready, **Master**. All **24 LifeOS domains** are locally active for instant data input & output (no API key needed). Use the API key only when you want generative planning, rescheduling, or complex analysis.'
      };
    }
    if (/^(help|commands|what can you do without api)\b/i.test(lower)) {
      return {
        handled: true,
        mode: 'help',
        reply: [
          '### Local Zero-API Controls (All 24 Domains)',
          '- **Read / Take Data Out:** `"show tasks"`, `"my finances"`, `"bike status"`, `"show water"`, `"list contacts"`, `"show updates"`, `"connect status"`, `"export nutrition"`',
          '- **Input / Update Data In:** `"add task <title>"`, `"done task <name>"`, `"spent 250 on lunch"`, `"drank 500ml water"`, `"log workout Push Day 45m"`, `"mood 4"`, `"buy oats"`, `"save note Title: body"`, `"morning done hydrate"`, `"log fuel 5L 550"`, `"remember <fact>"`',
          '- **Navigation & Undo:** `"open connect"`, `"go to vehicle"`, `"undo"',
          '- **Generative AI (Uses API Key):** `"reschedule my week"`, `"analyze my spending"`, `"generate 7-day study plan"`'
        ].join('\n')
      };
    }

    // 2. Generative / complex thinking check — pass directly to LLM unless forced local
    if (!options.forceLocal && isGenerativeOrComplex(raw)) {
      return { handled: false, reason: 'generative_or_complex' };
    }

    if (!db) {
      return { handled: false, reason: 'no_db' };
    }

    // 3. Undo
    if (/^(undo|undo last( action)?|revert( last)?)$/i.test(lower)) {
      const ok = typeof db.undo === 'function' ? db.undo() : false;
      const msg = ok ? '↩️ Last database change undone cleanly.' : 'Nothing to undo in local history.';
      emitTool(onToolCall, 'undo_last_action', {}, { ok, result: msg });
      return { handled: true, domain: activeDomain || 'home', mode: 'mutation', reply: msg };
    }

    // 4. Clear mock data
    if (/^clear\s+mock\s+data$/i.test(lower)) {
      if (typeof db.clearMockData === 'function') db.clearMockData();
      const msg = '🧹 Cleared mock seed data locally. Your custom real entries are ready.';
      emitTool(onToolCall, 'clear_mock_data', {}, { ok: true, result: msg });
      return { handled: true, domain: 'settings', mode: 'mutation', reply: msg };
    }

    // 5. Navigation ("open <domain>", "go to <domain>", "switch to <domain>")
    const navMatch = raw.match(/^(?:open|go\s+to|switch\s+to|launch)\s+(?:the\s+)?(.+?)(?:\s+(?:domain|page|tab|module))?$/i);
    if (navMatch) {
      const targetId = resolveDomainId(navMatch[1]);
      if (targetId && ALL_24_DOMAINS.includes(targetId)) {
        if (typeof globalScope.openDomainPage === 'function') {
          globalScope.openDomainPage(targetId);
        }
        return {
          handled: true,
          domain: targetId,
          mode: 'navigation',
          reply: `Opened **${targetId}** locally (no API call).`
        };
      }
    }

    // 6. Export Data OUT ("export [all|domain] [data|json]")
    const exportMatch = raw.match(/^export(?:\s+(?:all|my))?(?:\s+([a-z0-9 -]+?))?(?:\s+(?:data|json|backup))?$/i);
    if (exportMatch) {
      const target = (exportMatch[1] && !/^(data|json|backup|all)$/i.test(exportMatch[1].trim()))
        ? (resolveDomainId(exportMatch[1]) || activeDomain || 'all')
        : (activeDomain || 'all');
      const exp = exportData(target);
      emitTool(onToolCall, 'get_domain_data', { domain: target }, { ok: exp.ok, result: exp.text });
      return { handled: true, domain: target, mode: 'export', reply: exp.text, data: exp.json };
    }

    // 7. EXPLICIT DATA IN (All 24 Domains)

    // --- TADASHI MEMORY (02) ---
    const memAdd = raw.match(/^(?:remember(?:\s+that)?|save\s+memory|add\s+memory(?:\s+fact)?)\s*:?\s+(.+)$/i);
    if (memAdd) {
      const content = memAdd[1].trim();
      const item = (globalScope.Memory && typeof globalScope.Memory.add === 'function')
        ? globalScope.Memory.add('fact', content, 'user_local')
        : { id: 'mem-' + Date.now(), content };
      emitTool(onToolCall, 'manage_user_memory', { action: 'add', content }, { ok: true, result: item });
      return { handled: true, domain: 'tadashi', mode: 'mutation', reply: `🧠 Saved to TADASHI Memory locally: **${content}**` };
    }
    const memDel = raw.match(/^(?:forget|delete\s+memory|remove\s+memory)\s+(.+)$/i);
    if (memDel && globalScope.Memory) {
      const q = memDel[1].trim().toLowerCase();
      const hit = (globalScope.Memory.list() || []).find(m => String(m.id) === q || (m.content || '').toLowerCase().includes(q));
      if (hit) {
        globalScope.Memory.delete(hit.id);
        return { handled: true, domain: 'tadashi', mode: 'mutation', reply: `🗑️ Removed memory: "${hit.content}"` };
      }
      return { handled: true, domain: 'tadashi', mode: 'mutation', reply: `No memory matched "${memDel[1]}".` };
    }

    // --- CONNECT BRIDGE (24) ---
    if (/^(?:push\s+phone\s+data|send\s+phone\s+data|sync\s+phone\s+now|sync\s+now|push\s+data\s+to\s+(?:pc|laptop))$/i.test(lower)) {
      if (typeof globalScope.sendPhoneDataToLaptopUI === 'function') {
        globalScope.sendPhoneDataToLaptopUI();
      } else if (globalScope.SyncEngine && typeof globalScope.SyncEngine.syncNow === 'function') {
        globalScope.SyncEngine.syncNow();
      }
      return { handled: true, domain: 'connect', mode: 'mutation', reply: '🔗 Triggered local Phone ↔ Laptop data push via Connect bridge.' };
    }
    if (/^(?:pull\s+(?:data\s+)?from\s+(?:phone|pc|laptop)|request\s+phone\s+sync)$/i.test(lower)) {
      if (typeof globalScope.requestDataFromPhoneUI === 'function') {
        globalScope.requestDataFromPhoneUI();
      }
      return { handled: true, domain: 'connect', mode: 'mutation', reply: '🔗 Requested live sync refresh over local Connect bridge.' };
    }
    const speakLaptop = raw.match(/^(?:speak\s+to\s+laptop|send\s+(?:voice|transcript|note)\s+to\s+(?:laptop|pc))\s*:?\s+(.+)$/i);
    if (speakLaptop) {
      const txt = speakLaptop[1].trim();
      if (globalScope.SyncEngine && typeof globalScope.SyncEngine.pushConnectTranscript === 'function') {
        globalScope.SyncEngine.pushConnectTranscript(txt, { isFinal: true });
      }
      return { handled: true, domain: 'connect', mode: 'mutation', reply: `🎙️ Dispatched transcript to Connect bridge: "${txt}"` };
    }
    const setGateway = raw.match(/^set\s+(?:pc\s+)?gateway\s+(?:url\s+)?(https?:\/\/\S+)$/i);
    if (setGateway) {
      const url = setGateway[1].trim();
      try {
        if (globalScope.TadashiLocalStore) globalScope.TadashiLocalStore.setItem('tadashi_pc_gateway_url', url);
        else if (globalScope.localStorage) globalScope.localStorage.setItem('tadashi_pc_gateway_url', url);
      } catch (_) {}
      return { handled: true, domain: 'connect', mode: 'mutation', reply: `🔗 Saved PC Gateway URL locally: \`${url}\`` };
    }

    // --- SETTINGS & VOICE (22) ---
    if (/^(?:test\s+voice|run\s+voice\s+test|voice\s+diagnostic)$/i.test(lower)) {
      if (globalScope.Voice && typeof globalScope.Voice.speak === 'function') {
        globalScope.Voice.speak('TADASHI local voice synthesis is online and operating without cloud inference.');
      }
      return { handled: true, domain: 'settings', mode: 'mutation', reply: '🔊 Local voice synthesis test triggered.' };
    }
    if (/^(?:enable|turn\s+on|unmute)\s+voice$/i.test(lower)) {
      if (globalScope.Voice && typeof globalScope.Voice.setEnabled === 'function') globalScope.Voice.setEnabled(true);
      return { handled: true, domain: 'settings', mode: 'mutation', reply: '🔊 Voice output **enabled** locally.' };
    }
    if (/^(?:disable|turn\s+off|mute)\s+voice$/i.test(lower)) {
      if (globalScope.Voice && typeof globalScope.Voice.setEnabled === 'function') globalScope.Voice.setEnabled(false);
      return { handled: true, domain: 'settings', mode: 'mutation', reply: '🔇 Voice output **muted** locally.' };
    }

    // --- UPDATES (23) ---
    if (/^(?:check\s+(?:for\s+)?updates)$/i.test(lower)) {
      if (globalScope.UpdateEngine && typeof globalScope.UpdateEngine.checkForUpdates === 'function') {
        globalScope.UpdateEngine.checkForUpdates();
      }
      const st = db.updates ? db.updates.getStatus() : { systemVersion: '5.9.0' };
      return { handled: true, domain: 'updates', mode: 'read', reply: `🔄 Checked Update Center locally. Current version: **v${st.systemVersion}** (${st.historyCount || 0} recorded updates).` };
    }
    const recUpd = raw.match(/^(?:record|log)\s+update\s*:?\s+(.+)$/i);
    if (recUpd && db.updates) {
      const entry = db.updates.recordUpdate({ description: recUpd[1].trim() });
      return { handled: true, domain: 'updates', mode: 'mutation', reply: `🔄 Recorded update entry: **${entry.description}**` };
    }

    // --- NUTRITION / WATER (08) ---
    const waterAddMl = raw.match(/^(?:add|log|drank|drink)?\s*\+?(\d+)\s*ml(?:\s+(?:of\s+)?(?:water|hydration))?$/i) ||
      raw.match(/^(?:log|add|drank)\s+(\d+)\s*ml\s+(?:of\s+)?(?:water|hydration)(?:\s+in\s+.*)?$/i);
    if (waterAddMl && db.nutrition) {
      const addL = parseInt(waterAddMl[1], 10) / 1000;
      const cur = (db.nutrition.get().today && db.nutrition.get().today.water) || 0;
      const next = Math.round((cur + addL) * 100) / 100;
      db.nutrition.setWater(next);
      emitTool(onToolCall, 'manage_nutrition', { action: 'set_water', water: next }, { ok: true, result: { water: next } });
      return { handled: true, domain: 'nutrition', mode: 'mutation', reply: `💧 Added **${waterAddMl[1]}ml** water. Today total: **${next}L**.` };
    }
    const waterSetL = raw.match(/^(?:set\s+water|water|drank|drink)\s+(?:to\s+)?(\d+(?:\.\d+)?)\s*(?:l|liters?|litres?)(?:\s+water)?$/i);
    if (waterSetL && db.nutrition) {
      const liters = parseFloat(waterSetL[1]);
      db.nutrition.setWater(liters);
      emitTool(onToolCall, 'manage_nutrition', { action: 'set_water', water: liters }, { ok: true, result: { water: liters } });
      return { handled: true, domain: 'nutrition', mode: 'mutation', reply: `💧 Set today's water intake to **${liters}L**.` };
    }
    const mealAdd = raw.match(/^(?:log|add|ate|had)\s+(?:a\s+)?meal\s*:?\s+(.+)$/i);
    if (mealAdd && db.nutrition) {
      const text = mealAdd[1].trim();
      const calM = text.match(/(\d+)\s*(?:kcal|cal|calories)/i);
      const proM = text.match(/(\d+)\s*g\s*(?:protein|pro|p\b)/i);
      const cleanName = text.replace(/(\d+)\s*(?:kcal|cal|calories)/ig, '').replace(/(\d+)\s*g\s*(?:protein|pro|p\b)/ig, '').replace(/\s{2,}/g, ' ').replace(/[,\-]+$/, '').trim() || 'Logged Meal';
      const calories = calM ? parseInt(calM[1], 10) : 350;
      const protein = proM ? parseInt(proM[1], 10) : 20;
      const res = db.nutrition.logMeal({ name: cleanName, calories, protein, time: timeNowHHMM() });
      emitTool(onToolCall, 'manage_nutrition', { action: 'log_meal', meal_name: cleanName, calories, protein }, { ok: true, result: res });
      return { handled: true, domain: 'nutrition', mode: 'mutation', reply: `🥗 Logged meal: **${cleanName}** (${calories} kcal, ${protein}g protein).` };
    }

    // --- WELLBEING (10) ---
    const moodMatch = raw.match(/^(?:(?:log|set|record|my)\s+)?(?:today'?s\s+)?mood(?:\s+score)?\s*(?:is|to|as|:|=)?\s*([1-5])(?:\s*\/\s*5)?(?:\s*\([^)]*\))?$/i) ||
      raw.match(/^record\s+today'?s\s+mood\s+score\s+as\s+([1-5])/i);
    if (moodMatch && db.wellbeing) {
      const score = parseInt(moodMatch[1], 10);
      db.wellbeing.setMood(score);
      emitTool(onToolCall, 'manage_wellbeing', { action: 'set_mood', mood: score }, { ok: true, result: { mood: score } });
      return { handled: true, domain: 'wellbeing', mode: 'mutation', reply: `🧘 Logged today's mood score: **${score}/5**.` };
    }
    const stressMatch = raw.match(/^(?:(?:log|set|record)\s+)?stress(?:\s+level)?\s*(?:is|to|as|:|=)?\s*([1-5])(?:\s*\/\s*5)?$/i);
    if (stressMatch && db.wellbeing) {
      const lvl = parseInt(stressMatch[1], 10);
      db.wellbeing.setStress(lvl);
      emitTool(onToolCall, 'manage_wellbeing', { action: 'set_stress', stress: lvl }, { ok: true, result: { stress: lvl } });
      return { handled: true, domain: 'wellbeing', mode: 'mutation', reply: `🧘 Set stress level to **${lvl}/5**.` };
    }
    const breakMatch = raw.match(/^(?:log|add|took)\s+(?:a\s+)?(?:(\d+)\s*(?:m|min|mins|minute|minutes)\s+)?break(?:\s+(?:(?:for|on|:)\s+)?(.+))?$/i);
    if (breakMatch && db.wellbeing) {
      const dur = breakMatch[1] ? parseInt(breakMatch[1], 10) : 15;
      const bType = (breakMatch[2] || 'Rest / Reset').trim();
      db.wellbeing.logBreak({ type: bType, duration: dur, time: timeNowHHMM() });
      emitTool(onToolCall, 'manage_wellbeing', { action: 'log_break', break_type: bType, break_duration: dur }, { ok: true });
      return { handled: true, domain: 'wellbeing', mode: 'mutation', reply: `☕ Logged **${dur}m** break (${bType}).` };
    }

    // --- FINANCE (09) ---
    const spendMatch = raw.match(/^(?:spent|paid|expense|log\s+(?:an\s+)?expense(?:\s+of)?)\s+(?:₹|rs\.?|inr)?\s*(\d+(?:[.,]\d+)?)\s*(k)?\s*(?:(?:on|for|under|in)\s+(.+))?$/i) ||
      raw.match(/^(?:add|log)\s+transaction\s*:?\s+(.+?)\s+(-?\d+(?:[.,]\d+)?)$/i);
    if (spendMatch && db.finance) {
      let amt, label, category = 'General';
      if (/^(?:add|log)\s+transaction/i.test(raw)) {
        label = spendMatch[1].trim();
        amt = parseFloat(spendMatch[2].replace(/,/g, ''));
      } else {
        amt = parseFloat(spendMatch[1].replace(/,/g, '')) * (spendMatch[2] ? 1000 : 1);
        amt = -Math.abs(amt);
        const tail = (spendMatch[3] || 'Expense').trim();
        const catM = tail.match(/^(.+?)\s+under\s+([a-z0-9 &_-]+?)(?:\s+category)?$/i) ||
          tail.match(/^([a-z0-9 &_-]+?)\s+category$/i);
        if (catM) {
          label = catM[1].trim();
          category = (catM[2] || catM[1]).trim();
        } else {
          label = tail;
        }
      }
      const res = db.finance.addTransaction({ name: label, amount: amt, category, icon: amt >= 0 ? '💰' : '💸' });
      emitTool(onToolCall, 'manage_finance', { action: 'add_transaction', name: label, amount: amt, category }, { ok: true, result: res });
      return { handled: true, domain: 'finance', mode: 'mutation', reply: `💳 Recorded **${label}**: ${amt >= 0 ? '+' : '-'}₹${Math.abs(amt).toLocaleString()} (${category}).` };
    }
    const incomeMatch = raw.match(/^(?:income|earned|received|got\s+paid|add\s+income)\s+(?:of\s+)?(?:₹|rs\.?|inr)?\s*(\d+(?:[.,]\d+)?)\s*(k)?(?:\s+(?:(?:from|for|as)\s+)?(.+))?$/i);
    if (incomeMatch && db.finance) {
      const amt = parseFloat(incomeMatch[1].replace(/,/g, '')) * (incomeMatch[2] ? 1000 : 1);
      const name = (incomeMatch[3] || 'Income').trim();
      const res = db.finance.addTransaction({ name, amount: Math.abs(amt), category: 'Income', icon: '💰' });
      emitTool(onToolCall, 'manage_finance', { action: 'add_transaction', name, amount: Math.abs(amt), category: 'Income' }, { ok: true, result: res });
      return { handled: true, domain: 'finance', mode: 'mutation', reply: `💰 Added income **${name}**: +₹${Math.abs(amt).toLocaleString()}.` };
    }
    const budgetMatch = raw.match(/^(?:set|update)\s+budget\s+(?:for\s+)?([a-z0-9 &_-]+?)\s+(?:to\s+)?(?:₹|rs\.?)?\s*(\d+(?:[.,]\d+)?)\s*(k)?$/i);
    if (budgetMatch && db.finance) {
      const cat = budgetMatch[1].trim();
      const limit = parseFloat(budgetMatch[2].replace(/,/g, '')) * (budgetMatch[3] ? 1000 : 1);
      db.finance.updateBudget(cat, { limit });
      emitTool(onToolCall, 'manage_finance', { action: 'update_budget', category: cat, budget_limit: limit }, { ok: true });
      return { handled: true, domain: 'finance', mode: 'mutation', reply: `💰 Updated **${cat}** monthly budget cap to **₹${limit.toLocaleString()}**.` };
    }
    const travelAlloc = raw.match(/^(?:allocate|move|transfer)\s+(?:₹|rs\.?)?\s*(\d+(?:[.,]\d+)?)\s*(k)?\s+(?:to|for)\s+travel(?:\s+fund)?$/i);
    if (travelAlloc && db.finance) {
      const amt = parseFloat(travelAlloc[1].replace(/,/g, '')) * (travelAlloc[2] ? 1000 : 1);
      db.finance.allocateToTravel(amt);
      return { handled: true, domain: 'finance', mode: 'mutation', reply: `✈️ Allocated **₹${amt.toLocaleString()}** to Travel Savings Fund.` };
    }

    // --- VEHICLE (14) ---
    if (/^(?:washed\s+(?:my\s+)?bike|bike\s+washed|mark\s+bike\s+washed|log\s+(?:bike\s+)?wash)$/i.test(lower) && db.vehicle) {
      db.vehicle.markWashed();
      return { handled: true, domain: 'vehicle', mode: 'mutation', reply: '🏍️ Marked Royal Enfield Classic 350 washed & Motul chain lubed today.' };
    }
    const odoMatch = raw.match(/^(?:set\s+|update\s+)?(?:odometer|odo)\s*(?:to|:|=)?\s*(\d+(?:,\d+)?)\s*(?:km)?$/i);
    if (odoMatch && db.vehicle) {
      const odo = parseInt(odoMatch[1].replace(/,/g, ''), 10);
      db.vehicle.update({ odometer: odo });
      return { handled: true, domain: 'vehicle', mode: 'mutation', reply: `🏍️ Updated odometer to **${odo.toLocaleString()} km**.` };
    }
    const fuelMatch = raw.match(/^(?:log\s+|add\s+)?fuel\s+(\d+(?:\.\d+)?)\s*l(?:iters?)?(?:\s+(?:for\s+)?(?:₹|rs\.?)?\s*(\d+(?:[.,]\d+)?))?(?:\s+(?:at\s+)?(?:odo\s+)?(\d+))?/i);
    if (fuelMatch && db.vehicle) {
      const liters = parseFloat(fuelMatch[1]);
      const cost = fuelMatch[2] ? parseFloat(fuelMatch[2].replace(/,/g, '')) : Math.round(liters * 107);
      const odo = fuelMatch[3] ? parseInt(fuelMatch[3], 10) : (db.vehicle.get().odometer || 0);
      db.vehicle.logFuel({ liters, cost, odo });
      return { handled: true, domain: 'vehicle', mode: 'mutation', reply: `⛽ Logged fuel: **${liters}L** for **₹${cost}** (Odo: ${odo} km).` };
    }

    // --- FITNESS (07) ---
    const weightMatch = raw.match(/^(?:set\s+|log\s+)?weight\s*(?:to|is|:|=)?\s*(\d+(?:\.\d+)?)\s*(?:kg)?$/i);
    if (weightMatch && db.fitness) {
      const w = parseFloat(weightMatch[1]);
      db.fitness.updateMeasurements({ weight: w });
      emitTool(onToolCall, 'manage_fitness', { action: 'update_measurements', weight: w }, { ok: true });
      return { handled: true, domain: 'fitness', mode: 'mutation', reply: `🏋️ Updated body weight to **${w} kg**.` };
    }
    const workoutMatch = raw.match(/^(?:log|add|complete|mark)\s+(?:today'?s\s+)?workout(?:\s+(?:as\s+)?completed)?(?:\s*[:\-]?\s*(.+))?$/i);
    if (workoutMatch && db.fitness) {
      const rest = (workoutMatch[1] || 'Training Session').trim();
      const dur = extractDurationMinutes(rest) || 45;
      const calM = rest.match(/(\d+)\s*kcal/i);
      const cleanName = rest.replace(/\b\d+\s*(?:min|mins|m|kcal)\b/ig, '').replace(/\b(completed|with|burned|and log personal records)\b/ig, '').trim() || 'Workout Session';
      const w = db.fitness.logWorkout({ name: cleanName, duration: dur, calories: calM ? parseInt(calM[1], 10) : 450 });
      emitTool(onToolCall, 'manage_fitness', { action: 'log_workout', workout_name: w.name, duration: dur }, { ok: true, result: w });
      return { handled: true, domain: 'fitness', mode: 'mutation', reply: `🏋️ Logged workout: **${w.name}** (${dur} min).` };
    }
    const prMatch = raw.match(/^(?:add|log)\s+pr\s+(.+?)\s+(\d+(?:\.\d+)?\s*(?:kg|lbs|reps)?)$/i);
    if (prMatch && db.fitness) {
      const pr = db.fitness.addPR({ exercise: prMatch[1].trim(), value: prMatch[2].trim() });
      return { handled: true, domain: 'fitness', mode: 'mutation', reply: `🏆 Logged PR: **${pr.exercise} — ${pr.value}**.` };
    }

    // --- ROUTINES (19) ---
    if (/^(?:mark\s+)?(?:all\s+)?(?:\d+\s+)?morning\s+(?:routine|protocol)(?:\s+steps?)?(?:\s+as)?\s+(?:done|completed?)(?:\s+for\s+today)?$/i.test(lower) && db.routines) {
      const steps = (db.routines.get().morning || []);
      steps.forEach(s => db.routines.markDone('morning', s.task));
      return { handled: true, domain: 'routines', mode: 'mutation', reply: `🌅 Marked all ${steps.length} morning routine steps as completed.` };
    }
    const routineDone = raw.match(/^(?:mark\s+)?(morning|night)\s+(?:routine\s+)?(?:step\s+)?(?:done|complete)\s*:?\s+(.+)$/i) ||
      raw.match(/^(?:done|complete)\s+(morning|night)\s+(.+)$/i);
    if (routineDone && db.routines) {
      const type = routineDone[1].toLowerCase();
      const step = routineDone[2].trim();
      const updated = db.routines.markDone(type, step);
      return {
        handled: true,
        domain: 'routines',
        mode: 'mutation',
        reply: updated ? `🌅 Marked **${updated.task}** (${type}) as done.` : `No ${type} routine step matching "${step}" found.`
      };
    }
    const routineAdd = raw.match(/^add\s+(morning|night)\s+(?:routine\s+)?(?:step|habit)\s*:?\s+(.+)$/i);
    if (routineAdd && db.routines) {
      const type = routineAdd[1].toLowerCase();
      const task = routineAdd[2].trim();
      db.routines.addStep(type, { task });
      return { handled: true, domain: 'routines', mode: 'mutation', reply: `🌅 Added **${task}** to ${type} routine.` };
    }
    if (/^reset\s+routines?$/i.test(lower) && db.routines) {
      db.routines.resetDay();
      return { handled: true, domain: 'routines', mode: 'mutation', reply: '🔄 Reset morning and night routines for a fresh day.' };
    }

    // --- SHOPPING (11) ---
    const wishAdd = raw.match(/^(?:add\s+to\s+wishlist|wishlist)\s*:?\s+(.+)$/i);
    if (wishAdd && db.shopping) {
      const txt = wishAdd[1].trim();
      const price = extractAmount(txt);
      const item = txt.replace(/(?:₹|rs\.?|inr)?\s*\d+(?:[.,]\d+)?\s*k?/ig, '').trim() || txt;
      db.shopping.addWishlist({ item, price: price || undefined, priority: 'medium' });
      return { handled: true, domain: 'shopping', mode: 'mutation', reply: `🛍️ Added **${item}**${price ? ` (₹${price})` : ''} to Wishlist.` };
    }
    const buyAdd = raw.match(/^(?:buy|add\s+grocery|add\s+groceries|add\s+to\s+(?:shopping|d-?mart)(?:\s+list)?)\s*:?\s+(.+)$/i);
    if (buyAdd && db.shopping) {
      const item = buyAdd[1].trim();
      db.shopping.addDmartItem({ item, category: 'Groceries', qty: '1 unit', urgency: 'high' });
      return { handled: true, domain: 'shopping', mode: 'mutation', reply: `🛒 Added **${item}** to Shopping / D-Mart list.` };
    }
    if (/^clear\s+checked\s+(?:shopping|d-?mart|groceries)$/i.test(lower) && db.shopping) {
      db.shopping.clearCheckedDmart();
      return { handled: true, domain: 'shopping', mode: 'mutation', reply: '🧹 Cleared checked items from Shopping list.' };
    }

    // --- RELATIONSHIPS (12) ---
    const relAdd = raw.match(/^(?:add|new)\s+(?:contact|person|relationship)\s*:?\s+(.+)$/i);
    if (relAdd && db.relationships) {
      const res = db.relationships.add({ name: relAdd[1].trim(), category: 'Friend', emoji: '👤' });
      return { handled: true, domain: 'relationships', mode: 'mutation', reply: `👥 Added contact **${res.name}** locally.` };
    }
    const relCall = raw.match(/^(?:called|talked\s+to|messaged|mark\s+contacted|log\s+(?:completed\s+)?(?:\d+-minute\s+)?(?:phone\s+)?call\s+with)\s+(.+?)(?:\s+under\s+relationships)?$/i);
    if (relCall && db.relationships) {
      const nameQ = relCall[1].trim();
      const hit = db.relationships.list().find(r => (r.name || '').toLowerCase().includes(nameQ.toLowerCase()));
      if (hit) {
        db.relationships.markContacted(hit.id);
        return { handled: true, domain: 'relationships', mode: 'mutation', reply: `📞 Logged touchpoint with **${hit.name}** (Last contact: Today).` };
      }
      const created = db.relationships.add({ name: nameQ, category: 'Family', lastContact: 'Today', emoji: '📞' });
      return { handled: true, domain: 'relationships', mode: 'mutation', reply: `📞 Added **${created.name}** and marked contacted Today.` };
    }

    // --- HOME CARE (13) ---
    if (/^mark\s+(.+?)\s+(?:chore|chores|cleaning)\s+(?:as\s+)?(?:done|completed?)$/i.test(lower) && db.homeModule) {
      const m = raw.match(/^mark\s+(.+?)\s+(?:chore|chores|cleaning)\s+(?:as\s+)?(?:done|completed?)$/i);
      const taskName = (m && m[1]) ? m[1].trim() : 'Cleaning';
      db.homeModule.markChoreDone(taskName);
      return { handled: true, domain: 'home-module', mode: 'mutation', reply: `🏡 Marked home chore **${taskName}** completed today.` };
    }
    const choreAdd = raw.match(/^(?:add|new)\s+chore\s*:?\s+(.+)$/i);
    if (choreAdd && db.homeModule) {
      const task = choreAdd[1].trim();
      if (typeof db.homeModule.addChore === 'function') db.homeModule.addChore({ task, room: 'Home', frequency: 'Weekly', status: 'pending' });
      else db.homeModule.updateChore(task, { room: 'Home', frequency: 'Weekly', status: 'pending' });
      return { handled: true, domain: 'home-module', mode: 'mutation', reply: `🏡 Added chore **${task}** locally.` };
    }

    // --- KNOWLEDGE BASE (18) ---
    const noteAdd = raw.match(/^(?:save|add|create|new|capture)\s+(?:knowledge\s+)?note\s*:?\s+(.+)$/i) ||
      raw.match(/^create\s+a\s+new\s+knowledge\s+note\s+on\s+(.+)$/i);
    if (noteAdd && db.knowledge) {
      const body = noteAdd[1].trim();
      const colonIdx = body.indexOf(':');
      const title = colonIdx > 0 ? body.slice(0, colonIdx).trim() : body.slice(0, 80);
      const preview = colonIdx > 0 ? body.slice(colonIdx + 1).trim() : 'Captured locally in Knowledge Base.';
      const note = db.knowledge.add({ title, preview, content: preview, tags: ['quick'] });
      return { handled: true, domain: 'knowledge', mode: 'mutation', reply: `💡 Saved note **${note.title}** locally.` };
    }

    // --- DIGITAL LIFE (20) ---
    const subAdd = raw.match(/^(?:add|new)\s+sub(?:scription)?\s*:?\s+(.+)$/i);
    if (subAdd && db.digitalLife) {
      const txt = subAdd[1].trim();
      const amount = extractAmount(txt) || 499;
      const name = txt.replace(/(?:₹|rs\.?|inr)?\s*\d+(?:[.,]\d+)?\s*k?/ig, '').trim() || txt;
      db.digitalLife.addSubscription({ name, amount, period: 'Monthly', status: 'active' });
      return { handled: true, domain: 'digital-life', mode: 'mutation', reply: `💻 Added subscription **${name}** (₹${amount}/mo).` };
    }
    const subDel = raw.match(/^(?:cancel|delete|remove)\s+sub(?:scription)?\s*:?\s+(.+)$/i);
    if (subDel && db.digitalLife) {
      db.digitalLife.deleteSubscription(subDel[1].trim());
      return { handled: true, domain: 'digital-life', mode: 'mutation', reply: `💻 Removed subscription matching **${subDel[1].trim()}**.` };
    }

    // --- DOCUMENTS (17) ---
    const docAdd = raw.match(/^(?:add|upload|register|save)\s+doc(?:ument)?\s*:?\s+(.+)$/i);
    if (docAdd && db.documents) {
      const name = docAdd[1].trim();
      const d = db.documents.add({ name, title: name, category: 'Personal', expires: '2028-01-01' });
      return { handled: true, domain: 'documents', mode: 'mutation', reply: `📁 Registered document **${d.name || d.title}** in Vault.` };
    }

    // --- ENTERTAINMENT (16) ---
    const entAdd = raw.match(/^(?:add|log)\s+(book|movie|show|series|game|anime)\s*:?\s+(.+)$/i);
    if (entAdd && db.entertainment) {
      const type = entAdd[1].toLowerCase();
      const title = entAdd[2].trim();
      const item = db.entertainment.add({ title, type, progress: 0 });
      return { handled: true, domain: 'entertainment', mode: 'mutation', reply: `🎭 Added ${type} **${item.title}** to Entertainment.` };
    }
    const readPages = raw.match(/^log\s+reading\s+(\d+)\s+pages(?:\s+(?:in|of)\s+(.+))?$/i);
    if (readPages && db.entertainment) {
      const pages = parseInt(readPages[1], 10);
      const bookName = (readPages[2] || 'Current Book').trim();
      const list = db.entertainment.list('book');
      const hit = list.find(b => (b.title || '').toLowerCase().includes(bookName.toLowerCase()));
      if (hit) {
        const nextPct = Math.min(100, (hit.progress || 0) + Math.max(5, Math.round(pages / 5)));
        db.entertainment.update(hit.id, { progress: nextPct, pagesRead: (hit.pagesRead || 0) + pages });
        return { handled: true, domain: 'entertainment', mode: 'mutation', reply: `📖 Logged **${pages} pages** in **${hit.title}** (${nextPct}%).` };
      }
      db.entertainment.add({ title: bookName, type: 'book', progress: 15, pagesRead: pages });
      return { handled: true, domain: 'entertainment', mode: 'mutation', reply: `📖 Added **${bookName}** and logged **${pages} pages**.` };
    }

    // --- TRAVEL (15) ---
    const tripAdd = raw.match(/^(?:add|create|new)\s+trip\s*:?\s+(.+)$/i);
    if (tripAdd && db.travel) {
      const t = db.travel.addTrip({ name: tripAdd[1].trim(), dates: 'Upcoming' });
      return { handled: true, domain: 'travel', mode: 'mutation', reply: `✈️ Added trip **${t.name}** locally.` };
    }
    const packAdd = raw.match(/^(?:pack|add\s+packing(?:\s+item)?)\s*:?\s+(.+)$/i);
    if (packAdd && db.travel) {
      const item = packAdd[1].trim();
      if (typeof db.travel.togglePacking === 'function') db.travel.togglePacking('', item);
      else {
        const trips = db.travel.list();
        const t = trips[0] || db.travel.addTrip({ name: 'Upcoming Trip', dates: 'Upcoming' });
        const list = Array.isArray(t.packing) ? t.packing.slice() : [];
        list.push({ item, done: false });
        db.travel.update(t.id, { packing: list });
      }
      return { handled: true, domain: 'travel', mode: 'mutation', reply: `🎒 Updated Travel packing checklist with **${item}**.` };
    }

    // --- STUDY (06) ---
    const subjAdd = raw.match(/^(?:add|create|new)\s+subject\s*:?\s+(.+)$/i);
    if (subjAdd && db.study) {
      const s = db.study.addSubject({ name: subjAdd[1].trim(), code: 'CSE', progress: 0 });
      return { handled: true, domain: 'study', mode: 'mutation', reply: `📚 Added subject **${s.name}** locally.` };
    }
    const studyLog = raw.match(/^(?:log|record)\s+(?:completed\s+)?(\d+)\s*(?:m|min|mins|minute|minutes)\s+(?:deep\s+focus\s+)?(?:study|revision|focus|practice)(?:\s+(?:block|session))?(?:\s+(?:on|for))?\s*(.+)$/i);
    if (studyLog && db.study) {
      const dur = parseInt(studyLog[1], 10);
      const subj = studyLog[2].trim();
      if (typeof db.study.logSession === 'function') {
        db.study.logSession({ subject: subj, duration: dur, topic: subj });
      }
      return { handled: true, domain: 'study', mode: 'mutation', reply: `📚 Logged **${dur}m** study session on **${subj}**.` };
    }

    // --- GOALS (05) ---
    const goalAdd = raw.match(/^(?:add|create|new|set)\s+(?:a\s+)?goal\s*:?\s+(.+)$/i);
    if (goalAdd && db.goals) {
      const g = db.goals.add({ title: goalAdd[1].trim(), category: 'Personal', target: '2026-12-31', progress: 0 });
      emitTool(onToolCall, 'manage_goals', { action: 'add', title: g.title }, { ok: true, result: g });
      return { handled: true, domain: 'goals', mode: 'mutation', reply: `🎯 Added goal: **${g.title}**.` };
    }
    const goalProg = raw.match(/^goal\s+progress\s+(\d{1,3})%?(?:\s+(?:for|on)\s+(.+))?$/i);
    if (goalProg && db.goals) {
      const pct = Math.max(0, Math.min(100, parseInt(goalProg[1], 10)));
      const q = (goalProg[2] || '').trim().toLowerCase();
      const goals = db.goals.list();
      const target = q ? goals.find(g => (g.title || '').toLowerCase().includes(q)) : goals[0];
      if (!target) return { handled: true, domain: 'goals', mode: 'mutation', reply: 'No matching goal found.' };
      db.goals.updateProgress(target.id, pct);
      return { handled: true, domain: 'goals', mode: 'mutation', reply: `🎯 Updated **${target.title}** progress to **${pct}%**.` };
    }

    // --- CALENDAR (03) ---
    const calAdd = raw.match(/^(?:add\s+(?:calendar\s+)?event|schedule\s+event)\s*:?\s+(.+)$/i);
    if (calAdd && db.calendar) {
      const txt = calAdd[1].trim();
      const time = extractTime(txt) || '12:00';
      const date = extractDate(txt) || todayIso();
      const title = txt.replace(/\bat\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?\b/ig, '').replace(/\b(today|tomorrow|\d{4}-\d{2}-\d{2})\b/ig, '').trim() || txt;
      const ev = db.calendar.add({ title, date, time, type: 'personal' });
      emitTool(onToolCall, 'manage_calendar', { action: 'add', title, date, time }, { ok: true, result: ev });
      return { handled: true, domain: 'calendar', mode: 'mutation', reply: `📅 Scheduled event: **${ev.title}** on **${date} at ${time}**.` };
    }

    // --- TASKS (04) ---
    const taskDone = raw.match(/^(?:done|complete|finish|mark\s+(?:task\s+)?done|check\s+off)\s+(?:task\s+)?(.+)$/i);
    if (taskDone && db.tasks) {
      const q = taskDone[1].trim();
      const hit = db.tasks.list().find(t => String(t.id) === q || (t.title || '').toLowerCase().includes(q.toLowerCase()));
      if (!hit) return { handled: true, domain: 'tasks', mode: 'mutation', reply: `No task matching "${q}" found.` };
      db.tasks.markDone(hit.id);
      emitTool(onToolCall, 'manage_tasks', { action: 'mark_done', id: hit.id }, { ok: true, result: hit });
      return { handled: true, domain: 'tasks', mode: 'mutation', reply: `✅ Marked task done: **${hit.title}**.` };
    }
    const taskDel = raw.match(/^(?:delete|remove)\s+task\s+(.+)$/i);
    if (taskDel && db.tasks) {
      const q = taskDel[1].trim();
      const hit = db.tasks.list().find(t => String(t.id) === q || (t.title || '').toLowerCase().includes(q.toLowerCase()));
      if (!hit) return { handled: true, domain: 'tasks', mode: 'mutation', reply: `No task matching "${q}" found.` };
      db.tasks.delete(hit.id);
      return { handled: true, domain: 'tasks', mode: 'mutation', reply: `🗑️ Deleted task: **${hit.title}**.` };
    }
    const taskAdd = raw.match(/^(?:add\s+(?:a\s+)?task|create\s+(?:a\s+)?task|new\s+task|todo|remind\s+me\s+to)\s*:?\s+(.+)$/i);
    if (taskAdd && db.tasks) {
      const txt = taskAdd[1].trim();
      const deadline = extractDate(txt);
      const priority = /\b(urgent|high)\b/i.test(txt) ? 'high' : (/\blow\b/i.test(txt) ? 'low' : 'medium');
      const res = db.tasks.add({ title: txt, project: 'General', priority, ...(deadline ? { deadline } : {}) });
      emitTool(onToolCall, 'manage_tasks', { action: 'add', title: txt, priority, deadline }, { ok: true, result: res });
      return { handled: true, domain: 'tasks', mode: 'mutation', reply: `✅ Added task: **${res.title}**${deadline ? ' (due ' + deadline + ')' : ''}.` };
    }

    // --- USER / ANALYTICS (01 / 21) ---
    const lifeScoreMatch = raw.match(/^(?:set|update)\s+life\s*score\s*(?:to|:|=)?\s*(\d{1,3})$/i);
    if (lifeScoreMatch && db.user) {
      const sc = Math.max(0, Math.min(100, parseInt(lifeScoreMatch[1], 10)));
      db.user.update({ lifeScore: sc });
      return { handled: true, domain: 'analytics', mode: 'mutation', reply: `📊 Updated LifeScore to **${sc}/100**.` };
    }
    if (/^re-?calculate\s+(?:my\s+)?(?:overall\s+)?life\s*score/i.test(lower)) {
      const allT = db.tasks ? db.tasks.list() : [];
      const doneT = allT.filter(t => t.status === 'done').length;
      const w = (db.nutrition && db.nutrition.get().today?.water) || 0;
      const calc = Math.min(100, Math.max(50, Math.round(70 + (allT.length ? (doneT / allT.length) * 15 : 5) + Math.min(10, w * 3))));
      if (db.user) db.user.update({ lifeScore: calc });
      return { handled: true, domain: 'analytics', mode: 'mutation', reply: `📊 Recalculated LifeScore locally: **${calc}/100** (${doneT}/${allT.length} tasks done, ${w}L hydration).` };
    }
    const mottoMatch = raw.match(/^(?:set|update)\s+motto\s*:?\s+(.+)$/i);
    if (mottoMatch && db.user) {
      db.user.update({ motto: mottoMatch[1].trim() });
      return { handled: true, domain: 'home', mode: 'mutation', reply: `🏠 Updated motto to **"${mottoMatch[1].trim()}"**.` };
    }
    const recAnalytic = raw.match(/^(?:record|log)\s+(?:analytics|metric)\s+([a-z0-9_-]+)\s+(-?\d+(?:\.\d+)?)$/i);
    if (recAnalytic && db.analytics) {
      db.analytics.record(recAnalytic[1], parseFloat(recAnalytic[2]));
      return { handled: true, domain: 'analytics', mode: 'mutation', reply: `📊 Recorded metric **${recAnalytic[1]} = ${recAnalytic[2]}**.` };
    }

    // 8. EXPLICIT DATA OUT (All 24 Domains)
    if (/^(?:summary|daily summary|status|today summary|aaj ka summary|tldr)$/i.test(lower)) {
      const text = db.buildAISummary ? db.buildAISummary() : readDomainData('home');
      emitTool(onToolCall, 'get_domain_data', { domain: 'all' }, { ok: true, result: text });
      return { handled: true, domain: 'home', mode: 'read', reply: text };
    }

    const searchNotes = raw.match(/^(?:search|find)\s+(?:notes|knowledge)\s+(?:for\s+)?(.+)$/i);
    if (searchNotes) {
      const text = readDomainData('knowledge', { query: searchNotes[1].trim() });
      return { handled: true, domain: 'knowledge', mode: 'read', reply: text };
    }

    const readMatch = raw.match(/^(?:show|list|get|read|view|display|check|tell\s+me|what(?:'s|\s+is|\s+are)|how\s+(?:much|many)|my)\s+(?:the\s+|my\s+|all\s+)?(.+?)(?:\?)?$/i);
    if (readMatch) {
      const phrase = readMatch[1].trim();
      const filter = /\bpending\b/i.test(phrase) ? 'pending' : (/\bdone\b|\bcompleted\b/i.test(phrase) ? 'done' : undefined);
      const targetId = resolveDomainId(phrase) || (/\b(status|data|items|entries|records|list|overview)\b/i.test(phrase) ? activeDomain : null);
      if (targetId && ALL_24_DOMAINS.includes(targetId)) {
        const text = readDomainData(targetId, { filter });
        emitTool(onToolCall, 'get_domain_data', { domain: targetId }, { ok: true, result: text });
        return { handled: true, domain: targetId, mode: 'read', reply: text };
      }
    }

    // Bare single-word or 2-word domain queries like "tasks?", "balance?", "bike stats", "connect status"
    if (raw.length <= 36) {
      const cleanQ = raw.replace(/[?!.]+$/, '').replace(/\b(status|summary|list|stats|info|data)\b/ig, '').trim();
      if (cleanQ && /^(?:.*?\?$|.*\b(?:status|summary|list|stats|info|data)\b)/i.test(raw)) {
        const targetId = resolveDomainId(cleanQ);
        if (targetId && ALL_24_DOMAINS.includes(targetId)) {
          const text = readDomainData(targetId);
          emitTool(onToolCall, 'get_domain_data', { domain: targetId }, { ok: true, result: text });
          return { handled: true, domain: targetId, mode: 'read', reply: text };
        }
      }
    }

    // 9. ACTIVE-DOMAIN SCOPED FALLBACK (used when typing inside a specific domain page's input bar)
    if (activeDomain && ALL_24_DOMAINS.includes(activeDomain)) {
      return handleDomainScopedFallback(activeDomain, raw, db, onToolCall);
    }

    return { handled: false, reason: 'unmatched' };
  }

  function handleDomainScopedFallback(domainId, raw, db, onToolCall) {
    switch (domainId) {
      case 'tasks': {
        const res = db.tasks.add({ title: raw.slice(0, 120), project: 'LifeOS', priority: 'medium' });
        emitTool(onToolCall, 'manage_tasks', { action: 'add', title: res.title }, { ok: true, result: res });
        return { handled: true, domain: 'tasks', mode: 'mutation', reply: `✅ Added task: **${res.title}**` };
      }
      case 'goals': {
        const res = db.goals.add({ title: raw.slice(0, 120), category: 'Personal', target: '2026-12-31', progress: 0 });
        return { handled: true, domain: 'goals', mode: 'mutation', reply: `🎯 Added goal: **${res.title}**` };
      }
      case 'calendar': {
        const time = extractTime(raw) || '12:00';
        const date = extractDate(raw) || todayIso();
        const ev = db.calendar.add({ title: raw.slice(0, 100), date, time, type: 'personal' });
        return { handled: true, domain: 'calendar', mode: 'mutation', reply: `📅 Scheduled **${ev.title}** (${date} ${time}).` };
      }
      case 'study': {
        const dur = extractDurationMinutes(raw);
        if (dur && typeof db.study.logSession === 'function') {
          db.study.logSession({ subject: raw, duration: dur, topic: raw });
          return { handled: true, domain: 'study', mode: 'mutation', reply: `📚 Logged **${dur}m** study session.` };
        }
        const s = db.study.addSubject({ name: raw.slice(0, 100), code: 'STUDY', progress: 0 });
        return { handled: true, domain: 'study', mode: 'mutation', reply: `📚 Added subject **${s.name}**.` };
      }
      case 'fitness': {
        const dur = extractDurationMinutes(raw) || 45;
        const w = db.fitness.logWorkout({ name: raw.slice(0, 80), duration: dur, calories: 420 });
        return { handled: true, domain: 'fitness', mode: 'mutation', reply: `🏋️ Logged workout **${w.name}** (${dur}m).` };
      }
      case 'nutrition': {
        const calM = raw.match(/(\d+)\s*(?:kcal|cal)/i);
        const proM = raw.match(/(\d+)\s*g/i);
        const m = db.nutrition.logMeal({
          name: raw.slice(0, 80),
          calories: calM ? parseInt(calM[1], 10) : 350,
          protein: proM ? parseInt(proM[1], 10) : 20,
          time: timeNowHHMM()
        });
        return { handled: true, domain: 'nutrition', mode: 'mutation', reply: `🥗 Logged meal **${m.name}** (${m.calories} kcal).` };
      }
      case 'finance': {
        const amt = extractAmount(raw);
        if (amt !== null) {
          const isIncome = /\b(income|salary|received|refund|bonus|earned)\b/i.test(raw) || raw.trim().startsWith('+');
          const signed = isIncome ? Math.abs(amt) : -Math.abs(amt);
          const name = raw.replace(/(?:₹|rs\.?|inr)?\s*[+-]?\d+(?:[.,]\d+)?\s*k?/ig, '').trim() || (isIncome ? 'Income' : 'Expense');
          db.finance.addTransaction({ name, amount: signed, category: isIncome ? 'Income' : 'General' });
          return { handled: true, domain: 'finance', mode: 'mutation', reply: `💳 Added **${name}** (${signed >= 0 ? '+' : '-'}₹${Math.abs(signed).toLocaleString()}).` };
        }
        return { handled: true, domain: 'finance', mode: 'read', reply: readDomainData('finance') };
      }
      case 'wellbeing': {
        const numM = raw.match(/\b([1-5])\b/);
        if (numM) {
          const score = parseInt(numM[1], 10);
          db.wellbeing.setMood(score);
          return { handled: true, domain: 'wellbeing', mode: 'mutation', reply: `🧘 Logged mood **${score}/5**.` };
        }
        db.wellbeing.logBreak({ type: raw.slice(0, 80), duration: extractDurationMinutes(raw) || 10, time: timeNowHHMM() });
        return { handled: true, domain: 'wellbeing', mode: 'mutation', reply: `🧘 Logged wellbeing entry: **${raw.slice(0, 80)}**.` };
      }
      case 'shopping': {
        db.shopping.addDmartItem({ item: raw.slice(0, 80), category: 'Groceries', qty: '1 unit' });
        return { handled: true, domain: 'shopping', mode: 'mutation', reply: `🛒 Added **${raw.slice(0, 80)}** to shopping list.` };
      }
      case 'relationships': {
        const hit = db.relationships.list().find(r => (r.name || '').toLowerCase() === raw.toLowerCase());
        if (hit) {
          db.relationships.markContacted(hit.id);
          return { handled: true, domain: 'relationships', mode: 'mutation', reply: `📞 Marked **${hit.name}** contacted today.` };
        }
        const res = db.relationships.add({ name: raw.slice(0, 60), category: 'Friend', emoji: '👤' });
        return { handled: true, domain: 'relationships', mode: 'mutation', reply: `👥 Added contact **${res.name}**.` };
      }
      case 'home-module': {
        if (typeof db.homeModule.addChore === 'function') db.homeModule.addChore({ task: raw.slice(0, 80), room: 'Home', frequency: 'Weekly', status: 'pending' });
        else db.homeModule.updateChore(raw.slice(0, 80), { status: 'pending' });
        return { handled: true, domain: 'home-module', mode: 'mutation', reply: `🏡 Added home chore **${raw.slice(0, 80)}**.` };
      }
      case 'vehicle': {
        const num = extractAmount(raw);
        if (num && num >= 500) {
          db.vehicle.update({ odometer: Math.round(num) });
          return { handled: true, domain: 'vehicle', mode: 'mutation', reply: `🏍️ Updated odometer to **${Math.round(num)} km**.` };
        }
        return { handled: true, domain: 'vehicle', mode: 'read', reply: readDomainData('vehicle') };
      }
      case 'travel': {
        const t = db.travel.list()[0];
        if (!t) {
          const trip = db.travel.addTrip({ name: raw.slice(0, 80), dates: 'Upcoming' });
          return { handled: true, domain: 'travel', mode: 'mutation', reply: `✈️ Created trip **${trip.name}**.` };
        }
        if (typeof db.travel.togglePacking === 'function') db.travel.togglePacking(t.name, raw.slice(0, 80));
        return { handled: true, domain: 'travel', mode: 'mutation', reply: `🎒 Added packing item **${raw.slice(0, 80)}** to **${t.name}**.` };
      }
      case 'entertainment': {
        const item = db.entertainment.add({ title: raw.slice(0, 80), type: 'book', progress: 0 });
        return { handled: true, domain: 'entertainment', mode: 'mutation', reply: `🎭 Added **${item.title}** to Entertainment.` };
      }
      case 'documents': {
        const d = db.documents.add({ name: raw.slice(0, 80), title: raw.slice(0, 80), category: 'General', expires: '2028-01-01' });
        return { handled: true, domain: 'documents', mode: 'mutation', reply: `📁 Added **${d.name}** to Document Vault.` };
      }
      case 'knowledge': {
        const colonIdx = raw.indexOf(':');
        const title = colonIdx > 0 ? raw.slice(0, colonIdx).trim() : raw.slice(0, 80);
        const preview = colonIdx > 0 ? raw.slice(colonIdx + 1).trim() : 'Captured locally in Knowledge Base.';
        const n = db.knowledge.add({ title, preview, content: preview, tags: ['quick'] });
        return { handled: true, domain: 'knowledge', mode: 'mutation', reply: `💡 Saved note **${n.title}**.` };
      }
      case 'routines': {
        const existing = db.routines.markDone('morning', raw) || db.routines.markDone('night', raw);
        if (existing) {
          return { handled: true, domain: 'routines', mode: 'mutation', reply: `🌅 Checked off routine step **${existing.task}**.` };
        }
        db.routines.addStep('morning', { task: raw.slice(0, 80) });
        return { handled: true, domain: 'routines', mode: 'mutation', reply: `🌅 Added morning routine step **${raw.slice(0, 80)}**.` };
      }
      case 'digital-life': {
        const amount = extractAmount(raw) || 299;
        const name = raw.replace(/(?:₹|rs\.?|inr)?\s*\d+(?:[.,]\d+)?\s*k?/ig, '').trim() || raw.slice(0, 60);
        db.digitalLife.addSubscription({ name, amount, period: 'Monthly', status: 'active' });
        return { handled: true, domain: 'digital-life', mode: 'mutation', reply: `💻 Added subscription **${name}** (₹${amount}/mo).` };
      }
      case 'home': {
        const res = db.tasks.add({ title: raw.slice(0, 120), project: 'Priority', priority: 'high' });
        return { handled: true, domain: 'home', mode: 'mutation', reply: `⚡ Added high-priority item **${res.title}**.` };
      }
      case 'tadashi': {
        if (globalScope.Memory && typeof globalScope.Memory.add === 'function') {
          globalScope.Memory.add('fact', raw, 'user_local');
        }
        return { handled: true, domain: 'tadashi', mode: 'mutation', reply: `🧠 Saved to TADASHI Memory: **${raw}**` };
      }
      case 'connect': {
        if (globalScope.SyncEngine && typeof globalScope.SyncEngine.pushConnectTranscript === 'function') {
          globalScope.SyncEngine.pushConnectTranscript(raw, { isFinal: true });
          return { handled: true, domain: 'connect', mode: 'mutation', reply: `🔗 Sent note to Connect bridge: "${raw}"` };
        }
        return { handled: true, domain: 'connect', mode: 'read', reply: readDomainData('connect') };
      }
      case 'analytics':
      case 'settings':
      case 'updates':
        return { handled: true, domain: domainId, mode: 'read', reply: readDomainData(domainId) };
      default:
        return { handled: false };
    }
  }

  const LocalCommandEngine = {
    ALL_24_DOMAINS,
    resolveDomainId,
    isGenerativeOrComplex,
    readDomainData,
    exportData,
    tryHandle
  };

  globalScope.LocalCommandEngine = LocalCommandEngine;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LocalCommandEngine;
  }
})(typeof window !== 'undefined' ? window : globalThis);
