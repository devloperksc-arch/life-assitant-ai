// ============================================================
// TADASHI DB — Persistent LocalStorage Database
// All 22 life domains. Seeds from DATA on first launch.
// Every write auto-saves and triggers onChange callbacks.
// ============================================================

const DB = (() => {
  const STORAGE_KEY = 'tadashi_lifeos_db';

  let _state = null;
  let _listeners = [];
  let _undoStack = [];

  const _clone = typeof structuredClone === 'function'
    ? (obj) => (obj === undefined ? undefined : structuredClone(obj))
    : (obj) => (obj === undefined ? undefined : JSON.parse(JSON.stringify(obj)));

  function _todayIsoIST(date = new Date()) {
    try {
      if (typeof Utils !== 'undefined' && typeof Utils.today === 'function') return Utils.today();
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
    } catch (_) {
      const utc = new Date(date.getTime() + 330 * 60000);
      return `${utc.getUTCFullYear()}-${String(utc.getUTCMonth() + 1).padStart(2, '0')}-${String(utc.getUTCDate()).padStart(2, '0')}`;
    }
  }

  function _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) { _state = JSON.parse(raw); }
    } catch (e) { _state = null; }
    if (!_state) {
      _state = _clone(DATA);
      // Do NOT stamp tadashi_db_updated_at = Date.now() on initial default seed,
      // so PCVault / SQLite WAL master snapshot is never falsely considered older on fresh profiles!
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(_state));
        if (!localStorage.getItem('tadashi_db_updated_at')) {
          localStorage.setItem('tadashi_db_updated_at', '0');
        }
      } catch (e) { }
    } else if (typeof DATA !== 'undefined' && !_state._mockDataCleared) {
      // One-time upgrade from legacy predicate demo seed (v1) to Master's real profile (v2)
      const isLegacySeed = (!_state._profileSeedVersion || _state._profileSeedVersion < 2) && (
        (Array.isArray(_state.tasks) && _state.tasks.some(t => t.title && (t.title.includes('LeetCode Python 150') || t.title.includes('NSS Core Meeting')))) ||
        (Array.isArray(_state.relationships) && _state.relationships.some(r => r.name === 'Priya Singh' || r.name === 'Rohan Sharma'))
      );
      if (isLegacySeed) {
        try { localStorage.setItem('tadashi_pre_clear_backup', JSON.stringify(_state)); } catch (e) { }
        _state = _clone(DATA);
        _save();
        return;
      }

      let changed = false;
      for (const k in DATA) {
        if (_state[k] === undefined) {
          _state[k] = _clone(DATA[k]);
          changed = true;
        } else if (typeof DATA[k] === 'object' && DATA[k] !== null && !Array.isArray(DATA[k])) {
          for (const subk in DATA[k]) {
            if (_state[k][subk] === undefined) {
              _state[k][subk] = _clone(DATA[k][subk]);
              changed = true;
            }
          }
        }
      }
      if (!_state._profileSeedVersion) {
        _state._profileSeedVersion = DATA._profileSeedVersion || 2;
        changed = true;
      }
      if (changed) _save();
    }
  }

  let _saveTimer = null;
  let _lastSaveStatus = { ok: true, error: null, persistedAt: null };
  function _flushSave() {
    if (_saveTimer) {
      clearTimeout(_saveTimer);
      _saveTimer = null;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(_state));
      localStorage.setItem('tadashi_db_updated_at', String(Date.now()));
      _lastSaveStatus = { ok: true, error: null, persistedAt: Date.now() };
    } catch (e) {
      _lastSaveStatus = { ok: false, error: (e && e.message) ? e.message : 'LocalStorage write failed', persistedAt: _lastSaveStatus.persistedAt };
      console.warn('TADASHI DB: localStorage write failed', e);
    }
    if (_lastSaveStatus.ok && typeof window !== 'undefined' && window.PCVault && typeof window.PCVault.scheduleSync === 'function') {
      window.PCVault.scheduleSync();
    }
    return { ..._lastSaveStatus };
  }

  function _save() {
    // Synchronously verify capacity/persistence on write if needed, debounce heavy Vault disk sync
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(_state));
      localStorage.setItem('tadashi_db_updated_at', String(Date.now()));
      _lastSaveStatus = { ok: true, error: null, persistedAt: Date.now() };
    } catch (e) {
      _lastSaveStatus = { ok: false, error: (e && e.message) ? e.message : 'LocalStorage write failed', persistedAt: _lastSaveStatus.persistedAt };
      console.warn('TADASHI DB: immediate localStorage save failed', e);
      return { ..._lastSaveStatus };
    }
    if (!_saveTimer) {
      _saveTimer = setTimeout(() => {
        _saveTimer = null;
        if (typeof window !== 'undefined' && window.PCVault && typeof window.PCVault.scheduleSync === 'function') {
          window.PCVault.scheduleSync();
        }
      }, 150);
    }
    return { ..._lastSaveStatus };
  }

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('pagehide', _flushSave);
    window.addEventListener('beforeunload', _flushSave);
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') _flushSave();
      });
    }
  }

  function _emit(domain, action, payload) {
    _listeners.forEach(fn => { try { fn({ domain, action, payload }); } catch (e) { } });
  }

  function _pushUndo() {
    _undoStack.push(JSON.stringify(_state));
    if (_undoStack.length > 20) _undoStack.shift();
  }

  let _idCounter = Date.now();
  function _nextId() { return ++_idCounter; }

  const api = {
    init() { _load(); return this; },

    reset() {
      _pushUndo();
      _flushSave();
      try {
        localStorage.setItem('tadashi_pre_reset_backup', JSON.stringify(_state));
      } catch (e) { }
      _state = _clone(DATA);
      _flushSave();
      _emit('all', 'reset', null);
    },

    clearMockData() {
      _pushUndo();
      _flushSave();
      try {
        localStorage.setItem('tadashi_pre_clear_backup', JSON.stringify(_state));
      } catch (e) { }

      // Preserve user profile identity, API keys, connectors and core configuration,
      // while clearing ALL predicate/demo mock items across every domain.
      _state._mockDataCleared = true;
      _state.lifeState = {
        schedule: 'Clean Slate',
        availability: 'Ready',
        workload: 0,
        financialState: 'Not configured',
        studyLoad: 'None',
        fitnessState: 'Ready',
        activeRisks: 0,
        pendingApprovals: 0
      };
      _state.tasks = [];
      _state.goals = [];
      _state.calendarEvents = [];
      _state.relationships = [];
      _state.documents = [];
      _state.knowledge = [];
      _state.entertainment = [];
      _state.notifications = [];
      _state.tadashiMessages = [];

      if (_state.study) {
        _state.study.subjects = [];
        _state.study.assignments = [];
      }
      _state.finance = {
        balance: 0,
        monthlyIncome: 0,
        monthlyExpenses: 0,
        savings: 0,
        savingsGoal: 0,
        travelSavingsFund: 0,
        budgets: [],
        transactions: []
      };
      _state.fitness = {
        weeklyGoal: 4,
        weekDone: 0,
        currentStreak: 0,
        workouts: [],
        measurements: {},
        prs: []
      };
      _state.nutrition = {
        today: { calories: 0, target: 2200, protein: 0, proteinTarget: 120, carbs: 0, fat: 0, water: 0, waterTarget: 3.0 },
        meals: []
      };
      _state.shopping = { dmartList: [], pantryStock: [], wishlist: [] };
      _state.homeModule = { chores: [], utilities: [] };
      _state.vehicle = {
        make: '',
        model: '',
        year: '',
        color: '',
        plate: '',
        engine: '',
        fuel: 0,
        odometer: 0,
        washHistory: [],
        leaveRideReminders: [],
        fuelLogs: []
      };
      _state.travel = { trips: [] };
      _state.routines = {
        morning: [],
        night: [],
        sleep: { target: '23:00', wake: '07:00', lastNight: 0 }
      };
      _state.wellbeing = {
        todayMood: null,
        moodHistory: [],
        stressLevel: 0,
        weeklyCheckins: 0,
        breaks: []
      };
      _state.digitalLife = { subscriptions: [] };

      try { localStorage.removeItem('tadashi_chat_history'); } catch (e) { }

      _flushSave();
      _emit('all', 'clearMockData', null);
      return true;
    },

    hasPreClearBackup() {
      try {
        return !!localStorage.getItem('tadashi_pre_clear_backup');
      } catch (e) {
        return false;
      }
    },

    restorePreClearBackup() {
      const b = localStorage.getItem('tadashi_pre_clear_backup');
      if (!b) return false;
      try {
        _pushUndo();
        _state = JSON.parse(b);
        _flushSave();
        _emit('all', 'restore', null);
        return true;
      } catch (e) { return false; }
    },

    restorePreResetBackup() {
      const b = localStorage.getItem('tadashi_pre_reset_backup');
      if (!b) return false;
      try {
        _pushUndo();
        _state = JSON.parse(b);
        _flushSave();
        _emit('all', 'restore', null);
        return true;
      } catch (e) { return false; }
    },

    hasPreResetBackup() {
      return !!localStorage.getItem('tadashi_pre_reset_backup');
    },

    importState(newState) {
      if (!newState || typeof newState !== 'object') return false;
      _pushUndo();
      _flushSave();
      try {
        localStorage.setItem('tadashi_pre_import_backup', JSON.stringify(_state));
      } catch (e) { }
      _state = _clone(newState);
      _flushSave();
      _emit('all', 'import', null);
      return true;
    },

    undo() {
      if (!_undoStack.length) return false;
      const raw = _undoStack.pop();
      try {
        _state = JSON.parse(raw);
        _flushSave();
        _emit('all', 'undo', null);
        return true;
      } catch (e) { return false; }
    },

    onChange(fn) { _listeners.push(fn); },
    getAll() { if (_saveTimer) _flushSave(); return _clone(_state); },
    getRawState() { return _state; },
    flush() { return _flushSave(); },
    getLastSaveStatus() { return { ..._lastSaveStatus }; },
    verifyTaskPersisted(id) {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return false;
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed.tasks) && parsed.tasks.some(t => String(t.id) === String(id));
      } catch (_) {
        return false;
      }
    },

    // ============================================================
    // USER / LIFE STATE
    // ============================================================
    user: {
      get() { return { ..._state.user }; },
      update(patch) { _pushUndo(); Object.assign(_state.user, patch); _save(); _emit('user', 'update', patch); }
    },
    lifeState: {
      get() { return { ..._state.lifeState }; },
      update(patch) { _pushUndo(); Object.assign(_state.lifeState, patch); _save(); _emit('lifeState', 'update', patch); }
    },

    // ============================================================
    // TASKS & PROJECTS (Domain 04)
    // ============================================================
    tasks: {
      list(filter) {
        let t = _state.tasks || [];
        if (filter === 'pending') t = t.filter(x => x.status !== 'done');
        if (filter === 'done') t = t.filter(x => x.status === 'done');
        if (filter === 'today') { const td = _todayIsoIST(); t = t.filter(x => x.deadline === td); }
        return _clone(t);
      },
      get(id) { return _clone(_state.tasks.find(t => t.id == id) || null); },
      search(q) { const lq = q.toLowerCase(); return _state.tasks.filter(t => t.title.toLowerCase().includes(lq) || (t.project || '').toLowerCase().includes(lq)); },
      add(item) {
        _pushUndo();
        const n = { id: _nextId(), status: 'todo', priority: 'medium', createdAt: new Date().toISOString(), ...item };
        _state.tasks.push(n); _save(); _emit('tasks', 'add', n); return n;
      },
      update(id, patch) {
        _pushUndo();
        const t = _state.tasks.find(t => t.id == id); if (!t) return null;
        Object.assign(t, patch); _save(); _emit('tasks', 'update', { id, patch }); return { ...t };
      },
      delete(id) {
        _pushUndo();
        const i = _state.tasks.findIndex(t => t.id == id); if (i < 0) return false;
        const removed = _state.tasks.splice(i, 1)[0]; _save(); _emit('tasks', 'delete', { id }); return removed;
      },
      markDone(id) { return api.tasks.update(id, { status: 'done', completedAt: new Date().toISOString() }); }
    },

    // ============================================================
    // GOALS & OKRs (Domain 05)
    // ============================================================
    goals: {
      list() { return _clone(_state.goals || []); },
      get(id) { return _clone(_state.goals.find(g => g.id == id) || null); },
      add(item) {
        _pushUndo();
        const n = { id: _nextId(), status: 'active', progress: 0, milestones: [], ...item };
        _state.goals.push(n); _save(); _emit('goals', 'add', n); return n;
      },
      update(id, patch) {
        _pushUndo();
        const g = _state.goals.find(g => g.id == id); if (!g) return null;
        Object.assign(g, patch); _save(); _emit('goals', 'update', { id, patch }); return { ...g };
      },
      delete(id) {
        _pushUndo();
        const i = _state.goals.findIndex(g => g.id == id); if (i < 0) return false;
        _state.goals.splice(i, 1); _save(); _emit('goals', 'delete', { id }); return true;
      },
      updateProgress(id, progress) { return api.goals.update(id, { progress }); },
      completeMilestone(goalId, milestoneTitle) {
        _pushUndo();
        const g = _state.goals.find(g => g.id == goalId); if (!g) return null;
        const m = g.milestones.find(m => m.title.toLowerCase().includes(milestoneTitle.toLowerCase()));
        if (m) m.done = true; _save(); _emit('goals', 'milestone', { goalId, milestoneTitle }); return { ...g };
      }
    },

    // ============================================================
    // CALENDAR (Domain 03)
    // ============================================================
    calendar: {
      list(date) {
        let evts = _state.calendarEvents || [];
        if (date) evts = evts.filter(e => e.date === date);
        return _clone(evts);
      },
      add(item) {
        _pushUndo();
        const n = { id: _nextId(), color: 'cyan', ...item };
        _state.calendarEvents.push(n); _save(); _emit('calendar', 'add', n); return n;
      },
      update(id, patch) {
        _pushUndo();
        const e = _state.calendarEvents.find(e => e.id == id); if (!e) return null;
        Object.assign(e, patch); _save(); _emit('calendar', 'update', { id, patch }); return { ...e };
      },
      delete(id) {
        _pushUndo();
        const i = _state.calendarEvents.findIndex(e => e.id == id); if (i < 0) return false;
        _state.calendarEvents.splice(i, 1); _save(); _emit('calendar', 'delete', { id }); return true;
      }
    },

    // ============================================================
    // STUDY & LEARNING (Domain 06)
    // ============================================================
    study: {
      list() { return _clone(_state.study.subjects || []); },
      getSubject(id) { return _clone(_state.study.subjects.find(s => s.id == id) || null); },
      addSubject(s) {
        _pushUndo();
        const n = { id: _nextId(), progress: 0, topics: [], assignments: [], ...s };
        _state.study.subjects.push(n); _save(); _emit('study', 'addSubject', n); return n;
      },
      updateTopic(subjectId, topicName, status) {
        _pushUndo();
        const subj = _state.study.subjects.find(s => s.id == subjectId); if (!subj) return null;
        const t = subj.topics.find(t => t.name.toLowerCase().includes(topicName.toLowerCase()));
        if (t) t.status = status; else subj.topics.push({ name: topicName, status });
        _save(); _emit('study', 'updateTopic', { subjectId, topicName, status }); return { ...subj };
      },
      updateProgress(subjectId, progress) {
        _pushUndo();
        const subj = _state.study.subjects.find(s => s.id == subjectId); if (!subj) return null;
        subj.progress = progress; _save(); _emit('study', 'progress', { subjectId, progress }); return { ...subj };
      },
      logSession(session) {
        _pushUndo();
        if (!_state.study) _state.study = { subjects: [], sessions: [] };
        if (!Array.isArray(_state.study.sessions)) _state.study.sessions = [];
        const n = { id: _nextId(), date: _todayIsoIST(), duration: 45, ...(session || {}) };
        _state.study.sessions.push(n);
        _save(); _emit('study', 'logSession', n); return n;
      }
    },

    // ============================================================
    // FITNESS & HEALTH (Domain 07)
    // ============================================================
    fitness: {
      get() { return _clone(_state.fitness); },
      logWorkout(w) {
        _pushUndo();
        const n = { id: _nextId(), date: _todayIsoIST(), status: 'done', exercises: [], ...w };
        _state.fitness.workouts.push(n);
        _state.fitness.weekDone = (_state.fitness.weekDone || 0) + 1;
        _state.fitness.currentStreak = (_state.fitness.currentStreak || 0) + 1;
        _save(); _emit('fitness', 'logWorkout', n); return n;
      },
      updateMeasurements(patch) {
        _pushUndo(); Object.assign(_state.fitness.measurements, patch);
        _save(); _emit('fitness', 'measurements', patch); return { ..._state.fitness.measurements };
      },
      addPR(pr) {
        _pushUndo();
        _state.fitness.prs.unshift({ date: _todayIsoIST(), ...pr });
        _save(); _emit('fitness', 'pr', pr); return pr;
      }
    },

    // ============================================================
    // NUTRITION & DIET (Domain 08)
    // ============================================================
    nutrition: {
      get() { return _clone(_state.nutrition); },
      logMeal(meal) {
        _pushUndo();
        const n = { id: _nextId(), ...meal };
        _state.nutrition.meals.push(n);
        _state.nutrition.today.calories = (_state.nutrition.today.calories || 0) + (meal.calories || 0);
        _state.nutrition.today.protein = (_state.nutrition.today.protein || 0) + (meal.protein || 0);
        _save(); _emit('nutrition', 'logMeal', n); return n;
      },
      updateToday(patch) {
        _pushUndo(); Object.assign(_state.nutrition.today, patch);
        _save(); _emit('nutrition', 'updateToday', patch);
      },
      setWater(liters) {
        _pushUndo(); _state.nutrition.today.water = liters;
        _save(); _emit('nutrition', 'water', { liters });
      }
    },

    // ============================================================
    // ============================================================
    // FINANCE & WEALTH (Domain 09)
    // ============================================================
    finance: {
      get() { return _clone(_state.finance); },
      addTransaction(t) {
        _pushUndo();
        const n = { id: _nextId(), date: _todayIsoIST(), ...t };
        _state.finance.transactions.unshift(n);
        _state.finance.balance = (_state.finance.balance || 0) + (n.amount || 0);
        if (n.amount < 0) {
          _state.finance.monthlyExpenses = (_state.finance.monthlyExpenses || 0) + Math.abs(n.amount);
          const cat = (_state.finance.budgets || []).find(b => b.category.toLowerCase() === (n.category || '').toLowerCase());
          if (cat) cat.spent = (cat.spent || 0) + Math.abs(n.amount);
        } else {
          _state.finance.savings = (_state.finance.savings || 0) + n.amount;
        }
        _save(); _emit('finance', 'addTransaction', n); return n;
      },
      deleteTransaction(id) {
        _pushUndo();
        const i = _state.finance.transactions.findIndex(t => t.id == id); if (i < 0) return false;
        _state.finance.transactions.splice(i, 1); _save(); _emit('finance', 'deleteTransaction', { id }); return true;
      },
      updateBudget(category, patch) {
        _pushUndo();
        const b = (_state.finance.budgets || []).find(b => b.category.toLowerCase() === category.toLowerCase());
        if (b) Object.assign(b, patch); else _state.finance.budgets.push({ id: 'b-' + _nextId(), category, spent: 0, limit: 0, ...patch });
        _save(); _emit('finance', 'updateBudget', { category, patch });
      },
      setSavings(amount) {
        _pushUndo(); _state.finance.savings = amount; _save(); _emit('finance', 'savings', { amount });
      },
      allocateToTravel(amount) {
        _pushUndo();
        _state.finance.travelSavingsFund = (_state.finance.travelSavingsFund || 0) + amount;
        if (_state.travel && _state.travel.trips && _state.travel.trips[0]) {
          _state.travel.trips[0].savedFromFinance = (_state.travel.trips[0].savedFromFinance || 0) + amount;
        }
        _save(); _emit('finance', 'allocateTravel', { amount });
      }
    },

    // ============================================================
    // WELLBEING & MOOD (Domain 10)
    // ============================================================
    wellbeing: {
      get() { return _clone(_state.wellbeing); },
      setMood(score) {
        _pushUndo(); _state.wellbeing.todayMood = score;
        _state.wellbeing.moodHistory.push(score);
        if (_state.wellbeing.moodHistory.length > 14) _state.wellbeing.moodHistory.shift();
        _save(); _emit('wellbeing', 'mood', { score });
      },
      setStress(level) {
        _pushUndo(); _state.wellbeing.stressLevel = level; _save(); _emit('wellbeing', 'stress', { level });
      },
      logBreak(b) {
        _pushUndo(); _state.wellbeing.breaks.push({ ...b }); _save(); _emit('wellbeing', 'break', b);
      }
    },

    // ============================================================
    // SHOPPING & INVENTORY (Domain 11)
    // ============================================================
    shopping: {
      get() { return _clone(_state.shopping); },
      toggleDmartItem(id) {
        _pushUndo();
        const list = _state.shopping.dmartList || [];
        const item = list.find(i => i.id == id);
        if (item) item.checked = !item.checked;
        _save(); _emit('shopping', 'toggleDmart', { id });
      },
      addDmartItem(item) {
        _pushUndo();
        if (!_state.shopping.dmartList) _state.shopping.dmartList = [];
        const n = { id: _nextId(), checked: false, ...item };
        _state.shopping.dmartList.unshift(n);
        _save(); _emit('shopping', 'addDmart', n);
        return n;
      },
      deleteDmartItem(id) {
        _pushUndo();
        if (_state.shopping.dmartList) {
          _state.shopping.dmartList = _state.shopping.dmartList.filter(i => i.id != id);
        }
        _save(); _emit('shopping', 'deleteDmart', { id });
      },
      clearCheckedDmart() {
        _pushUndo();
        if (_state.shopping.dmartList) {
          _state.shopping.dmartList = _state.shopping.dmartList.filter(i => !i.checked);
        }
        _save(); _emit('shopping', 'clearChecked', null);
      },
      markPantryFinished(id) {
        _pushUndo();
        const p = (_state.shopping.pantryStock || []).find(i => i.id == id);
        if (p) {
          p.status = 'Out of Stock';
          if (!_state.shopping.dmartList) _state.shopping.dmartList = [];
          const exists = _state.shopping.dmartList.find(d => d.item.toLowerCase() === p.item.toLowerCase());
          if (!exists) {
            _state.shopping.dmartList.unshift({ id: _nextId(), item: p.item, category: p.category || 'Groceries', qty: '1 pk', estPrice: 200, urgency: 'high', checked: false });
          }
        }
        _save(); _emit('shopping', 'pantryFinished', { id });
      },
      addWishlist(item) {
        _pushUndo();
        if (!_state.shopping.wishlist) _state.shopping.wishlist = [];
        _state.shopping.wishlist.push({ priority: 'medium', ...item });
        _save(); _emit('shopping', 'addWishlist', item);
      },
      deleteWishlist(itemName) {
        _pushUndo();
        if (_state.shopping.wishlist) {
          _state.shopping.wishlist = _state.shopping.wishlist.filter(w => !w.item.toLowerCase().includes(itemName.toLowerCase()));
        }
        _save(); _emit('shopping', 'deleteWishlist', { itemName });
      },
      addGrocery(item) {
        const obj = typeof item === 'string' ? { item, category: 'Groceries', qty: '1 unit' } : (item || {});
        return api.shopping.addDmartItem(obj);
      },
      completeGrocery(nameOrId) {
        _pushUndo();
        const list = _state.shopping.dmartList || [];
        const q = String(nameOrId || '').toLowerCase();
        const hit = list.find(i => i.id == nameOrId || (i.item || '').toLowerCase().includes(q));
        if (hit) hit.checked = !hit.checked;
        _save(); _emit('shopping', 'completeGrocery', { nameOrId });
        return hit ? { ...hit } : null;
      },
      deleteGrocery(nameOrId) {
        _pushUndo();
        const q = String(nameOrId || '').toLowerCase();
        if (_state.shopping.dmartList) {
          _state.shopping.dmartList = _state.shopping.dmartList.filter(i => i.id != nameOrId && !(i.item || '').toLowerCase().includes(q));
        }
        _save(); _emit('shopping', 'deleteGrocery', { nameOrId });
      }
    },

    // ============================================================
    // RELATIONSHIPS (Domain 12)
    // ============================================================
    relationships: {
      list() { return _clone(_state.relationships || []); },
      add(r) {
        _pushUndo();
        const n = { id: _nextId(), lastContact: 'Today', ...r };
        _state.relationships.unshift(n); _save(); _emit('relationships', 'add', n); return n;
      },
      update(id, patch) {
        _pushUndo();
        const r = _state.relationships.find(r => r.id == id); if (!r) return null;
        Object.assign(r, patch); _save(); _emit('relationships', 'update', { id, patch }); return { ...r };
      },
      delete(id) {
        _pushUndo(); _state.relationships = _state.relationships.filter(r => r.id != id);
        _save(); _emit('relationships', 'delete', { id }); return true;
      },
      markContacted(id) { return api.relationships.update(id, { lastContact: 'Today' }); }
    },

    // ============================================================
    // HOME CARE (Domain 13)
    // ============================================================
    homeModule: {
      get() { return _clone(_state.homeModule); },
      updateChore(taskName, patch) {
        _pushUndo();
        const c = _state.homeModule.chores.find(c => c.task.toLowerCase().includes(taskName.toLowerCase()));
        if (c) Object.assign(c, patch); else _state.homeModule.chores.push({ task: taskName, ...patch });
        _save(); _emit('homeModule', 'chore', { taskName, patch });
      },
      markChoreDone(taskName) {
        return api.homeModule.updateChore(taskName, { status: 'ok', lastDone: _todayIsoIST() });
      },
      addChore(c) {
        _pushUndo();
        if (!_state.homeModule.chores) _state.homeModule.chores = [];
        const n = { id: _nextId(), status: 'pending', ...(typeof c === 'string' ? { task: c } : (c || {})) };
        _state.homeModule.chores.push(n);
        _save(); _emit('homeModule', 'addChore', n); return n;
      },
      addUtility(u) {
        _pushUndo(); _state.homeModule.utilities.push({ ...u }); _save(); _emit('homeModule', 'utility', u);
      }
    },

    // ============================================================
    // VEHICLE CARE (Domain 14)
    // ============================================================
    vehicle: {
      get() { return _clone(_state.vehicle); },
      update(patch) { _pushUndo(); Object.assign(_state.vehicle, patch); _save(); _emit('vehicle', 'update', patch); },
      logFuel(log) {
        _pushUndo();
        const n = { date: _todayIsoIST(), ...log };
        _state.vehicle.fuelLogs.unshift(n); _save(); _emit('vehicle', 'fuel', n); return n;
      },
      markWashed(type = 'Pressure Wash & Motul Chain Lube') {
        _pushUndo();
        const today = _todayIsoIST();
        _state.vehicle.lastWashDate = today;
        if (!_state.vehicle.washHistory) _state.vehicle.washHistory = [];
        _state.vehicle.washHistory.unshift({ date: today, type, cost: 350 });
        _save(); _emit('vehicle', 'wash', { date: today, type });
      }
    },

    // ============================================================
    // TRAVEL & TRIPS (Domain 15)
    // ============================================================
    travel: {
      list() { return _clone(_state.travel.trips || []); },
      addTrip(t) {
        _pushUndo();
        const n = { id: _nextId(), status: 'planned', spent: 0, itinerary: [], packing: [], ...t };
        _state.travel.trips.push(n); _save(); _emit('travel', 'addTrip', n); return n;
      },
      update(id, patch) {
        _pushUndo();
        const t = _state.travel.trips.find(t => t.id == id); if (!t) return null;
        Object.assign(t, patch); _save(); _emit('travel', 'update', { id, patch }); return { ...t };
      },
      delete(id) {
        _pushUndo(); _state.travel.trips = _state.travel.trips.filter(t => t.id != id);
        _save(); _emit('travel', 'delete', { id }); return true;
      },
      togglePacking(tripName, itemName) {
        _pushUndo();
        const trips = _state.travel.trips || [];
        const q = String(tripName || '').toLowerCase();
        let t = q ? trips.find(x => (x.name || '').toLowerCase().includes(q)) : trips[0];
        if (!t) {
          t = { id: _nextId(), name: tripName || 'Upcoming Trip', status: 'planned', spent: 0, itinerary: [], packing: [] };
          _state.travel.trips.push(t);
        }
        if (!Array.isArray(t.packing)) t.packing = [];
        const iq = String(itemName || '').toLowerCase();
        const existing = t.packing.find(p => (typeof p === 'string' ? p : p.item || '').toLowerCase() === iq);
        if (existing && typeof existing === 'object') existing.done = !existing.done;
        else t.packing.push({ item: itemName, done: true });
        _save(); _emit('travel', 'packing', { tripName: t.name, itemName }); return { ...t };
      }
    },

    // ============================================================
    // ENTERTAINMENT (Domain 16)
    // ============================================================
    entertainment: {
      list(type) {
        let e = _state.entertainment || [];
        if (type) e = e.filter(x => x.type.toLowerCase() === type.toLowerCase());
        return _clone(e);
      },
      add(item) {
        _pushUndo();
        const n = { id: _nextId(), ...item };
        _state.entertainment.push(n); _save(); _emit('entertainment', 'add', n); return n;
      },
      update(id, patch) {
        _pushUndo();
        const e = _state.entertainment.find(e => e.id == id); if (!e) return null;
        Object.assign(e, patch); _save(); _emit('entertainment', 'update', { id, patch }); return { ...e };
      },
      delete(id) {
        _pushUndo(); _state.entertainment = _state.entertainment.filter(e => e.id != id);
        _save(); _emit('entertainment', 'delete', { id }); return true;
      }
    },

    // ============================================================
    // DOCUMENT VAULT (Domain 17)
    // ============================================================
    documents: {
      list() { return _clone(_state.documents || []); },
      add(d) {
        _pushUndo();
        const n = { id: _nextId(), date: _todayIsoIST(), tags: [], ...d };
        _state.documents.push(n); _save(); _emit('documents', 'add', n); return n;
      },
      delete(id) {
        _pushUndo(); _state.documents = _state.documents.filter(d => d.id != id);
        _save(); _emit('documents', 'delete', { id }); return true;
      }
    },

    // ============================================================
    // KNOWLEDGE BASE (Domain 18)
    // ============================================================
    knowledge: {
      list(tag) {
        let notes = _state.knowledge || [];
        if (tag) notes = notes.filter(n => n.tags && n.tags.includes(tag));
        return _clone(notes);
      },
      search(q) {
        const lq = q.toLowerCase();
        return (_state.knowledge || []).filter(n => n.title.toLowerCase().includes(lq) || (n.preview || '').toLowerCase().includes(lq));
      },
      add(note) {
        _pushUndo();
        const n = { id: _nextId(), date: _todayIsoIST(), tags: [], type: 'Note', ...note };
        _state.knowledge.push(n); _save(); _emit('knowledge', 'add', n); return n;
      },
      update(id, patch) {
        _pushUndo();
        const n = _state.knowledge.find(n => n.id == id); if (!n) return null;
        Object.assign(n, patch); _save(); _emit('knowledge', 'update', { id, patch }); return { ...n };
      },
      delete(id) {
        _pushUndo(); _state.knowledge = _state.knowledge.filter(n => n.id != id);
        _save(); _emit('knowledge', 'delete', { id }); return true;
      }
    },

    // ============================================================
    // ROUTINES & HABITS (Domain 19)
    // ============================================================
    routines: {
      get() { return _clone(_state.routines); },
      markDone(type, taskName) {
        _pushUndo();
        const list = _state.routines[type]; if (!list) return null;
        const t = list.find(r => r.task.toLowerCase().includes(taskName.toLowerCase()));
        if (t) t.done = true; _save(); _emit('routines', 'markDone', { type, taskName });
        return t ? { ...t } : null;
      },
      resetDay() {
        _pushUndo();
        ['morning', 'night'].forEach(k => { (_state.routines[k] || []).forEach(r => r.done = false); });
        _save(); _emit('routines', 'reset', null);
      },
      addStep(type, step) {
        _pushUndo();
        if (!_state.routines[type]) _state.routines[type] = [];
        const stepObj = typeof step === 'string' ? { task: step } : (step || {});
        _state.routines[type].push({ done: false, ...stepObj });
        _save(); _emit('routines', 'addStep', { type, step: stepObj });
      }
    },

    // ============================================================
    // DIGITAL LIFE (Domain 20)
    // ============================================================
    digitalLife: {
      get() { return _clone(_state.digitalLife); },
      addSubscription(sub) {
        _pushUndo(); _state.digitalLife.subscriptions.push({ status: 'active', ...sub });
        _save(); _emit('digitalLife', 'add', sub);
      },
      deleteSubscription(name) {
        _pushUndo();
        _state.digitalLife.subscriptions = _state.digitalLife.subscriptions.filter(s => !s.name.toLowerCase().includes(name.toLowerCase()));
        _save(); _emit('digitalLife', 'delete', { name });
      },
      updateSubscription(name, patch) {
        _pushUndo();
        const s = _state.digitalLife.subscriptions.find(s => s.name.toLowerCase().includes(name.toLowerCase()));
        if (s) Object.assign(s, patch); _save(); _emit('digitalLife', 'update', { name, patch });
      }
    },

    // ============================================================
    // ANALYTICS (Domain 21)
    // ============================================================
    analytics: {
      get() { return _clone(_state.analytics); },
      record(domain, value) {
        _pushUndo();
        if (_state.analytics[domain]) {
          _state.analytics[domain].push(value);
          if (_state.analytics[domain].length > 7) _state.analytics[domain].shift();
        }
        _save(); _emit('analytics', 'record', { domain, value });
      }
    },

    // ============================================================
    // UPDATE CENTER (Domain 23)
    // ============================================================
    updates: {
      getStatus() {
        const u = _state.updates || {};
        return {
          systemVersion: u.systemVersion || '5.9.0',
          currentBuild: u.currentBuild || '0ae6137',
          lastCheckedAt: u.lastCheckedAt || new Date().toISOString(),
          historyCount: Array.isArray(u.history) ? u.history.length : 0
        };
      },
      getHistory() {
        return _clone((_state.updates && _state.updates.history) || []);
      },
      recordUpdate(entry) {
        _pushUndo();
        if (!_state.updates) _state.updates = { systemVersion: '5.9.0', history: [] };
        if (!Array.isArray(_state.updates.history)) _state.updates.history = [];
        _state.updates.history.unshift({
          id: entry.id || `upd_${Date.now()}`,
          version: entry.version || '5.9.0',
          description: entry.description || 'Live Hot-Patch Update',
          author: entry.author || 'User',
          timestamp: entry.timestamp || new Date().toISOString(),
          filesCount: Number(entry.filesCount) || 1,
          status: entry.status || 'applied'
        });
        _state.updates.systemVersion = entry.version || _state.updates.systemVersion;
        _save();
        _emit('updates', 'recordUpdate', entry);
        return entry;
      },
      clearHistory() {
        _pushUndo();
        if (_state.updates) _state.updates.history = [];
        _save();
        _emit('updates', 'clearHistory', null);
      }
    },

    // ============================================================
    // AI SUMMARY — rich context snapshot for Gemini system prompt
    // ============================================================
    buildAISummary() {
      const s = _state;
      const todayIso = _todayIsoIST();
      const today = new Date().toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      const nowMonthDay = new Date().toLocaleDateString('en-US', { timeZone: 'Asia/Kolkata', month: 'long', day: 'numeric' });
      const pendingTasks = (s.tasks || []).filter(t => t.status !== 'done').slice(0, 10)
        .map(t => `  - [${t.priority || 'medium'}] ${t.title} (due: ${t.deadline || 'no date'}, project: ${t.project || 'General'})`).join('\n');
      const goals = (s.goals || []).slice(0, 5)
        .map(g => `  - ${g.emoji || ''} ${g.title}: ${g.progress || 0}% complete (target: ${g.target || 'TBD'})`).join('\n');
      const upcomingEvents = (s.calendarEvents || []).filter(e => !e.date || e.date >= todayIso).slice(0, 6)
        .map(e => `  - ${e.date} ${e.time || ''}: ${e.title}`).join('\n');
      const recentTx = (s.finance?.transactions || []).slice(0, 5)
        .map(t => `    ${t.name}: ${t.amount > 0 ? '+' : ''}₹${t.amount} (${t.category || 'General'}, ${t.date || 'recent'})`).join('\n');
      const budgets = (s.finance?.budgets || [])
        .map(b => `  - ${b.category}: ₹${b.spent || 0} / ₹${b.limit || 0}`).join('\n');
      const subjects = (s.study?.subjects || [])
        .map(sub => `  - ${sub.name} [${sub.code || ''}]: ${sub.progress || 0}% done (exam: ${sub.examDate || 'TBD'})`).join('\n');
      const recentWorkouts = (s.fitness?.workouts || []).slice(-3)
        .map(w => `  - ${w.date}: ${w.name}, ${w.duration}min (${w.status})`).join('\n');
      const splitList = (s.fitness?.split || []).map(d => d.name).join(' | ');
      const subsList = (s.digitalLife?.subscriptions || []).filter(x => x.status === 'active')
        .map(x => `  - ${x.name}: ₹${x.amount}/${x.period}`).join('\n');
      const todayBdays = (s.relationships || []).filter(r => r.birthday && r.birthday.toLowerCase().includes(nowMonthDay.toLowerCase()))
        .map(r => r.name);

      return `
TADASHI LIVE DATA SNAPSHOT — ${today} (${todayIso})

[USER]
Name: ${s.user?.name || 'Krishna Singh Chouhan'} (Address as: ${s.user?.preferredName || 'Master'}) | Role: ${s.user?.role || 'BTech CSE · Medicaps University'} | Motto: ${s.user?.motto || 'Discipline should be the key'} | LifeScore: ${s.user?.lifeScore ?? 80}/100

[TASKS — ${(s.tasks || []).filter(t => t.status !== 'done').length} pending, ${(s.tasks || []).filter(t => t.status === 'done').length} done]
${pendingTasks || '  None'}

[GOALS]
${goals || '  None tracked'}

[UPCOMING SCHEDULE EVENTS (from ${todayIso} onward)]
${upcomingEvents || '  No dated overrides; using weekday schedule (05:00 wake, 06:00-08:00 gym, 08:00-09:00 prep, 11:00-18:00 college, 18:00+ flexible)'}

[STUDY]
${subjects || '  None configured for this semester yet'}

[FINANCE]
  Allowance/Income: ₹${s.finance?.monthlyIncome || 0}/mo | Balance: ₹${s.finance?.balance || 0} | Expenses: ₹${s.finance?.monthlyExpenses || 0}/mo | Saved: ₹${s.finance?.savings || 0} (Goal: ₹${s.finance?.savingsGoal || 0}/mo)
${budgets || '  No budgets'}
  Recent transactions:
${recentTx || '  None'}

[FITNESS]
  Height: ${s.fitness?.measurements?.height || 178}cm | Weight: ${s.fitness?.measurements?.weight || 68}kg | Week: ${s.fitness?.weekDone || 0}/${s.fitness?.weeklyGoal || 6} sessions
  Split: ${splitList || '6-day split'}
  Recent workouts:
${recentWorkouts || '  None'}

[NUTRITION TODAY]
  Calories: ${s.nutrition?.today?.calories || 0}/${s.nutrition?.today?.target || 2400}kcal | Protein: ${s.nutrition?.today?.protein || 0}g/${s.nutrition?.today?.proteinTarget || 130}g | Water: ${s.nutrition?.today?.water || 0}L/${s.nutrition?.today?.waterTarget || 3.0}L
  Meals logged: ${(s.nutrition?.meals || []).length}

[WELLBEING & ROUTINES]
  Sleep target: ${s.routines?.sleep?.target || '23:00'} / Wake: ${s.routines?.sleep?.wake || '05:00'} (practical ~${s.routines?.sleep?.lastNight || 6}h) | Morning: ${(s.routines?.morning || []).filter(r => r.done).length}/${(s.routines?.morning || []).length} done

[SHOPPING]
  Buy list pending: ${(s.shopping?.dmartList || []).filter(g => !g.checked).length} items | Wishlist: ${(s.shopping?.wishlist || []).length} items

[RELATIONSHIPS]
  Contacts tracked: ${(s.relationships || []).length}${todayBdays.length ? ` | BIRTHDAY TODAY (${nowMonthDay}): ${todayBdays.join(', ')}` : ''}

[VEHICLE]
  ${s.vehicle?.make ? `${s.vehicle.make} ${s.vehicle.model} | Odo: ${s.vehicle.odometer || 0} km | Next service: ${s.vehicle.nextServiceOdo || 10000} km | ~${s.vehicle.estimatedMileageKmpl || 25} km/L` : 'None'}

[DIGITAL LIFE — Active subscriptions]
${subsList || '  None'}

[KNOWLEDGE & ENTERTAINMENT]
  Knowledge notes: ${(s.knowledge || []).length} | Entertainment: ${(s.entertainment || []).map(e => e.title).join(', ') || 'None'}
`.trim();
    }
  };

  api.init();
  return api;
})();

if (typeof window !== 'undefined') {
  window.DB = DB;
}

