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
    'today': 'home',
    'my day': 'home',
    'day': 'home',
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

  const _IST_WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const _IST_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const _IST_MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function _istParts(date = new Date()) {
    const dt = (date instanceof Date && !isNaN(date)) ? date : new Date();
    try {
      if (globalScope.Utils && typeof globalScope.Utils.istParts === 'function') {
        return globalScope.Utils.istParts(dt);
      }
      const fmt = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        weekday: 'long',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      });
      const map = {};
      for (const p of fmt.formatToParts(dt)) {
        if (p.type !== 'literal') map[p.type] = p.value;
      }
      const year = Number(map.year);
      const month = Number(map.month);
      const day = Number(map.day);
      const weekday = map.weekday || _IST_WEEKDAYS[new Date(Date.UTC(year, month - 1, day, 12, 0, 0)).getUTCDay()];
      const hh = map.hour === '24' ? '00' : (map.hour || '00');
      return {
        year, month, day,
        iso: `${map.year}-${map.month}-${map.day}`,
        weekday,
        weekdayIndex: _IST_WEEKDAYS.indexOf(weekday),
        time: `${hh}:${map.minute || '00'}`
      };
    } catch (_) {
      const utc = new Date(dt.getTime() + 330 * 60000);
      const y = utc.getUTCFullYear();
      const m = utc.getUTCMonth() + 1;
      const d = utc.getUTCDate();
      const dow = utc.getUTCDay();
      return {
        year: y, month: m, day: d,
        iso: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        weekday: _IST_WEEKDAYS[dow],
        weekdayIndex: dow,
        time: `${String(utc.getUTCHours()).padStart(2, '0')}:${String(utc.getUTCMinutes()).padStart(2, '0')}`
      };
    }
  }

  function dateMetaForIso(iso) {
    const m = String(iso || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    const utcNoon = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
    if (isNaN(utcNoon) || utcNoon.getUTCFullYear() !== year || utcNoon.getUTCMonth() !== (month - 1) || utcNoon.getUTCDate() !== day) {
      return null;
    }
    const weekdayIndex = utcNoon.getUTCDay();
    const weekday = _IST_WEEKDAYS[weekdayIndex];
    const monthShort = _IST_MONTHS_SHORT[month - 1];
    return {
      iso: `${m[1]}-${m[2]}-${m[3]}`,
      year, month, day, weekday, weekdayIndex,
      shortLabel: `${weekday}, ${monthShort} ${day}`,
      fullLabel: `${weekday}, ${monthShort} ${day}, ${year}`
    };
  }

  function addDaysIso(iso, deltaDays = 0) {
    const base = dateMetaForIso(iso || todayIso());
    if (!base) return null;
    const utcNoon = new Date(Date.UTC(base.year, base.month - 1, base.day + Number(deltaDays || 0), 12, 0, 0));
    const y = utcNoon.getUTCFullYear();
    const mo = String(utcNoon.getUTCMonth() + 1).padStart(2, '0');
    const da = String(utcNoon.getUTCDate()).padStart(2, '0');
    return dateMetaForIso(`${y}-${mo}-${da}`);
  }

  function todayIso() {
    return _istParts().iso;
  }

  function tomorrowIso() {
    const m = addDaysIso(todayIso(), 1);
    return m ? m.iso : todayIso();
  }

  function timeNowHHMM() {
    return _istParts().time;
  }

  function parseCalendarDateQuery(str) {
    const txt = String(str || '').trim();
    if (!txt) return null;
    const lower = txt.toLowerCase();
    const monthMap = {
      jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3,
      apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7,
      aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10,
      nov: 11, november: 11, dec: 12, december: 12
    };
    const wdM = lower.match(/\b(sunday|sun|monday|mon|tuesday|tue|tues|wednesday|wed|thursday|thu|thur|thurs|friday|fri|saturday|sat)\b/i);
    const wdNormMap = {
      sun: 'Sunday', sunday: 'Sunday', mon: 'Monday', monday: 'Monday',
      tue: 'Tuesday', tues: 'Tuesday', tuesday: 'Tuesday', wed: 'Wednesday', wednesday: 'Wednesday',
      thu: 'Thursday', thur: 'Thursday', thurs: 'Thursday', thursday: 'Thursday',
      fri: 'Friday', friday: 'Friday', sat: 'Saturday', saturday: 'Saturday'
    };
    const statedWeekday = wdM ? wdNormMap[wdM[1].toLowerCase()] : null;

    let iso = null;
    let relativeKind = null;
    let matchedSpan = null;
    const isoM = lower.match(/\b(\d{4}-\d{2}-\d{2})\b/);
    if (isoM) {
      iso = isoM[1];
      matchedSpan = isoM[0];
    } else {
      const mFirst = lower.match(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?\b/i);
      const dFirst = lower.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?(?:,?\s+(\d{4}))?\b/i);
      if (mFirst) {
        const mo = monthMap[mFirst[1].toLowerCase()];
        const dy = Number(mFirst[2]);
        const yr = mFirst[3] ? Number(mFirst[3]) : _istParts().year;
        iso = `${yr}-${String(mo).padStart(2, '0')}-${String(dy).padStart(2, '0')}`;
        matchedSpan = mFirst[0];
      } else if (dFirst) {
        const dy = Number(dFirst[1]);
        const mo = monthMap[dFirst[2].toLowerCase()];
        const yr = dFirst[3] ? Number(dFirst[3]) : _istParts().year;
        iso = `${yr}-${String(mo).padStart(2, '0')}-${String(dy).padStart(2, '0')}`;
        matchedSpan = dFirst[0];
      } else if (/\b(today|aaj)\b/.test(lower)) {
        iso = todayIso();
        relativeKind = 'today';
        matchedSpan = lower.match(/\b(today|aaj)\b/)[0];
      } else if (/\b(tomorrow|kal)\b/.test(lower)) {
        iso = tomorrowIso();
        relativeKind = 'tomorrow';
        matchedSpan = lower.match(/\b(tomorrow|kal)\b/)[0];
      } else if (/\b(yesterday)\b/.test(lower)) {
        const yMeta = addDaysIso(todayIso(), -1);
        iso = yMeta ? yMeta.iso : null;
        relativeKind = 'yesterday';
        matchedSpan = 'yesterday';
      }
    }
    if (!iso) return null;
    const meta = dateMetaForIso(iso);
    if (!meta) return { invalidDate: true, rawIso: iso };
    const weekdayConflict = Boolean(statedWeekday && statedWeekday !== meta.weekday);
    return { iso, meta, statedWeekday, weekdayConflict, relativeKind, matchedSpan };
  }

  function buildDateAgendaResponse(db, parsedDate, mode = 'schedule') {
    const { iso, meta } = parsedDate;
    const state = typeof db.getRawState === 'function'
      ? db.getRawState()
      : (typeof db.getAll === 'function' ? db.getAll() : {});
    const events = db.calendar ? db.calendar.list(iso) : [];
    const allTasks = db.tasks ? db.tasks.list() : [];
    const datedTasks = allTasks.filter(t => t.deadline === iso && t.status !== 'done');
    const undatedPending = allTasks.filter(t => !t.deadline && t.status !== 'done');
    const blocks = (state.scheduleTemplate && Array.isArray(state.scheduleTemplate.weekdayBlocks) && state.scheduleTemplate.weekdayBlocks.length)
      ? state.scheduleTemplate.weekdayBlocks
      : [
          { time: '05:00 - 06:00', title: 'Wake Up & Morning Reset' },
          { time: '06:00 - 08:00', title: 'Gym + Travel' },
          { time: '08:00 - 09:00', title: 'Breakfast Making & Lunch Prep' },
          { time: '09:00 - 11:00', title: 'Free / Buffer Window' },
          { time: '11:00 - 18:00', title: 'College — Medicaps University (BTech CSE)' },
          { time: '18:00 - 19:00', title: 'Evening Buffer / Flexible Planning' }
        ];
    const isWeekday = meta.weekdayIndex >= 1 && meta.weekdayIndex <= 5;
    const isToday = iso === todayIso();
    const lines = [isToday ? `### My Day · ${meta.fullLabel} (Asia/Kolkata · \`${iso}\`)` : `### ${meta.fullLabel} (Asia/Kolkata · \`${iso}\`)`];

    if (mode === 'tasks') {
      if (datedTasks.length) {
        lines.push(`**Tasks Due on ${meta.shortLabel} (${datedTasks.length}):**`);
        datedTasks.forEach(t => lines.push(`- [ ] **${t.title}** (${t.priority || 'medium'}${t.project ? ' · ' + t.project : ''}) *(id: ${t.id})*`));
      } else {
        lines.push(`**${meta.shortLabel}:** No tasks due on ${meta.shortLabel}.`);
      }
      if (undatedPending.length) {
        lines.push(`\n**Open Undated Tasks (${undatedPending.length}):**`);
        undatedPending.slice(0, 10).forEach(t => lines.push(`- [ ] **${t.title}** (${t.priority || 'medium'} · No due date) *(id: ${t.id})*`));
      }
      if (events.length) {
        lines.push(`\n**Scheduled Events (${events.length}):**`);
        events.forEach(e => lines.push(`- **${e.time || '--:--'}** — ${e.title}`));
      }
      return lines.join('\n');
    }

    if (events.length) {
      lines.push(`**Booked Calendar Events (${events.length}):**`);
      events.forEach(e => lines.push(`- **${e.time || '--:--'}** — ${e.title} *(id: ${e.id})*`));
    } else {
      lines.push(`${meta.shortLabel}: No calendar events scheduled.`);
    }

    if (datedTasks.length) {
      lines.push(`\n**Tasks Due on ${meta.shortLabel} (${datedTasks.length}):**`);
      datedTasks.forEach(t => lines.push(`- [ ] **${t.title}** (${t.priority || 'medium'}) *(id: ${t.id})*`));
    }

    lines.push(
      isWeekday
        ? `\n**Here's your usual timetable** *(Mon–Fri routine, not booked events)*:`
        : `\n**Here's your usual timetable** *(weekend — no Medicaps college anchor; weekday reference below, not booked events)*:`
    );
    blocks.forEach(b => lines.push(`- ${b.time}: ${b.title}`));
    return lines.join('\n');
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
      /\b(generate\b|create\s+\d+\s+(?:flashcard|milestone|task|subtask))\b/i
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
    const parsed = parseCalendarDateQuery(str);
    return (parsed && !parsed.invalidDate && !parsed.weekdayConflict) ? parsed.iso : null;
  }

  function hasAmbiguousDate(str) {
    if (!str) return false;
    if (extractDate(str)) return false;
    return /\b(next\s+week|next\s+month|this\s+weekend|sometime|later|soon|one\s+day|eventually|tbd)\b/i.test(String(str));
  }

  function normalizeTitle(str) {
    return String(str || '')
      .replace(/[\u2018\u2019\u201B\u02BC]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/[?!.,;:]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function editDistance(a, b) {
    const s = String(a || '');
    const t = String(b || '');
    const m = s.length, n = t.length;
    if (!m) return n;
    if (!n) return m;
    const dp = Array.from({ length: m + 1 }, (_, i) => new Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = s[i - 1] === t[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
        if (i > 1 && j > 1 && s[i - 1] === t[j - 2] && s[i - 2] === t[j - 1]) {
          dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + cost);
        }
      }
    }
    return dp[m][n];
  }

  function findTaskMatches(db, query, opts = {}) {
    const rawQ = String(query || '').trim();
    const q = normalizeTitle(rawQ);
    if (!q) return [];
    const all = db.tasks ? db.tasks.list() : [];
    const pool = opts.preferPending ? (all.filter(t => t.status !== 'done').length ? all.filter(t => t.status !== 'done') : all) : all;

    // 1. Exact ID match
    const exactId = all.filter(t => String(t.id) === rawQ);
    if (exactId.length === 1) return exactId;

    // 2. Exact normalized title match (prefer pending tasks if archive also has same title)
    const exactPending = all.filter(t => t.status !== 'done' && normalizeTitle(t.title) === q);
    if (exactPending.length > 0) return exactPending;
    const exactAll = all.filter(t => normalizeTitle(t.title) === q);
    if (exactAll.length > 0) return exactAll;

    // 3. Substring match on normalized titles
    const subMatches = pool.filter(t => normalizeTitle(t.title).includes(q));
    if (subMatches.length > 0) return subMatches;

    // 4. Typo-tolerant token & phrase fuzzy matching
    const qTokens = q.split(/\s+/).filter(Boolean);
    const scored = [];
    for (const t of pool) {
      const normT = normalizeTitle(t.title);
      if (!normT) continue;
      const fullDist = editDistance(q, normT);
      const maxFullDist = Math.max(1, Math.min(3, Math.floor(Math.max(q.length, normT.length) * 0.28)));
      let score = Infinity;
      if (fullDist <= maxFullDist) {
        score = fullDist;
      } else {
        const tTokens = normT.split(/\s+/).filter(Boolean);
        let matchedWords = 0;
        let totalWordDist = 0;
        for (const qw of qTokens) {
          let bestW = Infinity;
          for (const tw of tTokens) {
            const d = tw.includes(qw) || qw.includes(tw) ? 0 : editDistance(qw, tw);
            if (d < bestW) bestW = d;
          }
          const allowed = qw.length <= 3 ? 0 : (qw.length <= 6 ? 1 : 2);
          if (bestW <= allowed) {
            matchedWords++;
            totalWordDist += bestW;
          }
        }
        if (qTokens.length > 0 && matchedWords === qTokens.length) {
          score = totalWordDist + 0.25 * Math.abs(tTokens.length - qTokens.length);
        }
      }
      if (score < Infinity) scored.push({ task: t, score });
    }
    if (!scored.length) return [];
    scored.sort((a, b) => a.score - b.score);
    const best = scored[0].score;
    // Return all plausibly close matches within 1 edit of best so caller clarifies on ambiguity
    const close = scored.filter(s => s.score <= best + 1).map(s => s.task);
    return close;
  }

  function stripConversationalPrefix(str) {
    let cur = String(str || '').trim();
    const leadRe = /^(?:hey|hi|hello|yo|ok(?:ay)?|greetings|tadashi|bro|buddy|please|pls|kindly|can\s+you(?:\s+please)?|could\s+you(?:\s+please)?|would\s+you(?:\s+please)?)(?:[\s,!:.-]+|$)/i;
    for (let i = 0; i < 6; i++) {
      const m = cur.match(leadRe);
      if (!m) break;
      const rest = cur.slice(m[0].length).trim();
      if (!rest) return { greetingOnly: true, cleaned: '' };
      cur = rest;
    }
    return { greetingOnly: false, cleaned: cur };
  }

  function cleanTaskTitleInput(rawTxt, matchedSpan = null) {
    let t = String(rawTxt || '').trim();
    t = t.replace(/^(?:called|named|titled)\s+/i, '');
    if (matchedSpan) {
      const esc = matchedSpan.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const trailRe = new RegExp(`(?:\\s+(?:due|for|on))?\\s*${esc}$`, 'i');
      const leadRe = new RegExp(`^(?:due|for|on)?\\s*${esc}(?:\\s+|$)`, 'i');
      if (trailRe.test(t)) t = t.replace(trailRe, '');
      else if (leadRe.test(t)) t = t.replace(leadRe, '');
    } else {
      t = t.replace(/\s+(?:due|for|on)\s+(?:today|tomorrow|\d{4}-\d{2}-\d{2})$/i, '').trim();
      t = t.replace(/^(?:due|for|on)\s+(?:today|tomorrow|\d{4}-\d{2}-\d{2})\b\s*/i, '').trim();
    }
    t = t.replace(/\s{2,}/g, ' ').trim();
    if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
      t = t.slice(1, -1).trim();
    }
    return t;
  }

  function gateDestructiveAction(summary, commandRaw, options) {
    if (options && options.confirmed === true) return { allowed: true };
    if (options && options.confirmed === false) {
      return {
        allowed: false,
        response: {
          handled: true,
          status: 'cancelled',
          cancelled: true,
          mode: 'cancelled',
          reply: `Cancelled: **${summary}**. No data was modified.`
        }
      };
    }
    if (options && typeof options.onConfirmationRequest === 'function') {
      const ok = options.onConfirmationRequest({ action: summary, destructive: true, command: commandRaw });
      if (ok === true) return { allowed: true };
      return {
        allowed: false,
        response: {
          handled: true,
          status: 'cancelled',
          cancelled: true,
          mode: 'cancelled',
          reply: `Declined: **${summary}**. Data left unchanged.`
        }
      };
    }
    return {
      allowed: false,
      response: {
        handled: true,
        status: 'confirmation_required',
        confirmationRequired: true,
        mode: 'confirmation_required',
        pendingCommand: commandRaw,
        reply: `⚠️ Confirm destructive action before changing data: **${summary}**.\nReply \`confirm ${commandRaw}\` or click Confirm.`
      }
    };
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
        const openTasks = db.tasks ? db.tasks.list('pending') : [];
        const fin = db.finance ? db.finance.get() : {};
        const nut = db.nutrition ? (db.nutrition.get().today || {}) : {};
        const fit = db.fitness ? db.fitness.get() : {};
        const evts = db.calendar ? db.calendar.list(todayIso()) : [];
        const taskList = openTasks.length
          ? openTasks.slice(0, 10).map(t => `  - [ ] **${t.title}** (${t.priority || 'medium'}${t.deadline ? `, due ${t.deadline}` : ''}) *(id: ${t.id})*`).join('\n')
          : '  - No open tasks right now.';
        const evtList = evts.length
          ? evts.map(e => `  - **${e.time || '--:--'}** — ${e.title}`).join('\n')
          : '  - No scheduled custom events today.';
        return [
          `### 01 · My Day & Today Dashboard (${u.preferredName || 'Master'} · ${todayIso()})`,
          `- **LifeScore:** ${u.lifeScore ?? 80}/100 | **Open Tasks:** ${openTasks.length} | **Today Events:** ${evts.length}`,
          `**Today's Scheduled Events:**\n${evtList}`,
          `**Open Tasks:**\n${taskList}`,
          `- **Finance Balance:** ₹${(fin.balance ?? 0).toLocaleString()} | **Nutrition Today:** ${nut.calories || 0}/${nut.target || 2400} kcal · Water ${nut.water || 0}L | **Fitness:** ${fit.weekDone || 0}/${fit.weeklyGoal || 6}`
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
    let raw = (rawMessage || '').trim();
    if (!raw) return { handled: false, status: 'unsupported' };
    let effectiveOpts = options;
    const confirmPrefix = raw.match(/^confirm\s+(.+)$/i);
    if (confirmPrefix) {
      raw = confirmPrefix[1].trim();
      effectiveOpts = { ...options, confirmed: true };
    }
    const prefixCheck = stripConversationalPrefix(raw);
    if (prefixCheck.greetingOnly) {
      return {
        handled: true,
        status: 'handled',
        mode: 'greeting',
        reply: 'Ready, **Master**. Show your day, add a task, or mark it done locally with no API key. Use **Ask AI** only when you want Gemini or Qwen to plan or generate.'
      };
    }
    if (prefixCheck.cleaned) {
      raw = prefixCheck.cleaned;
    }
    const lower = raw.toLowerCase();
    const activeDomain = effectiveOpts.activeDomainId ? (resolveDomainId(effectiveOpts.activeDomainId) || effectiveOpts.activeDomainId) : null;
    const onToolCall = effectiveOpts.onToolCall;
    const db = getDB();

    // 1. Standalone Greetings / Help (always zero-API; greetings with a command already stripped above)
    if (/^(?:good\s+(?:morning|afternoon|evening)|how\s+are\s+you)(?:[?!.]*)$/i.test(lower)) {
      return {
        handled: true,
        status: 'handled',
        mode: 'greeting',
        reply: 'Ready, **Master**. Show your day, add a task, or mark it done locally with no API key. Use **Ask AI** only when you want AI to plan or generate.'
      };
    }
    if (/^(help|commands|what can you do without api)\b/i.test(lower)) {
      return {
        handled: true,
        status: 'handled',
        mode: 'help',
        reply: [
          '### Local Zero-API Controls (All 24 Domains)',
          '- **Daily Loop:** `"show today"`, `"tomorrow"`, `"add a task called <title>"`, `"<title> is done"`, `"done task <title>"`, `"undo"`',
          '- **Read / Take Data Out:** `"show my tasks"`, `"kal ke tasks dikhao"`, `"Saturday, Dec 5, 2026"`, `"my finances"`, `"bike status"`, `"export tasks"`',
          '- **Input / Update Data In:** `"spent 250 on lunch"`, `"drank 500ml water"`, `"log workout Push Day 45m"`, `"mood 4"`, `"buy oats"`, `"save note Title: body"`, `"morning done hydrate"`, `"remember <fact>"`',
          '- **Ask AI (Optional):** Click **Ask AI** when you want Qwen or Gemini to plan, reschedule, or analyze.'
        ].join('\n')
      };
    }

    // Bare "today" / "my day" / "show my day" / "show today" / "aaj ka schedule"
    if (/^(?:show\s+|what(?:'s|\s+is)\s+)?(?:my\s+day|today(?:'s)?(?:\s+schedule|\s+agenda)?|aaj\s+ka\s+schedule)(?:\?)?$/i.test(lower)) {
      if (!db) return { handled: false, status: 'unsupported', reason: 'no_db' };
      const parsedToday = { iso: todayIso(), meta: dateMetaForIso(todayIso()), weekdayConflict: false };
      const text = buildDateAgendaResponse(db, parsedToday, 'schedule');
      emitTool(onToolCall, 'get_domain_data', { domain: 'calendar', date: parsedToday.iso }, { ok: true, result: text });
      return { handled: true, status: 'handled', domain: 'home', mode: 'read', reply: text };
    }

    // 2. Validate explicit calendar weekday conflicts BEFORE any read/AI/write
    const parsedDate = parseCalendarDateQuery(raw);
    if (parsedDate && parsedDate.invalidDate) {
      return {
        handled: true,
        status: 'needs_clarification',
        needsClarification: true,
        domain: 'calendar',
        mode: 'clarify',
        reply: `That calendar date (\`${parsedDate.rawIso}\`) does not exist. Please check the day and month.`
      };
    }
    if (parsedDate && parsedDate.weekdayConflict) {
      const expectedWd = parsedDate.meta.weekday;
      const altPrev = addDaysIso(parsedDate.iso, -1);
      const altNext = addDaysIso(parsedDate.iso, 1);
      const altMatch = (altPrev && altPrev.weekday === parsedDate.statedWeekday) ? altPrev : ((altNext && altNext.weekday === parsedDate.statedWeekday) ? altNext : null);
      return {
        handled: true,
        status: 'needs_clarification',
        needsClarification: true,
        domain: 'calendar',
        mode: 'clarify',
        reply: `⚠️ Date conflict (Asia/Kolkata): **${parsedDate.meta.iso}** is **${expectedWd}**, not **${parsedDate.statedWeekday}**. Did you mean **${parsedDate.meta.fullLabel}**${altMatch ? ` or **${altMatch.fullLabel}**` : ''}?`
      };
    }

    // 3. Generative / complex thinking check — NEVER auto-executed locally; must go via Ask AI
    if (!effectiveOpts.forceLocal && isGenerativeOrComplex(raw)) {
      return { handled: false, status: 'ask_ai_recommended', reason: 'generative_or_complex' };
    }

    // 4. Deterministic Date-Scoped Calendar & Tasks Lookup (Asia/Kolkata)
    if (db && parsedDate) {
      const isMutationOrAiPrefix = /^(?:add|create|new|todo|remind|done|complete|finish|mark|delete|remove|log|spent|paid|expense|income|earned|set|update|remember|forget|buy|shop|schedule\s+(?!for\b|on\b|of\b|today\b|tomorrow\b|kal\b|aaj\b|$)|confirm|plan|reschedule|optimize|replan|generate|suggest|brainstorm|draft|analyze)\b/i.test(lower);
      if (!isMutationOrAiPrefix && (
        /\b(show|list|get|read|view|display|check|tell\s+me|what(?:'s|\s+is|\s+are)|dikhao|batao|tasks?|todos?|kaam|calendar|schedule|agenda|timetable|events?|day|tomorrow|kal|aaj)\b/i.test(lower) ||
        /^(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\d{4}-\d{2}-\d{2})/i.test(lower)
      )) {
        const asksTasksOnly = /\b(tasks?|todos?|kaam)\b/i.test(lower) && !/\b(calendar|schedule|events?|timetable|agenda|day)\b/i.test(lower);
        const text = buildDateAgendaResponse(db, parsedDate, asksTasksOnly ? 'tasks' : 'schedule');
        emitTool(onToolCall, 'get_domain_data', { domain: asksTasksOnly ? 'tasks' : 'calendar', date: parsedDate.iso }, { ok: true, result: text });
        return { handled: true, status: 'handled', domain: asksTasksOnly ? 'tasks' : 'calendar', mode: 'read', reply: text };
      }
    }

    if (!db) {
      return { handled: false, status: 'unsupported', reason: 'no_db' };
    }

    // 4. Undo
    if (/^(undo|undo last( action)?|revert( last)?)$/i.test(lower)) {
      const ok = typeof db.undo === 'function' ? db.undo() : false;
      const msg = ok ? '↩️ Last database change undone cleanly.' : 'Nothing to undo in local history.';
      emitTool(onToolCall, 'undo_last_action', {}, { ok, result: msg });
      return { handled: true, status: 'handled', domain: activeDomain || 'home', mode: 'mutation', reply: msg };
    }

    // 5. Clear mock data (Destructive -> confirmation required)
    if (/^clear\s+mock\s+data$/i.test(lower)) {
      const gate = gateDestructiveAction('Clear all mock seed items across domains', raw, effectiveOpts);
      if (!gate.allowed) return gate.response;
      if (typeof db.clearMockData === 'function') db.clearMockData();
      const msg = '🧹 Cleared mock seed data locally. Your custom real entries are ready.';
      emitTool(onToolCall, 'clear_mock_data', {}, { ok: true, result: msg });
      return { handled: true, status: 'handled', domain: 'settings', mode: 'mutation', reply: msg };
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
      if (!hit) {
        return { handled: true, status: 'needs_clarification', needsClarification: true, domain: 'tadashi', mode: 'clarify', reply: `No memory matched "${memDel[1]}".` };
      }
      const gate = gateDestructiveAction(`Delete memory "${hit.content}"`, raw, effectiveOpts);
      if (!gate.allowed) return gate.response;
      globalScope.Memory.delete(hit.id);
      return { handled: true, status: 'handled', domain: 'tadashi', mode: 'mutation', reply: `🗑️ Removed memory: "${hit.content}"` };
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
      const gate = gateDestructiveAction('Reset all morning & night routine progress for today', raw, effectiveOpts);
      if (!gate.allowed) return gate.response;
      db.routines.resetDay();
      return { handled: true, status: 'handled', domain: 'routines', mode: 'mutation', reply: '🔄 Reset morning and night routines for a fresh day.' };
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
      const amount = extractAmount(txt);
      if (amount === null || amount <= 0) {
        return {
          handled: true,
          status: 'needs_clarification',
          needsClarification: true,
          domain: 'digital-life',
          mode: 'clarify',
          reply: `Please specify the monthly amount for subscription **${txt}** (for example: \`add subscription ${txt} ₹299\`). I won't guess the price.`
        };
      }
      const name = txt.replace(/(?:₹|rs\.?|inr)?\s*\d+(?:[.,]\d+)?\s*k?/ig, '').trim() || txt;
      db.digitalLife.addSubscription({ name, amount, period: 'Monthly', status: 'active' });
      return { handled: true, status: 'handled', domain: 'digital-life', mode: 'mutation', reply: `💻 Added subscription **${name}** (₹${amount}/mo).` };
    }
    const subDel = raw.match(/^(?:cancel|delete|remove)\s+sub(?:scription)?\s*:?\s+(.+)$/i);
    if (subDel && db.digitalLife) {
      const subQ = subDel[1].trim();
      const gate = gateDestructiveAction(`Delete subscription "${subQ}"`, raw, effectiveOpts);
      if (!gate.allowed) return gate.response;
      db.digitalLife.deleteSubscription(subQ);
      return { handled: true, status: 'handled', domain: 'digital-life', mode: 'mutation', reply: `💻 Removed subscription matching **${subQ}**.` };
    }

    // --- DOCUMENTS (17) ---
    const docAdd = raw.match(/^(?:add|upload|register|save)\s+doc(?:ument)?\s*:?\s+(.+)$/i);
    if (docAdd && db.documents) {
      const txt = docAdd[1].trim();
      if (hasAmbiguousDate(txt)) {
        return { handled: true, status: 'needs_clarification', needsClarification: true, domain: 'documents', mode: 'clarify', reply: 'Please provide an exact expiry date (`YYYY-MM-DD`) or omit the vague date phrase.' };
      }
      const expires = extractDate(txt) || null;
      const name = txt.replace(/\b(\d{4}-\d{2}-\d{2}|today|tomorrow)\b/ig, '').replace(/\bexpir(?:ing|es|y)?\b/ig, '').trim() || txt;
      const d = db.documents.add({ name, title: name, category: 'Personal', expires });
      return { handled: true, status: 'handled', domain: 'documents', mode: 'mutation', reply: `📁 Registered document **${d.name || d.title}** in Vault${expires ? ` (expires ${expires})` : ''}.` };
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
      const g = db.goals.add({ title: goalAdd[1].trim(), category: 'Personal', target: null, progress: 0 });
      emitTool(onToolCall, 'manage_goals', { action: 'add', title: g.title }, { ok: true, result: g });
      return { handled: true, status: 'handled', domain: 'goals', mode: 'mutation', reply: `🎯 Added goal: **${g.title}**.` };
    }
    const goalProg = raw.match(/^goal\s+progress\s+(\d{1,3})%?(?:\s+(?:for|on)\s+(.+))?$/i);
    if (goalProg && db.goals) {
      const pct = Math.max(0, Math.min(100, parseInt(goalProg[1], 10)));
      const q = (goalProg[2] || '').trim().toLowerCase();
      const goals = db.goals.list();
      const matches = q ? goals.filter(g => (g.title || '').toLowerCase().includes(q)) : goals;
      if (matches.length > 1 && q) {
        return {
          handled: true,
          status: 'needs_clarification',
          needsClarification: true,
          candidates: matches,
          domain: 'goals',
          mode: 'clarify',
          reply: `Multiple goals match "${goalProg[2]}":\n${matches.map(g => `- \`${g.id}\`: **${g.title}**`).join('\n')}`
        };
      }
      const target = matches[0];
      if (!target) return { handled: true, status: 'needs_clarification', needsClarification: true, domain: 'goals', mode: 'clarify', reply: 'No matching goal found.' };
      db.goals.updateProgress(target.id, pct);
      return { handled: true, status: 'handled', domain: 'goals', mode: 'mutation', reply: `🎯 Updated **${target.title}** progress to **${pct}%**.` };
    }

    // --- CALENDAR (03) ---
    const calAdd = raw.match(/^(?:add\s+(?:calendar\s+)?event|schedule\s+event)\s*:?\s+(.+)$/i);
    if (calAdd && db.calendar) {
      const txt = calAdd[1].trim();
      if (hasAmbiguousDate(txt)) {
        return {
          handled: true,
          status: 'needs_clarification',
          needsClarification: true,
          domain: 'calendar',
          mode: 'clarify',
          reply: `Date/time in "${txt}" is ambiguous. Specify \`today\`, \`tomorrow\`, or \`YYYY-MM-DD\` (e.g. \`add event ${txt} at 16:00 tomorrow\`).`
        };
      }
      const time = extractTime(txt);
      const date = extractDate(txt);
      if (!date && !time) {
        return {
          handled: true,
          status: 'needs_clarification',
          needsClarification: true,
          domain: 'calendar',
          mode: 'clarify',
          reply: `Please specify a date and time for event **${txt}** (for example: \`add event ${txt} at 16:00 today\`).`
        };
      }
      const finalDate = date || todayIso();
      const finalTime = time || '09:00';
      const title = txt.replace(/\bat\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?\b/ig, '').replace(/\b(today|tomorrow|\d{4}-\d{2}-\d{2})\b/ig, '').trim() || txt;
      const ev = db.calendar.add({ title, date: finalDate, time: finalTime, type: 'personal' });
      emitTool(onToolCall, 'manage_calendar', { action: 'add', title, date: finalDate, time: finalTime }, { ok: true, result: ev });
      return { handled: true, status: 'handled', domain: 'calendar', mode: 'mutation', reply: `📅 Scheduled event: **${ev.title}** on **${finalDate} at ${finalTime}**.` };
    }

    // --- TASKS (04) ---
    let taskDoneQuery = null;
    let isTaskDoneCommand = false;
    const isTaskNonDonePrefix = /^(?:add|create|new|todo|remind|delete|remove)\b/i.test(lower);
    const infixMarkDone = raw.match(/^mark\s+(?:the\s+task\s+|task\s+)?(.+?)\s+(?:as\s+)?(?:done|complete(?:d)?|finished)$/i);
    const strongSuffixDone = !isTaskNonDonePrefix
      ? raw.match(/^(?:task\s+)?(.+?)\s+(?:is\s+(?:done|complete(?:d)?|finished)|done\s+ho\s+gay[ae]|complete\s+ho\s+gay[ae]|ho\s+gay[ae]|ho\s+gya|kar\s+diy[ae]|kr\s+diy[ae])$/i)
      : null;
    const prefixDone = raw.match(/^(?:done(?:\s+with)?|complete|finish|mark\s+(?:this\s+|the\s+)?(?:task\s+)?(?:done|complete(?:d)?)|check\s+off)\s*(?:task\s+)?(.*)$/i);
    const weakSuffixDone = !isTaskNonDonePrefix
      ? raw.match(/^(?:task\s+)?(.+?)\s+(?:(?:as\s+)?done|(?:as\s+)?completed)$/i)
      : null;
    if (infixMarkDone) {
      isTaskDoneCommand = true;
      taskDoneQuery = (infixMarkDone[1] || '').trim();
    } else if (strongSuffixDone) {
      isTaskDoneCommand = true;
      taskDoneQuery = (strongSuffixDone[1] || '').trim();
    } else if (prefixDone) {
      isTaskDoneCommand = true;
      taskDoneQuery = (prefixDone[1] || '').trim();
      if (/^mark\s+this\s+task\s+(?:done|complete(?:d)?)$/i.test(lower)) {
        taskDoneQuery = 'this task';
      }
    } else if (weakSuffixDone) {
      isTaskDoneCommand = true;
      taskDoneQuery = (weakSuffixDone[1] || '').trim();
    }

    if (isTaskDoneCommand && db.tasks) {
      let q = String(taskDoneQuery || '').replace(/^["']|["']$/g, '').trim();
      if (!q) {
        return { handled: true, status: 'needs_clarification', needsClarification: true, domain: 'tasks', mode: 'clarify', reply: 'Which task should I mark done? Include the task title or ID.' };
      }

      // Resolve "this task" / selected pronoun strictly from an explicit selection — never guess first item
      if (/^(?:this(?:\s+task)?|it|current\s+task|selected\s+task|yeh?\s+task)$/i.test(q)) {
        const selId = effectiveOpts.selectedTaskId ?? (typeof globalScope._selectedTaskId !== 'undefined' ? globalScope._selectedTaskId : null);
        if (selId === null || selId === undefined || selId === '') {
          return {
            handled: true,
            status: 'needs_clarification',
            needsClarification: true,
            domain: 'tasks',
            mode: 'clarify',
            reply: 'No task is currently selected. Click a task first or specify its name (e.g. `"Buy milk is done"`).'
          };
        }
        const selectedTask = db.tasks.get(selId);
        if (!selectedTask) {
          return {
            handled: true,
            status: 'needs_clarification',
            needsClarification: true,
            domain: 'tasks',
            mode: 'clarify',
            reply: `Selected task (id: \`${selId}\`) was not found. Name the task to mark done.`
          };
        }
        if (selectedTask.status === 'done') {
          return {
            handled: true,
            ok: true,
            status: 'handled',
            alreadyDone: true,
            domain: 'tasks',
            mode: 'mutation',
            data: selectedTask,
            reply: `✅ **${selectedTask.title}** is already marked done.`
          };
        }
        const updated = db.tasks.markDone(selectedTask.id);
        const saveSt = typeof db.getLastSaveStatus === 'function' ? db.getLastSaveStatus() : { ok: true };
        if (!saveSt.ok || !updated) {
          emitTool(onToolCall, 'manage_tasks', { action: 'mark_done', id: selectedTask.id }, { ok: false, error: saveSt.error || 'Save failed' });
          return { handled: true, ok: false, status: 'error', domain: 'tasks', mode: 'error', reply: `Save failed: ${saveSt.error || 'Could not update task.'}` };
        }
        if (typeof globalScope._selectedTaskId !== 'undefined' && String(globalScope._selectedTaskId) === String(selectedTask.id)) {
          globalScope._selectedTaskId = null;
        }
        emitTool(onToolCall, 'manage_tasks', { action: 'mark_done', id: selectedTask.id, title: updated.title }, { ok: true, result: updated });
        return { handled: true, ok: true, status: 'handled', domain: 'tasks', mode: 'mutation', data: updated, reply: `✅ Marked task done: **${updated.title}**.` };
      }

      const matches = findTaskMatches(db, q, { preferPending: true });
      if (!matches.length) {
        return { handled: true, status: 'needs_clarification', needsClarification: true, domain: 'tasks', mode: 'clarify', reply: `No task matching "${q}" found.` };
      }
      if (matches.length > 1) {
        const listText = matches.slice(0, 6).map(t => `- \`${t.id}\`: **${t.title}** (${t.status})`).join('\n');
        return {
          handled: true,
          status: 'needs_clarification',
          needsClarification: true,
          candidates: matches,
          domain: 'tasks',
          mode: 'clarify',
          reply: `Multiple tasks match "${q}":\n${listText}\nReply with \`done task <id>\` or the exact title.`
        };
      }
      const hit = matches[0];
      if (hit.status === 'done') {
        return {
          handled: true,
          ok: true,
          status: 'handled',
          alreadyDone: true,
          domain: 'tasks',
          mode: 'mutation',
          data: hit,
          reply: `✅ **${hit.title}** is already marked done.`
        };
      }
      const updated = db.tasks.markDone(hit.id);
      const saveSt = typeof db.getLastSaveStatus === 'function' ? db.getLastSaveStatus() : { ok: true };
      if (!saveSt.ok || !updated) {
        emitTool(onToolCall, 'manage_tasks', { action: 'mark_done', id: hit.id }, { ok: false, error: saveSt.error || 'Save failed' });
        return { handled: true, ok: false, status: 'error', domain: 'tasks', mode: 'error', reply: `Save failed: ${saveSt.error || 'Could not update task.'}` };
      }
      if (typeof globalScope._selectedTaskId !== 'undefined' && String(globalScope._selectedTaskId) === String(hit.id)) {
        globalScope._selectedTaskId = null;
      }
      emitTool(onToolCall, 'manage_tasks', { action: 'mark_done', id: hit.id, title: updated.title }, { ok: true, result: updated });
      return { handled: true, ok: true, status: 'handled', domain: 'tasks', mode: 'mutation', data: updated, reply: `✅ Marked task done: **${updated.title}**.` };
    }
    const taskDel = raw.match(/^(?:delete|remove)\s+task\s*(.*)$/i);
    if (taskDel && db.tasks) {
      const q = (taskDel[1] || '').trim();
      if (!q) {
        return { handled: true, status: 'needs_clarification', needsClarification: true, domain: 'tasks', mode: 'clarify', reply: 'Which task should I delete? Include the task title or ID.' };
      }
      const matches = findTaskMatches(db, q);
      if (!matches.length) {
        return { handled: true, status: 'needs_clarification', needsClarification: true, domain: 'tasks', mode: 'clarify', reply: `No task matching "${q}" found.` };
      }
      if (matches.length > 1) {
        const listText = matches.slice(0, 6).map(t => `- \`${t.id}\`: **${t.title}** (${t.status})`).join('\n');
        return {
          handled: true,
          status: 'needs_clarification',
          needsClarification: true,
          candidates: matches,
          domain: 'tasks',
          mode: 'clarify',
          reply: `Multiple tasks match "${q}":\n${listText}\nSpecify the exact ID before deleting.`
        };
      }
      const hit = matches[0];
      const gate = gateDestructiveAction(`Delete task "${hit.title}" (id: ${hit.id})`, raw, effectiveOpts);
      if (!gate.allowed) return gate.response;
      db.tasks.delete(hit.id);
      return { handled: true, status: 'handled', domain: 'tasks', mode: 'mutation', reply: `🗑️ Deleted task: **${hit.title}**.` };
    }
    const taskAdd = raw.match(/^(?:add\s+(?:a\s+)?(?:duplicate\s+)?task(?:\s+(?:called|named|titled))?|create\s+(?:a\s+)?task(?:\s+(?:called|named|titled))?|new\s+task(?:\s+(?:called|named|titled))?|todo|remind\s+me\s+to)\s*:?\s*(.*)$/i);
    if (taskAdd && db.tasks) {
      const allowDup = /\bduplicate\b/i.test(raw) || Boolean(effectiveOpts.allowDuplicate);
      const txt = (taskAdd[1] || '').trim();
      if (!txt) {
        return { handled: true, status: 'needs_clarification', needsClarification: true, domain: 'tasks', mode: 'clarify', reply: 'Please enter a task title (e.g. `add task Review DBMS notes`).' };
      }
      if (hasAmbiguousDate(txt)) {
        return {
          handled: true,
          status: 'needs_clarification',
          needsClarification: true,
          domain: 'tasks',
          mode: 'clarify',
          reply: `Date in "${txt}" is ambiguous. Specify \`today\`, \`tomorrow\`, or \`YYYY-MM-DD\`.`
        };
      }
      const parsedTaskDate = parseCalendarDateQuery(txt);
      if (parsedTaskDate && parsedTaskDate.weekdayConflict) {
        return {
          handled: true,
          status: 'needs_clarification',
          needsClarification: true,
          domain: 'tasks',
          mode: 'clarify',
          reply: `⚠️ Date conflict: **${parsedTaskDate.meta.iso}** is **${parsedTaskDate.meta.weekday}**, not **${parsedTaskDate.statedWeekday}**. Clarify before saving.`
        };
      }
      const deadline = (parsedTaskDate && !parsedTaskDate.invalidDate) ? parsedTaskDate.iso : null;
      const cleanTitle = cleanTaskTitleInput(txt, parsedTaskDate && parsedTaskDate.matchedSpan);
      if (!cleanTitle) {
        return { handled: true, status: 'needs_clarification', needsClarification: true, domain: 'tasks', mode: 'clarify', reply: 'Please enter a clear task title before saving.' };
      }
      const existingDup = !allowDup && db.tasks.list('pending').find(t => normalizeTitle(t.title) === normalizeTitle(cleanTitle));
      if (existingDup) {
        return {
          handled: true,
          status: 'needs_clarification',
          needsClarification: true,
          candidates: [existingDup],
          domain: 'tasks',
          mode: 'clarify',
          reply: `A pending task named **${existingDup.title}** already exists (id: \`${existingDup.id}\`). Say \`add duplicate task ${cleanTitle}\` if you intentionally want a second copy.`
        };
      }
      const priority = /\b(urgent|high)\b/i.test(txt) ? 'high' : (/\blow\b/i.test(txt) ? 'low' : 'medium');
      const res = db.tasks.add({ title: cleanTitle, project: 'General', priority, ...(deadline ? { deadline } : {}) });
      const saveSt = typeof db.getLastSaveStatus === 'function' ? db.getLastSaveStatus() : { ok: true };
      const persisted = typeof db.verifyTaskPersisted === 'function' ? db.verifyTaskPersisted(res.id) : true;
      if (!saveSt.ok || !persisted) {
        emitTool(onToolCall, 'manage_tasks', { action: 'add', title: cleanTitle, priority, deadline }, { ok: false, error: saveSt.error || 'Persistence check failed' });
        return { handled: true, ok: false, status: 'error', domain: 'tasks', mode: 'error', reply: `Save failed: ${saveSt.error || 'Could not confirm task was saved.'}` };
      }
      emitTool(onToolCall, 'manage_tasks', { action: 'add', title: res.title, priority, ...(deadline ? { deadline } : {}) }, { ok: true, result: res });
      return {
        handled: true,
        ok: true,
        status: 'handled',
        domain: 'tasks',
        mode: 'mutation',
        data: res,
        reply: `✅ Added task: **${res.title}**${deadline ? ' (due ' + deadline + ')' : ' (no due date)'}.`
      };
    }

    // --- DESTRUCTIVE DELETES ACROSS OTHER DOMAINS (explicit confirmation gated) ---
    const entityDel = raw.match(/^(?:delete|remove)\s+(goal|event|contact|note|doc|document|trip|book|movie|transaction)\s*:?\s+(.+)$/i);
    if (entityDel) {
      const kind = entityDel[1].toLowerCase();
      const q = entityDel[2].trim().toLowerCase();
      const map = {
        goal: { domain: 'goals', list: () => db.goals.list(), label: x => x.title, del: x => db.goals.delete(x.id) },
        event: { domain: 'calendar', list: () => db.calendar.list(), label: x => x.title, del: x => db.calendar.delete(x.id) },
        contact: { domain: 'relationships', list: () => db.relationships.list(), label: x => x.name, del: x => db.relationships.delete(x.id) },
        note: { domain: 'knowledge', list: () => db.knowledge.list(), label: x => x.title, del: x => db.knowledge.delete(x.id) },
        doc: { domain: 'documents', list: () => db.documents.list(), label: x => x.name || x.title, del: x => db.documents.delete(x.id) },
        document: { domain: 'documents', list: () => db.documents.list(), label: x => x.name || x.title, del: x => db.documents.delete(x.id) },
        trip: { domain: 'travel', list: () => db.travel.list(), label: x => x.name, del: x => db.travel.delete(x.id) },
        book: { domain: 'entertainment', list: () => db.entertainment.list(), label: x => x.title, del: x => db.entertainment.delete(x.id) },
        movie: { domain: 'entertainment', list: () => db.entertainment.list(), label: x => x.title, del: x => db.entertainment.delete(x.id) },
        transaction: { domain: 'finance', list: () => (db.finance.get().transactions || []), label: x => x.name, del: x => db.finance.deleteTransaction(x.id) }
      }[kind];
      if (map) {
        const matches = (map.list() || []).filter(item => String(item.id) === entityDel[2].trim() || String(map.label(item) || '').toLowerCase().includes(q));
        if (!matches.length) {
          return { handled: true, status: 'needs_clarification', needsClarification: true, domain: map.domain, mode: 'clarify', reply: `No ${kind} matching "${entityDel[2].trim()}" found.` };
        }
        if (matches.length > 1) {
          return {
            handled: true,
            status: 'needs_clarification',
            needsClarification: true,
            candidates: matches,
            domain: map.domain,
            mode: 'clarify',
            reply: `Multiple ${kind}s match "${entityDel[2].trim()}":\n${matches.slice(0, 6).map(m => `- \`${m.id}\`: **${map.label(m)}**`).join('\n')}`
          };
        }
        const target = matches[0];
        const gate = gateDestructiveAction(`Delete ${kind} "${map.label(target)}"`, raw, effectiveOpts);
        if (!gate.allowed) return gate.response;
        map.del(target);
        return { handled: true, status: 'handled', domain: map.domain, mode: 'mutation', reply: `🗑️ Deleted ${kind}: **${map.label(target)}**.` };
      }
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

    const readMatch = raw.match(/^(?:show|list|get|read|view|display|check|tell\s+me|what(?:'s|\s+is|\s+are)|how\s+(?:much|many)|my)\s+(?:me\s+)?(?:the\s+|my\s+|all\s+)?(.+?)(?:\?)?$/i) ||
      raw.match(/^(?:mere|mera|aaj\s+ke|aaj\s+ka)?\s*(.+?)\s+(?:dikhao|batao|bata\s+do|show\s+karo)(?:\?)?$/i);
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

    // 9. Strict non-guessing active-domain fallback (never invents missing values or arbitrary writes)
    if (activeDomain && ALL_24_DOMAINS.includes(activeDomain)) {
      return handleDomainScopedFallback(activeDomain, raw, db, onToolCall);
    }

    return { handled: false, status: 'unsupported', reason: 'unsupported' };
  }

  function handleDomainScopedFallback(domainId, raw, db, onToolCall) {
    // Only accept explicit unambiguous numeric/status formats inside the domain bar — NEVER guess-and-write!
    switch (domainId) {
      case 'finance': {
        const amt = extractAmount(raw);
        const label = raw.replace(/(?:₹|rs\.?|inr)?\s*[+-]?\d+(?:[.,]\d+)?\s*k?/ig, '').trim();
        if (amt !== null && amt !== 0 && label) {
          const isIncome = /\b(income|salary|received|refund|bonus|earned)\b/i.test(raw) || raw.trim().startsWith('+');
          const signed = isIncome ? Math.abs(amt) : -Math.abs(amt);
          db.finance.addTransaction({ name: label, amount: signed, category: isIncome ? 'Income' : 'General' });
          return { handled: true, status: 'handled', domain: 'finance', mode: 'mutation', reply: `💳 Added **${label}** (${signed >= 0 ? '+' : '-'}₹${Math.abs(signed).toLocaleString()}).` };
        }
        return {
          handled: false,
          status: amt !== null ? 'needs_clarification' : 'unsupported',
          reason: amt !== null ? 'needs_clarification' : 'unsupported',
          reply: amt !== null ? 'Please include what the transaction was for (e.g. `spent 250 on Coffee`).' : undefined
        };
      }
      case 'wellbeing': {
        if (/^[1-5]$/.test(raw.trim())) {
          const score = parseInt(raw.trim(), 10);
          db.wellbeing.setMood(score);
          return { handled: true, status: 'handled', domain: 'wellbeing', mode: 'mutation', reply: `🧘 Logged mood **${score}/5**.` };
        }
        return { handled: false, status: 'unsupported', reason: 'unsupported' };
      }
      case 'vehicle': {
        if (/^\d{3,6}\s*(?:km)?$/i.test(raw.trim())) {
          const num = parseInt(raw.trim(), 10);
          db.vehicle.update({ odometer: num });
          return { handled: true, status: 'handled', domain: 'vehicle', mode: 'mutation', reply: `🏍️ Updated odometer to **${num.toLocaleString()} km**.` };
        }
        return { handled: false, status: 'unsupported', reason: 'unsupported' };
      }
      case 'routines': {
        const listM = (db.routines.get().morning || []).filter(s => (s.task || '').toLowerCase().includes(raw.toLowerCase()));
        const listN = (db.routines.get().night || []).filter(s => (s.task || '').toLowerCase().includes(raw.toLowerCase()));
        if (listM.length === 1 && listN.length === 0) {
          const done = db.routines.markDone('morning', listM[0].task);
          return { handled: true, status: 'handled', domain: 'routines', mode: 'mutation', reply: `🌅 Checked off routine step **${done.task}**.` };
        }
        if (listN.length === 1 && listM.length === 0) {
          const done = db.routines.markDone('night', listN[0].task);
          return { handled: true, status: 'handled', domain: 'routines', mode: 'mutation', reply: `🌙 Checked off routine step **${done.task}**.` };
        }
        return { handled: false, status: 'unsupported', reason: 'unsupported' };
      }
      default:
        return { handled: false, status: 'unsupported', reason: 'unsupported' };
    }
  }

  function tryHandleWithStatus(rawMessage, options = {}) {
    const res = tryHandle(rawMessage, options);
    if (!res || typeof res !== 'object') return { handled: false, status: 'unsupported' };
    if (!res.status) {
      res.status = res.handled ? 'handled' : (res.reason === 'generative_or_complex' ? 'ask_ai_recommended' : 'unsupported');
    }
    return res;
  }

  const LocalCommandEngine = {
    ALL_24_DOMAINS,
    resolveDomainId,
    isGenerativeOrComplex,
    readDomainData,
    exportData,
    tryHandle: tryHandleWithStatus
  };

  globalScope.LocalCommandEngine = LocalCommandEngine;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LocalCommandEngine;
  }
})(typeof window !== 'undefined' ? window : globalThis);
