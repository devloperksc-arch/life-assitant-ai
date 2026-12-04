// ============================================================
// TADASHI LifeOS — Dedicated Domain Pages Engine (All 22 Domains)
// Provides respective dedicated pages, real-time progress metrics,
// user direct editing (CRUD & toggles), and AI autonomous control.
// ============================================================

(function (window) {
  'use strict';

  // Local alias for Utils with fallback
  const Utils = window.Utils || (typeof globalThis !== 'undefined' ? globalThis.Utils : null) || {
    escapeHtml: (s) => (s == null ? '' : String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])))
  };

  // Domain Category Colors & Names
  const CATEGORY_META = {
    core: { label: 'Core & Execution', color: '#00d4ff', bg: 'rgba(0,212,255,0.12)' },
    vitality: { label: 'Vitality & Health', color: '#6af7ba', bg: 'rgba(106,247,186,0.12)' },
    living: { label: 'Living & Spaces', color: '#f59e0b', bg: 'rgba(245,158,11,0.12)' },
    systems: { label: 'Systems & Tools', color: '#d0bcff', bg: 'rgba(208,188,255,0.12)' }
  };

  // Master 22 Domains Registry fallback
  const DOMAINS_REGISTRY = [
    { id: 'home', num: '01', name: 'Home Dashboard', cat: 'core', icon: 'dashboard', emoji: '🏠', tag: 'Active Overview', color: '#00d4ff' },
    { id: 'tadashi', num: '02', name: 'TADASHI AI & Voice', cat: 'core', icon: 'neurology', emoji: '🧠', tag: 'Gemini Online', color: '#00d4ff' },
    { id: 'calendar', num: '03', name: 'Schedule & Calendar', cat: 'core', icon: 'calendar_today', emoji: '📅', tag: 'Medicaps Routine', color: '#00d4ff' },
    { id: 'tasks', num: '04', name: 'Tasks & Projects', cat: 'core', icon: 'check_circle', emoji: '✅', tag: 'Remaining Tasks', color: '#00d4ff' },
    { id: 'goals', num: '05', name: 'Goals & OKRs', cat: 'core', icon: 'flag', emoji: '🎯', tag: 'Goals & Milestones', color: '#00d4ff' },
    { id: 'study', num: '06', name: 'Study & Learning', cat: 'core', icon: 'school', emoji: '📚', tag: 'BTech CSE · Sem', color: '#00d4ff' },
    { id: 'fitness', num: '07', name: 'Heavy · Fitness & Workout', cat: 'vitality', icon: 'fitness_center', emoji: '🏋️‍♂️', tag: '6-Day Split', color: '#00d4ff' },
    { id: 'nutrition', num: '08', name: 'Nutrition & Diet', cat: 'vitality', icon: 'restaurant', emoji: '🥗', tag: 'Meal & Hydration', color: '#6af7ba' },
    { id: 'finance', num: '09', name: 'Finance & Wealth', cat: 'vitality', icon: 'payments', emoji: '💰', tag: '₹6k Allowance', color: '#6af7ba' },
    { id: 'wellbeing', num: '10', name: 'Wellbeing & Mood', cat: 'vitality', icon: 'self_improvement', emoji: '🧘', tag: 'Sleep 05:00/23:00', color: '#6af7ba' },
    { id: 'shopping', num: '11', name: 'Shopping & Inventory', cat: 'living', icon: 'shopping_bag', emoji: '🛒', tag: 'AI Buy-List', color: '#f59e0b' },
    { id: 'relationships', num: '12', name: 'Relationships', cat: 'living', icon: 'group', emoji: '👥', tag: 'Birthdays & Family', color: '#f59e0b' },
    { id: 'home-module', num: '13', name: 'Home Care', cat: 'living', icon: 'cottage', emoji: '🏡', tag: 'Room & Chores', color: '#d0bcff' },
    { id: 'vehicle', num: '14', name: 'Vehicle Care', cat: 'living', icon: 'two_wheeler', emoji: '🏍️', tag: 'Classic 350 · 9.3k km', color: '#d0bcff' },
    { id: 'travel', num: '15', name: 'Travel & Trips', cat: 'living', icon: 'flight', emoji: '✈️', tag: '₹1k/mo Trip Fund', color: '#d0bcff' },
    { id: 'entertainment', num: '16', name: 'Entertainment', cat: 'living', icon: 'theater_comedy', emoji: '🎭', tag: 'Atomic Habits & Football', color: '#d0bcff' },
    { id: 'documents', num: '17', name: 'Document Vault', cat: 'systems', icon: 'folder_shared', emoji: '📁', tag: 'Empty Vault', color: '#00d4ff' },
    { id: 'knowledge', num: '18', name: 'Knowledge Base', cat: 'systems', icon: 'lightbulb', emoji: '💡', tag: 'Exam Study Hub', color: '#d0bcff' },
    { id: 'routines', num: '19', name: 'Routines & Habits', cat: 'systems', icon: 'bedtime', emoji: '🌅', tag: '05:00 / 23:00 Target', color: '#6af7ba' },
    { id: 'digital-life', num: '20', name: 'Digital Life', cat: 'systems', icon: 'laptop', emoji: '💻', tag: 'App Connectors', color: '#a8e8ff' },
    { id: 'analytics', num: '21', name: 'System Analytics', cat: 'systems', icon: 'query_stats', emoji: '📊', tag: 'Live Telemetry', color: '#00d4ff' },
    { id: 'settings', num: '22', name: 'Settings & Voice', cat: 'systems', icon: 'settings', emoji: '⚙️', tag: 'Gemini Active', color: '#00d4ff' },
    { id: 'updates', num: '23', name: 'Update Center', cat: 'systems', icon: 'system_update', emoji: '🔄', tag: 'Live Patching', color: '#00d4ff' },
    { id: 'connect', num: '24', name: 'Connect · Phone ↔ PC', cat: 'systems', icon: 'phonelink', emoji: '🔗', tag: 'Live Mic & Data Bridge', color: '#00d4ff' }
  ];
  if (!window.DOMAINS || !window.DOMAINS.length) {
    window.DOMAINS = DOMAINS_REGISTRY;
  }

  // Alias map for consistent domain identification
  const ALIAS_MAP = {
    'homecare': 'home-module',
    'vault': 'documents',
    'digital': 'digital-life',
    'update-center': 'updates',
    'update': 'updates',
    'patch': 'updates',
    'ota': 'updates',
    'phone-connect': 'connect',
    'pc-connect': 'connect',
    'bridge': 'connect'
  };

  function normalizeDomainId(id) {
    if (!id) return 'home';
    const clean = id.toLowerCase().trim();
    return ALIAS_MAP[clean] || clean;
  }

  // Active page state
  let currentDomainId = 'home';

  // Master open function
  function openDomainPage(id, pushHistory = true) {
    const cleanId = (id || '').toLowerCase().trim();
    if (cleanId === 'manage' || cleanId === 'domains' || cleanId === 'view-manage' || cleanId === 'all-domains') {
      return returnToDomainsHub(pushHistory);
    }
    const domainId = normalizeDomainId(id);
    currentDomainId = domainId;
    if (typeof window !== 'undefined') window._activeDomainPageId = domainId;

    // Desktop view switching: unconditionally activate #view-domain-page
    if (typeof window.switchTab === 'function') {
      try { window.switchTab('view-domain-page', false); } catch (e) { }
    }
    document.querySelectorAll('.view-panel').forEach(p => {
      if (p.id !== 'view-domain-page') {
        p.classList.add('panel-hidden');
        p.style.display = 'none';
      }
    });
    const target = document.getElementById('view-domain-page');
    if (target) {
      target.classList.remove('panel-hidden');
      target.classList.remove('hidden');
      target.style.display = 'block';
    }

    // Only update mobile view if on mobile screen
    if (window.innerWidth < 1024) {
      const mobileModal = document.getElementById('mobile-domains-modal');
      if (mobileModal) {
        mobileModal.classList.add('hidden');
        mobileModal.classList.remove('flex');
      }
      const mobileDomainView = document.getElementById('mobile-domain-view');
      if (mobileDomainView) {
        mobileDomainView.classList.remove('hidden');
      }
    }

    // Render the page contents immediately for smooth navigation
    _doRenderDomainPage(domainId);

    // Hide redundant generic HUD subbar on dedicated domain pages to remove empty top space
    const hud = document.getElementById('hud-subbar');
    if (hud) hud.style.display = 'none';

    // Scroll instantly to top of main workspace
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    const mainEl = document.querySelector('#desktop-app main') || document.querySelector('main');
    if (mainEl) mainEl.scrollTop = 0;

    // Push browser history so clicking Chrome Back returns to the previous view instead of leaving
    if (pushHistory) {
      try {
        if (window.location.hash !== '#' + domainId) {
          history.pushState({ type: 'domain', id: domainId }, '', '#' + domainId);
        }
      } catch (e) { }
    }
  }

  // Master render function (coalesced with requestAnimationFrame)
  let _renderRaf = null;
  let _pendingDomainId = null;

  function renderDomainPage(id) {
    _pendingDomainId = id || currentDomainId;
    if (_renderRaf) return;
    if (typeof requestAnimationFrame === 'function') {
      _renderRaf = requestAnimationFrame(() => {
        _renderRaf = null;
        if (_pendingDomainId) _doRenderDomainPage(_pendingDomainId);
      });
    } else {
      if (_pendingDomainId) _doRenderDomainPage(_pendingDomainId);
    }
  }

  function _doRenderDomainPage(id) {
    const domainId = normalizeDomainId(id);
    const domain = (window.DOMAINS || []).find(d => d.id === domainId) || {
      id: domainId, num: '00', name: domainId.toUpperCase(), cat: 'core', icon: 'dashboard', emoji: '❖', color: '#00d4ff'
    };

    const container = document.getElementById('view-domain-page');
    const mobileContainer = document.getElementById('mobile-domain-view-content');
    if (!container && !mobileContainer) return;

    // Preserve scroll position and active input state across renders
    let activeInputId = null;
    let activeInputValue = null;
    let activeSelectionStart = null;
    let activeSelectionEnd = null;
    if (typeof document !== 'undefined' && document.activeElement && document.activeElement.tagName === 'INPUT') {
      activeInputId = document.activeElement.id;
      activeInputValue = document.activeElement.value;
      try {
        activeSelectionStart = document.activeElement.selectionStart;
        activeSelectionEnd = document.activeElement.selectionEnd;
      } catch (e) { }
    }
    const prevScrollY = (typeof window !== 'undefined') ? window.scrollY : 0;

    // Build the respective domain content
    const contentHtml = getDomainSpecificHtml(domainId, domain);

    const renderedHtml = `
      <!-- Domain Top Navigation Bar & Breadcrumb -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-outline-variant/15">
        <div class="flex items-center gap-3">
          <button onclick="returnToDomainsHub()" class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-surface hover:bg-surface-container border border-outline-variant/25 text-xs font-mono text-outline hover:text-white transition-all active:scale-95 group">
            <span class="material-symbols-outlined text-[16px] group-hover:-translate-x-0.5 transition-transform">arrow_back</span>
            <span>All Domains Hub</span>
          </button>
          <span class="text-outline/40">/</span>
          <div class="flex items-center gap-2">
            <span class="text-sm font-mono font-semibold" style="color:${domain.color}">${domain.num} · ${domain.name}</span>
            <span class="text-[10px] px-2 py-0.5 rounded-full font-mono uppercase tracking-wider font-semibold" style="background:${CATEGORY_META[domain.cat]?.bg || 'rgba(0,212,255,0.1)'};color:${CATEGORY_META[domain.cat]?.color || '#00d4ff'};border:1px solid ${CATEGORY_META[domain.cat]?.color || '#00d4ff'}30">
              ${CATEGORY_META[domain.cat]?.label || domain.cat}
            </span>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <div class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-container-lowest/80 border border-outline-variant/20 text-xs font-mono">
            <span class="w-2 h-2 rounded-full animate-pulse" style="background:${domain.color}"></span>
            <span class="text-outline">TADASHI AI Control:</span>
            <span class="text-tertiary font-semibold">Active</span>
          </div>
          <button onclick="quickDomainAIHelp('${domainId}')" class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-primary-container/20 to-secondary-container/20 border border-primary-container/40 text-primary-container hover:border-primary-container text-xs font-mono font-semibold transition-all active:scale-95 shadow-[0_0_12px_rgba(0,212,255,0.15)]">
            <span class="material-symbols-outlined text-[16px]">smart_toy</span>
            <span>AI Copilot</span>
          </button>
        </div>
      </div>

      <!-- Domain Hero Banner (Optimized radial gradient background) -->
      <div class="relative rounded-2xl glass-surface p-6 border border-outline-variant/20 overflow-hidden shadow-2xl" style="background: radial-gradient(240px 240px at 100% 0%, ${domain.color}25, transparent 70%), rgba(14, 18, 30, 0.92);">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-5 relative z-10">
          <div class="flex items-center gap-4">
            <div class="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl shadow-lg border border-white/10 shrink-0" style="background:${domain.color}20;color:${domain.color}">
              <span class="material-symbols-outlined text-[36px]" style="font-variation-settings:'FILL' 1">${domain.icon}</span>
            </div>
            <div>
              <div class="flex items-center gap-2">
                <h1 class="text-2xl font-bold text-white tracking-tight">${domain.name}</h1>
                <span class="text-xl">${domain.emoji}</span>
              </div>
              <p class="text-xs text-outline mt-1 font-mono max-w-xl">
                ${getDomainDescription(domainId)}
              </p>
            </div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button onclick="openDomainAddModal('${domainId}')" class="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-container text-surface-container-lowest font-mono text-xs font-bold hover:bg-surface-tint cyan-glow active:scale-95 transition-all shadow-[0_0_18px_rgba(0,212,255,0.3)]">
              <span class="material-symbols-outlined text-[18px]">add_circle</span>
              <span>+ Add ${getDomainAddLabel(domainId)}</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Domain Respective Interactive Body -->
      ${contentHtml}

      <!-- AI Autonomous Copilot & Edit Box -->
      <div class="rounded-2xl glass-surface p-6 border border-primary-container/25 shadow-xl relative overflow-hidden">
        <div class="flex items-center justify-between mb-3">
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-primary-container text-[22px]">auto_fix_high</span>
            <h3 class="text-base font-semibold text-white">TADASHI AI Autonomous Copilot · ${domain.name}</h3>
          </div>
          <span class="text-[10px] font-mono px-2.5 py-1 rounded-full bg-secondary-container/30 text-secondary border border-secondary/40 font-semibold tracking-wider">
            LOCAL I/O + AI COPILOT
          </span>
        </div>
        <p class="text-xs text-outline font-mono mb-4">
          Data input, edits &amp; retrieval run locally across all 24 domains with zero API key needed. Generative planning &amp; rescheduling use your AI key.
        </p>

        <!-- Domain-Specific AI Quick Actions -->
        <div class="flex flex-wrap gap-2.5 mb-4" id="ai-quick-actions-${domainId}">
          ${getDomainAIActionButtons(domainId)}
        </div>

        <!-- AI / Local Command Form -->
        <div class="flex flex-wrap items-center gap-2">
          <div class="relative flex-1 min-w-[200px]">
            <span class="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-primary-container text-[18px]">chat</span>
            <input type="text" id="domain-ai-prompt-${domainId}" placeholder="Local command (add/show/done/undo — zero API) or use Ask AI to plan..." 
                   class="w-full bg-surface-container-lowest/80 border border-outline-variant/30 focus:border-primary-container rounded-xl pl-10 pr-4 py-3 text-xs text-white placeholder:text-outline/50 font-mono outline-none transition-colors"
                   onkeydown="if(event.key==='Enter') executeDomainAIPrompt('${domainId}', { allowAI: false })" />
          </div>
          <button onclick="executeDomainAIPrompt('${domainId}', { allowAI: false })" class="px-4 py-3 rounded-xl bg-gradient-to-r from-primary-container to-surface-tint text-surface-container-lowest font-mono text-xs font-bold cyan-glow hover:opacity-95 active:scale-95 transition-all flex items-center gap-1.5 shrink-0">
            <span>Run Local</span>
            <span class="material-symbols-outlined text-[16px]">bolt</span>
          </button>
          <button onclick="executeDomainAIPrompt('${domainId}', { allowAI: true })" class="px-4 py-3 rounded-xl bg-secondary-container/40 hover:bg-secondary-container/60 text-secondary border border-secondary/40 font-mono text-xs font-bold active:scale-95 transition-all flex items-center gap-1.5 shrink-0">
            <span>Ask AI</span>
            <span class="material-symbols-outlined text-[16px]">auto_awesome</span>
          </button>
          <button id="domain-ai-stop-${domainId}" onclick="stopDomainAIPrompt('${domainId}')" class="hidden px-3 py-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 text-rose-300 border border-rose-500/40 font-mono text-xs font-bold active:scale-95 transition-all flex items-center gap-1 shrink-0">
            <span class="material-symbols-outlined text-[16px]">stop_circle</span>
            <span>Stop</span>
          </button>
        </div>
        <div id="domain-ai-output-${domainId}" class="${(_domainOutputCache && _domainOutputCache[domainId]) ? '' : 'hidden '}mt-3 p-3.5 rounded-xl bg-surface-container-lowest/90 border border-primary-container/25 text-xs font-mono text-on-surface whitespace-pre-wrap break-words">${(_domainOutputCache && _domainOutputCache[domainId]) ? Utils.escapeHtml(_domainOutputCache[domainId]) : ''}</div>
      </div>
    `;

    // Render strictly into the active visible container; avoid mutating inactive tree unless needed
    const isMobileViewport = (typeof window !== 'undefined' && typeof window.innerWidth === 'number' && window.innerWidth < 1024);
    if (isMobileViewport && mobileContainer) {
      if (container && container.childElementCount > 0) container.innerHTML = '';
      mobileContainer.innerHTML = renderedHtml;
    } else if (container) {
      if (mobileContainer && mobileContainer.childElementCount > 0) mobileContainer.innerHTML = '';
      container.innerHTML = renderedHtml;
    } else if (mobileContainer) {
      mobileContainer.innerHTML = renderedHtml;
    }

    // Restore scroll position
    if (typeof window !== 'undefined' && prevScrollY > 0) {
      window.scrollTo(0, prevScrollY);
    }

    // Restore active input focus and text
    if (activeInputId) {
      const inputEl = document.getElementById(activeInputId);
      if (inputEl) {
        if (activeInputValue !== null && inputEl.value !== activeInputValue) {
          inputEl.value = activeInputValue;
        }
        try {
          inputEl.focus();
          if (activeSelectionStart !== null && activeSelectionEnd !== null) {
            inputEl.setSelectionRange(activeSelectionStart, activeSelectionEnd);
          }
        } catch (e) { }
      }
    }

    if (domainId === 'connect' && typeof window.initConnectDomainUI === 'function') {
      setTimeout(() => window.initConnectDomainUI(), 0);
    } else if (typeof window.stopConnectDomainLoops === 'function') {
      window.stopConnectDomainLoops();
    }
  }

  // Handle screen resize across 1024px break
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    try {
      const mq = window.matchMedia('(min-width: 1024px)');
      if (mq.addEventListener) {
        mq.addEventListener('change', () => {
          if (currentDomainId) _doRenderDomainPage(currentDomainId);
        });
      }
    } catch (e) { }
  }

  function returnToDomainsHub(pushHistory = true) {
    const hud = document.getElementById('hud-subbar');
    if (hud) hud.style.display = 'flex';
    if (typeof window.switchTab === 'function') {
      window.switchTab('view-manage', false);
    } else {
      document.querySelectorAll('.view-panel').forEach(p => {
        p.classList.add('panel-hidden');
        p.style.display = '';
      });
      const target = document.getElementById('view-manage');
      if (target) {
        target.classList.remove('panel-hidden');
        target.classList.remove('hidden');
        target.style.display = '';
      }
    }
    const mobileDomainView = document.getElementById('mobile-domain-view');
    if (mobileDomainView) mobileDomainView.classList.add('hidden');
    if (pushHistory) {
      try { history.pushState({ type: 'tab', id: 'view-manage' }, '', '#manage'); } catch (e) { }
    }
  }

  function getDomainDescription(id) {
    const descs = {
      'home': 'Central executive cockpit, priority matrix, cognitive energy tracking, and unified daily telemetry.',
      'tadashi': 'Autonomous conversational intelligence with speech synthesis, function calling, and invariant safety.',
      'calendar': 'Energy-aligned time blocking, conflict avoidance, dynamic scheduling, and event agenda.',
      'tasks': 'Prioritized commitment pipeline, project hierarchies, sprint velocity, and task completion.',
      'goals': 'Quarterly objectives, measurable key results (OKRs), milestone tracking, and completion telemetry.',
      'study': 'Artificial Intelligence, Expert Systems, Software Engineering, Computer Networks, and Python LeetCode 150 roadmap.',
      'fitness': 'HEAVY workout tracker: live log sets x reps x kg, rest timer, Big 4 PRs, 1RM calculator & routine splits.',
      'nutrition': 'Caloric & macronutrient balance, clean hydration tracking, meal timing, and dietary planning.',
      'finance': 'Monthly budget allocations, liquid net balance, transaction categorization, and savings goals.',
      'wellbeing': 'Emotional equilibrium, daily mood check-ins, sleep architecture, and stress recovery intervals.',
      'shopping': 'Smart inventory tracking, grocery essentials, and prioritized wishlist items with budget estimates.',
      'relationships': 'Interaction cadences, meaningful touchpoints, milestone alerts, and contact interaction notes.',
      'home-module': 'Household maintenance schedules, cleaning rotations, appliance care, and utility tracking.',
      'vehicle': 'Odometer telemetry, fuel efficiency logs, service countdowns, and maintenance records.',
      'travel': 'Upcoming trip itineraries, interactive packing checklists, flight reservations, and trip timelines.',
      'entertainment': 'Reading lists with progress percentage, movie watchlists, media backlogs, and recreational balance.',
      'documents': 'Encrypted document vault, expiration alert timelines, categorization, and digital backups.',
      'knowledge': 'Second-brain digital garden, concept synthesis, reference notes, and study bookmarks.',
      'routines': 'Morning wake protocols, evening neuro-reset, habit streaks, and behavioral consistency design.',
      'digital-life': 'Active subscription audits, cloud storage hygiene, digital clutter reduction, and tool management.',
      'analytics': 'Holistic Life Quality Index (84/100), domain health balance radar, and predictive trend metrics.',
      'settings': 'Google Gemini API configuration, voice parameters, autonomy thresholds, and database management.',
      'connect': 'Live Phone ↔ Laptop link: speak into phone microphone to stream live transcripts onto laptop and transfer data across devices.'
    };
    return descs[id] || 'Dedicated domain management for your autonomous LifeOS.';
  }

  function getDomainAddLabel(id) {
    const labels = {
      'tasks': 'Task',
      'goals': 'Goal',
      'calendar': 'Event',
      'fitness': 'Workout',
      'nutrition': 'Meal',
      'finance': 'Transaction',
      'study': 'Topic / Task',
      'shopping': 'Item',
      'relationships': 'Contact',
      'home-module': 'Chore',
      'vehicle': 'Fuel Log',
      'travel': 'Packing Item',
      'entertainment': 'Media',
      'documents': 'Document',
      'knowledge': 'Note',
      'routines': 'Habit',
      'digital-life': 'Subscription',
      'wellbeing': 'Mood Check-in',
      'analytics': 'Telemetry Metric',
      'settings': 'API Config',
      'connect': 'Pairing URI',
      'home': 'Priority Item',
      'tadashi': 'Memory Fact'
    };
    return labels[id] || 'Entry';
  }

  // Domain AI Quick Action Buttons
  function getDomainAIActionButtons(id) {
    const actionsMap = {
      'home': [
        { label: '⚡ AI: Re-prioritize Daily Matrix', prompt: 'Re-prioritize my tasks for today based on high energy in the morning, LeetCode 150 practice, and AI project milestones.' },
        { label: '⚡ AI: Generate Life Debrief', prompt: 'Give me an executive debrief of my LifeOS across all active domains.' },
        { label: '⚡ AI: Optimize Cognitive Load', prompt: 'Analyze my current schedule and reduce context switching.' }
      ],
      'tadashi': [
        { label: '⚡ AI: Run Holistic Life Audit', prompt: 'Perform an invariant audit across all 23 domains and detect potential conflicts.' },
        { label: '⚡ AI: Memory Context Summary', prompt: 'Summarize all persistent memory items loaded into your neural context.' },
        { label: '⚡ AI: Proactive Replanning', prompt: 'Review my upcoming deadlines and propose proactive schedule adjustments.' }
      ],
      'calendar': [
        { label: '⚡ AI: Auto-Block 2h Focus Time', prompt: 'Find the optimal 2-hour free block today and schedule an AI & LeetCode 150 Deep Focus block.' },
        { label: '⚡ AI: Resolve Schedule Collisions', prompt: 'Detect any overlapping events or tight buffers in my schedule and resolve them.' },
        { label: '⚡ AI: Align Schedule with Energy', prompt: 'Adjust my time blocks so heavy cognitive work happens during my peak energy hours.' }
      ],
      'tasks': [
        { label: '⚡ AI: Prioritize Backlog by Urgency', prompt: 'Reorder all pending tasks by urgency and impact for my upcoming exam and commitments.' },
        { label: '⚡ AI: LeetCode 150 Sprint Breakdown', prompt: 'Break down my LeetCode Python 150 practice into 3 actionable problems today.' },
        { label: '⚡ AI: Auto-Complete Finished Tasks', prompt: 'Review completed items and mark verified tasks as done.' }
      ],
      'goals': [
        { label: '⚡ AI: Generate Actionable Milestones', prompt: 'Generate 3 high-impact milestones for my active quarterly goals.' },
        { label: '⚡ AI: Check OKR Feasibility', prompt: 'Evaluate whether my goal deadlines are realistic given my current velocity.' },
        { label: '⚡ AI: Accelerate Lagging Goal', prompt: 'Identify the goal with the lowest progress and propose immediate catch-up actions.' }
      ],
      'study': [
        { label: '⚡ AI: 7-Day AI & Expert Systems Plan', prompt: 'Generate a day-by-day revision schedule for Artificial Intelligence and Expert Systems covering Heuristics, Forward/Backward Chaining, and Knowledge Bases.' },
        { label: '⚡ AI: 5 LeetCode & Python Cards', prompt: 'Create 5 quick flashcard questions and answers on Python collections, Tree traversals, and Two-Pointer patterns.' },
        { label: '⚡ AI: Log 45m Focus Session', prompt: 'Record a completed 45-minute deep focus study block on Artificial Intelligence and Python LeetCode 150.' }
      ],
      'fitness': [
        { label: '⚡ AI: Progressive Overload Plan', prompt: 'Calculate the next weight targets for Bench Press and Squats using progressive overload.' },
        { label: '⚡ AI: Auto-Adjust for High Fatigue', prompt: 'I feel high fatigue today. Adjust my Push Day workout to reduce CNS strain.' },
        { label: '⚡ AI: Log Today\'s Workout Completed', prompt: 'Mark today\'s workout as completed with 520 kcal burned and log personal records.' }
      ],
      'nutrition': [
        { label: '⚡ AI: High-Protein Dinner Suggestion', prompt: 'Suggest a healthy 450 kcal dinner with at least 35g of protein using clean ingredients.' },
        { label: '⚡ AI: Auto-Log +500ml Water', prompt: 'Log 500ml of hydration in my nutrition tracker.' },
        { label: '⚡ AI: Balance Remaining Macros', prompt: 'Calculate remaining calories and macros needed to hit my 2,200 kcal target today.' }
      ],
      'finance': [
        { label: '⚡ AI: Calculate Safe-to-Spend', prompt: 'Calculate my daily safe-to-spend limit for the rest of this month based on my ₹50k budget.' },
        { label: '⚡ AI: Audit Discretionary Spend', prompt: 'Identify the top 3 categories where I spent the most money this month.' },
        { label: '⚡ AI: Log ₹450 Grocery Expense', prompt: 'Log an expense of ₹450 under Groceries category.' }
      ],
      'wellbeing': [
        { label: '⚡ AI: Evening Neuro-Reset Debrief', prompt: 'Guide me through a 2-minute evening mental wind-down debrief.' },
        { label: '⚡ AI: Stress Mitigation Protocol', prompt: 'Analyze my current stress indicators and suggest 3 rapid relaxation techniques.' },
        { label: '⚡ AI: Log Mood 4/5 (Optimal)', prompt: 'Record today\'s mood score as 4/5 (Optimal & Focused).' }
      ],
      'shopping': [
        { label: '⚡ AI: Generate Grocery List from Diet', prompt: 'Generate a shopping list with essential groceries needed for high-protein meals this week.' },
        { label: '⚡ AI: Pantry Restock Prediction', prompt: 'Predict which pantry items need restocking based on weekly consumption.' },
        { label: '⚡ AI: Price Watch on Wishlist', prompt: 'Check if any items on my wishlist have upcoming discount periods.' }
      ],
      'relationships': [
        { label: '⚡ AI: Draft Birthday Call Talking Points', prompt: 'Give me 3 heartwarming talking points and birthday wishes for my Mom\'s call tonight.' },
        { label: '⚡ AI: Check Overdue Touchpoints', prompt: 'Check which friends or family members I haven\'t reached out to in over 2 weeks.' },
        { label: '⚡ AI: Log Call with Mom', prompt: 'Log completed 15-minute phone call with Mom under Relationships.' }
      ],
      'home-module': [
        { label: '⚡ AI: Optimize Chore Rotation', prompt: 'Create an optimized cleaning chore schedule that does not conflict with my exam hours.' },
        { label: '⚡ AI: Appliance Care Checklist', prompt: 'Generate a monthly preventative maintenance checklist for household appliances.' },
        { label: '⚡ AI: Mark Room Cleaning Done', prompt: 'Mark room cleaning and laundry chores as completed.' }
      ],
      'vehicle': [
        { label: '⚡ AI: 15-Day Wash & Lube Reminder', prompt: 'Check days remaining until next 15-day pressure wash and Motul chain lube for my Royal Enfield Classic 350.' },
        { label: '⚡ AI: Weekend Ride & Leave Plan', prompt: 'Analyze upcoming weekend ride to Lonavala or Goa and remind me to apply for work/casual leave in advance.' },
        { label: '⚡ AI: Classic 350 Service Check', prompt: 'Review my Royal Enfield Classic 350 odometer (8,420 km) and give recommendations for the upcoming 10,000 km service.' }
      ],
      'travel': [
        { label: '⚡ AI: Tailor Goa Packing Checklist', prompt: 'Review my Goa trip packing list and add essentials for coastal weather and beach sports.' },
        { label: '⚡ AI: Optimize 4-Day Itinerary', prompt: 'Refine the 4-day Goa itinerary to balance relaxation, cafes, and scenic sightseeing.' },
        { label: '⚡ AI: Check All Travel Documents', prompt: 'Verify that all necessary tickets, IDs, and hotel vouchers are ready.' }
      ],
      'entertainment': [
        { label: '⚡ AI: Recommend Next Sci-Fi Book', prompt: 'Recommend a compelling sci-fi book similar to Project Hail Mary and Three-Body Problem.' },
        { label: '⚡ AI: Curate 2h Movie Watchlist', prompt: 'Suggest 2 top-tier thriller or sci-fi movies for a weekend unwind.' },
        { label: '⚡ AI: Log Reading 25 Pages', prompt: 'Log 25 pages read in Designing Data-Intensive Applications.' }
      ],
      'documents': [
        { label: '⚡ AI: Document Expiry Audit', prompt: 'Scan all registered documents in the vault and identify any expiring within 60 days.' },
        { label: '⚡ AI: Security & Redundancy Check', prompt: 'Verify that essential documents (Passport, Aadhaar, Transcripts) have secure backup status.' },
        { label: '⚡ AI: Organize Document Tags', prompt: 'Standardize tags and categories across all personal and legal documents.' }
      ],
      'knowledge': [
        { label: '⚡ AI: Synthesize OS Knowledge Graph', prompt: 'Create a conceptual summary linking Paging, TLB, Page Faults, and Thrashing.' },
        { label: '⚡ AI: Extract Action Items from Notes', prompt: 'Scan recent study notes and extract key review questions for this week.' },
        { label: '⚡ AI: Quick Capture Key Insight', prompt: 'Create a new knowledge note on Little\'s Law and Queuing Theory.' }
      ],
      'routines': [
        { label: '⚡ AI: Optimize Morning Protocol', prompt: 'Adjust my morning wake protocol for peak focus and alertness.' },
        { label: '⚡ AI: Habit Stacking Recommendation', prompt: 'Recommend a habit stacking combination to link stretching with my morning coffee.' },
        { label: '⚡ AI: Mark Morning Routine Done', prompt: 'Mark all 4 morning protocol steps as completed for today.' }
      ],
      'digital-life': [
        { label: '⚡ AI: Subscription Value Audit', prompt: 'Analyze my 5 active subscriptions and suggest potential bundling or cancellation options.' },
        { label: '⚡ AI: Cloud Storage Cleanup Guide', prompt: 'Identify strategies to free up 20 GB of cloud storage without losing data.' },
        { label: '⚡ AI: Digital Declutter Tasks', prompt: 'Generate 3 high-impact digital hygiene tasks for this week.' }
      ],
      'analytics': [
        { label: '⚡ AI: Deep Cross-Domain Audit', prompt: 'Execute a holistic cross-domain telemetry analysis and provide a life balance index.' },
        { label: '⚡ AI: Weekly Executive Debrief', prompt: 'Generate a comprehensive weekly summary of achievements, risks, and velocity.' },
        { label: '⚡ AI: Re-calculate LifeScore', prompt: 'Re-compute my overall Life Score based on current task, health, and budget data.' }
      ],
      'settings': [
        { label: '⚡ AI: Run Neural Link Diagnostic', prompt: 'Test all 15 Gemini function calling tools and confirm database read/write integrity.' },
        { label: '⚡ AI: Test Voice Synthesis Link', prompt: 'Run a speech synthesis diagnostic test and confirm audio output.' },
        { label: '⚡ AI: Optimize System Autonomy', prompt: 'Recommend autonomy thresholds for automated calendar replanning and task triage.' }
      ]
    };

    const actions = actionsMap[id] || [
      { label: `⚡ AI: Optimize ${id}`, prompt: `Optimize my ${id} domain and report progress.` },
      { label: `⚡ AI: Summarize Status`, prompt: `Give me a full status report on ${id}.` }
    ];

    return actions.map(act => `
      <button onclick="executeDomainAIAction('${id}', '${encodeURIComponent(act.prompt)}')" 
              class="px-3 py-1.5 rounded-xl glass-surface hover:bg-surface-container border border-primary-container/20 hover:border-primary-container/40 text-xs font-mono text-on-surface hover:text-primary-container transition-all active:scale-95 flex items-center gap-1.5">
        <span>${act.label}</span>
      </button>
    `).join('');
  }

  // Execute AI action from quick button (explicitly allowed as Ask AI when generative)
  window.executeDomainAIAction = function (domainId, encodedPrompt) {
    const prompt = decodeURIComponent(encodedPrompt);
    const inputEl = document.getElementById(`domain-ai-prompt-${domainId}`);
    if (inputEl) inputEl.value = prompt;
    executeDomainAIPrompt(domainId, { allowAI: true });
  };

  const _domainOutputCache = {};
  const _domainAbortControllers = {};

  function _setDomainOutput(domainId, text) {
    _domainOutputCache[domainId] = text || '';
    const box = document.getElementById(`domain-ai-output-${domainId}`);
    if (box) {
      if (text) {
        box.textContent = text;
        box.classList.remove('hidden');
      } else {
        box.textContent = '';
        box.classList.add('hidden');
      }
    }
  }

  window.stopDomainAIPrompt = function (domainId) {
    const ctrl = _domainAbortControllers[domainId];
    if (ctrl) {
      try { ctrl.abort(); } catch (_) {}
      delete _domainAbortControllers[domainId];
    }
    const stopBtn = document.getElementById(`domain-ai-stop-${domainId}`);
    if (stopBtn) stopBtn.classList.add('hidden');
  };

  // Execute prompt typed into input (Local deterministic first; Gemini strictly on explicit Ask AI)
  window.executeDomainAIPrompt = async function (domainId, options = {}) {
    const inputEl = document.getElementById(`domain-ai-prompt-${domainId}`);
    if (!inputEl) return;
    const prompt = inputEl.value.trim();
    if (!prompt) {
      if (typeof window.showToast === 'function') window.showToast('Please enter an instruction for TADASHI');
      return;
    }

    const allowAI = Boolean(options && options.allowAI);
    const localEngine = window.LocalCommandEngine;
    if (localEngine && typeof localEngine.tryHandle === 'function') {
      const localRes = localEngine.tryHandle(prompt, {
        activeDomainId: domainId,
        selectedTaskId: window._selectedTaskId || null,
        onConfirmationRequest: (req) => {
          return typeof window.confirm === 'function'
            ? window.confirm(`Confirm destructive action?\n\n${req.action || req.command}\n\nClick Cancel to leave data unchanged.`)
            : false;
        }
      });
      if (localRes && localRes.handled) {
        _setDomainOutput(domainId, localRes.reply || 'Done.');
        inputEl.value = '';
        if (window.Voice && typeof window.Voice.speak === 'function' && localRes.mode === 'mutation') {
          window.Voice.speak(String(localRes.reply || '').replace(/[*#`_]/g, '').slice(0, 120));
        }
        if (typeof window.showToast === 'function') {
          const toastMsg = localRes.status === 'cancelled'
            ? 'Action cancelled. Data left unchanged.'
            : (localRes.needsClarification ? 'Please clarify before saving.' : `⚡ Local action on ${domainId}`);
          window.showToast(toastMsg);
        }
        if (localRes.mode === 'mutation') renderDomainPage(domainId);
        return;
      }

      if (!allowAI) {
        _setDomainOutput(
          domainId,
          localRes && localRes.status === 'ask_ai_recommended'
            ? `This request requires AI reasoning ("${prompt}"). Click Ask AI to run it with Gemini.`
            : `Unsupported local command: "${prompt}". Try \`add task ...\`, \`done task ...\`, \`show ${domainId}\`, or click Ask AI.`
        );
        return;
      }
    }

    if (!allowAI) return;

    window.stopDomainAIPrompt(domainId);
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    if (controller) _domainAbortControllers[domainId] = controller;
    const stopBtn = document.getElementById(`domain-ai-stop-${domainId}`);
    if (stopBtn) stopBtn.classList.remove('hidden');

    _setDomainOutput(domainId, 'Connecting to Gemini...');

    try {
      if (window.AI && typeof window.AI.chat === 'function') {
        let modelMeta = null;
        let lastRender = 0;
        const reply = await window.AI.chat(prompt, window.chatHistory || [], {
          activeDomainId: domainId,
          allowAI: true,
          signal: controller ? controller.signal : undefined,
          onProgress: (statusText) => _setDomainOutput(domainId, statusText),
          onToken: (_delta, acc, meta) => {
            modelMeta = meta;
            const now = performance.now();
            if (now - lastRender > 40) {
              lastRender = now;
              const prefix = meta && meta.modelUsed ? `[${meta.modelUsed}${meta.wasFallback ? ' (fallback)' : ''}]\n\n` : '';
              _setDomainOutput(domainId, prefix + acc);
            }
          },
          onMeta: (m) => { modelMeta = m; }
        });
        const label = modelMeta && modelMeta.modelUsed ? `[${modelMeta.modelUsed}${modelMeta.wasFallback ? ' · fallback' : ''}]\n\n` : '';
        _setDomainOutput(domainId, label + reply);
        if (window.Voice && typeof window.Voice.speak === 'function') {
          window.Voice.speak(reply.slice(0, 140));
        }
      } else {
        throw new Error('AI module not loaded.');
      }
    } catch (err) {
      if (err && err.code === 'ABORTED') {
        const cur = _domainOutputCache[domainId] || '';
        _setDomainOutput(domainId, `${cur}\n\n[Stopped by user — no tools or changes were applied]`);
      } else {
        const errMsg = (err && err.message) ? err.message : 'Unable to reach AI provider.';
        _setDomainOutput(domainId, `ℹ️ Ask AI (${(err && err.code) || 'ERROR'}): ${errMsg}`);
        if (typeof window.showToast === 'function') {
          window.showToast(errMsg.slice(0, 90));
        }
      }
    } finally {
      delete _domainAbortControllers[domainId];
      if (stopBtn) stopBtn.classList.add('hidden');
      inputEl.value = '';
    }
  };

  // Safe local fallback helper kept for legacy callers
  function executeSimulatedAIAction(domainId, prompt) {
    if (window.LocalCommandEngine && typeof window.LocalCommandEngine.tryHandle === 'function') {
      const res = window.LocalCommandEngine.tryHandle(prompt, { activeDomainId: domainId, forceLocal: true });
      if (res && res.handled) {
        _setDomainOutput(domainId, res.reply || '');
        if (typeof window.showToast === 'function') window.showToast(`⚡ Updated ${domainId} locally!`);
        return res;
      }
    }
  }

  // Quick Help Trigger
  window.quickDomainAIHelp = function (domainId) {
    if (typeof window.switchTab === 'function') {
      if (typeof window.populatePrompt === 'function') {
        window.populatePrompt(`Analyze my current ${domainId} domain status and provide 3 immediate autonomous optimizations.`);
      }
      window.switchTab('view-tadashi');
    }
  };

  // Quick Add Item Modal for any domain
  window.openDomainAddModal = function (domainId) {
    const label = getDomainAddLabel(domainId);
    const title = prompt(`Enter new ${label} for ${domainId.toUpperCase()}:`, `New ${label}`);
    if (!title) return;

    const db = window.DB;
    if (!db) return;

    if (domainId === 'tasks') {
      db.tasks.add({ title: title, project: 'General', priority: 'medium' });
    } else if (domainId === 'goals') {
      db.goals.add({ title: title, category: 'Personal', target: '2026-12-31', progress: 10 });
    } else if (domainId === 'finance') {
      const amtStr = prompt('Enter Amount (negative for expense, positive for income):', '-500');
      const amt = parseFloat(amtStr) || -500;
      db.finance.addTransaction({ name: title, amount: amt, category: 'General' });
    } else if (domainId === 'shopping') {
      db.shopping.addDmartItem({ item: title, category: 'Groceries', qty: '1 unit', estPrice: 150 });
    } else if (domainId === 'study') {
      db.study.addSubject({ name: title, code: 'STUDY-101', progress: 0 });
    } else if (domainId === 'fitness') {
      db.fitness.logWorkout({ name: title, duration: 45, calories: 400 });
    } else if (domainId === 'nutrition') {
      db.nutrition.logMeal({ name: title, calories: 400, protein: 25, carbs: 45, fats: 12 });
    } else if (domainId === 'relationships') {
      db.relationships.add({ name: title, role: 'Friend', cadence: 'Weekly' });
    } else if (domainId === 'home-module') {
      db.homeModule.addChore({ task: title, room: 'Living Room', frequency: 'Weekly' });
    } else if (domainId === 'vehicle') {
      db.vehicle.logFuel({ liters: 5, cost: 550, odo: 8500 });
    } else if (domainId === 'travel') {
      db.travel.addTrip({ name: title, dates: 'Upcoming', progress: 10 });
    } else if (domainId === 'entertainment') {
      db.entertainment.add({ title: title, type: 'book', progress: 0 });
    } else if (domainId === 'documents') {
      db.documents.add({ name: title, category: 'General', expires: '2027-01-01' });
    } else if (domainId === 'knowledge') {
      db.knowledge.add({ title: title, content: 'Captured via TADASHI LifeOS', tags: ['general'] });
    } else if (domainId === 'routines') {
      db.routines.addStep('morning', { task: title });
    } else if (domainId === 'digital-life') {
      db.digitalLife.addSubscription({ name: title, amount: 499, period: 'Monthly' });
    } else if (domainId === 'calendar') {
      const todayIST = (typeof Utils !== 'undefined' && typeof Utils.today === 'function')
        ? Utils.today()
        : new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
      db.calendar.add({ title: title, date: todayIST, time: '12:00', domain: 'General' });
    } else if (domainId === 'wellbeing') {
      const n = parseInt(title, 10);
      if (n >= 1 && n <= 5) db.wellbeing.setMood(n);
      else db.wellbeing.logBreak({ type: title, duration: 15 });
    } else if (domainId === 'home') {
      db.tasks.add({ title: title, project: 'Priority', priority: 'high' });
    } else if (domainId === 'tadashi') {
      if (window.Memory && typeof window.Memory.add === 'function') window.Memory.add('fact', title, 'user_local');
    } else if (domainId === 'analytics') {
      const val = parseFloat(title);
      if (!isNaN(val)) db.user.update({ lifeScore: Math.max(0, Math.min(100, Math.round(val))) });
    } else if (domainId === 'updates') {
      if (db.updates && db.updates.recordUpdate) db.updates.recordUpdate({ description: title });
    } else if (domainId === 'connect') {
      if (title.startsWith('http')) {
        try { localStorage.setItem('tadashi_pc_gateway_url', title); } catch (_) {}
      } else if (window.SyncEngine && typeof window.SyncEngine.pushConnectTranscript === 'function') {
        window.SyncEngine.pushConnectTranscript(title, { isFinal: true });
      }
    } else if (domainId === 'settings') {
      if (typeof window.openApiKeyModal === 'function') window.openApiKeyModal();
    }

    if (typeof window.showToast === 'function') {
      window.showToast(`Added "${title}" to ${domainId}!`);
    }

    renderDomainPage(domainId);
  };

  // Incremental row-level task toggler (avoids replacing entire DOM tree on routine toggle)
  window.selectTaskRow = function (id) {
    window._selectedTaskId = (window._selectedTaskId == id) ? null : id;
    document.querySelectorAll('[data-task-row], [data-today-task-id]').forEach(el => {
      const rowId = el.getAttribute('data-task-row') || el.getAttribute('data-today-task-id');
      const active = window._selectedTaskId != null && String(rowId) === String(window._selectedTaskId);
      el.classList.toggle('border-primary-container', active);
      el.classList.toggle('ring-1', active);
      el.classList.toggle('ring-primary-container/60', active);
    });
  };

  window.toggleTaskItem = function (id) {
    if (!window.DB) return;
    const task = window.DB.tasks.get(id);
    if (!task) return;
    const nextStatus = task.status === 'done' ? 'todo' : 'done';
    window.DB.tasks.update(id, { status: nextStatus });
    if (nextStatus === 'done' && String(window._selectedTaskId) === String(id)) {
      window._selectedTaskId = null;
    }
    const row = document.querySelector(`[data-task-row="${id}"]`);
    const activeList = document.getElementById('tasks-active-queue-list');
    const doneList = document.getElementById('tasks-done-archive-list');
    if (row && activeList && doneList) {
      const targetParent = nextStatus === 'done' ? doneList : activeList;
      if (targetParent) {
        // Remove empty placeholder text if present
        const emptyMsg = targetParent.querySelector('.tasks-empty-placeholder');
        if (emptyMsg) emptyMsg.remove();
        row.classList.toggle('opacity-70', nextStatus === 'done');
        const titleEl = row.querySelector('.task-row-title');
        if (titleEl) {
          titleEl.classList.toggle('line-through', nextStatus === 'done');
          titleEl.classList.toggle('text-outline', nextStatus === 'done');
          titleEl.classList.toggle('text-white', nextStatus !== 'done');
        }
        targetParent.prepend(row);
      }
      const activeCountEl = document.getElementById('tasks-active-queue-count');
      const doneCountEl = document.getElementById('tasks-done-archive-count');
      if (activeCountEl) activeCountEl.textContent = String(window.DB.tasks.list('pending').length);
      if (doneCountEl) doneCountEl.textContent = String(window.DB.tasks.list('done').length);
    } else {
      renderDomainPage('tasks');
    }
  };

  window.deleteTaskItem = function (id) {
    if (!window.DB) return;
    if (!confirm('Are you sure you want to permanently delete this task?')) return;
    window.DB.tasks.delete(id);
    if (typeof window.showToast === 'function') window.showToast('Task deleted');
    renderDomainPage('tasks');
  };

  window.toggleGoalMilestone = function (goalId, milestoneTitle) {
    if (!window.DB) return;
    try { milestoneTitle = decodeURIComponent(milestoneTitle); } catch (e) { }
    window.DB.goals.completeMilestone(goalId, milestoneTitle);
    renderDomainPage('goals');
  };

  window.toggleGroceryItem = function (name) {
    if (!window.DB) return;
    window.DB.shopping.completeGrocery(name);
    renderDomainPage('shopping');
  };

  window.toggleChoreItem = function (name) {
    if (!window.DB) return;
    try { name = decodeURIComponent(name); } catch (e) { }
    window.DB.homeModule.markChoreDone(name);
    renderDomainPage('home-module');
  };

  window.toggleRoutineItem = function (type, step) {
    if (!window.DB) return;
    try { step = decodeURIComponent(step); } catch (e) { }
    window.DB.routines.markDone(type, step);
    renderDomainPage('routines');
  };

  window.logQuickMood = function (score) {
    if (!window.DB) return;
    window.DB.wellbeing.setMood(score);
    if (typeof window.showToast === 'function') window.showToast(`Logged mood: ${score}/5 ✨`);
    renderDomainPage('wellbeing');
  };

  window.addQuickWater = function (liters) {
    if (!window.DB) return;
    const cur = (window.DB.nutrition.get().today?.water || 2.4);
    window.DB.nutrition.setWater(Math.round((cur + liters) * 10) / 10);
    if (typeof window.showToast === 'function') window.showToast(`+${liters * 1000}ml water logged! 💧`);
    renderDomainPage('nutrition');
  };

  // Nutrition helpers
  window.logCustomMeal = function () {
    const name = prompt('Enter meal description (e.g. 4 Boiled Eggs + 2 Brown Bread Toasts):', 'Whey Protein + Banana');
    if (!name) return;
    const cal = parseInt(prompt('Estimated calories (kcal):', '320')) || 300;
    const pro = parseInt(prompt('Protein content (grams):', '28')) || 25;
    const carbs = parseInt(prompt('Carbohydrates (grams):', '35')) || 30;
    const fat = parseInt(prompt('Fats (grams):', '6')) || 5;

    if (window.DB && window.DB.nutrition) {
      window.DB.nutrition.logMeal({
        name,
        calories: cal,
        protein: pro,
        carbs,
        fat,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });
      if (typeof window.showToast === 'function') window.showToast(`🥗 Logged: ${name} (+${cal} kcal, ${pro}g protein)`);
    }
    renderDomainPage('nutrition');
  };

  window.quickAddMealPreset = function (name, cal, pro, carbs, fat) {
    if (window.DB && window.DB.nutrition) {
      window.DB.nutrition.logMeal({
        name,
        calories: cal,
        protein: pro,
        carbs: carbs || 0,
        fat: fat || 0,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });
      if (typeof window.showToast === 'function') window.showToast(`⚡ Added ${name} (+${cal} kcal, ${pro}g pro)!`);
    }
    renderDomainPage('nutrition');
  };

  // Finance helpers
  window.promptEditBudget = function (category, currentLimit) {
    const newLimit = parseInt(prompt(`Set monthly budget cap for "${category}" (₹):`, currentLimit || 5000));
    if (isNaN(newLimit) || newLimit < 0) return;
    if (window.DB && window.DB.finance) {
      window.DB.finance.updateBudget(category, { limit: newLimit });
      if (typeof window.showToast === 'function') window.showToast(`💰 Budget updated: ${category} → ₹${newLimit.toLocaleString()}`);
    }
    renderDomainPage('finance');
  };

  window.promptAddTransaction = function () {
    const name = prompt('Transaction description (e.g. Gym Supplements, Petrol Classic 350, D-Mart Grocery):', 'Supermarket Grocery');
    if (!name) return;
    const amtStr = prompt('Amount (Use minus - for expense, plus for income, e.g. -1450 or +15000):', '-850');
    if (!amtStr) return;
    const amt = parseFloat(amtStr);
    if (isNaN(amt)) return;
    const cat = prompt('Category (Food, Gym & Fitness, Royal Enfield Bike, Travel & Trips, D-Mart & Shopping, Tech & Subs, Bills, Income):', amt < 0 ? 'Food' : 'Income') || 'General';

    if (window.DB && window.DB.finance) {
      window.DB.finance.addTransaction({
        name,
        amount: amt,
        category: cat,
        type: amt > 0 ? 'income' : 'expense'
      });
      if (typeof window.showToast === 'function') window.showToast(`💳 Transaction added: ${name} (${amt > 0 ? '+' : ''}₹${Math.abs(amt).toLocaleString()})`);
    }
    renderDomainPage('finance');
  };

  window.deleteFinanceTransaction = function (id) {
    if (!confirm('Are you sure you want to delete this transaction?')) return;
    if (window.DB && window.DB.finance) {
      window.DB.finance.deleteTransaction(id);
      if (typeof window.showToast === 'function') window.showToast('Transaction deleted');
    }
    renderDomainPage('finance');
  };

  // Shopping / D-Mart helpers
  window.toggleDmartCheck = function (id) {
    if (window.DB && window.DB.shopping) {
      window.DB.shopping.toggleDmartItem(id);
    }
    renderDomainPage('shopping');
  };

  window.promptAddDmartItem = function () {
    const item = prompt('Enter item to buy at D-Mart (e.g. Peanut Butter, Rolled Oats, Surf Excel):', 'Dark Chocolate 85%');
    if (!item) return;
    const qty = prompt('Quantity / Pack size (e.g. 1 kg, 500g, 2 packs):', '1 pack') || '1 unit';
    const cat = prompt('Aisle Category (Groceries, Dairy, Toiletries, Snacks, Gym Supplies):', 'Groceries') || 'Groceries';
    const est = parseInt(prompt('Estimated price (₹):', '180')) || 100;

    if (window.DB && window.DB.shopping) {
      window.DB.shopping.addDmartItem({
        item,
        category: cat,
        qty,
        estPrice: est,
        urgency: 'high'
      });
      if (typeof window.showToast === 'function') window.showToast(`🛒 Added "${item}" to D-Mart shopping list!`);
    }
    renderDomainPage('shopping');
  };

  window.clearCheckedDmartItems = function () {
    if (window.DB && window.DB.shopping) {
      window.DB.shopping.clearCheckedDmart();
      if (typeof window.showToast === 'function') window.showToast('Cleared purchased items from D-Mart list');
    }
    renderDomainPage('shopping');
  };

  window.markPantryItemFinished = function (id, itemName) {
    if (window.DB && window.DB.shopping) {
      window.DB.shopping.markPantryFinished(id);
      try { if (itemName) itemName = decodeURIComponent(itemName); } catch (e) { }
      if (typeof window.showToast === 'function') {
        window.showToast(`⚠️ Marked "${itemName || 'item'}" finished! Added directly to D-Mart shopping list! 🛒`);
      }
    }
    renderDomainPage('shopping');
  };

  // Relationships helpers
  window.promptAddContact = function () {
    const name = prompt('Contact full name (e.g. Rohan Sharma):');
    if (!name) return;
    const role = prompt('Relationship / Connection (e.g. Friend, College Batchmate, Tech Mentor, Gym Bro, Family):', 'Friend') || 'Friend';
    const phone = prompt('Phone number (e.g. +91 98765 43210):', '+91 ') || '';
    const whatsapp = prompt('WhatsApp number (e.g. 919876543210):', phone.replace(/\D/g, '')) || '';
    const instagram = prompt('Instagram handle (e.g. @rohan_codes):', '@') || '';
    const howIKnow = prompt('How I know them / Context:', 'Known from college tech team & hackathon');

    if (window.DB && window.DB.relationships) {
      window.DB.relationships.add({
        name,
        role,
        phone,
        whatsapp,
        instagram,
        howIKnow: howIKnow || `Connected via ${role}`,
        cadence: 'Weekly',
        birthday: ''
      });
      if (typeof window.showToast === 'function') window.showToast(`👥 Contact "${name}" saved!`);
    }
    renderDomainPage('relationships');
  };

  window.logRelationshipCall = function (id, name) {
    if (window.DB && window.DB.relationships) {
      window.DB.relationships.markContacted(id);
      let contactName = name;
      try {
        if (!contactName) {
          const c = window.DB.relationships.list().find(r => r.id == id);
          if (c) contactName = c.name;
        } else {
          contactName = decodeURIComponent(contactName);
        }
      } catch (e) { }
      if (typeof window.showToast === 'function') window.showToast(`📞 Logged conversation with ${contactName || 'contact'}! Cadence reset.`);
    }
    renderDomainPage('relationships');
  };

  // Vehicle helpers
  window.markBikePressureWashed = function () {
    if (window.DB && window.DB.vehicle) {
      window.DB.vehicle.markWashed('15-Day Pressure Wash & Motul Chain Lube');
      if (typeof window.showToast === 'function') {
        window.showToast('🏍️ Royal Enfield Classic 350 Washed & Motul Lubed! 15-day countdown reset! 💧✨');
      }
    }
    renderDomainPage('vehicle');
  };

  // Travel helpers
  window.promptAllocateTravelSavings = function () {
    const amt = parseInt(prompt('Enter amount to allocate from Finance savings to Travel Fund (₹):', '5000'));
    if (isNaN(amt) || amt <= 0) return;
    if (window.DB && window.DB.finance) {
      window.DB.finance.allocateToTravel(amt);
      if (typeof window.showToast === 'function') {
        window.showToast(`✈️ Allocated ₹${amt.toLocaleString()} from Finance to Travel Fund!`);
      }
    }
    renderDomainPage('travel');
  };

  // ============================================================
  // DOMAIN-SPECIFIC TEMPLATE BUILDERS
  // ============================================================
  function getDomainSpecificHtml(id, domain) {
    const data = window.DATA || {};
    const db = window.DB;
    const dbState = db ? db.getAll() : data;

    switch (id) {
      case 'home':
        return renderHomeDomain(dbState);
      case 'tadashi':
        return renderTadashiDomain(dbState);
      case 'calendar':
        return renderCalendarDomain(dbState);
      case 'tasks':
        return renderTasksDomain(dbState);
      case 'goals':
        return renderGoalsDomain(dbState);
      case 'study':
        return renderStudyDomain(dbState);
      case 'fitness':
        return renderFitnessDomain(dbState);
      case 'nutrition':
        return renderNutritionDomain(dbState);
      case 'finance':
        return renderFinanceDomain(dbState);
      case 'wellbeing':
        return renderWellbeingDomain(dbState);
      case 'shopping':
        return renderShoppingDomain(dbState);
      case 'relationships':
        return renderRelationshipsDomain(dbState);
      case 'home-module':
        return renderHomeModuleDomain(dbState);
      case 'vehicle':
        return renderVehicleDomain(dbState);
      case 'travel':
        return renderTravelDomain(dbState);
      case 'entertainment':
        return renderEntertainmentDomain(dbState);
      case 'documents':
        return renderDocumentsDomain(dbState);
      case 'knowledge':
        return renderKnowledgeDomain(dbState);
      case 'routines':
        return renderRoutinesDomain(dbState);
      case 'digital-life':
        return renderDigitalLifeDomain(dbState);
      case 'analytics':
        return renderAnalyticsDomain(dbState);
      case 'settings':
        return renderSettingsDomain(dbState);
      case 'updates':
        return renderUpdatesDomain(dbState);
      case 'connect':
        return renderConnectDomain(dbState);
      default:
        return renderGenericDomain(id, domain, dbState);
    }
  }

  // --- 01. HOME DASHBOARD ---
  function renderHomeDomain(s) {
    const user = s.user || { name: 'Krishna', lifeScore: 84, energyScore: 68 };
    const tasks = s.tasks || [];
    const doneTasks = tasks.filter(t => t.status === 'done').length;
    const pendingTasks = tasks.filter(t => t.status !== 'done').length;

    return `
      <!-- Neural Bridge & AI Key Control Strip -->
      <div class="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl glass-surface border border-primary-container/30 shadow-lg bg-surface-container-lowest/70">
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-xl bg-primary-container/20 border border-primary-container/40 flex items-center justify-center text-primary-container shadow-[0_0_12px_rgba(0,212,255,0.2)]">
            <span class="material-symbols-outlined text-[20px]">smart_toy</span>
          </div>
          <div>
            <p class="text-xs font-bold text-white flex items-center gap-2">
              TADASHI Neural Bridge &amp; AI Intelligence
              <span class="text-[9px] px-1.5 py-0.5 rounded font-mono font-bold bg-primary-container/15 text-primary border border-primary-container/30">Multi-Provider AI Active</span>
            </p>
            <p class="text-[10px] text-outline font-mono">Connect Google Gemini, Anthropic Claude, OpenAI ChatGPT, or OpenRouter with auto-failover</p>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <button onclick="if(typeof openApiKeyModal==='function')openApiKeyModal();" class="px-4 py-2 rounded-xl bg-primary-container text-black font-mono text-xs font-bold hover:bg-surface-tint cyan-glow active:scale-95 transition-all flex items-center gap-1.5 shadow-[0_0_16px_rgba(0,212,255,0.3)]">
            <span class="material-symbols-outlined text-[16px]">key</span>
            <span>Change API Key</span>
          </button>
        </div>
      </div>

      <!-- Telemetry Stats Grid -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div class="glass-surface p-4 rounded-xl border border-primary-container/20">
          <p class="text-[10px] font-mono uppercase text-outline">Life Quality Score</p>
          <div class="text-2xl font-black text-primary-container mt-1">${user.lifeScore}<span class="text-xs font-normal text-outline">/100</span></div>
          <p class="text-[10px] text-tertiary mt-1 font-mono">↑ +3 pts this week</p>
        </div>
        <div class="glass-surface p-4 rounded-xl border border-amber-400/20">
          <p class="text-[10px] font-mono uppercase text-outline">Cognitive Energy</p>
          <div class="text-2xl font-black text-amber-400 mt-1">${user.energyScore}%</div>
          <p class="text-[10px] text-outline mt-1 font-mono">Moderate · Prime for focus</p>
        </div>
        <div class="glass-surface p-4 rounded-xl border border-tertiary/20">
          <p class="text-[10px] font-mono uppercase text-outline">Tasks Execution</p>
          <div class="text-2xl font-black text-tertiary mt-1">${doneTasks}<span class="text-xs font-normal text-outline">/${tasks.length}</span></div>
          <p class="text-[10px] text-outline mt-1 font-mono">${pendingTasks} pending</p>
        </div>
        <div class="glass-surface p-4 rounded-xl border border-rose-400/20">
          <p class="text-[10px] font-mono uppercase text-outline">Active Invariant Risks</p>
          <div class="text-2xl font-black text-rose-400 mt-1">2</div>
          <p class="text-[10px] text-rose-400 mt-1 font-mono">OS Exam + Birthday Call</p>
        </div>
      </div>

      <!-- Priority Matrix & Executive Flow -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div class="glass-surface p-5 rounded-xl border border-outline-variant/20 space-y-3">
          <div class="flex items-center justify-between pb-2 border-b border-outline-variant/10">
            <h4 class="text-sm font-bold text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-primary-container text-[18px]">bolt</span>
              Urgent Priority Action Items
            </h4>
            <div class="flex items-center gap-2">
              <button onclick="if(typeof openApiKeyModal==='function')openApiKeyModal();" class="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary-container/15 hover:bg-primary-container/25 border border-primary-container/30 text-primary-container font-mono text-[11px] font-semibold active:scale-95 transition-all" title="Change or configure API Key">
                <span class="material-symbols-outlined text-[14px]">key</span>
                <span>Change API Key</span>
              </button>
              <span class="text-[10px] font-mono text-outline">Auto-Triaged</span>
            </div>
          </div>
          <div class="space-y-2">
            <div class="p-3 rounded-lg bg-surface-container-lowest/70 border-l-4 border-amber-400 flex items-center justify-between">
              <div>
                <p class="text-xs font-semibold text-white">OS Memory Deep Study (Unit 4)</p>
                <p class="text-[10px] text-outline font-mono">Target: 22:00 - 23:15 · 42% syllabus gap remaining</p>
              </div>
              <span class="text-[10px] px-2 py-0.5 rounded bg-amber-400/20 text-amber-400 font-mono font-bold">URGENT</span>
            </div>
            <div class="p-3 rounded-lg bg-surface-container-lowest/70 border-l-4 border-primary-container flex items-center justify-between">
              <div>
                <p class="text-xs font-semibold text-white">Mom's Birthday Call</p>
                <p class="text-[10px] text-outline font-mono">Scheduled: 23:15 IST · Relationship Invariant</p>
              </div>
              <span class="text-[10px] px-2 py-0.5 rounded bg-primary-container/20 text-primary-container font-mono font-bold">MILESTONE</span>
            </div>
            <div class="p-3 rounded-lg bg-surface-container-lowest/70 border-l-4 border-tertiary flex items-center justify-between">
              <div>
                <p class="text-xs font-semibold text-white">Evening Neuro-Reset Protocol</p>
                <p class="text-[10px] text-outline font-mono">Target: 23:30 · Chamomile tea + No screens</p>
              </div>
              <span class="text-[10px] px-2 py-0.5 rounded bg-tertiary/20 text-tertiary font-mono font-bold">RECOVERY</span>
            </div>
          </div>
        </div>

        <div class="glass-surface p-5 rounded-xl border border-outline-variant/20 space-y-3">
          <div class="flex items-center justify-between pb-2 border-b border-outline-variant/10">
            <h4 class="text-sm font-bold text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-tertiary text-[18px]">verified</span>
              Daily Autopilot Control Switches
            </h4>
            <span class="text-[10px] font-mono text-tertiary">Real-Time Sync</span>
          </div>
          <div class="space-y-3 pt-1">
            <div class="flex items-center justify-between p-2.5 rounded-lg bg-surface-container-lowest/50">
              <div>
                <p class="text-xs font-medium text-white">Autonomous Replanning Threshold</p>
                <p class="text-[10px] text-outline">Auto-resolve schedule collisions &gt; 15 mins</p>
              </div>
              <span class="text-xs font-mono text-tertiary font-bold">ACTIVE</span>
            </div>
            <div class="flex items-center justify-between p-2.5 rounded-lg bg-surface-container-lowest/50">
              <div>
                <p class="text-xs font-medium text-white">Energy-Based Load Shedding</p>
                <p class="text-[10px] text-outline">Defer low-priority chores if energy &lt; 40%</p>
              </div>
              <span class="text-xs font-mono text-primary-container font-bold">ENABLED</span>
            </div>
            <div class="flex items-center justify-between p-2.5 rounded-lg bg-surface-container-lowest/50">
              <div>
                <p class="text-xs font-medium text-white">Voice Briefing Push</p>
                <p class="text-[10px] text-outline">Auto-speak summary upon app launch</p>
              </div>
              <span class="text-xs font-mono text-secondary font-bold">ONLINE</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // --- 02. TADASHI AI & VOICE ---
  function renderTadashiDomain(s) {
    return `
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div class="glass-surface p-4 rounded-xl border border-primary-container/25">
          <p class="text-[10px] font-mono uppercase text-outline">Neural Bridge Model</p>
          <div class="text-xl font-bold text-primary-container mt-1">Gemini 3.5 Flash</div>
          <p class="text-[10px] text-tertiary mt-1 font-mono">Function Calling: 15 Tools Active</p>
        </div>
        <div class="glass-surface p-4 rounded-xl border border-secondary/25">
          <p class="text-[10px] font-mono uppercase text-outline">Voice Synthesis Engine</p>
          <div class="text-xl font-bold text-secondary mt-1">Web Speech API</div>
          <p class="text-[10px] text-outline mt-1 font-mono">Bidirectional STT / TTS</p>
        </div>
        <div class="glass-surface p-4 rounded-xl border border-tertiary/25">
          <p class="text-[10px] font-mono uppercase text-outline">Autonomous Agency</p>
          <div class="text-xl font-bold text-tertiary mt-1">Full Read &amp; Write</div>
          <p class="text-[10px] text-outline mt-1 font-mono">22 Domains In-Memory</p>
        </div>
      </div>

      <div class="glass-surface p-5 rounded-xl border border-outline-variant/20 space-y-4">
        <div class="flex items-center justify-between pb-2 border-b border-outline-variant/10">
          <h4 class="text-sm font-bold text-white flex items-center gap-2">
            <span class="material-symbols-outlined text-primary-container text-[18px]">neurology</span>
            Direct Voice &amp; Chat Bridge
          </h4>
          <button onclick="if(typeof openVoiceModal==='function') openVoiceModal()" class="px-3 py-1 rounded-lg bg-primary-container/20 text-primary-container border border-primary-container/40 text-xs font-mono font-bold hover:bg-primary-container/30">
            🎙️ Start Holographic Voice Link
          </button>
        </div>
        <p class="text-xs text-outline leading-relaxed font-mono">
          TADASHI interacts autonomously across tasks, calendar events, fitness sets, budgets, and relationships. Click below to enter the full conversational AI canvas.
        </p>
        <div class="flex gap-3">
          <button onclick="switchTab('view-tadashi')" class="flex-1 py-3 rounded-xl bg-gradient-to-r from-primary-container/30 to-secondary-container/30 border border-primary-container/50 text-white font-mono text-xs font-bold hover:border-primary-container flex items-center justify-center gap-2 transition-all">
            <span class="material-symbols-outlined text-[18px]">chat</span>
            <span>Open Full TADASHI AI Canvas →</span>
          </button>
        </div>
      </div>
    `;
  }

  // --- 03. SCHEDULE & CALENDAR ---
  function renderCalendarDomain(s) {
    const events = s.calendarEvents || [];
    return `
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div class="glass-surface p-4 rounded-xl border border-primary-container/20">
          <p class="text-[10px] font-mono text-outline uppercase">Scheduled Events</p>
          <div class="text-2xl font-bold text-white mt-1">${events.length || 4} Events</div>
          <p class="text-[10px] text-primary-container font-mono">Today's Timeline</p>
        </div>
        <div class="glass-surface p-4 rounded-xl border border-tertiary/20">
          <p class="text-[10px] font-mono text-outline uppercase">Free Cognitive Block</p>
          <div class="text-2xl font-bold text-tertiary mt-1">2.5 Hours</div>
          <p class="text-[10px] text-outline font-mono">15:00 - 17:30</p>
        </div>
        <div class="glass-surface p-4 rounded-xl border border-amber-400/20">
          <p class="text-[10px] font-mono text-outline uppercase">Schedule Collisions</p>
          <div class="text-2xl font-bold text-amber-400 mt-1">0 Collisions</div>
          <p class="text-[10px] text-tertiary font-mono">Optimal Buffer Maintained</p>
        </div>
        <div class="glass-surface p-4 rounded-xl border border-secondary/20">
          <p class="text-[10px] font-mono text-outline uppercase">Time Allocation</p>
          <div class="text-2xl font-bold text-secondary mt-1">70% Study</div>
          <p class="text-[10px] text-outline font-mono">15% Gym · 15% Leisure</p>
        </div>
      </div>

      <div class="glass-surface p-5 rounded-xl border border-outline-variant/20 space-y-4">
        <div class="flex items-center justify-between pb-2 border-b border-outline-variant/10">
          <h4 class="text-sm font-bold text-white flex items-center gap-2">
            <span class="material-symbols-outlined text-primary-container text-[18px]">calendar_month</span>
            Interactive Calendar &amp; Schedule
          </h4>
          <button onclick="switchTab('view-schedule')" class="text-xs text-primary-container hover:underline font-mono">
            Open Full Screen Calendar Grid →
          </button>
        </div>
        <div class="space-y-2">
          ${(events.length ? events : [
        { time: '19:30 - 20:30', title: 'Zone 2 Aerobic Run', domain: 'Fitness', color: '#6af7ba' },
        { time: '22:00 - 23:15', title: 'OS Memory Management Deep Study', domain: 'Study', color: '#00d4ff' },
        { time: '23:15 - 23:30', title: 'Mom\'s Birthday Call', domain: 'Relationships', color: '#f59e0b' },
        { time: '23:30 - 00:00', title: 'Wind-Down & Neuro-Reset', domain: 'Routine', color: '#d0bcff' }
      ]).map(ev => `
            <div class="p-3 rounded-xl bg-surface-container-lowest/60 border border-outline-variant/15 flex items-center justify-between">
              <div class="flex items-center gap-3">
                <span class="w-3 h-3 rounded-full" style="background:${ev.color || '#00d4ff'}"></span>
                <div>
                  <p class="text-xs font-semibold text-white">${Utils.escapeHtml(ev.title)}</p>
                  <p class="text-[10px] text-outline font-mono">${Utils.escapeHtml(ev.time)} · ${Utils.escapeHtml(ev.domain || 'Life')}</p>
                </div>
              </div>
              <span class="text-[10px] font-mono px-2 py-0.5 rounded" style="background:${ev.color || '#00d4ff'}15;color:${ev.color || '#00d4ff'}">
                CONFIRMED
              </span>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  // --- 04. TASKS & PROJECTS ---
  function renderTasksDomain(s) {
    const tasks = s.tasks || [];
    const todoTasks = tasks.filter(t => t.status !== 'done');
    const doneTasks = tasks.filter(t => t.status === 'done');
    const pct = tasks.length ? Math.round((doneTasks.length / tasks.length) * 100) : 0;

    return `
      <!-- Progress Bar & KPIs -->
      <div class="glass-surface p-5 rounded-xl border border-outline-variant/20 space-y-3">
        <div class="flex items-center justify-between">
          <span class="text-xs font-mono text-outline uppercase tracking-wider">Sprint Velocity &amp; Completion</span>
          <span class="text-sm font-mono font-bold text-tertiary">${pct}% Completed (${doneTasks.length}/${tasks.length})</span>
        </div>
        <div class="w-full bg-surface-container h-2.5 rounded-full overflow-hidden">
          <div class="bg-gradient-to-r from-primary-container to-tertiary h-full rounded-full transition-all duration-500" style="width:${pct}%"></div>
        </div>
      </div>

      <!-- Task Lists -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
        <!-- Pending Tasks -->
        <div class="glass-surface p-5 rounded-xl border border-outline-variant/20 space-y-3">
          <div class="flex items-center justify-between pb-2 border-b border-outline-variant/10">
            <h4 class="text-sm font-bold text-white flex items-center gap-2">
              <span class="w-2.5 h-2.5 rounded-full bg-amber-400"></span>
              Active Queue (<span id="tasks-active-queue-count">${todoTasks.length}</span>)
            </h4>
            <span class="text-[10px] font-mono text-outline">Click checkbox to complete</span>
          </div>
          <div id="tasks-active-queue-list" class="space-y-2">
            ${todoTasks.length ? todoTasks.map(t => `
              <div data-task-row="${t.id}" onclick="if(event.target.tagName!=='INPUT'&&event.target.tagName!=='BUTTON'&&typeof selectTaskRow==='function')selectTaskRow(${t.id});" class="p-3 rounded-xl bg-surface-container-lowest/80 border border-outline-variant/20 hover:border-primary-container/40 flex items-center justify-between gap-3 transition-colors cursor-pointer">
                <div class="flex items-center gap-3 min-w-0">
                  <input type="checkbox" onchange="toggleTaskItem(${t.id})" class="w-4 h-4 rounded bg-surface-container border-outline-variant/40 text-primary-container focus:ring-0 cursor-pointer" />
                  <div class="min-w-0">
                    <p class="task-row-title text-xs font-semibold text-white truncate">${Utils.escapeHtml(t.title)}</p>
                    <p class="text-[10px] text-outline font-mono">${Utils.escapeHtml(t.project || 'General')}${t.deadline ? ' · Due: ' + Utils.escapeHtml(t.deadline) : ' · No due date'}</p>
                  </div>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  <span class="text-[9px] px-2 py-0.5 rounded font-mono font-bold ${t.priority === 'high' ? 'bg-rose-400/20 text-rose-400' : t.priority === 'medium' ? 'bg-amber-400/20 text-amber-400' : 'bg-primary-container/20 text-primary-container'}">
                    ${(t.priority || 'MED').toUpperCase()}
                  </span>
                  <button aria-label="Delete task" onclick="deleteTaskItem(${t.id})" class="text-outline hover:text-rose-400 text-xs p-1" title="Delete">✕</button>
                </div>
              </div>
            `).join('') : '<p class="tasks-empty-placeholder text-xs text-outline py-4 text-center font-mono">All tasks completed! 🎉</p>'}
          </div>
        </div>

        <!-- Completed Tasks -->
        <div class="glass-surface p-5 rounded-xl border border-outline-variant/20 space-y-3">
          <div class="flex items-center justify-between pb-2 border-b border-outline-variant/10">
            <h4 class="text-sm font-bold text-white flex items-center gap-2">
              <span class="w-2.5 h-2.5 rounded-full bg-tertiary"></span>
              Completed Archive (<span id="tasks-done-archive-count">${doneTasks.length}</span>)
            </h4>
            <span class="text-[10px] font-mono text-tertiary">Verified</span>
          </div>
          <div id="tasks-done-archive-list" class="space-y-2 max-h-[300px] overflow-y-auto no-scrollbar">
            ${doneTasks.length ? doneTasks.map(t => `
              <div data-task-row="${t.id}" class="p-3 rounded-xl bg-surface-container-lowest/40 border border-outline-variant/10 flex items-center justify-between gap-3 opacity-70">
                <div class="flex items-center gap-3 min-w-0">
                  <input type="checkbox" checked onchange="toggleTaskItem(${t.id})" class="w-4 h-4 rounded bg-tertiary border-tertiary text-surface-container-lowest focus:ring-0 cursor-pointer" />
                  <p class="task-row-title text-xs line-through text-outline truncate">${Utils.escapeHtml(t.title)}</p>
                </div>
                <span class="text-[9px] px-2 py-0.5 rounded bg-tertiary/20 text-tertiary font-mono">DONE</span>
              </div>
            `).join('') : '<p class="tasks-empty-placeholder text-xs text-outline py-4 text-center font-mono">No tasks marked done yet.</p>'}
          </div>
        </div>
      </div>
    `;
  }

  // --- 05. GOALS & OKRs ---
  function renderGoalsDomain(s) {
    const goals = s.goals || [];
    return `
      <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
        ${goals.map(g => {
      const milestones = g.milestones || [];
      const doneMs = milestones.filter(m => m.done).length;
      const pct = milestones.length ? Math.round((doneMs / milestones.length) * 100) : (g.progress || 50);

      return `
            <div class="glass-surface p-5 rounded-xl border border-outline-variant/20 space-y-4 shadow-lg">
              <div class="flex items-start justify-between">
                <div class="flex items-center gap-3">
                  <span class="text-2xl">${g.emoji || '🎯'}</span>
                  <div>
                    <h4 class="text-base font-bold text-white">${Utils.escapeHtml(g.title)}</h4>
                    <p class="text-[10px] text-outline font-mono">Target: ${Utils.escapeHtml(g.target || '2026')} · ${Utils.escapeHtml(g.category || 'General')}</p>
                  </div>
                </div>
                <span class="text-xs font-mono font-bold text-primary-container px-2.5 py-1 rounded-lg bg-primary-container/10 border border-primary-container/30">
                  ${pct}%
                </span>
              </div>

              <!-- Progress Bar -->
              <div class="w-full bg-surface-container h-2 rounded-full overflow-hidden">
                <div class="bg-gradient-to-r from-primary-container to-tertiary h-full rounded-full transition-all" style="width:${pct}%"></div>
              </div>

              <!-- Milestones Checklist -->
              <div class="space-y-2 pt-1">
                <p class="text-[10px] font-mono text-outline uppercase tracking-wider">Key Milestones (Click to toggle)</p>
                ${milestones.map(m => `
                  <div onclick="toggleGoalMilestone(${g.id}, '${encodeURIComponent(m.title)}')" 
                       class="p-2 rounded-lg bg-surface-container-lowest/60 border border-outline-variant/15 flex items-center justify-between cursor-pointer hover:bg-surface-container transition-colors">
                    <div class="flex items-center gap-2.5">
                      <span class="w-4 h-4 rounded flex items-center justify-center text-[10px] font-bold ${m.done ? 'bg-tertiary text-black' : 'border border-outline-variant'}">
                        ${m.done ? '✓' : ''}
                      </span>
                      <span class="text-xs ${m.done ? 'line-through text-outline' : 'text-white'}">${Utils.escapeHtml(m.title)}</span>
                    </div>
                    <span class="text-[9px] font-mono text-outline">${m.done ? 'DONE' : 'PENDING'}</span>
                  </div>
                `).join('')}
              </div>
            </div>
          `;
    }).join('')}
      </div>
    `;
  }

  // --- 06. STUDY & LEARNING ---
  function renderStudyDomain(s) {
    const study = s.study || {};
    const subjects = study.subjects || [
      { name: 'Artificial Intelligence', code: 'CS-501', progress: 68, examDate: '15 Days Remaining' },
      { name: 'Expert Systems', code: 'CS-502', progress: 52, examDate: '19 Days Remaining' },
      { name: 'Software Engineering', code: 'CS-503', progress: 72, examDate: '23 Days Remaining' },
      { name: 'Computer Networks', code: 'CS-504', progress: 45, examDate: '27 Days Remaining' },
      { name: 'Python Essentials & LeetCode 150', code: 'CS-505', progress: 32, examDate: '48 / 150 Solved' }
    ];

    return `
      <!-- Exam Urgent Banner -->
      <div class="glass-surface p-5 rounded-2xl border border-primary-container/30 bg-gradient-to-r from-primary-container/10 via-surface-container-lowest to-transparent flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div class="flex items-center gap-4">
          <div class="w-12 h-12 rounded-xl bg-primary-container/20 text-primary-container flex items-center justify-center text-xl font-bold font-mono">
            AI
          </div>
          <div>
            <span class="text-[10px] font-mono text-primary-container uppercase tracking-widest font-bold">ACTIVE SEMESTER FOCUS</span>
            <h3 class="text-base font-bold text-white">Artificial Intelligence &amp; LeetCode 150</h3>
            <p class="text-xs text-outline font-mono">A* Search Lab, Expert Systems forward chaining, &amp; 3 Binary Tree DFS problems.</p>
          </div>
        </div>
        <button onclick="executeDomainAIAction('study', 'Review my LeetCode Python 150 progress and suggest the next 3 optimal problems')" class="px-4 py-2 rounded-xl bg-primary-container text-black font-mono text-xs font-bold hover:bg-surface-tint cyan-glow transition-colors shrink-0">
          ⚡ AI LeetCode &amp; AI Sprint
        </button>
      </div>

      <!-- Subject Progress Cards -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-5">
        ${subjects.map(sub => `
          <div class="glass-surface p-5 rounded-xl border border-outline-variant/20 space-y-3">
            <div class="flex items-center justify-between">
              <span class="text-xs font-mono text-outline">${Utils.escapeHtml(sub.code || 'CS')}</span>
              <span class="text-xs font-mono font-bold text-primary-container">${Math.round(Number(sub.progress) || 0)}% Ready</span>
            </div>
            <h4 class="text-base font-bold text-white">${Utils.escapeHtml(sub.name)}</h4>
            <div class="w-full bg-surface-container h-2 rounded-full overflow-hidden">
              <div class="bg-primary-container h-full rounded-full" style="width:${Math.max(0, Math.min(100, Number(sub.progress) || 0))}%"></div>
            </div>
            <p class="text-[10px] font-mono text-outline">Target: ${Utils.escapeHtml(sub.examDate || 'Upcoming')}</p>
          </div>
        `).join('')}
      </div>
    `;
  }


  // ============================================================
  // HEAVY WORKOUT ENGINE (Site Name: HEAVY)
  // Modeled precisely after the Heavy / Hevy workout tracking app:
  // Live workout logger, sets x reps x kg table, active rest timer,
  // Big 4 PRs, 1RM calculator, routine splits, and muscle heatmap.
  // ============================================================

  // Persistent Heavy in-memory state
  // Master 6-Day Workout Plan from User Specification
  const SIX_DAY_ROUTINES = [
    {
      day: 1,
      id: 'day-1',
      title: 'Day 1 — Push / Chest',
      split: 'Incline Bench · Flat DB Press · Cable Fly · Shoulder Press · Lateral Raise · Triceps',
      badge: 'PUSH / CHEST',
      color: '#00d4ff',
      exercises: [
        { name: 'Incline Bench Press', muscle: 'Upper Chest', equipment: 'Barbell', setsCount: 4, baseWeight: 70, reps: 10 },
        { name: 'Flat DB Press', muscle: 'Mid Chest', equipment: 'Dumbbell', setsCount: 3, baseWeight: 32, reps: 10 },
        { name: 'Cable Fly', muscle: 'Chest Isolation', equipment: 'Cable', setsCount: 3, baseWeight: 18, reps: 12 },
        { name: 'Neutral Shoulder Press', muscle: 'Anterior Delts', equipment: 'Dumbbell', setsCount: 3, baseWeight: 24, reps: 10 },
        { name: 'Lateral Raise', muscle: 'Lateral Delts', equipment: 'Dumbbell', setsCount: 4, baseWeight: 14, reps: 15 },
        { name: 'Triceps Pushdown', muscle: 'Triceps Lateral', equipment: 'Cable Rope', setsCount: 3, baseWeight: 32, reps: 12 }
      ]
    },
    {
      day: 2,
      id: 'day-2',
      title: 'Day 2 — Pull',
      split: 'Lat Pulldown · Seated Cable Row · Plate Row · Face Pull · Barbell Curl · Hammer Curl',
      badge: 'PULL',
      color: '#6af7ba',
      exercises: [
        { name: 'Lat Pulldown', muscle: 'Lats Width', equipment: 'Cable', setsCount: 4, baseWeight: 65, reps: 10 },
        { name: 'Seated Cable Row', muscle: 'Mid Back', equipment: 'Cable', setsCount: 3, baseWeight: 60, reps: 10 },
        { name: 'Seated Plate Row', muscle: 'Upper Back & Lats', equipment: 'Machine', setsCount: 3, baseWeight: 45, reps: 10 },
        { name: 'Face Pull', muscle: 'Rear Delts & Rotator', equipment: 'Cable Rope', setsCount: 3, baseWeight: 25, reps: 15 },
        { name: 'Barbell Curl', muscle: 'Biceps Peak', equipment: 'Barbell', setsCount: 3, baseWeight: 30, reps: 10 },
        { name: 'Hammer Curl', muscle: 'Brachialis & Forearm', equipment: 'Dumbbell', setsCount: 3, baseWeight: 16, reps: 12 }
      ]
    },
    {
      day: 3,
      id: 'day-3',
      title: 'Day 3 — Legs',
      split: 'Squat · Leg Press · Leg Curl · Leg Extension · Calf Raises',
      badge: 'LEGS',
      color: '#f59e0b',
      exercises: [
        { name: 'Squat', muscle: 'Quads & Glutes', equipment: 'Barbell', setsCount: 4, baseWeight: 100, reps: 8 },
        { name: 'Leg Press', muscle: 'Quads Power', equipment: 'Machine', setsCount: 3, baseWeight: 180, reps: 10 },
        { name: 'Leg Curl', muscle: 'Hamstrings', equipment: 'Machine', setsCount: 3, baseWeight: 50, reps: 12 },
        { name: 'Leg Extension', muscle: 'Quads Isolation', equipment: 'Machine', setsCount: 3, baseWeight: 55, reps: 12 },
        { name: 'Calf Raises', muscle: 'Calves', equipment: 'Machine', setsCount: 4, baseWeight: 75, reps: 15 }
      ]
    },
    {
      day: 4,
      id: 'day-4',
      title: 'Day 4 — Shoulders + Upper Chest + ABS',
      split: 'Incline DB Press · Overhead Press · Lateral Raise · Pec-Deck Fly · Hanging Leg Raise · Cable Crunch',
      badge: 'DELTS / ABS',
      color: '#d0bcff',
      exercises: [
        { name: 'Incline DB Press', muscle: 'Upper Chest', equipment: 'Dumbbell', setsCount: 3, baseWeight: 32, reps: 10 },
        { name: 'Overhead Press', muscle: 'Deltoids', equipment: 'Barbell', setsCount: 4, baseWeight: 50, reps: 8 },
        { name: 'Lateral Raise', muscle: 'Side Delts', equipment: 'Dumbbell', setsCount: 4, baseWeight: 14, reps: 15 },
        { name: 'Pec-Deck Chest Fly', muscle: 'Chest Pectorals', equipment: 'Machine', setsCount: 3, baseWeight: 55, reps: 12 },
        { name: 'Hanging Leg Raise', muscle: 'Lower Abs', equipment: 'Bodyweight', setsCount: 3, baseWeight: 0, reps: 15 },
        { name: 'Cable Crunch', muscle: 'Upper Abs', equipment: 'Cable', setsCount: 3, baseWeight: 50, reps: 15 }
      ]
    },
    {
      day: 5,
      id: 'day-5',
      title: 'Day 5 — Back',
      split: 'Lat Pulldown · Seated Cable Row · T-Bar Row · Reverse Pec Deck · Shrugs · Deadlift',
      badge: 'BACK / DEADLIFT',
      color: '#00F0FF',
      exercises: [
        { name: 'Lat Pulldown', muscle: 'Lats Width', equipment: 'Cable', setsCount: 4, baseWeight: 70, reps: 8 },
        { name: 'Seated Cable Row', muscle: 'Mid-Back Rhomboids', equipment: 'Cable', setsCount: 3, baseWeight: 65, reps: 10 },
        { name: 'T-Bar Row', muscle: 'Back Thickness', equipment: 'Barbell', setsCount: 3, baseWeight: 55, reps: 10 },
        { name: 'Reverse Pec Deck', muscle: 'Rear Delts', equipment: 'Machine', setsCount: 3, baseWeight: 40, reps: 12 },
        { name: 'Shrugs', muscle: 'Upper Traps', equipment: 'Dumbbell', setsCount: 3, baseWeight: 34, reps: 15 },
        { name: 'Your personal Deadlift', muscle: 'Posterior Chain / Back', equipment: 'Barbell', setsCount: 3, baseWeight: 130, reps: 6 }
      ]
    },
    {
      day: 6,
      id: 'day-6',
      title: 'Day 6 — Arms + Traps + ABS',
      split: 'Preacher Curl · Long-Head Curl · Hammer Curl · Triceps Pushdown · Overhead Ext · Dips · Leg Raise · Cable Crunch',
      badge: 'ARMS / ABS',
      color: '#f43f5e',
      exercises: [
        { name: 'Preacher Curl', muscle: 'Biceps Short Head', equipment: 'EZ-Bar', setsCount: 3, baseWeight: 30, reps: 10 },
        { name: 'Long-Head Biceps Curl', muscle: 'Biceps Long Head', equipment: 'Incline DB', setsCount: 3, baseWeight: 14, reps: 12 },
        { name: 'Hammer Curl', muscle: 'Brachialis', equipment: 'Dumbbell', setsCount: 3, baseWeight: 16, reps: 12 },
        { name: 'Triceps Pushdown', muscle: 'Triceps Lateral', equipment: 'Cable V-Bar', setsCount: 3, baseWeight: 35, reps: 12 },
        { name: 'Overhead Extension', muscle: 'Triceps Long Head', equipment: 'Cable Rope', setsCount: 3, baseWeight: 26, reps: 12 },
        { name: 'Dips', muscle: 'Triceps & Lower Chest', equipment: 'Bodyweight', setsCount: 3, baseWeight: 0, reps: 12 },
        { name: 'Hanging Leg Raise', muscle: 'Lower Abs', equipment: 'Bodyweight', setsCount: 3, baseWeight: 0, reps: 15 },
        { name: 'Cable Crunch', muscle: 'Upper Abs', equipment: 'Cable', setsCount: 3, baseWeight: 50, reps: 15 }
      ]
    }
  ];

  function buildRoutineSession(dayNum) {
    const routine = SIX_DAY_ROUTINES.find(r => r.day === dayNum) || SIX_DAY_ROUTINES[0];
    return {
      name: routine.title,
      elapsedSeconds: 0,
      isLive: true,
      day: routine.day,
      exercises: routine.exercises.map((ex, exIdx) => {
        const sets = [];
        for (let i = 1; i <= ex.setsCount; i++) {
          sets.push({
            num: String(i),
            prev: `${ex.baseWeight} kg × ${ex.reps}`,
            weight: ex.baseWeight,
            reps: ex.reps,
            rpe: '8.5',
            done: i === 1 ? true : false
          });
        }
        return {
          id: 'ex-' + dayNum + '-' + exIdx,
          name: ex.name,
          muscle: ex.muscle,
          equipment: ex.equipment,
          sets: sets
        };
      })
    };
  }

  // Persistent Heavy in-memory state
  window.heavyState = window.heavyState || {
    activeTab: 'logger',
    selectedDay: 1,
    restSecondsLeft: 90,
    restTotalSeconds: 90,
    restTimerRunning: false,
    timerInterval: null,
    calcWeight: 100,
    calcReps: 6,
    activeSession: buildRoutineSession(1),
    routines: SIX_DAY_ROUTINES.map(r => ({
      id: r.id,
      day: r.day,
      name: r.title,
      split: r.split,
      exercisesCount: r.exercises.length,
      setsCount: r.exercises.reduce((a, b) => a + b.setsCount, 0),
      estTime: '55 min',
      focus: r.badge
    })),
    prs: [
      { name: 'Barbell Bench Press', value: '110 kg', oneRm: '125 kg', date: 'Sept 10, 2026', note: '5 reps @ 105 kg' },
      { name: 'Barbell Back Squat', value: '145 kg', oneRm: '165 kg', date: 'Sept 14, 2026', note: '4 reps @ 135 kg' },
      { name: 'Your personal Deadlift', value: '180 kg', oneRm: '205 kg', date: 'Aug 28, 2026', note: '3 reps @ 170 kg' },
      { name: 'Standing Overhead Press', value: '75 kg', oneRm: '85 kg', date: 'Sept 18, 2026', note: '5 reps @ 70 kg' }
    ],
    history: [
      { name: 'Day 5 — Back & Deadlift', date: 'Yesterday (Sept 24)', duration: '52 min', volume: '14,820 kg', sets: 19, prs: 1 },
      { name: 'Day 4 — Shoulders + Upper Chest + ABS', date: 'Sept 22, 2026', duration: '58 min', volume: '12,450 kg', sets: 20, prs: 2 },
      { name: 'Day 3 — Legs', date: 'Sept 20, 2026', duration: '64 min', volume: '18,100 kg', sets: 17, prs: 1 },
      { name: 'Day 2 — Pull', date: 'Sept 18, 2026', duration: '50 min', volume: '13,200 kg', sets: 19, prs: 1 },
      { name: 'Day 1 — Push / Chest', date: 'Sept 16, 2026', duration: '55 min', volume: '15,600 kg', sets: 20, prs: 3 }
    ]
  };

  window.selectHeavyDay = function (dayNum) {
    window.heavyState.selectedDay = dayNum;
    window.heavyState.activeSession = buildRoutineSession(dayNum);
    window.heavyState.activeTab = 'logger';
    if (typeof window.showToast === 'function') {
      const r = SIX_DAY_ROUTINES.find(rt => rt.day === dayNum);
      window.showToast(`🏋️ Loaded: ${r ? r.title : 'Day ' + dayNum}`);
    }
    renderDomainPage('fitness');
  };

  // Helper functions exposed on window
  window.setHeavyTab = function (tabName) {
    window.heavyState.activeTab = tabName;
    renderDomainPage('fitness');
  };

  window.toggleHeavySet = function (exIdx, setIdx) {
    const ex = window.heavyState.activeSession.exercises[exIdx];
    if (!ex) return;
    const s = ex.sets[setIdx];
    if (!s) return;
    s.done = !s.done;

    // If marked done, trigger rest timer
    if (s.done) {
      window.startHeavyRestTimer(90);
      if (typeof window.showToast === 'function') {
        window.showToast(`✓ Set completed! Rest timer started: 90s`);
      }
    }
    renderDomainPage('fitness');
  };

  window.addHeavySet = function (exIdx) {
    const ex = window.heavyState.activeSession.exercises[exIdx];
    if (!ex) return;
    const lastSet = ex.sets[ex.sets.length - 1];
    const newWeight = lastSet ? lastSet.weight : 50;
    const newReps = lastSet ? lastSet.reps : 10;
    const nextNum = ex.sets.length + 1;
    ex.sets.push({
      num: String(nextNum),
      prev: `${newWeight} kg × ${newReps}`,
      weight: newWeight,
      reps: newReps,
      rpe: '8.5',
      done: false
    });
    renderDomainPage('fitness');
  };

  window.deleteHeavySet = function (exIdx, setIdx) {
    const ex = window.heavyState.activeSession.exercises[exIdx];
    if (!ex) return;
    if (!confirm(`Delete set ${setIdx + 1} from ${ex.name}?`)) return;
    ex.sets.splice(setIdx, 1);
    if (typeof window.showToast === 'function') window.showToast('Set removed');
    renderDomainPage('fitness');
  };

  window.updateHeavySetVal = function (exIdx, setIdx, field, val) {
    const ex = window.heavyState.activeSession.exercises[exIdx];
    if (!ex) return;
    const s = ex.sets[setIdx];
    if (!s) return;
    s[field] = parseFloat(val) || val;
  };

  window.startHeavyRestTimer = function (seconds) {
    const hs = window.heavyState;
    if (hs.timerInterval) clearInterval(hs.timerInterval);
    hs.restTotalSeconds = seconds || hs.restTotalSeconds || 90;
    hs.restSecondsLeft = hs.restTotalSeconds;
    hs.restTimerRunning = true;

    hs.timerInterval = setInterval(() => {
      if (hs.restSecondsLeft > 0) {
        hs.restSecondsLeft--;
        const timerEl = document.getElementById('heavy-rest-display');
        const barEl = document.getElementById('heavy-rest-bar');
        if (timerEl) {
          const m = String(Math.floor(hs.restSecondsLeft / 60)).padStart(2, '0');
          const sec = String(hs.restSecondsLeft % 60).padStart(2, '0');
          timerEl.textContent = `${m}:${sec}`;
        }
        if (barEl) {
          const pct = Math.max(0, Math.min(100, (hs.restSecondsLeft / hs.restTotalSeconds) * 100));
          barEl.style.width = pct + '%';
        }
      } else {
        clearInterval(hs.timerInterval);
        hs.restTimerRunning = false;
        if (typeof window.showToast === 'function') {
          window.showToast('🔔 Rest time is UP! Ready for the next Heavy set!');
        }
        const timerEl = document.getElementById('heavy-rest-display');
        if (timerEl) timerEl.textContent = '00:00';
      }
    }, 1000);
  };

  window.stopHeavyRestTimer = function () {
    const hs = window.heavyState;
    if (hs.timerInterval) clearInterval(hs.timerInterval);
    hs.restTimerRunning = false;
    hs.restSecondsLeft = 0;
    const timerEl = document.getElementById('heavy-rest-display');
    const barEl = document.getElementById('heavy-rest-bar');
    if (timerEl) timerEl.textContent = '00:00';
    if (barEl) barEl.style.width = '0%';
  };

  window.addHeavyRestTime = function (sec) {
    const hs = window.heavyState;
    hs.restSecondsLeft = (hs.restSecondsLeft || 0) + sec;
    hs.restTotalSeconds = Math.max(hs.restTotalSeconds, hs.restSecondsLeft);
    if (!hs.restTimerRunning) window.startHeavyRestTimer(hs.restSecondsLeft);
  };

  window.calculateHeavy1RM = function () {
    const wEl = document.getElementById('heavy-1rm-weight');
    const rEl = document.getElementById('heavy-1rm-reps');
    if (!wEl || !rEl) return;
    const w = parseFloat(wEl.value) || 100;
    const r = Math.min(15, Math.max(1, parseInt(rEl.value) || 1));
    window.heavyState.calcWeight = w;
    window.heavyState.calcReps = r;

    // Epley formula: w * (1 + r / 30)
    const epley = Math.round(w * (1 + r / 30));
    // Brzycki: w * (36 / (37 - r))
    const brzycki = Math.round(w * (36 / (37 - r)));
    const avg1rm = Math.round((epley + brzycki) / 2);

    const outEl = document.getElementById('heavy-1rm-result');
    if (outEl) outEl.textContent = `${avg1rm} kg`;

    // Update percentage table
    const pcts = [95, 90, 85, 80, 75, 70];
    pcts.forEach(p => {
      const el = document.getElementById(`heavy-pct-${p}`);
      if (el) el.textContent = `${Math.round(avg1rm * (p / 100))} kg`;
    });
  };

  window.startHeavyRoutine = function (routineId) {
    const r = window.heavyState.routines.find(rt => rt.id === routineId);
    if (r) {
      window.heavyState.activeSession.name = `${r.name} (${r.split})`;
      window.heavyState.activeTab = 'logger';
      if (typeof window.showToast === 'function') {
        window.showToast(`🏋️ Started routine: ${r.name}`);
      }
      renderDomainPage('fitness');
    }
  };

  window.finishHeavyWorkout = function () {
    let totalVolume = 0;
    let totalSets = 0;
    window.heavyState.activeSession.exercises.forEach(ex => {
      ex.sets.forEach(s => {
        if (s.done) {
          totalVolume += (s.weight || 0) * (s.reps || 0);
          totalSets++;
        }
      });
    });

    const newEntry = {
      name: window.heavyState.activeSession.name,
      date: 'Just now',
      duration: '42 min',
      volume: `${totalVolume.toLocaleString()} kg`,
      sets: totalSets,
      prs: 1
    };
    window.heavyState.history.unshift(newEntry);
    if (window.DB && window.DB.fitness && typeof window.DB.fitness.logWorkout === 'function') {
      window.DB.fitness.logWorkout({ name: newEntry.name, duration: 42, calories: 540 });
    }
    if (typeof window.showToast === 'function') {
      window.showToast(`🎉 Workout Finished! ${totalVolume.toLocaleString()} kg lifted across ${totalSets} sets!`);
    }
    window.heavyState.activeTab = 'history';
    renderDomainPage('fitness');
  };

  window.openHeavyAddExercise = function () {
    const name = prompt('Enter exercise name (e.g. Incline Bench Press, Dumbbell Row, Barbell Squat):', 'Cable Rope Face Pull');
    if (!name) return;
    const muscle = prompt('Enter primary muscle group (Chest, Back, Shoulders, Legs, Arms, Core):', 'Shoulders') || 'General';
    window.heavyState.activeSession.exercises.push({
      id: 'ex-' + Date.now(),
      name: name,
      muscle: muscle,
      equipment: 'Cable',
      sets: [
        { num: '1', prev: '25 kg × 12', weight: 25, reps: 12, rpe: '8.0', done: false },
        { num: '2', prev: '25 kg × 12', weight: 25, reps: 12, rpe: '8.5', done: false },
        { num: '3', prev: '30 kg × 10', weight: 30, reps: 10, rpe: '9.0', done: false }
      ]
    });
    renderDomainPage('fitness');
  };

  // --- 07. HEAVY FITNESS DOMAIN RENDERER ---
  function renderFitnessDomain(s) {
    const hs = window.heavyState;
    const activeTab = hs.activeTab || 'logger';
    const session = hs.activeSession;

    // Calculate current live volume
    let liveVolume = 0;
    let completedSetsCount = 0;
    let totalSetsCount = 0;
    session.exercises.forEach(ex => {
      ex.sets.forEach(st => {
        totalSetsCount++;
        if (st.done) {
          liveVolume += (st.weight || 0) * (st.reps || 0);
          completedSetsCount++;
        }
      });
    });

    const restMin = String(Math.floor(hs.restSecondsLeft / 60)).padStart(2, '0');
    const restSec = String(hs.restSecondsLeft % 60).padStart(2, '0');
    const restPct = Math.max(0, Math.min(100, (hs.restSecondsLeft / hs.restTotalSeconds) * 100));

    return `
      <!-- ========================================== -->
      <!-- HEAVY SITE BRAND HEADER & TOP NAV STRIP    -->
      <!-- ========================================== -->
      <div class="rounded-2xl glass-surface p-5 sm:p-6 border border-primary-container/30 shadow-2xl relative overflow-hidden">
        <div class="absolute -top-12 -right-12 w-64 h-64 bg-primary-container/15 rounded-full blur-3xl pointer-events-none"></div>
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-5 relative z-10">
          <div>
            <div class="flex items-center gap-3">
              <div class="w-12 h-12 rounded-xl bg-gradient-to-br from-primary-container/30 to-surface-tint/20 border border-primary-container/50 flex items-center justify-center text-primary-container shadow-[0_0_20px_rgba(0,212,255,0.35)]">
                <span class="material-symbols-outlined text-[28px]" style="font-variation-settings:'FILL' 1">fitness_center</span>
              </div>
              <div>
                <div class="flex items-center gap-2.5">
                  <h2 class="text-3xl font-black tracking-tight text-white font-mono uppercase">HEAVY</h2>
                  <span class="px-2.5 py-0.5 rounded-full bg-primary-container/20 text-primary-container border border-primary-container/40 text-[10px] font-mono font-bold tracking-wider">
                    PRO ATHLETE · GYM LOG
                  </span>
                </div>
                <p class="text-xs text-outline font-mono mt-0.5">
                  The Heavy Workout Tracker · Sets, Reps &amp; Overload Engine
                </p>
              </div>
            </div>
          </div>

          <!-- Heavy Quick Telemetry KPI Badges -->
          <div class="flex items-center gap-2.5 flex-wrap">
            <div class="px-3.5 py-2 rounded-xl bg-surface-container-lowest/80 border border-amber-400/25 text-xs font-mono">
              <span class="text-outline text-[10px] uppercase block">Streak</span>
              <span class="font-bold text-amber-400 text-sm">${Number(s.fitness?.currentStreak) || 0} Days 🔥</span>
            </div>
            <div class="px-3.5 py-2 rounded-xl bg-surface-container-lowest/80 border border-tertiary/25 text-xs font-mono">
              <span class="text-outline text-[10px] uppercase block">This Week</span>
              <span class="font-bold text-tertiary text-sm">${Number(s.fitness?.weekDone) || 0} / ${Number(s.fitness?.weeklyGoal) || 6} Done</span>
            </div>
            <div class="px-3.5 py-2 rounded-xl bg-surface-container-lowest/80 border border-primary-container/25 text-xs font-mono">
              <span class="text-outline text-[10px] uppercase block">Session Volume</span>
              <span class="font-bold text-primary-container text-sm">${liveVolume.toLocaleString('en-IN')} kg</span>
            </div>
            <div class="px-3.5 py-2 rounded-xl bg-surface-container-lowest/80 border border-secondary/25 text-xs font-mono">
              <span class="text-outline text-[10px] uppercase block">Bodyweight</span>
              <span class="font-bold text-secondary text-sm">${Number(s.fitness?.measurements?.weight) || 68} kg</span>
            </div>
          </div>
        </div>

        <!-- Upper 6-Day Routine Split Selector -->
        <div class="mt-4 pt-3 border-t border-outline-variant/15">
          <div class="flex items-center justify-between mb-2">
            <span class="text-[11px] font-mono text-outline uppercase font-semibold flex items-center gap-1.5">
              <span class="material-symbols-outlined text-primary-container text-[14px]">calendar_view_week</span>
              Active 6-Day Routine Split (Click Day to Run Routine)
            </span>
            <span class="text-[10px] font-mono text-primary-container font-semibold">6 Days / Week Split Active</span>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            ${SIX_DAY_ROUTINES.map(r => `
              <button onclick="window.selectHeavyDay(${r.day})" class="p-2.5 rounded-xl font-mono text-xs font-bold transition-all active:scale-95 flex flex-col items-start gap-1 text-left ${window.heavyState.selectedDay === r.day ? 'bg-primary-container/20 text-white border-2 border-primary-container shadow-[0_0_16px_rgba(0,212,255,0.35)]' : 'glass-surface hover:bg-surface-container/70 text-outline hover:text-white border border-outline-variant/25'}">
                <div class="flex items-center justify-between w-full">
                  <span class="text-[10px] px-1.5 py-0.5 rounded font-black ${window.heavyState.selectedDay === r.day ? 'bg-primary-container text-surface-container-lowest' : 'bg-surface-container text-outline'}">DAY ${r.day}</span>
                  <span class="text-[9px] uppercase tracking-wider ${window.heavyState.selectedDay === r.day ? 'text-primary-container font-bold' : 'text-outline/70'}">${r.badge}</span>
                </div>
                <span class="text-[11px] font-semibold text-white truncate w-full mt-0.5">${r.title.replace('Day ' + r.day + ' — ', '')}</span>
              </button>
            `).join('')}
          </div>
        </div>

        <!-- Heavy Segmented Navigation Tabs -->
        <div class="flex items-center gap-2 mt-4 pt-3 border-t border-outline-variant/15 overflow-x-auto no-scrollbar">
          <button onclick="setHeavyTab('logger')" 
                  class="px-4 py-2 rounded-xl text-xs font-mono font-bold transition-all flex items-center gap-2 shrink-0 ${activeTab === 'logger' ? 'bg-primary-container text-surface-container-lowest shadow-[0_0_16px_rgba(0,212,255,0.4)]' : 'glass-surface text-outline hover:text-white'}">
            <span class="material-symbols-outlined text-[16px]">timer</span>
            <span>Live Workout Logger</span>
            <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
          </button>
          <button onclick="setHeavyTab('routines')" 
                  class="px-4 py-2 rounded-xl text-xs font-mono font-bold transition-all flex items-center gap-2 shrink-0 ${activeTab === 'routines' ? 'bg-primary-container text-surface-container-lowest shadow-[0_0_16px_rgba(0,212,255,0.4)]' : 'glass-surface text-outline hover:text-white'}">
            <span class="material-symbols-outlined text-[16px]">list_alt</span>
            <span>Routines (${hs.routines.length})</span>
          </button>
          <button onclick="setHeavyTab('prs')" 
                  class="px-4 py-2 rounded-xl text-xs font-mono font-bold transition-all flex items-center gap-2 shrink-0 ${activeTab === 'prs' ? 'bg-primary-container text-surface-container-lowest shadow-[0_0_16px_rgba(0,212,255,0.4)]' : 'glass-surface text-outline hover:text-white'}">
            <span class="material-symbols-outlined text-[16px]">trophy</span>
            <span>1RM Calculator &amp; PRs</span>
          </button>
          <button onclick="setHeavyTab('heatmap')" 
                  class="px-4 py-2 rounded-xl text-xs font-mono font-bold transition-all flex items-center gap-2 shrink-0 ${activeTab === 'heatmap' ? 'bg-primary-container text-surface-container-lowest shadow-[0_0_16px_rgba(0,212,255,0.4)]' : 'glass-surface text-outline hover:text-white'}">
            <span class="material-symbols-outlined text-[16px]">accessibility_new</span>
            <span>Muscle Heatmap</span>
          </button>
          <button onclick="setHeavyTab('history')" 
                  class="px-4 py-2 rounded-xl text-xs font-mono font-bold transition-all flex items-center gap-2 shrink-0 ${activeTab === 'history' ? 'bg-primary-container text-surface-container-lowest shadow-[0_0_16px_rgba(0,212,255,0.4)]' : 'glass-surface text-outline hover:text-white'}">
            <span class="material-symbols-outlined text-[16px]">history</span>
            <span>History (${hs.history.length})</span>
          </button>
        </div>
      </div>

      <!-- ========================================== -->
      <!-- TAB 1: LIVE WORKOUT LOGGER                 -->
      <!-- ========================================== -->
      ${activeTab === 'logger' ? `
        <!-- Active Session Banner & Rest Countdown Bar -->
        <div class="glass-surface rounded-2xl p-5 border border-primary-container/25 space-y-4">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div class="flex items-center gap-3">
              <span class="flex h-3 w-3 relative">
                <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span class="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
              </span>
              <div>
                <h3 class="text-lg font-bold text-white font-mono flex items-center gap-2">
                  <span>${session.name}</span>
                </h3>
                <p class="text-xs text-outline font-mono mt-0.5">
                  ⏱ Elapsed: 00:38:42 · Completed Sets: <strong class="text-tertiary">${completedSetsCount}/${totalSetsCount}</strong> · Session Volume: <strong class="text-primary-container">${liveVolume.toLocaleString()} kg</strong>
                </p>
              </div>
            </div>

            <!-- Heavy Rest Timer Control Widget -->
            <div class="glass-surface p-3 rounded-xl border border-outline-variant/30 flex items-center gap-3 shrink-0">
              <div class="text-center">
                <span class="text-[10px] font-mono uppercase text-outline block">Rest Timer</span>
                <span class="text-xl font-mono font-black text-primary-container tracking-wider" id="heavy-rest-display">${restMin}:${restSec}</span>
              </div>
              <div class="flex items-center gap-1">
                <button onclick="startHeavyRestTimer(90)" class="px-2 py-1 rounded bg-surface-container hover:bg-surface-tint/20 text-[11px] font-mono text-outline hover:text-white" title="90 seconds">1:30</button>
                <button onclick="startHeavyRestTimer(120)" class="px-2 py-1 rounded bg-surface-container hover:bg-surface-tint/20 text-[11px] font-mono text-outline hover:text-white" title="2 minutes">2:00</button>
                <button onclick="startHeavyRestTimer(180)" class="px-2 py-1 rounded bg-surface-container hover:bg-surface-tint/20 text-[11px] font-mono text-outline hover:text-white" title="3 minutes">3:00</button>
                <button onclick="addHeavyRestTime(30)" class="px-2 py-1 rounded bg-primary-container/20 text-primary-container text-[11px] font-mono font-bold hover:bg-primary-container/30">+30s</button>
                <button onclick="stopHeavyRestTimer()" class="px-2 py-1 rounded bg-rose-400/20 text-rose-400 text-[11px] font-mono hover:bg-rose-400/30">Skip</button>
              </div>
            </div>
          </div>

          <!-- Rest progress line -->
          <div class="w-full bg-surface-container h-1.5 rounded-full overflow-hidden">
            <div id="heavy-rest-bar" class="bg-gradient-to-r from-primary-container to-tertiary h-full rounded-full transition-all duration-300" style="width: ${restPct}%"></div>
          </div>
        </div>

        <!-- Heavy Exercise List with Sets Table -->
        <div class="space-y-4">
          ${session.exercises.map((ex, exIdx) => `
            <div class="glass-surface rounded-2xl p-5 border border-outline-variant/20 hover:border-primary-container/30 transition-all space-y-3">
              <div class="flex items-center justify-between pb-2 border-b border-outline-variant/15">
                <div class="flex items-center gap-3">
                  <span class="w-7 h-7 rounded-lg bg-primary-container/15 text-primary-container flex items-center justify-center font-mono font-bold text-xs">${exIdx + 1}</span>
                  <div>
                    <h4 class="text-base font-bold text-white tracking-wide">${ex.name}</h4>
                    <span class="text-[11px] font-mono text-outline">${ex.muscle} · ${ex.equipment}</span>
                  </div>
                </div>
                <button onclick="addHeavySet(${exIdx})" class="px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline-variant/20 text-xs font-mono text-primary-container hover:underline flex items-center gap-1 active:scale-95 transition-all">
                  <span class="material-symbols-outlined text-[14px]">add</span>
                  <span>Add Set</span>
                </button>
              </div>

              <!-- Sets Table -->
              <div class="overflow-x-auto">
                <table class="w-full text-left text-xs font-mono">
                  <thead>
                    <tr class="text-outline/70 border-b border-outline-variant/10 text-[10px] uppercase">
                      <th class="py-2 px-2 w-12 text-center">SET</th>
                      <th class="py-2 px-3">PREVIOUS</th>
                      <th class="py-2 px-3 w-28">KG</th>
                      <th class="py-2 px-3 w-24">REPS</th>
                      <th class="py-2 px-3 w-20">RPE</th>
                      <th class="py-2 px-3 w-16 text-center">DONE</th>
                      <th class="py-2 px-2 w-10 text-center"></th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-outline-variant/10">
                    ${ex.sets.map((st, setIdx) => `
                      <tr class="hover:bg-surface-container-lowest/40 transition-colors ${st.done ? 'bg-emerald-500/5' : ''}">
                        <td class="py-2 px-2 text-center">
                          <span class="inline-block w-6 h-6 leading-6 rounded-md font-bold text-xs ${st.num === 'W' ? 'bg-amber-400/20 text-amber-400' : st.num === 'D' ? 'bg-purple-400/20 text-purple-400' : st.num === 'F' ? 'bg-rose-400/20 text-rose-400' : 'bg-surface-container text-white'}">
                            ${st.num}
                          </span>
                        </td>
                        <td class="py-2 px-3 text-outline">
                          ${st.prev}
                        </td>
                        <td class="py-2 px-3">
                          <input type="number" step="0.5" value="${st.weight}" 
                                 onchange="updateHeavySetVal(${exIdx}, ${setIdx}, 'weight', this.value)"
                                 class="w-20 bg-surface-container-lowest border border-outline-variant/30 rounded-lg px-2.5 py-1 text-white font-bold font-mono focus:border-primary-container outline-none" />
                        </td>
                        <td class="py-2 px-3">
                          <input type="number" value="${st.reps}" 
                                 onchange="updateHeavySetVal(${exIdx}, ${setIdx}, 'reps', this.value)"
                                 class="w-16 bg-surface-container-lowest border border-outline-variant/30 rounded-lg px-2.5 py-1 text-white font-bold font-mono focus:border-primary-container outline-none" />
                        </td>
                        <td class="py-2 px-3">
                          <input type="text" value="${st.rpe || '8.0'}" 
                                 onchange="updateHeavySetVal(${exIdx}, ${setIdx}, 'rpe', this.value)"
                                 class="w-14 bg-surface-container-lowest border border-outline-variant/30 rounded-lg px-2 py-1 text-outline font-mono focus:border-primary-container outline-none text-center" />
                        </td>
                        <td class="py-2 px-3 text-center">
                          <button onclick="toggleHeavySet(${exIdx}, ${setIdx})" 
                                  class="w-8 h-8 rounded-lg flex items-center justify-center transition-all ${st.done ? 'bg-emerald-500 text-black shadow-[0_0_12px_rgba(16,185,129,0.5)] font-bold scale-105' : 'bg-surface-container hover:bg-surface-container-high border border-outline-variant/30 text-outline hover:text-white'}">
                            <span class="material-symbols-outlined text-[18px]">${st.done ? 'check' : 'check'}</span>
                          </button>
                        </td>
                        <td class="py-2 px-2 text-center">
                          <button aria-label="Delete set" onclick="deleteHeavySet(${exIdx}, ${setIdx})" class="text-outline/40 hover:text-rose-400 text-xs p-1" title="Delete set">✕</button>
                        </td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          `).join('')}
        </div>

        <!-- Bottom Session Actions Bar -->
        <div class="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
          <button onclick="openHeavyAddExercise()" class="w-full sm:w-auto px-5 py-3 rounded-xl glass-surface hover:bg-surface-container border border-primary-container/30 hover:border-primary-container text-xs font-mono font-bold text-primary-container hover:text-white flex items-center justify-center gap-2 transition-all active:scale-95 shadow-lg">
            <span class="material-symbols-outlined text-[18px]">add_circle</span>
            <span>+ Add Exercise to Session</span>
          </button>
          <div class="flex items-center gap-3 w-full sm:w-auto">
            <button onclick="finishHeavyWorkout()" class="flex-1 sm:flex-none px-7 py-3 rounded-xl bg-gradient-to-r from-primary-container via-surface-tint to-tertiary text-surface-container-lowest font-mono text-xs font-black cyan-glow hover:shadow-[0_0_24px_rgba(0,212,255,0.6)] active:scale-95 transition-all flex items-center justify-center gap-2">
              <span class="material-symbols-outlined text-[18px]" style="font-variation-settings:'FILL' 1">check_circle</span>
              <span>Finish Workout (${liveVolume.toLocaleString()} kg)</span>
            </button>
          </div>
        </div>
      ` : ''}

      <!-- ========================================== -->
      <!-- TAB 2: ROUTINES & SPLITS                   -->
      <!-- ========================================== -->
      ${activeTab === 'routines' ? `
        <div class="space-y-4">
          <div class="flex items-center justify-between pb-2 border-b border-outline-variant/15">
            <div>
              <h3 class="text-lg font-bold text-white font-mono">Heavy Routine Templates</h3>
              <p class="text-xs text-outline font-mono">Choose a pre-built heavy split or create your own</p>
            </div>
            <button onclick="openHeavyAddExercise()" class="px-4 py-2 rounded-xl bg-primary-container text-surface-container-lowest font-mono text-xs font-bold hover:bg-surface-tint transition-all cyan-glow">
              + Custom Routine
            </button>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            ${hs.routines.map(r => `
              <div class="glass-surface rounded-2xl p-5 border border-outline-variant/20 hover:border-primary-container/40 transition-all flex flex-col justify-between space-y-4 group">
                <div>
                  <div class="flex items-center justify-between mb-2">
                    <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-primary-container/15 text-primary-container border border-primary-container/30 font-bold uppercase">
                      ${r.focus}
                    </span>
                    <span class="text-xs text-outline font-mono">⏱ ${r.estTime}</span>
                  </div>
                  <h4 class="text-base font-bold text-white group-hover:text-primary-container transition-colors">${r.name}</h4>
                  <p class="text-xs text-outline mt-1 font-mono">${r.split}</p>
                  <div class="mt-3 flex items-center gap-3 text-xs font-mono text-outline/80">
                    <span>${r.exercisesCount} Exercises</span>
                    <span>·</span>
                    <span>${r.setsCount} Total Sets</span>
                  </div>
                </div>
                <button onclick="startHeavyRoutine('${r.id}')" class="w-full py-2.5 rounded-xl bg-primary-container/20 hover:bg-primary-container text-primary-container hover:text-surface-container-lowest border border-primary-container/40 text-xs font-mono font-bold transition-all flex items-center justify-center gap-1.5 active:scale-95">
                  <span class="material-symbols-outlined text-[16px]">play_arrow</span>
                  <span>Start Routine →</span>
                </button>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}

      <!-- ========================================== -->
      <!-- TAB 3: PRs & 1RM CALCULATOR                -->
      <!-- ========================================== -->
      ${activeTab === 'prs' ? `
        <div class="space-y-6">
          <!-- Big 4 PR Showcase -->
          <div>
            <h3 class="text-lg font-bold text-white font-mono mb-3 flex items-center gap-2">
              <span class="material-symbols-outlined text-amber-400">trophy</span>
              <span>Big 4 Heavy Personal Records (PRs)</span>
            </h3>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              ${hs.prs.map(pr => `
                <div class="glass-surface rounded-2xl p-5 border border-amber-400/25 relative overflow-hidden">
                  <div class="text-[10px] font-mono uppercase text-outline flex items-center justify-between">
                    <span>${pr.date}</span>
                    <span class="text-amber-400 font-bold">🏆 PR</span>
                  </div>
                  <div class="text-3xl font-black text-amber-400 mt-2 font-mono">${pr.value}</div>
                  <p class="text-sm font-bold text-white mt-1">${pr.name}</p>
                  <p class="text-xs text-outline font-mono mt-0.5">${pr.note}</p>
                  <div class="mt-3 pt-2 border-t border-outline-variant/10 text-[11px] font-mono text-tertiary">
                    Estimated 1RM: <strong>${pr.oneRm}</strong>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- Interactive 1RM Calculator Tool -->
          <div class="glass-surface rounded-2xl p-6 border border-primary-container/30 space-y-5">
            <div class="flex items-center justify-between pb-3 border-b border-outline-variant/15">
              <div>
                <h4 class="text-base font-bold text-white font-mono flex items-center gap-2">
                  <span class="material-symbols-outlined text-primary-container text-[20px]">calculate</span>
                  <span>Heavy 1-Rep Max (1RM) Calculator</span>
                </h4>
                <p class="text-xs text-outline font-mono mt-0.5">Calculated using combined Epley &amp; Brzycki load formulas</p>
              </div>
              <div class="text-right">
                <span class="text-[10px] font-mono text-outline uppercase block">Calculated 1RM</span>
                <span class="text-2xl font-black text-primary-container font-mono" id="heavy-1rm-result">120 kg</span>
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div class="space-y-4">
                <div>
                  <label class="block text-xs font-mono text-outline mb-1.5 uppercase">Weight Lifted (kg)</label>
                  <input type="number" id="heavy-1rm-weight" value="${hs.calcWeight}" oninput="calculateHeavy1RM()" 
                         class="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-xl px-4 py-2.5 text-white font-mono font-bold focus:border-primary-container outline-none" />
                </div>
                <div>
                  <label class="block text-xs font-mono text-outline mb-1.5 uppercase">Repetitions Performed (1 - 15)</label>
                  <input type="number" id="heavy-1rm-reps" value="${hs.calcReps}" min="1" max="15" oninput="calculateHeavy1RM()" 
                         class="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-xl px-4 py-2.5 text-white font-mono font-bold focus:border-primary-container outline-none" />
                </div>
              </div>

              <!-- Percentage Load Table -->
              <div class="glass-surface rounded-xl p-4 border border-outline-variant/15">
                <p class="text-xs font-mono text-outline uppercase mb-2 font-bold">Training Intensity Percentages</p>
                <div class="grid grid-cols-2 gap-2 text-xs font-mono">
                  <div class="p-2 rounded bg-surface-container-lowest/80 flex justify-between">
                    <span class="text-outline">95% (2 reps)</span>
                    <strong class="text-white" id="heavy-pct-95">114 kg</strong>
                  </div>
                  <div class="p-2 rounded bg-surface-container-lowest/80 flex justify-between">
                    <span class="text-outline">90% (4 reps)</span>
                    <strong class="text-white" id="heavy-pct-90">108 kg</strong>
                  </div>
                  <div class="p-2 rounded bg-surface-container-lowest/80 flex justify-between">
                    <span class="text-outline">85% (6 reps)</span>
                    <strong class="text-white" id="heavy-pct-85">102 kg</strong>
                  </div>
                  <div class="p-2 rounded bg-surface-container-lowest/80 flex justify-between">
                    <span class="text-outline">80% (8 reps)</span>
                    <strong class="text-white" id="heavy-pct-80">96 kg</strong>
                  </div>
                  <div class="p-2 rounded bg-surface-container-lowest/80 flex justify-between">
                    <span class="text-outline">75% (10 reps)</span>
                    <strong class="text-white" id="heavy-pct-75">90 kg</strong>
                  </div>
                  <div class="p-2 rounded bg-surface-container-lowest/80 flex justify-between">
                    <span class="text-outline">70% (12 reps)</span>
                    <strong class="text-white" id="heavy-pct-70">84 kg</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ` : ''}

      <!-- ========================================== -->
      <!-- TAB 4: MUSCLE HEATMAP & VOLUME GAUGES      -->
      <!-- ========================================== -->
      ${activeTab === 'heatmap' ? `
        <div class="space-y-5">
          <div class="pb-2 border-b border-outline-variant/15">
            <h3 class="text-lg font-bold text-white font-mono">Weekly Volume &amp; Muscle Recovery</h3>
            <p class="text-xs text-outline font-mono">Direct tracking of sets completed per muscle group against weekly hypertrophy targets</p>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div class="glass-surface rounded-2xl p-5 border border-outline-variant/20 space-y-3">
              <div class="flex items-center justify-between">
                <span class="font-bold text-white text-sm">Chest (Pectorals)</span>
                <span class="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">🟢 Ready</span>
              </div>
              <div class="text-2xl font-black text-primary-container font-mono">14 <span class="text-xs text-outline font-normal">/ 16 sets</span></div>
              <div class="w-full bg-surface-container h-2 rounded-full overflow-hidden">
                <div class="bg-primary-container h-full rounded-full" style="width: 88%"></div>
              </div>
              <p class="text-[10px] text-outline font-mono">Flat Bench, Incline DB, Cable Fly</p>
            </div>

            <div class="glass-surface rounded-2xl p-5 border border-outline-variant/20 space-y-3">
              <div class="flex items-center justify-between">
                <span class="font-bold text-white text-sm">Back &amp; Lats</span>
                <span class="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">🟢 Target Met</span>
              </div>
              <div class="text-2xl font-black text-tertiary font-mono">16 <span class="text-xs text-outline font-normal">/ 16 sets</span></div>
              <div class="w-full bg-surface-container h-2 rounded-full overflow-hidden">
                <div class="bg-tertiary h-full rounded-full" style="width: 100%"></div>
              </div>
              <p class="text-[10px] text-outline font-mono">Deadlifts, Barbell Rows, Lat Pulldowns</p>
            </div>

            <div class="glass-surface rounded-2xl p-5 border border-outline-variant/20 space-y-3">
              <div class="flex items-center justify-between">
                <span class="font-bold text-white text-sm">Quads &amp; Hamstrings</span>
                <span class="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-400 border border-amber-400/30">🟡 Recovering (24h)</span>
              </div>
              <div class="text-2xl font-black text-amber-400 font-mono">12 <span class="text-xs text-outline font-normal">/ 18 sets</span></div>
              <div class="w-full bg-surface-container h-2 rounded-full overflow-hidden">
                <div class="bg-amber-400 h-full rounded-full" style="width: 67%"></div>
              </div>
              <p class="text-[10px] text-outline font-mono">Back Squats, Romanian Deadlifts, Leg Press</p>
            </div>

            <div class="glass-surface rounded-2xl p-5 border border-outline-variant/20 space-y-3">
              <div class="flex items-center justify-between">
                <span class="font-bold text-white text-sm">Shoulders (Deltoids)</span>
                <span class="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">🟢 Ready</span>
              </div>
              <div class="text-2xl font-black text-primary-container font-mono">12 <span class="text-xs text-outline font-normal">/ 14 sets</span></div>
              <div class="w-full bg-surface-container h-2 rounded-full overflow-hidden">
                <div class="bg-primary-container h-full rounded-full" style="width: 86%"></div>
              </div>
              <p class="text-[10px] text-outline font-mono">Overhead Press, Lateral Raises, Face Pulls</p>
            </div>

            <div class="glass-surface rounded-2xl p-5 border border-outline-variant/20 space-y-3">
              <div class="flex items-center justify-between">
                <span class="font-bold text-white text-sm">Biceps &amp; Triceps</span>
                <span class="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">🟢 Ready</span>
              </div>
              <div class="text-2xl font-black text-secondary font-mono">14 <span class="text-xs text-outline font-normal">/ 16 sets</span></div>
              <div class="w-full bg-surface-container h-2 rounded-full overflow-hidden">
                <div class="bg-secondary h-full rounded-full" style="width: 88%"></div>
              </div>
              <p class="text-[10px] text-outline font-mono">Incline Curls, Rope Pushdowns, Skullcrushers</p>
            </div>

            <div class="glass-surface rounded-2xl p-5 border border-outline-variant/20 space-y-3">
              <div class="flex items-center justify-between">
                <span class="font-bold text-white text-sm">Abs &amp; Core</span>
                <span class="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">🟢 Ready</span>
              </div>
              <div class="text-2xl font-black text-tertiary font-mono">8 <span class="text-xs text-outline font-normal">/ 10 sets</span></div>
              <div class="w-full bg-surface-container h-2 rounded-full overflow-hidden">
                <div class="bg-tertiary h-full rounded-full" style="width: 80%"></div>
              </div>
              <p class="text-[10px] text-outline font-mono">Hanging Leg Raises, Cable Crunches, Planks</p>
            </div>
          </div>
        </div>
      ` : ''}

      <!-- ========================================== -->
      <!-- TAB 5: WORKOUT HISTORY                     -->
      <!-- ========================================== -->
      ${activeTab === 'history' ? `
        <div class="space-y-4">
          <div class="flex items-center justify-between pb-2 border-b border-outline-variant/15">
            <div>
              <h3 class="text-lg font-bold text-white font-mono">Heavy Workout History</h3>
              <p class="text-xs text-outline font-mono">Past recorded gym sessions, volume tonnage, and PR achievements</p>
            </div>
            <button onclick="setHeavyTab('logger')" class="px-4 py-2 rounded-xl bg-primary-container text-surface-container-lowest font-mono text-xs font-bold hover:bg-surface-tint cyan-glow">
              + Log New Workout
            </button>
          </div>

          <div class="space-y-3">
            ${hs.history.map(item => `
              <div class="glass-surface rounded-2xl p-5 border border-outline-variant/20 hover:border-primary-container/30 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div class="flex items-center gap-2 mb-1">
                    <span class="text-sm font-bold text-white">${item.name}</span>
                    ${item.prs ? `<span class="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-400 text-[10px] font-mono font-bold">🏆 ${item.prs} PRs</span>` : ''}
                  </div>
                  <p class="text-xs text-outline font-mono">📅 ${item.date} · ⏱ ${item.duration} · ${item.sets} Sets completed</p>
                </div>
                <div class="text-left sm:text-right shrink-0">
                  <span class="text-[10px] font-mono uppercase text-outline block">Total Volume Lifted</span>
                  <span class="text-xl font-black text-primary-container font-mono">${item.volume}</span>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}
    `;
  }


  // --- 08. NUTRITION & DIET ---
  function renderNutritionDomain(s) {
    const nut = s.nutrition || {};
    const today = nut.today || { calories: 1840, targetCalories: 2200, protein: 124, targetProtein: 140, carbs: 210, targetCarbs: 250, fat: 52, targetFat: 65, water: 2.4 };
    const meals = nut.meals || [
      { name: 'Oatmeal & Whey Protein', calories: 450, protein: 32, carbs: 55, fat: 8, time: '08:30' },
      { name: 'Grilled Chicken, Rice & Greens', calories: 720, protein: 55, carbs: 80, fat: 12, time: '13:30' },
      { name: 'Greek Yogurt & Almonds', calories: 280, protein: 22, carbs: 18, fat: 10, time: '17:45' }
    ];

    const calPct = Math.min(100, Math.round(((today.calories || 0) / (today.targetCalories || 2200)) * 100));
    const proPct = Math.min(100, Math.round(((today.protein || 0) / (today.targetProtein || 140)) * 100));
    const remainingCal = Math.max(0, (today.targetCalories || 2200) - (today.calories || 0));

    return `
      <!-- Top Macro & Calorie Telemetry Hub -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div class="glass-surface p-4 rounded-xl border border-primary-container/25 relative overflow-hidden">
          <p class="text-[10px] font-mono uppercase text-outline">Daily Calorie Balance</p>
          <div class="text-2xl font-black text-primary-container mt-1 font-mono">${today.calories || 0} <span class="text-xs font-normal text-outline">/ ${today.targetCalories || 2200} kcal</span></div>
          <div class="w-full bg-surface-container h-1.5 rounded-full overflow-hidden my-2">
            <div class="bg-primary-container h-full rounded-full transition-all" style="width:${calPct}%"></div>
          </div>
          <p class="text-[10px] text-tertiary font-mono font-semibold">${remainingCal} kcal remaining today</p>
        </div>

        <div class="glass-surface p-4 rounded-xl border border-tertiary/25 relative overflow-hidden">
          <p class="text-[10px] font-mono uppercase text-outline">Protein Anabolism Goal</p>
          <div class="text-2xl font-black text-tertiary mt-1 font-mono">${today.protein || 0}g <span class="text-xs font-normal text-outline">/ ${today.targetProtein || 140}g</span></div>
          <div class="w-full bg-surface-container h-1.5 rounded-full overflow-hidden my-2">
            <div class="bg-tertiary h-full rounded-full transition-all" style="width:${proPct}%"></div>
          </div>
          <p class="text-[10px] text-tertiary font-mono">${proPct}% of muscle target met</p>
        </div>

        <div class="glass-surface p-4 rounded-xl border border-cyan-400/25">
          <p class="text-[10px] font-mono uppercase text-outline">Hydration &amp; Electrolytes</p>
          <div class="text-2xl font-black text-cyan-400 mt-1 font-mono">${today.water || 2.4} L <span class="text-xs font-normal text-outline">/ 3.5 L</span></div>
          <div class="flex gap-2 mt-2">
            <button onclick="addQuickWater(0.25)" class="px-2.5 py-1 rounded-lg bg-cyan-400/20 text-cyan-400 text-[10px] font-mono hover:bg-cyan-400/30 transition-all active:scale-95 border border-cyan-400/30">+250ml</button>
            <button onclick="addQuickWater(0.5)" class="px-2.5 py-1 rounded-lg bg-cyan-400/20 text-cyan-400 text-[10px] font-mono hover:bg-cyan-400/30 transition-all active:scale-95 border border-cyan-400/30">+500ml</button>
          </div>
        </div>

        <div class="glass-surface p-4 rounded-xl border border-amber-400/25">
          <p class="text-[10px] font-mono uppercase text-outline">Macronutrient Split</p>
          <div class="text-xs font-mono space-y-1 mt-1.5">
            <div class="flex justify-between"><span class="text-outline">Carbs</span><strong class="text-white">${today.carbs || 210}g / 250g</strong></div>
            <div class="flex justify-between"><span class="text-outline">Fats</span><strong class="text-amber-400">${today.fat || 52}g / 65g</strong></div>
            <div class="flex justify-between"><span class="text-outline">Clean Score</span><strong class="text-tertiary">94 / 100 🥗</strong></div>
          </div>
        </div>
      </div>

      <!-- Quick Meal Presets Bar (1-Click Food Extraction & Logging) -->
      <div class="glass-surface p-4 rounded-xl border border-primary-container/20">
        <div class="flex items-center justify-between mb-2">
          <span class="text-[11px] font-mono text-outline uppercase font-semibold flex items-center gap-1.5">
            <span class="material-symbols-outlined text-primary-container text-[14px]">bolt</span>
            Quick-Add High-Protein Gym Meals (1-Click Log)
          </span>
          <button onclick="window.logCustomMeal()" class="text-xs font-mono font-bold text-primary-container hover:underline flex items-center gap-1">
            <span class="material-symbols-outlined text-[14px]">add</span>
            + Custom Meal
          </button>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <button onclick="quickAddMealPreset('Grilled Chicken Breast & Basmati Rice', 650, 48, 70, 8)" 
                  class="p-2.5 rounded-xl bg-surface-container-lowest/80 border border-outline-variant/20 hover:border-primary-container/40 text-left transition-all active:scale-95 group">
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold text-white group-hover:text-primary-container">🍗 Chicken &amp; Rice</span>
              <span class="text-[10px] font-mono text-primary-container font-bold">+650 kcal</span>
            </div>
            <p class="text-[10px] text-outline font-mono mt-0.5">48g Protein · 70g Carbs · 8g Fat</p>
          </button>

          <button onclick="quickAddMealPreset('Whey Protein Isolate Shake (1 Scoop)', 140, 27, 3, 2)" 
                  class="p-2.5 rounded-xl bg-surface-container-lowest/80 border border-outline-variant/20 hover:border-tertiary/40 text-left transition-all active:scale-95 group">
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold text-white group-hover:text-tertiary">🥛 1 Scoop Whey</span>
              <span class="text-[10px] font-mono text-tertiary font-bold">+140 kcal</span>
            </div>
            <p class="text-[10px] text-outline font-mono mt-0.5">27g Protein · 3g Carbs · 2g Fat</p>
          </button>

          <button onclick="quickAddMealPreset('4 Boiled Eggs & 2 Whole Wheat Toast', 340, 26, 24, 12)" 
                  class="p-2.5 rounded-xl bg-surface-container-lowest/80 border border-outline-variant/20 hover:border-amber-400/40 text-left transition-all active:scale-95 group">
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold text-white group-hover:text-amber-400">🍳 4 Eggs + Toast</span>
              <span class="text-[10px] font-mono text-amber-400 font-bold">+340 kcal</span>
            </div>
            <p class="text-[10px] text-outline font-mono mt-0.5">26g Protein · 24g Carbs · 12g Fat</p>
          </button>

          <button onclick="quickAddMealPreset('Rolled Oats + Peanut Butter + Banana', 480, 18, 65, 16)" 
                  class="p-2.5 rounded-xl bg-surface-container-lowest/80 border border-outline-variant/20 hover:border-secondary/40 text-left transition-all active:scale-95 group">
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold text-white group-hover:text-secondary">🥜 Oats + PB + Banana</span>
              <span class="text-[10px] font-mono text-secondary font-bold">+480 kcal</span>
            </div>
            <p class="text-[10px] text-outline font-mono mt-0.5">18g Protein · 65g Carbs · 16g Fat</p>
          </button>
        </div>
      </div>

      <!-- Meal Logs Stream -->
      <div class="glass-surface p-5 rounded-xl border border-outline-variant/20 space-y-3">
        <div class="flex items-center justify-between pb-2 border-b border-outline-variant/10">
          <h4 class="text-sm font-bold text-white flex items-center gap-2">
            <span class="material-symbols-outlined text-tertiary text-[18px]">restaurant</span>
            Today's Consumed Nutrition &amp; Meal Logs
          </h4>
          <button onclick="window.logCustomMeal()" class="px-3 py-1.5 rounded-xl bg-primary-container text-surface-container-lowest font-mono text-xs font-bold hover:bg-surface-tint cyan-glow active:scale-95 transition-all">
            + Log Custom Meal
          </button>
        </div>
        <div class="space-y-2">
          ${meals.map(m => `
            <div class="p-3.5 rounded-xl bg-surface-container-lowest/60 border border-outline-variant/15 flex items-center justify-between">
              <div>
                <p class="text-xs font-bold text-white">${m.name}</p>
                <p class="text-[10px] text-outline font-mono mt-0.5">
                  ⏱ ${m.time || 'Today'} · 🥩 ${m.protein || 20}g Protein · 🍚 ${m.carbs || 30}g Carbs · 🥑 ${m.fat || 5}g Fat
                </p>
              </div>
              <div class="text-right">
                <span class="text-xs font-mono font-black text-primary-container">${m.calories || m.cal} kcal</span>
                <span class="block text-[9px] font-mono text-tertiary">Clean Fuel</span>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  // --- 09. FINANCE & WEALTH ---
  function renderFinanceDomain(s) {
    const f = s.finance || { balance: 42650, monthlyIncome: 65000, monthlyExpenses: 36800, savings: 145000, savingsGoal: 200000, travelSavingsFund: 22000 };
    const budgets = f.budgets || [
      { category: 'Food & Groceries', spent: 12850, limit: 16000, icon: 'restaurant', color: '#6af7ba' },
      { category: 'Gym, Diet & Supplements', spent: 4500, limit: 6000, icon: 'fitness_center', color: '#00d4ff' },
      { category: 'Royal Enfield Bike Care', spent: 2400, limit: 4000, icon: 'two_wheeler', color: '#f59e0b' },
      { category: 'Travel & Trips Fund', spent: 5500, limit: 10000, icon: 'flight', color: '#d0bcff' },
      { category: 'D-Mart & Household', spent: 3800, limit: 6000, icon: 'shopping_cart', color: '#a8e8ff' },
      { category: 'Tech & Subscriptions', spent: 3200, limit: 4500, icon: 'laptop', color: '#818cf8' },
      { category: 'Bills & Utilities', spent: 4550, limit: 5500, icon: 'bolt', color: '#f43f5e' }
    ];
    const txs = f.transactions || [
      { id: 1, name: 'Grocery Market & Protein', amount: -1420, category: 'Food & Groceries', date: '2026-09-21' },
      { id: 2, name: 'Freelance Frontend Stipend', amount: 15000, category: 'Income', date: '2026-09-20' },
      { id: 3, name: 'Classic 350 Petrol & Motul Lube', amount: -1100, category: 'Royal Enfield Bike Care', date: '2026-09-18' },
      { id: 4, name: 'AWS Cloud Hosting', amount: -680, category: 'Tech & Subscriptions', date: '2026-09-15' },
      { id: 5, name: 'Goa Trip Savings Transfer', amount: -5000, category: 'Travel & Trips Fund', date: '2026-09-12' }
    ];

    return `
      <!-- Financial Overview Strip -->
      <div class="grid grid-cols-2 md:grid-cols-5 gap-3.5">
        <div class="glass-surface p-4 rounded-xl border border-tertiary/25">
          <p class="text-[10px] font-mono uppercase text-outline">Liquid Net Balance</p>
          <div class="text-2xl font-black text-tertiary mt-1 font-mono">₹${(f.balance || 0).toLocaleString()}</div>
          <p class="text-[10px] text-tertiary font-mono">Bank + Liquid Cash</p>
        </div>
        <div class="glass-surface p-4 rounded-xl border border-rose-400/25">
          <p class="text-[10px] font-mono uppercase text-outline">Monthly Spend</p>
          <div class="text-2xl font-black text-rose-400 mt-1 font-mono">₹${(f.monthlyExpenses || 0).toLocaleString()}</div>
          <p class="text-[10px] text-outline font-mono">Across 7 Budgets</p>
        </div>
        <div class="glass-surface p-4 rounded-xl border border-primary-container/25">
          <p class="text-[10px] font-mono uppercase text-outline">Monthly Inflow</p>
          <div class="text-2xl font-black text-primary-container mt-1 font-mono">₹${(f.monthlyIncome || 0).toLocaleString()}</div>
          <p class="text-[10px] text-outline font-mono">Stipend &amp; Projects</p>
        </div>
        <div class="glass-surface p-4 rounded-xl border border-amber-400/25">
          <p class="text-[10px] font-mono uppercase text-outline">Emergency Savings</p>
          <div class="text-2xl font-black text-amber-400 mt-1 font-mono">₹${(f.savings || 0).toLocaleString()}</div>
          <p class="text-[10px] text-amber-400 font-mono">72% of ₹2.0L goal</p>
        </div>
        <div class="glass-surface p-4 rounded-xl border border-purple-400/25">
          <p class="text-[10px] font-mono uppercase text-outline">Travel Dedicated Fund</p>
          <div class="text-2xl font-black text-purple-400 mt-1 font-mono">₹${(f.travelSavingsFund || 22000).toLocaleString()}</div>
          <p class="text-[10px] text-purple-300 font-mono">Linked to Goa Trip ✈️</p>
        </div>
      </div>

      <!-- Category Budgets Management Section (Requested by User) -->
      <div class="glass-surface p-5 rounded-2xl border border-outline-variant/20 space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-outline-variant/15">
          <div>
            <h3 class="text-base font-bold text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-tertiary">pie_chart</span>
              Category Budgets &amp; Monthly Spending Caps
            </h3>
            <p class="text-xs text-outline font-mono mt-0.5">Control expenses, set caps, and monitor live spending across your lifestyle</p>
          </div>
          <div class="flex items-center gap-2">
            <button onclick="window.promptEditBudget('Food & Groceries', 16000)" class="px-3.5 py-2 rounded-xl bg-tertiary/20 text-tertiary hover:bg-tertiary/30 border border-tertiary/40 font-mono text-xs font-bold transition-all active:scale-95 flex items-center gap-1.5">
              <span class="material-symbols-outlined text-[16px]">edit_note</span>
              <span>+ Set / Edit Budget</span>
            </button>
            <button onclick="window.promptAddTransaction()" class="px-3.5 py-2 rounded-xl bg-primary-container text-surface-container-lowest hover:bg-surface-tint cyan-glow font-mono text-xs font-bold transition-all active:scale-95 flex items-center gap-1.5">
              <span class="material-symbols-outlined text-[16px]">add_circle</span>
              <span>+ Add Transaction</span>
            </button>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          ${budgets.map(b => {
      const pct = Math.min(100, Math.round(((b.spent || 0) / (b.limit || 1)) * 100));
      const isNearLimit = pct >= 80;
      const isOver = pct >= 100;
      const barColor = isOver ? '#f43f5e' : (isNearLimit ? '#f59e0b' : (b.color || '#6af7ba'));

      return `
              <div class="p-4 rounded-xl bg-surface-container-lowest/80 border border-outline-variant/20 space-y-2.5">
                <div class="flex items-start justify-between">
                  <div class="flex items-center gap-2.5">
                    <span class="material-symbols-outlined text-[20px]" style="color:${b.color || '#00d4ff'}">${b.icon || 'category'}</span>
                    <div>
                      <h5 class="text-xs font-bold text-white">${b.category}</h5>
                      <span class="text-[10px] text-outline font-mono">₹${(b.spent || 0).toLocaleString()} of ₹${(b.limit || 0).toLocaleString()}</span>
                    </div>
                  </div>
                  <button onclick="window.promptEditBudget('${b.category}', ${b.limit || 5000})" class="text-[10px] font-mono text-outline hover:text-white px-2 py-0.5 rounded hover:bg-surface-container transition-colors">
                    Edit
                  </button>
                </div>
                <div class="w-full bg-surface-container h-2 rounded-full overflow-hidden">
                  <div class="h-full rounded-full transition-all" style="width:${pct}%;background:${barColor}"></div>
                </div>
                <div class="flex items-center justify-between text-[10px] font-mono">
                  <span class="${isOver ? 'text-rose-400 font-bold' : (isNearLimit ? 'text-amber-400 font-bold' : 'text-outline')}">${pct}% spent</span>
                  <span class="text-outline">Remaining: ₹${Math.max(0, (b.limit || 0) - (b.spent || 0)).toLocaleString()}</span>
                </div>
              </div>
            `;
    }).join('')}
        </div>
      </div>

      <!-- Transactions Ledger -->
      <div class="glass-surface p-5 rounded-2xl border border-outline-variant/20 space-y-3">
        <div class="flex items-center justify-between pb-2 border-b border-outline-variant/10">
          <h4 class="text-sm font-bold text-white flex items-center gap-2">
            <span class="material-symbols-outlined text-secondary text-[18px]">receipt_long</span>
            Financial Transactions Ledger
          </h4>
          <button onclick="window.promptAddTransaction()" class="text-xs font-mono font-bold text-primary-container hover:underline">
            + Add Transaction
          </button>
        </div>
        <div class="space-y-2">
          ${txs.map(tx => `
            <div class="p-3.5 rounded-xl bg-surface-container-lowest/60 border border-outline-variant/15 flex items-center justify-between">
              <div class="flex items-center gap-3">
                <div class="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm ${tx.amount > 0 ? 'bg-tertiary/15 text-tertiary' : 'bg-rose-400/15 text-rose-400'}">
                  <span class="material-symbols-outlined text-[18px]">${tx.amount > 0 ? 'arrow_downward' : 'arrow_upward'}</span>
                </div>
                <div>
                  <p class="text-xs font-bold text-white">${tx.name}</p>
                  <p class="text-[10px] text-outline font-mono">${tx.category || 'General'} · ${tx.date || 'Recent'}</p>
                </div>
              </div>
              <div class="flex items-center gap-3">
                <span class="text-xs font-mono font-black ${tx.amount > 0 ? 'text-tertiary' : 'text-rose-400'}">
                  ${tx.amount > 0 ? '+' : ''}₹${Math.abs(tx.amount).toLocaleString()}
                </span>
                <button onclick="window.deleteFinanceTransaction(${tx.id})" title="Delete transaction" class="text-outline hover:text-rose-400 transition-colors p-1">
                  <span class="material-symbols-outlined text-[16px]">close</span>
                </button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  // --- 10. WELLBEING & MOOD ---
  function renderWellbeingDomain(s) {
    const wb = s.wellbeing || { todayMood: 4, stressLevel: 2, sleepHours: 7.2 };
    return `
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div class="glass-surface p-4 rounded-xl border border-tertiary/20">
          <p class="text-[10px] font-mono uppercase text-outline">Today's Mood Score</p>
          <div class="text-2xl font-bold text-tertiary mt-1">${wb.todayMood || 4} / 5</div>
          <p class="text-[10px] text-outline font-mono">Optimal &amp; Focused</p>
        </div>
        <div class="glass-surface p-4 rounded-xl border border-primary-container/20">
          <p class="text-[10px] font-mono uppercase text-outline">Sleep Duration</p>
          <div class="text-2xl font-bold text-primary-container mt-1">${wb.sleepHours || 7.2} Hours</div>
          <p class="text-[10px] text-tertiary font-mono">1.8h Deep Sleep</p>
        </div>
        <div class="glass-surface p-4 rounded-xl border border-amber-400/20">
          <p class="text-[10px] font-mono uppercase text-outline">Stress Metric</p>
          <div class="text-2xl font-bold text-amber-400 mt-1">${wb.stressLevel || 2} / 5 (Low)</div>
          <p class="text-[10px] text-outline font-mono">Nominal telemetry</p>
        </div>
        <div class="glass-surface p-4 rounded-xl border border-secondary/20">
          <p class="text-[10px] font-mono uppercase text-outline">Mindfulness Streak</p>
          <div class="text-2xl font-bold text-secondary mt-1">8 Days</div>
          <p class="text-[10px] text-outline font-mono">Daily meditation</p>
        </div>
      </div>

      <!-- Quick Mood Check-in -->
      <div class="glass-surface p-5 rounded-xl border border-outline-variant/20 space-y-3">
        <h4 class="text-sm font-bold text-white flex items-center gap-2">
          <span class="material-symbols-outlined text-tertiary text-[18px]">mood</span>
          Rapid Mood Check-in (Tap to Log)
        </h4>
        <div class="flex justify-around py-3">
          <button onclick="logQuickMood(1)" class="flex flex-col items-center gap-1 p-3 rounded-xl hover:bg-surface-container transition-all">
            <span class="text-2xl">😫</span>
            <span class="text-[10px] font-mono text-outline">Exhausted</span>
          </button>
          <button onclick="logQuickMood(2)" class="flex flex-col items-center gap-1 p-3 rounded-xl hover:bg-surface-container transition-all">
            <span class="text-2xl">😣</span>
            <span class="text-[10px] font-mono text-outline">Stressed</span>
          </button>
          <button onclick="logQuickMood(3)" class="flex flex-col items-center gap-1 p-3 rounded-xl hover:bg-surface-container transition-all">
            <span class="text-2xl">😐</span>
            <span class="text-[10px] font-mono text-outline">Neutral</span>
          </button>
          <button onclick="logQuickMood(4)" class="flex flex-col items-center gap-1 p-3 rounded-xl bg-surface-container border border-primary-container/30 transition-all">
            <span class="text-2xl">😊</span>
            <span class="text-[10px] font-mono text-primary-container font-bold">Good (4)</span>
          </button>
          <button onclick="logQuickMood(5)" class="flex flex-col items-center gap-1 p-3 rounded-xl hover:bg-surface-container transition-all">
            <span class="text-2xl">🚀</span>
            <span class="text-[10px] font-mono text-outline">Peak Flow</span>
          </button>
        </div>
      </div>
    `;
  }

  // --- 11. SHOPPING & INVENTORY (D-MART SMART SUPERMARKET & PANTRY TRACKER) ---
  function renderShoppingDomain(s) {
    const shop = s.shopping || {};
    const dmartList = shop.dmartList || [
      { id: 1, item: 'Rolled Oats 1kg (High Fiber)', category: 'Groceries', qty: '2 packs', estPrice: 380, urgency: 'high', checked: false },
      { id: 2, item: 'Peanut Butter (100% Unsweetened Roast)', category: 'Groceries', qty: '1 kg jar', estPrice: 420, urgency: 'high', checked: false },
      { id: 3, item: 'Greek Plain Yogurt 400g', category: 'Dairy', qty: '3 tubs', estPrice: 240, urgency: 'medium', checked: true },
      { id: 4, item: 'Surf Excel Matic Detergent Liquid', category: 'Cleaning & Household', qty: '2 Liters', estPrice: 450, urgency: 'high', checked: false },
      { id: 5, item: 'Colgate Total Dental Floss & Paste', category: 'Personal Care', qty: '1 pack', estPrice: 195, urgency: 'low', checked: false },
      { id: 6, item: 'Dark Chocolate 85% Cocoa', category: 'Snacks & Treats', qty: '2 bars', estPrice: 220, urgency: 'medium', checked: false }
    ];

    const pantry = shop.pantryStock || [
      { id: 101, item: 'Rolled Oats 1kg', category: 'Breakfast', status: 'Out of Stock', levelPct: 5, note: 'Finished yesterday' },
      { id: 102, item: 'Whey Protein Isolate', category: 'Supplements', status: 'Low Stock (20%)', levelPct: 20, note: '~5 scoops remaining' },
      { id: 103, item: 'Natural Peanut Butter', category: 'Breakfast', status: 'Out of Stock', levelPct: 0, note: 'Jar empty' },
      { id: 104, item: 'Basmati Brown Rice 5kg', category: 'Pantry Grains', status: 'In Stock (70%)', levelPct: 70, note: 'Ample supply' },
      { id: 105, item: 'Cold Pressed Olive Oil', category: 'Cooking Oils', status: 'In Stock (50%)', levelPct: 50, note: 'Half bottle' },
      { id: 106, item: 'Surf Excel Detergent', category: 'Household', status: 'Out of Stock', levelPct: 0, note: 'Needed for weekend wash' }
    ];

    const pendingCount = dmartList.filter(i => !i.checked).length;
    const estTotal = dmartList.reduce((acc, i) => acc + (i.checked ? 0 : (i.estPrice || 0)), 0);

    return `
      <!-- Supermarket Mode Hero -->
      <div class="glass-surface p-5 rounded-2xl border border-amber-400/30 bg-gradient-to-r from-amber-400/10 via-surface-container-lowest to-transparent flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div class="flex items-center gap-4">
          <div class="w-14 h-14 rounded-2xl bg-amber-400/20 text-amber-400 flex items-center justify-center text-3xl font-bold shrink-0 border border-amber-400/30">
            <span class="material-symbols-outlined text-[32px]">local_mall</span>
          </div>
          <div>
            <div class="flex items-center gap-2">
              <h3 class="text-xl font-black text-white font-mono uppercase">D-Mart Smart Supermarket List</h3>
              <span class="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-400 text-[10px] font-mono font-bold">STORE READY</span>
            </div>
            <p class="text-xs text-outline font-mono mt-0.5">
              Open this in D-Mart store. Tick off items in your shopping trolley so you never forget what's finished at home.
            </p>
          </div>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <button onclick="window.promptAddDmartItem()" class="px-4 py-2.5 rounded-xl bg-amber-400 text-black font-mono text-xs font-bold hover:bg-amber-300 transition-all active:scale-95 flex items-center gap-1.5 shadow-[0_0_15px_rgba(245,158,11,0.3)]">
            <span class="material-symbols-outlined text-[18px]">add_shopping_cart</span>
            <span>+ Add D-Mart Item</span>
          </button>
          <button onclick="window.clearCheckedDmartItems()" class="px-3.5 py-2.5 rounded-xl glass-surface hover:bg-surface-container text-outline hover:text-white border border-outline-variant/30 font-mono text-xs transition-all">
            Clear Bought
          </button>
        </div>
      </div>

      <!-- Quick Metrics Strip -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div class="glass-surface p-4 rounded-xl border border-amber-400/25">
          <p class="text-[10px] font-mono uppercase text-outline">Items To Buy in D-Mart</p>
          <div class="text-2xl font-black text-amber-400 mt-1 font-mono">${pendingCount} <span class="text-xs font-normal text-outline">items</span></div>
          <p class="text-[10px] text-tertiary font-mono">Organized by Aisle</p>
        </div>
        <div class="glass-surface p-4 rounded-xl border border-primary-container/25">
          <p class="text-[10px] font-mono uppercase text-outline">Estimated Trolley Total</p>
          <div class="text-2xl font-black text-primary-container mt-1 font-mono">₹${estTotal.toLocaleString()}</div>
          <p class="text-[10px] text-outline font-mono">Based on D-Mart pricing</p>
        </div>
        <div class="glass-surface p-4 rounded-xl border border-rose-400/25">
          <p class="text-[10px] font-mono uppercase text-outline">Pantry Items Finished</p>
          <div class="text-2xl font-black text-rose-400 mt-1 font-mono">${pantry.filter(p => p.levelPct <= 10).length}</div>
          <p class="text-[10px] text-rose-400 font-mono">Pushed to D-Mart list</p>
        </div>
        <div class="glass-surface p-4 rounded-xl border border-tertiary/25">
          <p class="text-[10px] font-mono uppercase text-outline">Store Sync</p>
          <div class="text-2xl font-black text-tertiary mt-1 font-mono">Active</div>
          <p class="text-[10px] text-outline font-mono">Syncs with Pantry auto-trigger</p>
        </div>
      </div>

      <!-- Section 1: Active D-Mart In-Store Trolley Checklist -->
      <div class="glass-surface p-5 rounded-2xl border border-outline-variant/20 space-y-3">
        <div class="flex items-center justify-between pb-2 border-b border-outline-variant/10">
          <div>
            <h4 class="text-sm font-bold text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-amber-400 text-[18px]">checklist</span>
              Active D-Mart Trolley Checklist (Tap to tick off)
            </h4>
            <p class="text-[10px] text-outline font-mono">Check items as you drop them in your shopping cart at D-Mart</p>
          </div>
          <span class="text-xs font-mono font-bold text-amber-400">${dmartList.filter(i => i.checked).length} / ${dmartList.length} Bought</span>
        </div>

        <div class="space-y-2">
          ${dmartList.map(item => `
            <div onclick="window.toggleDmartCheck(${item.id})" 
                 class="p-3.5 rounded-xl bg-surface-container-lowest/70 border border-outline-variant/15 flex items-center justify-between cursor-pointer hover:bg-surface-container transition-all select-none ${item.checked ? 'opacity-50 line-through' : ''}">
              <div class="flex items-center gap-3">
                <div class="w-6 h-6 rounded-lg border-2 flex items-center justify-center font-bold text-xs transition-colors ${item.checked ? 'bg-tertiary text-black border-tertiary' : 'border-outline-variant'}">
                  ${item.checked ? '✓' : ''}
                </div>
                <div>
                  <p class="text-xs font-bold text-white ${item.checked ? 'line-through text-outline' : ''}">${Utils.escapeHtml(item.item)}</p>
                  <p class="text-[10px] text-outline font-mono mt-0.5">
                    ${Utils.escapeHtml(item.category)} · Qty: <strong>${Utils.escapeHtml(item.qty)}</strong> · Est: ₹${Number(item.estPrice) || 0}
                  </p>
                </div>
              </div>
              <div class="flex items-center gap-2">
                <span class="text-[10px] font-mono px-2 py-0.5 rounded uppercase font-bold ${item.checked ? 'bg-tertiary/20 text-tertiary' : 'bg-amber-400/15 text-amber-400'}">
                  ${item.checked ? 'BOUGHT' : 'NEEDED'}
                </span>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- Section 2: Home Pantry Stock Level Tracker with "Mark Finished" Action -->
      <div class="glass-surface p-5 rounded-2xl border border-outline-variant/20 space-y-3">
        <div class="flex items-center justify-between pb-2 border-b border-outline-variant/10">
          <div>
            <h4 class="text-sm font-bold text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-primary-container text-[18px]">inventory_2</span>
              Home Pantry &amp; Kitchen Inventory Tracker
            </h4>
            <p class="text-[10px] text-outline font-mono">When an item is finished at home, tap "Mark Finished" to immediately push it to your D-Mart shopping list!</p>
          </div>
          <span class="text-[10px] font-mono text-outline">Auto-syncs with D-Mart List</span>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          ${pantry.map(p => {
      const isFinished = p.levelPct <= 10;
      const isLow = p.levelPct > 10 && p.levelPct <= 30;

      return `
              <div class="p-4 rounded-xl bg-surface-container-lowest/70 border border-outline-variant/15 space-y-3">
                <div class="flex items-start justify-between">
                  <div>
                    <h5 class="text-xs font-bold text-white">${Utils.escapeHtml(p.item)}</h5>
                    <p class="text-[10px] text-outline font-mono mt-0.5">${Utils.escapeHtml(p.category)} · ${Utils.escapeHtml(p.note)}</p>
                  </div>
                  <span class="text-[9px] font-mono px-2 py-0.5 rounded font-bold uppercase ${isFinished ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' : (isLow ? 'bg-amber-400/20 text-amber-400 border border-amber-400/30' : 'bg-tertiary/20 text-tertiary')}">
                    ${isFinished ? 'FINISHED' : (isLow ? 'LOW' : 'IN STOCK')}
                  </span>
                </div>
                <div class="w-full bg-surface-container h-1.5 rounded-full overflow-hidden">
                  <div class="h-full rounded-full transition-all" style="width:${Math.max(0, Math.min(100, Number(p.levelPct) || 0))}%;background:${isFinished ? '#f43f5e' : (isLow ? '#f59e0b' : '#6af7ba')}"></div>
                </div>
                <button onclick="window.markPantryItemFinished(${p.id}, '${encodeURIComponent(p.item)}')" 
                        class="w-full py-1.5 rounded-lg font-mono text-[10px] font-bold transition-all active:scale-95 flex items-center justify-center gap-1 ${isFinished ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30 hover:bg-rose-500/25' : 'bg-surface-container hover:bg-amber-400/20 text-outline hover:text-amber-400 border border-outline-variant/20'}">
                  <span class="material-symbols-outlined text-[14px]">add_shopping_cart</span>
                  <span>${isFinished ? '⚠️ Already on D-Mart List' : '⚠️ Mark Finished → Add to D-Mart'}</span>
                </button>
              </div>
            `;
    }).join('')}
        </div>
      </div>
    `;
  }

  // --- 12. RELATIONSHIPS ---
  function renderRelationshipsDomain(s) {
    const contacts = s.relationships || [
      {
        id: 1,
        name: 'Mom',
        role: 'Family / Core',
        phone: '+91 98765 43210',
        whatsapp: '919876543210',
        instagram: '@mom_family',
        howIKnow: 'Mother & Anchor. Daily evening health & wellbeing check-in call.',
        cadence: 'Daily',
        lastContact: 'Today',
        birthday: 'Today! 🎉'
      },
      {
        id: 2,
        name: 'Dad',
        role: 'Family / Anchor',
        phone: '+91 98765 43211',
        whatsapp: '919876543211',
        instagram: '@dad_family',
        howIKnow: 'Father. Weekly family financial and career update discussions.',
        cadence: '2x / week',
        lastContact: 'Yesterday'
      },
      {
        id: 3,
        name: 'Rohan Sharma',
        role: 'Close Friend & Gym Partner',
        phone: '+91 98234 56789',
        whatsapp: '919823456789',
        instagram: '@rohan_lifts',
        howIKnow: 'Best friend from high school & daily heavy gym lifting partner for Push/Pull/Legs.',
        cadence: 'Weekly',
        lastContact: '2 days ago'
      },
      {
        id: 4,
        name: 'Vikram Joshi',
        role: 'Career Mentor / Staff Engineer',
        phone: '+91 97123 45678',
        whatsapp: '919712345678',
        instagram: '@vikram_tech',
        howIKnow: 'Senior Mentor from Open Source Hackathon. Advises on distributed systems architecture & FAANG prep.',
        cadence: 'Bi-weekly',
        lastContact: '6 days ago'
      },
      {
        id: 5,
        name: 'Priya Patel',
        role: 'College Tech Lead Batchmate',
        phone: '+91 96543 21098',
        whatsapp: '919654321098',
        instagram: '@priya_codes',
        howIKnow: 'AI lab partner and Software Engineering sprint teammate for capstone project.',
        cadence: 'Weekly',
        lastContact: '3 days ago'
      }
    ];

    return `
      <div class="glass-surface p-5 rounded-2xl border border-outline-variant/20 space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-outline-variant/15">
          <div>
            <h3 class="text-base font-bold text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-pink-400">group</span>
              Key Relationships &amp; Direct Connection Hub
            </h3>
            <p class="text-xs text-outline font-mono mt-0.5">Phone, direct WhatsApp, Instagram, connection context, and interaction cadence</p>
          </div>
          <button onclick="window.promptAddContact()" class="px-3.5 py-2 rounded-xl bg-pink-500 text-white font-mono text-xs font-bold hover:bg-pink-400 transition-all active:scale-95 flex items-center gap-1.5 shadow-[0_0_15px_rgba(244,63,94,0.3)]">
            <span class="material-symbols-outlined text-[16px]">person_add</span>
            <span>+ Add Contact</span>
          </button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${contacts.map(c => `
            <div class="p-4 rounded-xl bg-surface-container-lowest/80 border border-outline-variant/20 hover:border-pink-400/40 transition-all space-y-3">
              <div class="flex items-start justify-between">
                <div class="flex items-center gap-3">
                  <div class="w-11 h-11 rounded-2xl bg-gradient-to-br from-pink-500/20 to-purple-500/20 border border-pink-500/30 text-pink-400 flex items-center justify-center font-bold text-base shadow-md">
                    ${Utils.escapeHtml(c.name.slice(0, 1))}
                  </div>
                  <div>
                    <div class="flex items-center gap-1.5">
                      <h4 class="text-sm font-bold text-white">${Utils.escapeHtml(c.name)}</h4>
                      ${c.birthday ? `<span class="text-[9px] px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-400 font-mono font-bold">${Utils.escapeHtml(c.birthday)}</span>` : ''}
                    </div>
                    <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-surface-container text-pink-400 border border-pink-400/20 font-semibold uppercase mt-0.5 inline-block">
                      ${Utils.escapeHtml(c.role)}
                    </span>
                  </div>
                </div>
                <button onclick="window.logRelationshipCall(${c.id}, '${encodeURIComponent(c.name)}')" 
                        class="px-2.5 py-1 rounded-lg glass-surface hover:bg-surface-container text-[10px] font-mono text-outline hover:text-white border border-outline-variant/25 transition-all">
                  Log Call
                </button>
              </div>

              <!-- "How I Know Them" Connection Context (User explicit request) -->
              <div class="p-2.5 rounded-lg bg-surface-container/50 border border-outline-variant/10 text-xs">
                <span class="text-[9px] font-mono text-outline uppercase block font-semibold mb-0.5">How I Know Them / Relationship:</span>
                <p class="text-white/90 font-mono text-[11px] leading-relaxed">${Utils.escapeHtml(c.howIKnow || 'Friend and connection.')}</p>
              </div>

              <!-- Quick Communication Links Bar -->
              <div class="flex items-center justify-between pt-1 border-t border-outline-variant/10 text-xs font-mono">
                <div class="flex items-center gap-2">
                  ${c.phone ? `
                    <a href="tel:${c.phone.replace(/\s+/g, '')}" class="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 transition-colors">
                      <span class="material-symbols-outlined text-[14px]">call</span>
                      <span class="text-[10px]">${c.phone}</span>
                    </a>
                  ` : ''}
                  ${c.whatsapp ? `
                    <a href="https://wa.me/${c.whatsapp.replace(/\D/g, '')}" target="_blank" rel="noopener noreferrer" class="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/30 transition-colors">
                      <span class="material-symbols-outlined text-[14px]">chat</span>
                      <span class="text-[10px]">WhatsApp</span>
                    </a>
                  ` : ''}
                  ${c.instagram ? `
                    <a href="https://instagram.com/${c.instagram.replace('@', '')}" target="_blank" rel="noopener noreferrer" class="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container hover:bg-pink-500/20 text-pink-400 border border-pink-500/30 transition-colors">
                      <span class="material-symbols-outlined text-[14px]">photo_camera</span>
                      <span class="text-[10px]">${c.instagram}</span>
                    </a>
                  ` : ''}
                </div>
                <span class="text-[10px] text-outline font-mono">Cadence: ${Utils.escapeHtml(c.cadence)}</span>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  // --- 13. HOME CARE ---
  function renderHomeModuleDomain(s) {
    const chores = s.homeModule?.chores || [
      { task: 'Clean Study Desk & Cable Hygiene', done: true, frequency: 'Daily' },
      { task: 'Laundry & Ironing', done: false, frequency: 'Weekly' },
      { task: 'Vacuum Living Room & Balcony', done: false, frequency: 'Weekly' },
      { task: 'Water Plants', done: true, frequency: 'Daily' }
    ];

    return `
      <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div class="glass-surface p-5 rounded-xl border border-outline-variant/20 space-y-3">
          <h4 class="text-sm font-bold text-white flex items-center gap-2">
            <span class="material-symbols-outlined text-primary-container text-[18px]">cleaning_services</span>
            Household Chores Rotation
          </h4>
          <div class="space-y-2">
            ${chores.map(c => `
              <div onclick="toggleChoreItem('${encodeURIComponent(c.task)}')" 
                   class="p-2.5 rounded-lg bg-surface-container-lowest/60 border border-outline-variant/15 flex items-center justify-between cursor-pointer hover:bg-surface-container transition-colors">
                <div class="flex items-center gap-2.5">
                  <span class="w-4 h-4 rounded flex items-center justify-center text-[10px] font-bold ${c.done ? 'bg-tertiary text-black' : 'border border-outline-variant'}">
                    ${c.done ? '✓' : ''}
                  </span>
                  <span class="text-xs ${c.done ? 'line-through text-outline' : 'text-white'}">${Utils.escapeHtml(c.task)}</span>
                </div>
                <span class="text-[9px] font-mono ${c.done ? 'text-tertiary' : 'text-outline'}">${Utils.escapeHtml(c.frequency)}</span>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="glass-surface p-5 rounded-xl border border-outline-variant/20 space-y-3">
          <h4 class="text-sm font-bold text-white flex items-center gap-2">
            <span class="material-symbols-outlined text-secondary text-[18px]">bolt</span>
            Utilities &amp; Appliances Status
          </h4>
          <div class="space-y-2">
            <div class="p-2.5 rounded-lg bg-surface-container-lowest/60 border border-outline-variant/15 flex items-center justify-between">
              <div>
                <p class="text-xs font-semibold text-white">Electricity Bill</p>
                <p class="text-[10px] text-outline font-mono">Due in 12 days · ₹1,840 est.</p>
              </div>
              <span class="text-[9px] px-2 py-0.5 rounded bg-tertiary/20 text-tertiary font-mono">ON TRACK</span>
            </div>
            <div class="p-2.5 rounded-lg bg-surface-container-lowest/60 border border-outline-variant/15 flex items-center justify-between">
              <div>
                <p class="text-xs font-semibold text-white">Water Purifier Filter</p>
                <p class="text-[10px] text-outline font-mono">Filter life: 74%</p>
              </div>
              <span class="text-[9px] px-2 py-0.5 rounded bg-primary-container/20 text-primary-container font-mono">NOMINAL</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // --- 14. VEHICLE CARE (ROYAL ENFIELD CLASSIC 350) ---
  function renderVehicleDomain(s) {
    const v = s.vehicle || {
      make: 'Royal Enfield',
      model: 'Classic 350',
      engine: '349cc J-Series Air-Oil Cooled SOHC Single Cylinder',
      fuel: 72,
      odometer: 8420,
      lastWashDate: '2026-09-18',
      washIntervalDays: 15,
      nextServiceOdo: 10000,
      washHistory: [
        { date: '2026-09-18', type: 'Pressure Wash + Chain Degrease & Motul Lube', cost: 350 },
        { date: '2026-09-03', type: 'Home Foam Pressure Wash + Chrome Polish', cost: 0 },
        { date: '2026-08-19', type: 'Full Service Wash & Chain Tightening', cost: 450 }
      ],
      leaveRideReminders: [
        {
          ride: 'Lonavala & Tiger Point Monsoon/Winter Ride',
          distance: '140 km roundtrip',
          plannedDate: '2026-10-10',
          leaveAlert: 'Apply for 1 Day Casual Leave (Friday) to get a 3-day riding window!',
          status: 'Planned'
        },
        {
          ride: 'Goa Coastal Bike Tour (Enfield Riders Meet)',
          distance: '580 km',
          plannedDate: '2026-11-20',
          leaveAlert: 'Apply for 3 Days Leave (Thurs-Mon) in advance for the long expedition.',
          status: 'Upcoming'
        }
      ]
    };

    // Calculate 15-day pressure wash countdown
    const todayDate = new Date();
    const lastWash = v.lastWashDate ? new Date(v.lastWashDate) : new Date(todayDate.getTime() - 6 * 86400000);
    const diffDays = Math.max(0, Math.floor((todayDate - lastWash) / (1000 * 60 * 60 * 24)));
    const intervalDays = v.washIntervalDays || 15;
    const daysLeft = Math.max(0, intervalDays - diffDays);
    const isDue = daysLeft === 0;

    return `
      <!-- Royal Enfield Classic 350 Hero Strip -->
      <div class="glass-surface p-5 rounded-2xl border border-amber-400/30 bg-gradient-to-r from-amber-400/10 via-surface-container-lowest to-transparent flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div class="flex items-center gap-4">
          <div class="w-14 h-14 rounded-2xl bg-amber-400/20 text-amber-400 flex items-center justify-center text-3xl font-bold shrink-0 border border-amber-400/30">
            <span class="material-symbols-outlined text-[32px]">two_wheeler</span>
          </div>
          <div>
            <div class="flex items-center gap-2">
              <h3 class="text-xl font-black text-white font-mono uppercase">Royal Enfield Classic 350</h3>
              <span class="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-400 text-[10px] font-mono font-bold">J-SERIES 349cc</span>
            </div>
            <p class="text-xs text-outline font-mono mt-0.5">
              Plate: MH12-RE-3500 · Stealth Black / Halcyon Edition · 20.2 bhp @ 6100 rpm · 27 Nm torque
            </p>
          </div>
        </div>
        <button onclick="window.markBikePressureWashed()" class="px-4 py-2.5 rounded-xl bg-cyan-400 text-black font-mono text-xs font-bold hover:bg-cyan-300 transition-all active:scale-95 flex items-center gap-1.5 shadow-[0_0_18px_rgba(0,212,255,0.35)] shrink-0">
          <span class="material-symbols-outlined text-[18px]">water_drop</span>
          <span>💧 Mark Bike Washed Today</span>
        </button>
      </div>

      <!-- 15-Day Pressure Wash & Chain Lube Countdown Card (User Core Request) -->
      <div class="glass-surface p-5 rounded-2xl border ${isDue ? 'border-rose-500/40 bg-rose-500/10' : 'border-cyan-400/30 bg-cyan-400/5'} space-y-3">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <div class="w-12 h-12 rounded-xl flex items-center justify-center text-2xl ${isDue ? 'bg-rose-500/20 text-rose-400' : 'bg-cyan-400/20 text-cyan-400'} font-bold">
              💧
            </div>
            <div>
              <div class="flex items-center gap-2">
                <h4 class="text-base font-bold text-white font-mono">15-Day Pressure Wash &amp; Motul Chain Lube Cycle</h4>
                <span class="text-[10px] font-mono px-2 py-0.5 rounded-full font-bold uppercase ${isDue ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' : 'bg-tertiary/20 text-tertiary border border-tertiary/30'}">
                  ${isDue ? '🔴 DUE NOW' : `🟢 ${daysLeft} DAYS REMAINING`}
                </span>
              </div>
              <p class="text-xs text-outline font-mono mt-0.5">
                Last pressure washed on <strong>${v.lastWashDate || '2026-09-18'}</strong> (${diffDays} days ago). AI triggers reminder every 15 days.
              </p>
            </div>
          </div>
          <button onclick="window.markBikePressureWashed()" class="px-4 py-2 rounded-xl bg-cyan-400 text-black font-mono text-xs font-bold hover:bg-cyan-300 transition-colors active:scale-95 shrink-0">
            Reset 15-Day Cycle
          </button>
        </div>

        <!-- 15-Day Progress Bar -->
        <div class="w-full bg-surface-container h-2.5 rounded-full overflow-hidden mt-1">
          <div class="h-full rounded-full transition-all" style="width:${Math.min(100, Math.round((diffDays / intervalDays) * 100))}%;background:${isDue ? '#f43f5e' : '#00d4ff'}"></div>
        </div>
        <div class="flex items-center justify-between text-[10px] font-mono text-outline">
          <span>Day 0 (Washed &amp; Lubed)</span>
          <span>${diffDays} / 15 days elapsed</span>
          <span>Day 15 (Next Cycle Target)</span>
        </div>
      </div>

      <!-- Quick Telemetry Specs -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div class="glass-surface p-4 rounded-xl border border-tertiary/25">
          <p class="text-[10px] font-mono uppercase text-outline">Fuel Tank Gauge</p>
          <div class="text-2xl font-black text-tertiary mt-1 font-mono">${v.fuel || 72}%</div>
          <p class="text-[10px] text-outline font-mono">13.5L Tank · ~340 km range</p>
        </div>
        <div class="glass-surface p-4 rounded-xl border border-secondary/25">
          <p class="text-[10px] font-mono uppercase text-outline">Odometer Reading</p>
          <div class="text-2xl font-black text-secondary mt-1 font-mono">${(v.odometer || 8420).toLocaleString()} km</div>
          <p class="text-[10px] text-outline font-mono">Service in ${(v.nextServiceOdo || 10000) - (v.odometer || 8420)} km</p>
        </div>
        <div class="glass-surface p-4 rounded-xl border border-primary-container/25">
          <p class="text-[10px] font-mono uppercase text-outline">Engine Oil &amp; Chain</p>
          <div class="text-base font-bold text-white mt-1">Motul 15W-50</div>
          <p class="text-[10px] text-primary-container font-mono">C2 Road Lube Applied</p>
        </div>
        <div class="glass-surface p-4 rounded-xl border border-amber-400/25">
          <p class="text-[10px] font-mono uppercase text-outline">Tyres &amp; PUC</p>
          <div class="text-base font-bold text-amber-400 mt-1">32 Front / 36 Rear</div>
          <p class="text-[10px] text-outline font-mono">PUC Valid until Dec 2026</p>
        </div>
      </div>

      <!-- Weekend Rides & Work Leave Reminders (User Request) -->
      <div class="glass-surface p-5 rounded-2xl border border-outline-variant/20 space-y-3">
        <div class="flex items-center justify-between pb-2 border-b border-outline-variant/10">
          <div>
            <h4 class="text-sm font-bold text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-amber-400 text-[18px]">explore</span>
              Royal Enfield Weekend Rides &amp; Work Leave Reminders
            </h4>
            <p class="text-[10px] text-outline font-mono">AI tracks upcoming long distance bike rides and alerts you to apply for leave in advance</p>
          </div>
          <span class="text-[10px] font-mono text-tertiary">2 Rides Planned</span>
        </div>

        <div class="space-y-3">
          ${(v.leaveRideReminders || []).map(r => `
            <div class="p-4 rounded-xl bg-surface-container-lowest/70 border border-outline-variant/15 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <div class="flex items-center gap-2">
                  <h5 class="text-xs font-bold text-white">${r.ride}</h5>
                  <span class="text-[9px] font-mono px-2 py-0.5 rounded bg-primary-container/15 text-primary-container font-bold">${r.distance}</span>
                </div>
                <p class="text-[11px] text-amber-400 font-mono mt-1 flex items-center gap-1.5">
                  <span class="material-symbols-outlined text-[14px]">notification_important</span>
                  <strong>${r.leaveAlert}</strong>
                </p>
              </div>
              <div class="text-left md:text-right shrink-0">
                <span class="text-[10px] font-mono text-outline block">Planned Date: ${r.plannedDate}</span>
                <span class="text-[10px] font-mono px-2.5 py-0.5 rounded bg-amber-400/20 text-amber-400 font-bold uppercase">${r.status}</span>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- Past Wash & Maintenance History -->
      <div class="glass-surface p-5 rounded-2xl border border-outline-variant/20 space-y-3">
        <h4 class="text-sm font-bold text-white flex items-center gap-2">
          <span class="material-symbols-outlined text-cyan-400 text-[18px]">history</span>
          Recent Wash &amp; Service History
        </h4>
        <div class="space-y-2">
          ${(v.washHistory || []).map(w => `
            <div class="p-3 rounded-lg bg-surface-container-lowest/60 border border-outline-variant/15 flex items-center justify-between">
              <div>
                <p class="text-xs font-semibold text-white">${w.type}</p>
                <p class="text-[10px] text-outline font-mono">📅 ${w.date} · High-Pressure Foam &amp; Chain Maintenance</p>
              </div>
              <span class="text-xs font-mono font-bold text-cyan-400">₹${w.cost || 0}</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  // --- 15. TRAVEL & TRIPS (INTEGRATED WITH FINANCE SAVINGS POOL) ---
  function renderTravelDomain(s) {
    const travel = s.travel || {};
    const trip = (travel.trips && travel.trips[0]) || {
      name: 'Goa Coastal Retreat',
      dates: 'October 18 - 22, 2026',
      progress: 63,
      budget: 35000,
      savedFromFinance: 22000
    };
    const savedAmount = trip.savedFromFinance || 22000;
    const totalBudget = trip.budget || 35000;
    const fundPct = Math.min(100, Math.round((savedAmount / totalBudget) * 100));
    const remainingToSave = Math.max(0, totalBudget - savedAmount);

    const packing = [
      { item: 'Beachwear & Swim Shorts', done: true },
      { item: 'MacBook Pro & 65W GaN Charger', done: true },
      { item: 'Sunglasses & Sunscreen SPF 50', done: false },
      { item: 'Identity Docs, Driving License & RC', done: true },
      { item: 'Goa Resort Booking Confirmation', done: true },
      { item: 'Motion Sickness & First Aid Kit', done: false }
    ];

    return `
      <!-- Trip Hero Banner -->
      <div class="glass-surface p-5 rounded-2xl border border-primary-container/25 relative overflow-hidden space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-outline-variant/15">
          <div>
            <span class="text-[10px] font-mono text-primary-container uppercase font-bold tracking-wider">UPCOMING EXPEDITION</span>
            <h3 class="text-xl font-black text-white font-mono">${trip.name}</h3>
            <p class="text-xs text-outline font-mono mt-0.5">📅 ${trip.dates} · Direct Flight &amp; Coastal Stay Confirmed</p>
          </div>
          <span class="text-xs font-mono font-bold text-primary-container px-3.5 py-1.5 rounded-xl bg-primary-container/10 border border-primary-container/30 shrink-0">
            26 Days Countdown
          </span>
        </div>

        <!-- Direct Finance Domain Integration Card (User Core Request) -->
        <div class="p-4 rounded-xl bg-surface-container-lowest/80 border border-tertiary/30 space-y-3">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div class="flex items-center gap-2">
                <span class="material-symbols-outlined text-tertiary text-[20px]">account_balance_wallet</span>
                <h4 class="text-sm font-bold text-white">Direct Finance Integration · Trip Savings Pool</h4>
                <span class="text-[9px] px-2 py-0.5 rounded-full bg-tertiary/20 text-tertiary font-mono font-bold">CONNECTED</span>
              </div>
              <p class="text-xs text-outline font-mono mt-0.5">
                Automatically funded from your liquid savings in the Finance Domain to ensure zero trip debt.
              </p>
            </div>
            <button onclick="window.promptAllocateTravelSavings()" class="px-3.5 py-2 rounded-xl bg-tertiary text-black font-mono text-xs font-bold hover:bg-tertiary/80 transition-all active:scale-95 flex items-center gap-1.5 shrink-0 shadow-[0_0_12px_rgba(106,247,186,0.3)]">
              <span class="material-symbols-outlined text-[16px]">add_circle</span>
              <span>+ Allocate Funds from Finance</span>
            </button>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono pt-1">
            <div class="p-2.5 rounded-lg bg-surface-container/60">
              <span class="text-[10px] text-outline uppercase block">Total Trip Budget Needed</span>
              <strong class="text-white text-base">₹${totalBudget.toLocaleString()}</strong>
            </div>
            <div class="p-2.5 rounded-lg bg-surface-container/60">
              <span class="text-[10px] text-outline uppercase block">Funded from Finance Savings</span>
              <strong class="text-tertiary text-base">₹${savedAmount.toLocaleString()}</strong>
            </div>
            <div class="p-2.5 rounded-lg bg-surface-container/60">
              <span class="text-[10px] text-outline uppercase block">Remaining to Allocate</span>
              <strong class="text-amber-400 text-base">₹${remainingToSave.toLocaleString()}</strong>
            </div>
          </div>

          <!-- Funding Progress Bar -->
          <div class="space-y-1">
            <div class="flex justify-between text-[10px] font-mono">
              <span class="text-tertiary font-bold">${fundPct}% Funded from Savings</span>
              <span class="text-outline">Goal: ₹${totalBudget.toLocaleString()}</span>
            </div>
            <div class="w-full bg-surface-container h-2 rounded-full overflow-hidden">
              <div class="bg-gradient-to-r from-primary-container to-tertiary h-full rounded-full transition-all" style="width:${fundPct}%"></div>
            </div>
          </div>
        </div>

        <!-- Packing Checklist -->
        <div class="space-y-2 pt-2">
          <p class="text-[11px] font-mono text-outline uppercase tracking-wider font-semibold">Goa Trip Packing Checklist (Click to toggle)</p>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            ${packing.map(p => `
              <div onclick="this.querySelector('.check-box').innerText = this.querySelector('.check-box').innerText==='✓'?'':'✓'; this.classList.toggle('opacity-50')" 
                   class="p-2.5 rounded-lg bg-surface-container-lowest/60 border border-outline-variant/15 flex items-center gap-2.5 cursor-pointer hover:bg-surface-container transition-all">
                <span class="check-box w-4 h-4 rounded border border-outline-variant flex items-center justify-center text-[10px] font-bold ${p.done ? 'bg-tertiary text-black border-tertiary' : ''}">
                  ${p.done ? '✓' : ''}
                </span>
                <span class="text-xs text-white">${p.item}</span>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  // --- 16. ENTERTAINMENT ---
  function renderEntertainmentDomain(s) {
    const books = [
      { title: 'Designing Data-Intensive Applications', progress: 64, type: 'Book' },
      { title: 'Project Hail Mary', progress: 100, type: 'Book (Done)' },
      { title: 'Severance (Season 2)', progress: 20, type: 'Series' }
    ];

    return `
      <div class="glass-surface p-5 rounded-xl border border-outline-variant/20 space-y-3">
        <h4 class="text-sm font-bold text-white flex items-center gap-2">
          <span class="material-symbols-outlined text-purple-400 text-[18px]">menu_book</span>
          Reading Progress &amp; Leisure Queue
        </h4>
        <div class="space-y-3">
          ${books.map(b => `
            <div class="p-3 rounded-lg bg-surface-container-lowest/60 border border-outline-variant/15 space-y-2">
              <div class="flex items-center justify-between">
                <p class="text-xs font-bold text-white">${b.title}</p>
                <span class="text-xs font-mono font-bold text-purple-400">${b.progress}%</span>
              </div>
              <div class="w-full bg-surface-container h-1.5 rounded-full overflow-hidden">
                <div class="bg-purple-400 h-full rounded-full" style="width:${b.progress}%"></div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  // --- 17. DOCUMENTS ---
  function renderDocumentsDomain(s) {
    const docs = [
      { name: 'Passport (Republic of India)', exp: 'Valid until 2031', cat: 'Identity' },
      { name: 'Aadhaar Card (Verified)', exp: 'Permanent', cat: 'Identity' },
      { name: 'University Grade Transcripts', exp: 'Semester 1-6', cat: 'Academic' },
      { name: 'Royal Enfield Classic 350 Insurance Policy', exp: 'Expires in 142 days', cat: 'Vehicle' }
    ];

    return `
      <div class="glass-surface p-5 rounded-xl border border-outline-variant/20 space-y-3">
        <h4 class="text-sm font-bold text-white flex items-center gap-2">
          <span class="material-symbols-outlined text-primary-container text-[18px]">lock</span>
          Encrypted Document Vault Catalog
        </h4>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          ${docs.map(d => `
            <div class="p-3 rounded-lg bg-surface-container-lowest/60 border border-outline-variant/15 flex items-center justify-between">
              <div>
                <p class="text-xs font-bold text-white">${d.name}</p>
                <p class="text-[10px] text-outline font-mono">${d.cat} · ${d.exp}</p>
              </div>
              <span class="text-[9px] px-2 py-0.5 rounded bg-primary-container/15 text-primary-container font-mono">VERIFIED</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  // --- 18. KNOWLEDGE ---
  function renderKnowledgeDomain(s) {
    const notes = [
      { title: 'Python & LeetCode 150: Sliding Window & Tree DFS Patterns', tags: '#python #dsa #leetcode' },
      { title: 'Artificial Intelligence: A* Heuristics & Adversarial Minimax', tags: '#cs #ai #algorithms' },
      { title: 'Progressive Overload & Hypertrophy Rep Ranges', tags: '#fitness #science' }
    ];

    return `
      <div class="glass-surface p-5 rounded-xl border border-outline-variant/20 space-y-3">
        <div class="flex items-center justify-between pb-2 border-b border-outline-variant/10">
          <h4 class="text-sm font-bold text-white flex items-center gap-2">
            <span class="material-symbols-outlined text-yellow-400 text-[18px]">lightbulb</span>
            Second-Brain Notes (1,420 Entries)
          </h4>
          <span class="text-[10px] font-mono text-outline">Searchable via Ctrl+K</span>
        </div>
        <div class="space-y-2">
          ${notes.map(n => `
            <div class="p-3 rounded-lg bg-surface-container-lowest/60 border border-outline-variant/15 flex items-center justify-between">
              <div>
                <p class="text-xs font-bold text-white">${Utils.escapeHtml(n.title)}</p>
                <p class="text-[10px] text-primary-container font-mono">${Utils.escapeHtml(n.tags)}</p>
              </div>
              <button onclick="if(window.showToast) showToast('Opening note...');" class="text-outline hover:text-white text-xs font-mono">View →</button>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  // --- 19. ROUTINES ---
  function renderRoutinesDomain(s) {
    const morning = [
      { step: '06:30 Wakeup without snooze', done: true },
      { step: '500ml Water + Himalayan pink salt', done: true },
      { step: '10 mins outdoor sunlight exposure', done: true },
      { step: 'Cold shower reset', done: false }
    ];

    return `
      <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div class="glass-surface p-5 rounded-xl border border-outline-variant/20 space-y-3">
          <div class="flex items-center justify-between pb-2 border-b border-outline-variant/10">
            <h4 class="text-sm font-bold text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-amber-400 text-[18px]">light_mode</span>
              Morning Protocol
            </h4>
            <span class="text-[10px] font-mono text-tertiary">12-Day Streak 🔥</span>
          </div>
          <div class="space-y-2">
            ${morning.map(m => `
              <div onclick="toggleRoutineItem('morning', '${encodeURIComponent(m.step)}')" 
                   class="p-2.5 rounded-lg bg-surface-container-lowest/60 border border-outline-variant/15 flex items-center justify-between cursor-pointer hover:bg-surface-container transition-colors">
                <div class="flex items-center gap-2.5">
                  <span class="w-4 h-4 rounded flex items-center justify-center text-[10px] font-bold ${m.done ? 'bg-tertiary text-black' : 'border border-outline-variant'}">
                    ${m.done ? '✓' : ''}
                  </span>
                  <span class="text-xs ${m.done ? 'line-through text-outline' : 'text-white'}">${Utils.escapeHtml(m.step)}</span>
                </div>
                <span class="text-[9px] font-mono ${m.done ? 'text-tertiary' : 'text-outline'}">${m.done ? 'DONE' : 'PENDING'}</span>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="glass-surface p-5 rounded-xl border border-outline-variant/20 space-y-3">
          <div class="flex items-center justify-between pb-2 border-b border-outline-variant/10">
            <h4 class="text-sm font-bold text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-secondary text-[18px]">bedtime</span>
              Evening Neuro-Reset (23:30)
            </h4>
            <span class="text-[10px] font-mono text-outline">Sleep Hygiene</span>
          </div>
          <div class="space-y-2">
            <div class="p-2.5 rounded-lg bg-surface-container-lowest/60 border border-outline-variant/15 flex items-center gap-2.5">
              <span class="w-4 h-4 rounded border border-outline-variant flex items-center justify-center text-[10px]"></span>
              <span class="text-xs text-white">Screens off &amp; Night shift filter</span>
            </div>
            <div class="p-2.5 rounded-lg bg-surface-container-lowest/60 border border-outline-variant/15 flex items-center gap-2.5">
              <span class="w-4 h-4 rounded border border-outline-variant flex items-center justify-center text-[10px]"></span>
              <span class="text-xs text-white">Chamomile tea &amp; 10m fiction reading</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // --- 20. DIGITAL LIFE & UNIVERSAL APP CONNECTORS ---
  function renderDigitalLifeDomain(s) {
    const subs = (s.digitalLife && Array.isArray(s.digitalLife.subscriptions)) ? s.digitalLife.subscriptions : [];
    const totalSubsCost = subs.filter(x => x.status !== 'paused' && x.status !== 'cancelled').reduce((acc, x) => acc + (Number(x.amount ?? x.cost) || 0), 0);

    const ce = (typeof window !== 'undefined' && window.ConnectorEngine) ? window.ConnectorEngine : null;
    const connectors = ce ? ce.listConnectors() : [];
    const presets = ce ? Object.values(ce.PRESETS) : [];

    return `
      <!-- UNIVERSAL APP CONNECTORS HUB -->
      <div class="glass-surface p-5 sm:p-6 rounded-2xl border border-primary-container/30 space-y-5">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-outline-variant/15">
          <div>
            <h4 class="text-base font-bold text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-primary-container text-[20px]">cable</span>
              Universal App Connectors
              <span class="text-[11px] px-2 py-0.5 rounded-full font-mono bg-primary-container/20 text-primary-container border border-primary-container/30">
                ${connectors.length} Connected
              </span>
            </h4>
            <p class="text-xs text-outline font-mono mt-1">
              Connect Gmail, Calendar, GitHub, Notion, Discord/Telegram webhooks, RSS/ICS, or any REST JSON API so TADASHI AI can read &amp; sync your daily data.
            </p>
          </div>
          <div class="flex items-center gap-2 shrink-0 flex-wrap">
            <button type="button" onclick="window.syncAllConnectorsNow()" class="px-3.5 py-2 rounded-xl bg-primary-container text-surface-container-lowest font-mono text-xs font-bold hover:bg-surface-tint transition-all flex items-center gap-1.5 cyan-glow active:scale-95">
              <span class="material-symbols-outlined text-[16px]">sync</span>
              Sync All Apps
            </button>
            <button type="button" onclick="var el=document.getElementById('gmail-bridge-box'); if(el) el.classList.toggle('hidden');" class="px-3.5 py-2 rounded-xl bg-surface-container hover:bg-surface-container-high text-white font-mono text-xs border border-outline-variant/25 transition-all flex items-center gap-1.5">
              <span class="material-symbols-outlined text-[16px] text-rose-400">mail</span>
              Gmail Setup Script
            </button>
          </div>
        </div>

        <!-- Copyable Gmail Apps Script Bridge Guide -->
        <div id="gmail-bridge-box" class="hidden p-4 rounded-xl bg-surface-container-lowest border border-rose-500/30 space-y-3">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <p class="text-xs font-bold text-white font-mono">2-Minute Gmail Connector (Google Apps Script — No Cloud Console Needed)</p>
              <p class="text-[11px] text-outline font-mono mt-0.5">1. Open script.google.com → New Project → paste below → Deploy as Web App (Execute as: Me, Access: Anyone) → paste the Web App URL below.</p>
            </div>
            <button type="button" onclick="window.copyGmailBridgeScript()" class="px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-400 border border-rose-500/30 font-mono text-xs font-bold hover:bg-rose-500/30 transition-all">
              Copy Apps Script
            </button>
          </div>
          <pre class="p-3 rounded-lg bg-black/50 border border-outline-variant/20 text-[11px] font-mono text-on-surface/90 overflow-x-auto max-h-44">${ce ? Utils.escapeHtml(ce.getAppsScriptTemplate()) : ''}</pre>
        </div>

        <!-- Quick Presets -->
        <div class="space-y-2">
          <span class="text-[11px] font-mono uppercase tracking-wider text-outline block">Quick-Fill App Preset:</span>
          <div class="flex flex-wrap gap-2">
            ${presets.map(p => `
              <button type="button" onclick="window.applyConnectorPreset('${Utils.escapeHtml(p.id)}')" class="px-3 py-1.5 rounded-xl bg-surface-container-lowest hover:bg-primary-container/15 border border-outline-variant/25 hover:border-primary-container/40 text-xs font-mono text-white flex items-center gap-1.5 transition-all">
                <span class="material-symbols-outlined text-[15px]" style="color:${Utils.escapeHtml(p.color)}">${Utils.escapeHtml(p.icon)}</span>
                <span>${Utils.escapeHtml(p.label)}</span>
              </button>
            `).join('')}
          </div>
        </div>

        <!-- Add Connector Form -->
        <div class="p-4 rounded-xl bg-surface-container-lowest/70 border border-outline-variant/20 space-y-3">
          <p id="conn-preset-hint" class="text-[11px] font-mono text-primary-container">Choose a preset above or configure any REST / JSON / RSS / ICS / Webhook app below.</p>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label for="conn-name" class="text-[11px] font-mono text-outline block mb-1">App / Connector Name</label>
              <input id="conn-name" type="text" placeholder="e.g. My Gmail, Work GitHub, Notion Tasks" class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-xs font-mono text-white focus:border-primary-container outline-none" />
            </div>
            <div>
              <label for="conn-type" class="text-[11px] font-mono text-outline block mb-1">App Type</label>
              <select id="conn-type" class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-xs font-mono text-white focus:border-primary-container outline-none">
                <option value="gmail">Gmail / Email</option>
                <option value="calendar">Calendar (.ics / Feed)</option>
                <option value="github">GitHub</option>
                <option value="productivity">Notion / Todoist / Linear</option>
                <option value="webhook">Discord / Slack / Telegram / n8n</option>
                <option value="custom" selected>Custom REST / RSS / JSON</option>
              </select>
            </div>
            <div>
              <label for="conn-target" class="text-[11px] font-mono text-outline block mb-1">Auto-Sync Target Domain</label>
              <select id="conn-target" class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-xs font-mono text-white focus:border-primary-container outline-none">
                <option value="tasks">Tasks &amp; Projects</option>
                <option value="calendar">Schedule &amp; Calendar</option>
                <option value="knowledge">Knowledge Base</option>
                <option value="none">AI Context Only (No Import)</option>
              </select>
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div class="md:col-span-2">
              <label for="conn-url" class="text-[11px] font-mono text-outline block mb-1">Endpoint / Feed / Webhook URL (https:// or localhost)</label>
              <input id="conn-url" type="url" placeholder="https://script.google.com/macros/s/.../exec or https://api.github.com/..." class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-xs font-mono text-white focus:border-primary-container outline-none" />
            </div>
            <div>
              <label for="conn-secret-env" class="text-[11px] font-mono text-outline block mb-1">Backend Secret Env Name (Optional)</label>
              <input id="conn-secret-env" type="text" placeholder="TADASHI_CONN_NOTION_TOKEN" class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-xs font-mono text-white focus:border-primary-container outline-none" />
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
            <div>
              <label for="conn-items-path" class="text-[11px] font-mono text-outline block mb-1">JSON Items Path (Optional)</label>
              <input id="conn-items-path" type="text" placeholder="e.g. messages or data.items" class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-xs font-mono text-white focus:border-primary-container outline-none" />
            </div>
            <div>
              <label for="conn-mode" class="text-[11px] font-mono text-outline block mb-1">Direction</label>
              <select id="conn-mode" class="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-xs font-mono text-white focus:border-primary-container outline-none">
                <option value="pull">Read / Sync Inbound Only</option>
                <option value="pull_and_push">Two-Way (Read + Outbound w/ Approval)</option>
                <option value="push">Outbound Webhook Only</option>
              </select>
            </div>
            <div class="flex items-center justify-between gap-3">
              <label class="flex items-center gap-2 text-xs font-mono text-outline cursor-pointer">
                <input id="conn-proxy" type="checkbox" class="rounded border-outline-variant/40" />
                <span>Use Backend Proxy</span>
              </label>
              <button type="button" onclick="window.saveConnectorForm()" class="px-4 py-2 rounded-xl bg-primary-container text-surface-container-lowest font-mono text-xs font-bold hover:bg-surface-tint transition-all active:scale-95">
                + Save &amp; Connect
              </button>
            </div>
          </div>
          <p class="text-[11px] text-outline font-mono">Security: API tokens are never saved in browser storage; put private tokens in <code class="text-primary-container">.env</code> as <code class="text-primary-container">TADASHI_CONN_*</code> and check "Use Backend Proxy".</p>
        </div>

        <!-- Connected Apps List & Live Data Feed -->
        ${connectors.length === 0 ? `
          <div class="py-8 text-center text-outline font-mono text-xs border border-dashed border-outline-variant/25 rounded-xl">
            No external apps connected yet. Pick a preset above (like Gmail Apps Script or GitHub) and click <strong>+ Save &amp; Connect</strong>.
          </div>
        ` : `
          <div class="space-y-3">
            ${connectors.map(c => {
      const items = c.cachedItems || [];
      const safeId = Utils.escapeHtml(c.id);
      return `
                <div class="p-4 rounded-xl bg-surface-container-lowest/80 border border-outline-variant/20 space-y-3">
                  <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div class="min-w-0">
                      <div class="flex items-center gap-2 flex-wrap">
                        <span class="material-symbols-outlined text-[18px]" style="color:${Utils.escapeHtml(c.color || '#00d4ff')}">${Utils.escapeHtml(c.icon || 'hub')}</span>
                        <span class="text-sm font-bold text-white">${Utils.escapeHtml(c.name)}</span>
                        <span class="text-[11px] px-2 py-0.5 rounded font-mono bg-surface-container text-outline border border-outline-variant/25">${Utils.escapeHtml(c.appType)} · ${Utils.escapeHtml(c.mode)}</span>
                        <span class="text-[11px] px-2 py-0.5 rounded font-mono ${c.lastStatus === 'synced' ? 'bg-tertiary/15 text-tertiary border border-tertiary/30' : c.lastStatus === 'error' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' : 'bg-surface-container text-outline'}">
                          ${Utils.escapeHtml(c.lastStatus || 'ready')}
                        </span>
                      </div>
                      <p class="text-[11px] text-outline font-mono truncate mt-1">${Utils.escapeHtml(c.endpointUrl)}${c.secretEnvName ? ` · Secret: ${Utils.escapeHtml(c.secretEnvName)}` : ''}</p>
                      ${c.lastError ? `<p class="text-[11px] text-rose-400 font-mono mt-1">Error: ${Utils.escapeHtml(c.lastError)}</p>` : ''}
                    </div>
                    <div class="flex items-center gap-2 flex-wrap shrink-0">
                      <button type="button" onclick="window.syncOneConnector('${safeId}')" class="px-3 py-1.5 rounded-lg bg-primary-container/20 hover:bg-primary-container/30 text-primary border border-primary-container/30 font-mono text-xs font-bold transition-all">
                        Sync Now
                      </button>
                      ${items.length > 0 && c.syncTarget !== 'none' ? `
                        <button type="button" onclick="window.importConnectorItems('${safeId}')" class="px-3 py-1.5 rounded-lg bg-tertiary/15 hover:bg-tertiary/25 text-tertiary border border-tertiary/30 font-mono text-xs font-bold transition-all">
                          Import (${items.length}) → ${Utils.escapeHtml(c.syncTarget)}
                        </button>
                      ` : ''}
                      <button type="button" onclick="window.askAiAboutConnector('${safeId}')" class="px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-white border border-outline-variant/25 font-mono text-xs transition-all">
                        Ask AI
                      </button>
                      <button type="button" onclick="window.removeConnector('${safeId}')" aria-label="Remove connector ${safeId}" class="px-2.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-400 border border-rose-500/30 font-mono text-xs transition-all">
                        Delete
                      </button>
                    </div>
                  </div>
                  ${items.length > 0 ? `
                    <div class="space-y-1.5 max-h-48 overflow-y-auto custom-scrollbar pt-2 border-t border-outline-variant/10">
                      ${items.slice(0, 6).map(it => {
        const safeUrl = (it.url && /^https?:\/\//i.test(it.url)) ? Utils.escapeHtml(it.url) : '';
        return `
                          <div class="p-2.5 rounded-lg bg-surface-container/60 border border-outline-variant/15 flex items-start justify-between gap-3">
                            <div class="min-w-0">
                              <p class="text-xs font-semibold text-white truncate">${Utils.escapeHtml(it.title)}</p>
                              ${it.summary ? `<p class="text-[11px] text-outline font-mono line-clamp-2 mt-0.5">${Utils.escapeHtml(it.summary)}</p>` : ''}
                              <p class="text-[11px] text-outline/80 font-mono mt-0.5">${it.sender ? Utils.escapeHtml(it.sender) + ' · ' : ''}${it.date ? Utils.escapeHtml(String(it.date).slice(0, 16)) : ''}</p>
                            </div>
                            ${safeUrl ? `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="text-[11px] font-mono text-primary-container hover:underline shrink-0">Open ↗</a>` : ''}
                          </div>
                        `;
      }).join('')}
                    </div>
                  ` : ''}
                </div>
              `;
    }).join('')}
          </div>
        `}
      </div>

      <!-- SUBSCRIPTIONS -->
      <div class="glass-surface p-5 rounded-xl border border-outline-variant/20 space-y-3">
        <div class="flex items-center justify-between pb-2 border-b border-outline-variant/10">
          <h4 class="text-sm font-bold text-white flex items-center gap-2">
            <span class="material-symbols-outlined text-cyan-400 text-[18px]">devices</span>
            Active Subscriptions &amp; Monthly Burn
          </h4>
          <span class="text-xs font-mono font-bold text-amber-400">Total: ₹${totalSubsCost} / mo</span>
        </div>
        ${subs.length === 0 ? `
          <p class="text-xs font-mono text-outline py-4 text-center">No subscriptions logged. Tell TADASHI (e.g. "Add Spotify ₹119/mo") to track one.</p>
        ` : `
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            ${subs.map(sb => `
              <div class="p-3 rounded-lg bg-surface-container-lowest/60 border border-outline-variant/15 flex items-center justify-between">
                <div>
                  <p class="text-xs font-bold text-white">${Utils.escapeHtml(sb.name)}</p>
                  <p class="text-[11px] text-outline font-mono">${Utils.escapeHtml(sb.renewal || sb.date || sb.status || 'Active')}</p>
                </div>
                <span class="text-xs font-mono font-bold text-primary-container">₹${Number(sb.amount ?? sb.cost) || 0}/${Utils.escapeHtml(sb.period || 'mo')}</span>
              </div>
            `).join('')}
          </div>
        `}
      </div>
    `;
  }

  window.applyConnectorPreset = function (presetId) {
    if (!window.ConnectorEngine || !window.ConnectorEngine.PRESETS[presetId]) return;
    const p = window.ConnectorEngine.PRESETS[presetId];
    const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
    setVal('conn-name', p.label.split(' (')[0]);
    setVal('conn-type', p.appType);
    setVal('conn-target', p.syncTarget);
    setVal('conn-url', p.endpointUrl || '');
    setVal('conn-secret-env', p.secretEnvName || '');
    setVal('conn-items-path', p.itemsPath || '');
    setVal('conn-mode', p.mode || 'pull');
    const proxyEl = document.getElementById('conn-proxy');
    if (proxyEl) proxyEl.checked = Boolean(p.useBackendProxy);
    const hintEl = document.getElementById('conn-preset-hint');
    if (hintEl) hintEl.textContent = p.hint || '';
    if (presetId === 'gmail_bridge') {
      const box = document.getElementById('gmail-bridge-box');
      if (box) box.classList.remove('hidden');
    }
  };

  window.copyGmailBridgeScript = function () {
    if (!window.ConnectorEngine) return;
    const code = window.ConnectorEngine.getAppsScriptTemplate();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code);
      if (typeof window.showToast === 'function') window.showToast('Gmail Apps Script copied! Paste at script.google.com');
    }
  };

  window.saveConnectorForm = async function () {
    if (!window.ConnectorEngine) return;
    const val = (id) => (document.getElementById(id)?.value || '').trim();
    const proxy = Boolean(document.getElementById('conn-proxy')?.checked);
    try {
      const saved = window.ConnectorEngine.saveConnector({
        name: val('conn-name') || 'Connected App',
        appType: val('conn-type') || 'custom',
        syncTarget: val('conn-target') || 'tasks',
        endpointUrl: val('conn-url'),
        secretEnvName: val('conn-secret-env'),
        itemsPath: val('conn-items-path'),
        mode: val('conn-mode') || 'pull',
        useBackendProxy: proxy,
        allowOutbound: val('conn-mode') !== 'pull'
      });
      if (typeof window.showToast === 'function') window.showToast(`Connected "${saved.name}"! Running initial sync...`);
      if (saved.mode !== 'push') {
        try {
          const syncRes = await window.ConnectorEngine.syncConnector(saved.id);
          if (typeof window.showToast === 'function') window.showToast(`Synced ${syncRes.items.length} item(s) from ${saved.name}`);
        } catch (syncErr) {
          if (typeof window.showToast === 'function') window.showToast(`Saved "${saved.name}", sync note: ${syncErr.message}`);
        }
      }
      if (typeof window.renderDomainPage === 'function') window.renderDomainPage('digital-life');
    } catch (err) {
      if (typeof window.showToast === 'function') window.showToast('Connector error: ' + err.message);
    }
  };

  window.syncOneConnector = async function (id) {
    if (!window.ConnectorEngine) return;
    try {
      if (typeof window.showToast === 'function') window.showToast('Syncing app connector...');
      const res = await window.ConnectorEngine.syncConnector(id);
      if (typeof window.showToast === 'function') window.showToast(`Synced ${res.items.length} item(s) from ${res.connector.name}`);
    } catch (err) {
      if (typeof window.showToast === 'function') window.showToast('Sync failed: ' + err.message);
    }
    if (typeof window.renderDomainPage === 'function') window.renderDomainPage('digital-life');
  };

  window.syncAllConnectorsNow = async function () {
    if (!window.ConnectorEngine) return;
    if (typeof window.showToast === 'function') window.showToast('Syncing all connected apps...');
    const results = await window.ConnectorEngine.syncAll();
    const okCount = results.filter(r => r.ok).length;
    if (typeof window.showToast === 'function') window.showToast(`Synced ${okCount}/${results.length} connector(s).`);
    if (typeof window.renderDomainPage === 'function') window.renderDomainPage('digital-life');
  };

  window.importConnectorItems = function (id) {
    if (!window.ConnectorEngine) return;
    try {
      const res = window.ConnectorEngine.importItemsToDomain(id);
      if (typeof window.showToast === 'function') window.showToast(`Imported ${res.importedCount} new item(s) into ${res.domain}.`);
    } catch (err) {
      if (typeof window.showToast === 'function') window.showToast('Import failed: ' + err.message);
    }
  };

  window.removeConnector = function (id) {
    if (!window.ConnectorEngine) return;
    const conn = window.ConnectorEngine.getConnector(id);
    if (!confirm(`Disconnect and remove "${conn ? conn.name : id}"?`)) return;
    window.ConnectorEngine.deleteConnector(id);
    if (typeof window.showToast === 'function') window.showToast('Connector removed.');
    if (typeof window.renderDomainPage === 'function') window.renderDomainPage('digital-life');
  };

  window.askAiAboutConnector = function (id) {
    const conn = window.ConnectorEngine ? window.ConnectorEngine.getConnector(id) : null;
    if (typeof window.switchTab === 'function') window.switchTab('view-tadashi');
    if (typeof window.populatePrompt === 'function' && conn) {
      window.populatePrompt(`Check my "${conn.name}" connector feed and summarize important updates or action items.`);
    }
  };

  // --- 21. ANALYTICS ---
  function renderAnalyticsDomain(s) {
    const score = Number(s.user?.lifeScore ?? 80);
    const pendingTasks = (s.tasks || []).filter(t => t.status !== 'done').length;
    const doneTasks = (s.tasks || []).filter(t => t.status === 'done').length;
    const goals = s.goals || [];
    const avgGoalPct = goals.length ? Math.round(goals.reduce((a, g) => a + (Number(g.progress) || 0), 0) / goals.length) : 0;
    const gymDone = Number(s.fitness?.weekDone) || 0;
    const gymGoal = Number(s.fitness?.weeklyGoal) || 6;
    const savings = Number(s.finance?.savings) || 0;
    return `
      <div class="glass-surface p-5 rounded-xl border border-outline-variant/20 space-y-4">
        <div class="flex items-center justify-between pb-2 border-b border-outline-variant/10">
          <h4 class="text-sm font-bold text-white flex items-center gap-2">
            <span class="material-symbols-outlined text-primary-container text-[18px]">query_stats</span>
            Holistic Life Quality Index: ${score} / 100
          </h4>
          <span class="text-xs font-mono text-tertiary font-bold">Live DB Telemetry</span>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs">
          <div class="p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/15">
            <span class="text-[11px] text-outline block">Goals Avg Progress</span>
            <span class="text-base font-bold text-secondary">${avgGoalPct}% (${goals.length})</span>
          </div>
          <div class="p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/15">
            <span class="text-[11px] text-outline block">Tasks (Done / Left)</span>
            <span class="text-base font-bold text-primary-container">${doneTasks} / ${pendingTasks}</span>
          </div>
          <div class="p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/15">
            <span class="text-[11px] text-outline block">Gym Split Week</span>
            <span class="text-base font-bold text-tertiary">${gymDone} / ${gymGoal} Days</span>
          </div>
          <div class="p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/15">
            <span class="text-[11px] text-outline block">Trip Savings Total</span>
            <span class="text-base font-bold text-amber-400">₹${savings.toLocaleString('en-IN')}</span>
          </div>
        </div>
        <p class="text-xs text-outline font-mono leading-relaxed">
          System analytics aggregates live telemetry from your Dedicated PC Database across all 23 domains for Master's daily &amp; weekly briefings.
        </p>

        <!-- Trusted PC Agent Activity Hub (PC Agent M1) -->
        <div class="pt-4 mt-4 border-t border-outline-variant/20 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h5 class="text-xs font-bold text-white flex items-center gap-2">
                <span class="material-symbols-outlined text-primary-container text-[17px]">shield_lock</span>
                Trusted PC Agent Activity &amp; Approvals (M1)
              </h5>
              <p class="text-[11px] text-outline font-mono">Authenticated backend execution, scopes, approvals, emergency stop &amp; audit trail.</p>
            </div>
            <div class="flex flex-wrap items-center gap-2 font-mono text-xs">
              <button type="button" onclick="window.refreshPcAgentActivityUI()" class="px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline-variant/30 text-white">Refresh</button>
              <button type="button" onclick="window.runHarmlessPcM1PipelineUI()" class="px-3 py-1.5 rounded-lg bg-primary-container text-black font-bold hover:bg-surface-tint">Run M1 Verify Pipeline</button>
              <button type="button" onclick="window.pcAgentControlUI('emergency_stop')" class="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 font-bold">Emergency Stop</button>
            </div>
          </div>
          <div id="pc-agent-activity-panel" class="p-3.5 rounded-xl bg-surface-container-lowest/90 border border-outline-variant/20 text-xs font-mono text-outline">
            Click <strong class="text-white">Refresh</strong> to load live PC Agent jobs, scopes, and pending approvals.
          </div>
        </div>
      </div>
    `;
  }

  let _pcAgentToken = '';
  async function _getPcAgentToken() {
    if (_pcAgentToken) return _pcAgentToken;
    if (typeof fetch !== 'function' || typeof window === 'undefined' || !window.location || window.location.protocol === 'file:') return '';
    try {
      const res = await fetch('/api/local-session', { cache: 'no-store' });
      if (res && res.ok) {
        const d = await res.json();
        if (d && d.localToken) _pcAgentToken = d.localToken;
      }
    } catch (e) { }
    return _pcAgentToken;
  }

  window.refreshPcAgentActivityUI = async function () {
    const panel = document.getElementById('pc-agent-activity-panel');
    if (!panel) return;
    try {
      const token = await _getPcAgentToken();
      const res = await fetch('/api/agent/activity', { headers: token ? { 'X-Tadashi-Local-Token': token } : {} });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        panel.innerHTML = `<span class="text-rose-400">${Utils.escapeHtml(data.error || 'Unable to load PC Agent activity')}</span>`;
        return;
      }
      const scopesHtml = (data.grants?.scopes || []).map(sc =>
        `<span class="px-2 py-0.5 rounded bg-primary-container/15 text-primary-container border border-primary-container/30 text-[10px]">${Utils.escapeHtml(sc)}</span>`
      ).join(' ');
      const approvalsHtml = (data.pendingApprovals || []).length
        ? data.pendingApprovals.map(a => `
          <div class="p-2.5 rounded-lg bg-amber-950/30 border border-amber-500/40 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p class="text-amber-300 font-bold">Approval Required: ${Utils.escapeHtml(a.intent)}</p>
              <p class="text-[10px] text-outline">${Utils.escapeHtml((a.steps || []).map(s => s.toolName).join(', '))}</p>
            </div>
            <div class="flex gap-2">
              <button type="button" onclick="window.resolvePcApprovalUI('${Utils.escapeHtml(a.id)}', 'approve')" class="px-2.5 py-1 rounded bg-tertiary text-black font-bold text-[11px]">Approve</button>
              <button type="button" onclick="window.resolvePcApprovalUI('${Utils.escapeHtml(a.id)}', 'reject')" class="px-2.5 py-1 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[11px]">Reject</button>
            </div>
          </div>
        `).join('')
        : '<p class="text-[11px] text-outline/80">No pending approvals.</p>';
      const jobsHtml = (data.jobs || []).slice(0, 6).map(j => `
        <div class="p-2 rounded-lg bg-surface-container/60 border border-outline-variant/15 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <p class="text-white truncate">${Utils.escapeHtml(j.intent)}</p>
            <p class="text-[10px] text-outline">Status: <span class="text-primary-container">${Utils.escapeHtml(j.status)}</span>${j.outcome ? ' · Outcome: ' + Utils.escapeHtml(j.outcome) : ''}</p>
          </div>
          ${['pending_approval', 'queued', 'running'].includes(j.status) ? `<button type="button" onclick="window.cancelPcJobUI('${Utils.escapeHtml(j.id)}')" class="px-2 py-1 rounded bg-rose-500/20 text-rose-300 text-[10px]">Cancel</button>` : ''}
        </div>
      `).join('') || '<p class="text-[11px] text-outline/80">No tracked PC agent jobs yet.</p>';

      panel.innerHTML = `
        <div class="space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="text-white">State: <strong class="${data.emergencyStopped ? 'text-rose-400' : 'text-tertiary'}">${data.emergencyStopped ? 'EMERGENCY STOPPED' : (data.paused ? 'PAUSED' : 'ACTIVE')}</strong></span>
            <div class="flex flex-wrap gap-1.5">
              ${data.emergencyStopped ? `<button type="button" onclick="window.pcAgentControlUI('resume_emergency')" class="px-2.5 py-1 rounded bg-tertiary text-black font-bold text-[11px]">Resume Emergency Stop</button>` : ''}
              <button type="button" onclick="window.pcAgentControlUI('${data.paused ? 'resume' : 'pause'}')" class="px-2.5 py-1 rounded bg-surface-container border border-outline-variant/30 text-white text-[11px]">${data.paused ? 'Resume Queue' : 'Pause Queue'}</button>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-1.5"><span class="text-[10px] text-outline">Scopes:</span> ${scopesHtml}</div>
          <div class="space-y-1.5"><p class="text-[11px] text-white font-semibold">Pending Approvals</p>${approvalsHtml}</div>
          <div class="space-y-1.5"><p class="text-[11px] text-white font-semibold">Recent Tracked Jobs</p>${jobsHtml}</div>
        </div>
      `;
    } catch (err) {
      panel.innerHTML = `<span class="text-rose-400">${Utils.escapeHtml(err.message)}</span>`;
    }
  };

  window.runHarmlessPcM1PipelineUI = async function () {
    const token = await _getPcAgentToken();
    const res = await fetch('/api/agent/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { 'X-Tadashi-Local-Token': token } : {}) },
      body: JSON.stringify({
        intent: 'M1 Harmless Verification: read host metrics + approval-gated health note',
        steps: [
          { toolName: 'pc.system.metrics', args: {} },
          { toolName: 'pc.workspace.write_health_note', args: { note: 'Verified M1 pipeline from Agent Activity UI' } }
        ]
      })
    });
    const d = await res.json();
    if (window.showToast) window.showToast(d.ok ? 'M1 job queued (awaiting approval).' : (d.error || 'Failed to submit job'));
    await window.refreshPcAgentActivityUI();
  };

  window.resolvePcApprovalUI = async function (approvalId, decision) {
    const token = await _getPcAgentToken();
    const res = await fetch(`/api/agent/approvals/${encodeURIComponent(approvalId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { 'X-Tadashi-Local-Token': token } : {}) },
      body: JSON.stringify({ decision })
    });
    const d = await res.json();
    if (window.showToast) window.showToast(d.ok ? `Approval ${decision}d (${d.job?.status || 'done'}).` : (d.error || 'Approval action failed'));
    await window.refreshPcAgentActivityUI();
  };

  window.cancelPcJobUI = async function (jobId) {
    const token = await _getPcAgentToken();
    await fetch(`/api/agent/jobs/${encodeURIComponent(jobId)}/cancel`, {
      method: 'POST',
      headers: token ? { 'X-Tadashi-Local-Token': token } : {}
    });
    await window.refreshPcAgentActivityUI();
  };

  window.pcAgentControlUI = async function (action) {
    const token = await _getPcAgentToken();
    await fetch('/api/agent/control', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { 'X-Tadashi-Local-Token': token } : {}) },
      body: JSON.stringify({ action })
    });
    await window.refreshPcAgentActivityUI();
  };

  // --- 22. SETTINGS ---
  function renderSettingsDomain(s) {
    const gw = (typeof window !== 'undefined' && window.GatewayProvider) ? window.GatewayProvider : null;
    const gwEndpoint = gw ? gw.getEndpoint() : 'http://127.0.0.1:8080/v1';
    const gwModel = gw ? gw.getModel() : 'auto';
    const gwKey = gw ? gw.getKey() : '';
    const gwEnabled = gw ? gw.isEnabled() : false;
    const gwPreset = gw ? gw.getPreset() : 'omniroute';

    const ollama = (typeof window !== 'undefined' && window.OllamaProvider) ? window.OllamaProvider : null;
    const ollamaHost = ollama ? ollama.getHost() : 'http://127.0.0.1:11434';
    const ollamaModel = ollama ? ollama.getModel() : 'llama3.2:latest';

    const router = (typeof window !== 'undefined' && window.AIRouter) ? window.AIRouter : null;
    const privacyMode = router ? router.getPrivacyMode() : 'cloud_allowed';

    const hasGemini = (typeof window !== 'undefined' && window.AI && typeof window.AI.hasKey === 'function') ? window.AI.hasKey() : false;

    return `
      <div class="glass-surface p-5 sm:p-6 rounded-2xl border border-outline-variant/20 space-y-6">
        <div>
          <h4 class="text-base font-bold text-white flex items-center gap-2.5">
            <span class="material-symbols-outlined text-primary-container text-[22px]">settings</span>
            System Engine &amp; AI Model Router
          </h4>
          <p class="text-xs text-outline font-mono mt-1">Configure OmniRoute, FreeLLMAPI, local Ollama, or Google Gemini cloud keys.</p>
        </div>

        <!-- Universal App Connectors Quick Access -->
        <div class="p-4 rounded-xl bg-surface-container-lowest/80 border border-primary-container/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p class="text-xs font-bold text-white flex items-center gap-2">
              <span class="material-symbols-outlined text-primary-container text-[18px]">cable</span>
              Universal App Connectors (Gmail, Calendar, GitHub, Notion, Webhooks)
            </p>
            <p class="text-[11px] text-outline font-mono mt-0.5">Connect daily apps so TADASHI AI can read feeds, import tasks/events, and send approved alerts.</p>
          </div>
          <button type="button" onclick="openDomainPage('digital-life')" class="px-4 py-2 rounded-xl bg-primary-container/20 hover:bg-primary-container/30 text-primary border border-primary-container/35 font-mono text-xs font-bold shrink-0 transition-all">
            Manage Connectors →
          </button>
        </div>

        <!-- 1. AI GATEWAY (OMNIROUTE & FREELLMAPI) -->
        <div class="p-4 rounded-xl bg-surface-container-lowest/80 border border-primary-container/30 space-y-4 shadow-lg">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-outline-variant/15">
            <div class="flex items-center gap-2.5">
              <span class="w-8 h-8 rounded-lg bg-primary-container/20 border border-primary-container/40 flex items-center justify-center text-primary-container">
                <span class="material-symbols-outlined text-[18px]">hub</span>
              </span>
              <div>
                <p class="text-xs font-bold text-white flex items-center gap-2">
                  AI Gateway / Smart Router
                  <span class="text-[9px] px-1.5 py-0.5 rounded font-mono font-bold bg-primary-container/15 text-primary-container border border-primary-container/30">OmniRoute &amp; FreeLLMAPI</span>
                </p>
                <p class="text-[11px] text-outline font-mono">Consolidate 1400+ models or free developer keys with automatic failover</p>
              </div>
            </div>
            <div class="flex items-center gap-2">
              <label class="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" id="gw-enabled-toggle" class="sr-only peer" ${gwEnabled ? 'checked' : ''} onchange="window.saveGatewaySettings()">
                <div class="w-11 h-6 bg-surface-container peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-container"></div>
                <span class="ml-2 text-xs font-mono font-medium ${gwEnabled ? 'text-primary-container' : 'text-outline'}">
                  ${gwEnabled ? 'Active Provider' : 'Disabled'}
                </span>
              </label>
            </div>
          </div>

          <!-- Gateway Presets -->
          <div>
            <label class="text-[11px] font-mono text-outline block mb-1.5 uppercase tracking-wider">Quick Provider Presets</label>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button onclick="window.selectGatewayPreset('omniroute')" class="p-2.5 rounded-lg border text-left transition-all ${gwPreset === 'omniroute' ? 'bg-primary-container/20 border-primary-container text-white' : 'bg-surface-container/40 border-outline-variant/20 text-outline hover:text-white'}">
                <p class="text-xs font-bold flex items-center gap-1"><span class="text-primary-container">⚡</span> OmniRoute</p>
                <p class="text-[10px] text-outline/80 font-mono mt-0.5">Port 8080 · 1400+ Models</p>
              </button>
              <button onclick="window.selectGatewayPreset('freellmapi')" class="p-2.5 rounded-lg border text-left transition-all ${gwPreset === 'freellmapi' ? 'bg-primary-container/20 border-primary-container text-white' : 'bg-surface-container/40 border-outline-variant/20 text-outline hover:text-white'}">
                <p class="text-xs font-bold flex items-center gap-1"><span class="text-tertiary">🔄</span> FreeLLMAPI</p>
                <p class="text-[10px] text-outline/80 font-mono mt-0.5">Port 3001 · 429 Failover</p>
              </button>
              <button onclick="window.selectGatewayPreset('ollama_v1')" class="p-2.5 rounded-lg border text-left transition-all ${gwPreset === 'ollama_v1' ? 'bg-primary-container/20 border-primary-container text-white' : 'bg-surface-container/40 border-outline-variant/20 text-outline hover:text-white'}">
                <p class="text-xs font-bold flex items-center gap-1"><span class="text-amber-400">🤖</span> Ollama v1</p>
                <p class="text-[10px] text-outline/80 font-mono mt-0.5">Port 11434 · Local /v1</p>
              </button>
              <button onclick="window.selectGatewayPreset('custom')" class="p-2.5 rounded-lg border text-left transition-all ${gwPreset === 'custom' ? 'bg-primary-container/20 border-primary-container text-white' : 'bg-surface-container/40 border-outline-variant/20 text-outline hover:text-white'}">
                <p class="text-xs font-bold flex items-center gap-1"><span class="text-violet-400">⚙️</span> Custom</p>
                <p class="text-[10px] text-outline/80 font-mono mt-0.5">LiteLLM, vLLM, Proxy</p>
              </button>
            </div>
          </div>

          <!-- Endpoint, Model & Key Input Fields -->
          <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono">
            <div>
              <label class="text-[11px] text-outline block mb-1">Gateway Endpoint (OpenAI Format)</label>
              <input type="text" id="gw-endpoint-input" value="${Utils.escapeHtml(gwEndpoint)}" placeholder="http://127.0.0.1:8080/v1" class="w-full bg-surface-container/60 border border-outline-variant/30 rounded-lg px-3 py-2 text-white placeholder:text-outline/40 focus:border-primary-container focus:outline-none">
            </div>
            <div>
              <label class="text-[11px] text-outline block mb-1">Model Name (or 'auto')</label>
              <input type="text" id="gw-model-input" value="${Utils.escapeHtml(gwModel)}" placeholder="auto" class="w-full bg-surface-container/60 border border-outline-variant/30 rounded-lg px-3 py-2 text-white placeholder:text-outline/40 focus:border-primary-container focus:outline-none">
            </div>
            <div>
              <label class="text-[11px] text-outline block mb-1">API Key / Bearer (Optional)</label>
              <input type="password" id="gw-key-input" value="${Utils.escapeHtml(gwKey)}" placeholder="Optional for local proxy" class="w-full bg-surface-container/60 border border-outline-variant/30 rounded-lg px-3 py-2 text-white placeholder:text-outline/40 focus:border-primary-container focus:outline-none">
            </div>
          </div>

          <!-- Action row with Test Health Badge -->
          <div class="flex items-center justify-between gap-3 pt-2 flex-wrap">
            <div id="gw-health-badge" class="text-xs font-mono px-3 py-1 rounded-full bg-surface-container/60 border border-outline-variant/20 text-outline flex items-center gap-1.5">
              <span class="w-2 h-2 rounded-full ${gwEnabled ? 'bg-primary-container animate-pulse' : 'bg-outline'}"></span>
              <span>${gwEnabled ? 'Gateway Mode Active' : 'Gateway Inactive'}</span>
            </div>
            <div class="flex items-center gap-2">
              <button onclick="window.testGatewayHealthUI()" class="px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline-variant/30 text-white font-mono text-xs font-semibold flex items-center gap-1.5 transition-all">
                <span class="material-symbols-outlined text-[15px]">sensors</span>
                <span>Test Gateway Ping</span>
              </button>
              <button onclick="window.saveGatewaySettings()" class="px-4 py-1.5 rounded-lg bg-primary-container text-black font-mono text-xs font-bold hover:bg-surface-tint transition-all cyan-glow">
                Save Gateway
              </button>
            </div>
          </div>

          <!-- Quick Local Launch Guide Accordion -->
          <details class="text-xs font-mono bg-surface-container-lowest/60 rounded-lg p-3 border border-outline-variant/15 text-outline">
            <summary class="cursor-pointer font-bold text-white hover:text-primary-container transition-colors flex items-center gap-1.5">
              <span class="material-symbols-outlined text-[16px]">terminal</span>
              <span>How to launch OmniRoute or FreeLLMAPI locally</span>
            </summary>
            <div class="mt-3 space-y-3 pt-2 border-t border-outline-variant/10 text-[11px] leading-relaxed">
              <div>
                <p class="font-bold text-primary-container">Option A: Run OmniRoute (cheaper-inference/OmniRoute)</p>
                <pre class="bg-black/60 p-2.5 rounded-lg mt-1 text-slate-200 overflow-x-auto select-all">git clone https://github.com/cheaper-inference/OmniRoute.git
cd OmniRoute && npm install && npm run start
# Server listens on: http://localhost:8080/v1</pre>
              </div>
              <div>
                <p class="font-bold text-tertiary">Option B: Run FreeLLMAPI (tashfeenahmed/freellmapi)</p>
                <pre class="bg-black/60 p-2.5 rounded-lg mt-1 text-slate-200 overflow-x-auto select-all">git clone https://github.com/tashfeenahmed/freellmapi.git
cd freellmapi && npm install && npm run dev
# Server listens on: http://localhost:3001/v1</pre>
              </div>
            </div>
          </details>
        </div>

        <!-- 2. LOCAL OLLAMA DAEMON -->
        <div class="p-4 rounded-xl bg-surface-container-lowest/80 border border-outline-variant/20 space-y-3">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2.5">
              <span class="w-8 h-8 rounded-lg bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-400">
                <span class="material-symbols-outlined text-[18px]">memory</span>
              </span>
              <div>
                <p class="text-xs font-bold text-white">Local Ollama PC Core</p>
                <p class="text-[10px] text-outline font-mono">100% offline private execution on local hardware (${ollamaHost})</p>
              </div>
            </div>
            <button onclick="const h=prompt('Enter Ollama Host URL:', '${Utils.escapeHtml(ollamaHost)}'); if(h && window.OllamaProvider){window.OllamaProvider.setHost(h); if(window.showToast)showToast('Ollama Host saved!'); if(typeof openDomainPage==='function')openDomainPage('settings',false);}" class="px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline-variant/30 text-white font-mono text-xs font-semibold">
              Edit Host
            </button>
          </div>
        </div>

        <!-- 3. UNIVERSAL AI PROVIDER & API KEYS -->
        <div class="p-4 rounded-xl bg-surface-container-lowest/80 border border-outline-variant/20 space-y-3">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="flex items-center gap-2.5">
              <span class="w-8 h-8 rounded-lg bg-primary-container/15 border border-primary-container/30 flex items-center justify-center text-primary-container">
                <span class="material-symbols-outlined text-[18px]">key</span>
              </span>
              <div>
                <p class="text-xs font-bold text-white flex items-center gap-2">
                  Universal AI Provider &amp; API Keys
                  <span class="text-[9px] px-1.5 py-0.5 rounded font-mono font-bold bg-primary-container/15 text-primary-container border border-primary-container/30">Auto-Detect &amp; Failover</span>
                </p>
                <p class="text-[10px] text-outline font-mono">Real-time detection for Google Gemini, Anthropic Claude, OpenAI ChatGPT, and OpenRouter</p>
              </div>
            </div>
            <button onclick="if(typeof openApiKeyModal==='function')openApiKeyModal();" class="px-4 py-2 rounded-xl bg-gradient-to-r from-primary-container to-surface-tint text-surface-container-lowest font-mono text-xs font-bold cyan-glow hover:opacity-95 active:scale-95 transition-all flex items-center gap-1.5 shrink-0 shadow-[0_0_16px_rgba(0,212,255,0.25)]">
              <span class="material-symbols-outlined text-[16px]">vpn_key</span>
              <span>Open AI Key Window</span>
            </button>
          </div>
          ${renderInlineApiKeyBar('settings')}
        </div>

        <!-- 3.5 CONNECT ANDROID & /v1 SYNC GATEWAY (G1.2) -->
        <div class="p-4 rounded-xl bg-surface-container-lowest/80 border border-cyan-500/25 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p class="text-xs font-bold text-white flex items-center gap-2">
                <span class="material-symbols-outlined text-cyan-400 text-[18px]">qr_code_2</span>
                Connect Android · /v1 Sync Gateway &amp; Devices (G1.2)
              </p>
              <p class="text-[11px] text-outline font-mono">Isolated authenticated /v1 sync API over Tailscale or trusted LAN. Static UI stays loopback-only.</p>
            </div>
            <div class="flex flex-wrap items-center gap-2 font-mono text-xs">
              <button type="button" onclick="window.refreshPcSyncGatewayUI()" class="px-3 py-1.5 rounded-lg bg-surface-container border border-outline-variant/30 text-white">Refresh</button>
              <button type="button" onclick="window.startAndroidPairingUI()" class="px-3 py-1.5 rounded-lg bg-primary-container text-black font-bold">Connect Android</button>
            </div>
          </div>
          <div id="pc-sync-gateway-panel" class="p-3 rounded-xl bg-surface-container/40 border border-outline-variant/20 text-xs font-mono text-outline">
            Click <strong class="text-white">Refresh</strong> to manage the /v1 Sync Gateway, QR pairing challenges, connected devices, and sync conflicts.
          </div>
        </div>

        <!-- 4. DATABASE & BACKUPS -->
        <div class="p-4 rounded-xl bg-surface-container-lowest/80 border border-outline-variant/20 space-y-3">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p class="text-xs font-bold text-white flex items-center gap-2 flex-wrap">
                Dedicated PC Database &amp; Backups
                <span class="text-[11px] px-2 py-0.5 rounded-full font-mono bg-tertiary/15 text-tertiary border border-tertiary/30">
                  ${(window.PCVault && window.PCVault.getStatus().diskDbReady) ? 'IndexedDB + Disk Vault Active' : 'IndexedDB Vault Active'}
                </span>
              </p>
              <p class="text-[11px] text-outline font-mono">Auto-saves all 23 domains, memories, connectors &amp; chat to IndexedDB + data/tadashi-pc-db.json</p>
            </div>
            <div class="flex items-center gap-2 flex-wrap">
              <input type="file" id="tadashi-import-input" accept=".json,application/json" class="hidden" onchange="window.importData(event)">
              <button onclick="window.exportData()" class="px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline-variant/30 text-white font-mono text-xs font-semibold flex items-center gap-1.5 transition-all">
                <span class="material-symbols-outlined text-[15px]">download</span>
                <span>Export JSON</span>
              </button>
              <button onclick="window.confirmClearMockData()" class="px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high border border-amber-400/40 text-amber-300 font-mono text-xs font-semibold flex items-center gap-1.5 transition-all" title="Clear fake seed tasks/finances to enter real data">
                <span class="material-symbols-outlined text-[15px]">cleaning_services</span>
                <span>Clear Mock Data</span>
              </button>
              ${(window.DB && window.DB.hasPreClearBackup && window.DB.hasPreClearBackup()) ? `
                <button onclick="window.restorePreClearBackup()" class="px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline-variant/30 text-outline hover:text-white font-mono text-xs font-semibold flex items-center gap-1.5 transition-all">
                  <span class="material-symbols-outlined text-[15px]">undo</span>
                  <span>Restore Pre-Clear</span>
                </button>
              ` : ''}
              <a href="USER_PROFILE_QUESTIONNAIRE.md" target="_blank" class="px-3 py-1.5 rounded-lg bg-primary-container/15 hover:bg-primary-container/25 border border-primary-container/30 text-primary-container font-mono text-xs font-semibold flex items-center gap-1.5 transition-all" title="Open the questionnaire to update details about yourself">
                <span class="material-symbols-outlined text-[15px]">assignment</span>
                <span>Profile Questionnaire</span>
              </a>
              <button onclick="document.getElementById('tadashi-import-input').click()" class="px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline-variant/30 text-primary-container font-mono text-xs font-semibold flex items-center gap-1.5 transition-all">
                <span class="material-symbols-outlined text-[15px]">upload</span>
                <span>Import JSON</span>
              </button>
              ${(window.DB && window.DB.hasPreResetBackup && window.DB.hasPreResetBackup()) ? `
                <button onclick="window.restoreResetBackup()" class="px-3 py-1.5 rounded-lg bg-amber-400/20 text-amber-300 border border-amber-400/40 font-mono text-xs font-semibold flex items-center gap-1.5 hover:bg-amber-400/30 transition-all">
                  <span class="material-symbols-outlined text-[15px]">history</span>
                  <span>Restore Backup</span>
                </button>
              ` : ''}
              <button onclick="window.confirmResetDB()" class="px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-400 border border-rose-500/30 font-mono text-xs font-bold hover:bg-rose-500/30 transition-all">
                Reset DB
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  window.refreshPcSyncGatewayUI = async function () {
    const panel = document.getElementById('pc-sync-gateway-panel');
    if (!panel) return;
    try {
      const token = await _getPcAgentToken();
      const res = await fetch('/api/sync-gateway/status', { headers: token ? { 'X-Tadashi-Local-Token': token } : {} });
      const d = await res.json();
      if (!res.ok || !d.ok) {
        panel.innerHTML = `<span class="text-rose-400">${Utils.escapeHtml(d.error || 'Sync gateway status unavailable')}</span>`;
        return;
      }
      const devicesHtml = (d.devices || []).map(dev => `
        <div class="p-2 rounded-lg bg-surface-container-lowest border border-outline-variant/20 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p class="text-white font-semibold">${Utils.escapeHtml(dev.name)} <span class="text-[10px] text-outline">(${Utils.escapeHtml(dev.platform)} · ${Utils.escapeHtml(dev.deviceId)})</span></p>
            <p class="text-[10px] text-outline">Scopes: ${Utils.escapeHtml((dev.scopes || []).join(', '))} · ${dev.revokedAt ? '<span class="text-rose-400">REVOKED</span>' : '<span class="text-tertiary">ACTIVE</span>'}</p>
          </div>
          ${(!dev.revokedAt && dev.deviceId !== 'dev_pc_primary') ? `<button type="button" onclick="window.revokePairedDeviceUI('${Utils.escapeHtml(dev.deviceId)}')" class="px-2.5 py-1 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[11px]">Revoke</button>` : ''}
        </div>
      `).join('');
      const pendingHtml = (d.pendingChallenges || []).map(ch => `
        <div class="p-2 rounded-lg bg-amber-950/30 border border-amber-500/30 flex flex-wrap items-center justify-between gap-2">
          <span class="text-[11px] text-amber-300">Challenge ${Utils.escapeHtml(ch.id)} (${Utils.escapeHtml(ch.status)})</span>
          ${ch.status === 'pending' ? `<button type="button" onclick="window.approveAndroidPairingUI('${Utils.escapeHtml(ch.id)}')" class="px-2.5 py-1 rounded bg-tertiary text-black font-bold text-[11px]">Approve Device</button>` : '<span class="text-[10px] text-tertiary">Approved — Ready for Confirm</span>'}
        </div>
      `).join('');
      const conflictsHtml = (d.conflicts || []).map(c => `
        <div class="p-2.5 rounded-lg bg-rose-950/25 border border-rose-500/40 space-y-1.5">
          <p class="text-[11px] text-rose-300 font-bold">Conflict: ${Utils.escapeHtml(c.domain)}/${Utils.escapeHtml(c.entityId)} (PC v${c.serverVersion} vs Phone base v${c.clientBaseVersion})</p>
          <div class="flex flex-wrap gap-1.5">
            <button type="button" onclick="window.resolvePcConflictUI('${Utils.escapeHtml(c.conflictId)}','keep_pc')" class="px-2 py-1 rounded bg-surface-container text-white text-[10px]">Keep PC</button>
            <button type="button" onclick="window.resolvePcConflictUI('${Utils.escapeHtml(c.conflictId)}','keep_phone')" class="px-2 py-1 rounded bg-primary-container text-black font-bold text-[10px]">Keep Phone</button>
            <button type="button" onclick="window.resolvePcConflictUI('${Utils.escapeHtml(c.conflictId)}','merge')" class="px-2 py-1 rounded bg-tertiary text-black font-bold text-[10px]">Merge</button>
          </div>
        </div>
      `).join('');

      panel.innerHTML = `
        <div class="space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p class="text-white">Gateway: <strong class="${d.running ? 'text-tertiary' : 'text-amber-300'}">${d.running ? Utils.escapeHtml(d.baseUrl) : 'STOPPED'}</strong></p>
              <p class="text-[10px] text-outline">Fingerprint: ${Utils.escapeHtml(d.serverFingerprint)} · MasterSeq: ${d.serverSeq}</p>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              <input id="gw-sync-bind-host" type="text" value="${Utils.escapeHtml(d.host || '127.0.0.1')}" placeholder="127.0.0.1 or LAN/Tailscale IP" class="w-40 bg-surface-container-lowest border border-outline-variant/30 rounded px-2 py-1 text-[11px] text-white" />
              <button type="button" onclick="window.togglePcSyncGatewayUI(${!d.running})" class="px-3 py-1 rounded ${d.running ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40' : 'bg-tertiary text-black font-bold'} text-[11px]">${d.running ? 'Stop Gateway' : 'Start Gateway'}</button>
            </div>
          </div>
          <div id="pc-qr-pairing-box"></div>
          ${pendingHtml ? `<div class="space-y-1.5"><p class="text-[11px] text-white font-semibold">Pending Pairing Challenges</p>${pendingHtml}</div>` : ''}
          <div class="space-y-1.5"><p class="text-[11px] text-white font-semibold">Paired Devices</p>${devicesHtml || '<p class="text-[11px] text-outline">No paired mobile devices yet.</p>'}</div>
          ${conflictsHtml ? `<div class="space-y-1.5"><p class="text-[11px] text-white font-semibold">Open Sync Conflicts</p>${conflictsHtml}</div>` : ''}
        </div>
      `;
    } catch (err) {
      panel.innerHTML = `<span class="text-rose-400">${Utils.escapeHtml(err.message)}</span>`;
    }
  };

  window.togglePcSyncGatewayUI = async function (enable) {
    const token = await _getPcAgentToken();
    const hostInput = document.getElementById('gw-sync-bind-host');
    const host = hostInput ? hostInput.value.trim() : '127.0.0.1';
    const res = await fetch('/api/sync-gateway/toggle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { 'X-Tadashi-Local-Token': token } : {}) },
      body: JSON.stringify({ enabled: Boolean(enable), host })
    });
    const d = await res.json();
    if (window.showToast) window.showToast(d.ok ? (d.running ? `Sync Gateway live on ${d.baseUrl}` : 'Sync Gateway stopped') : d.error);
    await window.refreshPcSyncGatewayUI();
  };

  window.startAndroidPairingUI = async function () {
    const token = await _getPcAgentToken();
    const res = await fetch('/api/sync-gateway/pair/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { 'X-Tadashi-Local-Token': token } : {}) },
      body: JSON.stringify({ deviceName: 'Android Companion', platform: 'android', requestedScopes: ['sync.read', 'sync.write', 'agent.jobs.read'] })
    });
    const d = await res.json();
    await window.refreshPcSyncGatewayUI();
    const box = document.getElementById('pc-qr-pairing-box');
    if (box && d.ok) {
      box.innerHTML = `
        <div class="p-3 rounded-lg bg-cyan-950/30 border border-cyan-500/40 space-y-2">
          <p class="text-cyan-300 font-bold text-[11px]">QR Pairing Challenge Ready (expires in ${d.expiresInSec}s)</p>
          <p class="text-[10px] text-slate-300 break-all select-all">${Utils.escapeHtml(d.qrPayload)}</p>
          <div class="flex flex-wrap gap-2">
            <button type="button" onclick="window.approveAndroidPairingUI('${Utils.escapeHtml(d.challengeId)}')" class="px-3 py-1 rounded bg-tertiary text-black font-bold text-[11px]">Approve Pairing on PC</button>
          </div>
        </div>
      `;
    }
  };

  window.approveAndroidPairingUI = async function (challengeId) {
    const token = await _getPcAgentToken();
    const res = await fetch('/api/sync-gateway/pair/approve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { 'X-Tadashi-Local-Token': token } : {}) },
      body: JSON.stringify({ challengeId })
    });
    const d = await res.json();
    if (window.showToast) window.showToast(d.ok ? 'Pairing approved! Confirm from Android now.' : d.error);
    await window.refreshPcSyncGatewayUI();
  };

  window.revokePairedDeviceUI = async function (deviceId) {
    const token = await _getPcAgentToken();
    await fetch(`/api/sync-gateway/devices/${encodeURIComponent(deviceId)}/revoke`, {
      method: 'POST',
      headers: token ? { 'X-Tadashi-Local-Token': token } : {}
    });
    if (window.showToast) window.showToast(`Device ${deviceId} revoked immediately.`);
    await window.refreshPcSyncGatewayUI();
  };

  window.resolvePcConflictUI = async function (conflictId, choice) {
    const token = await _getPcAgentToken();
    await fetch(`/api/sync-gateway/conflicts/${encodeURIComponent(conflictId)}/resolve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { 'X-Tadashi-Local-Token': token } : {}) },
      body: JSON.stringify({ choice })
    });
    if (window.showToast) window.showToast(`Conflict resolved (${choice}).`);
    await window.refreshPcSyncGatewayUI();
  };

  // Gateway UI Handlers on window
  window.selectGatewayPreset = function (presetId) {
    const presets = {
      omniroute: { endpoint: 'http://127.0.0.1:8080/v1', model: 'auto' },
      freellmapi: { endpoint: 'http://127.0.0.1:3001/v1', model: 'auto' },
      ollama_v1: { endpoint: 'http://127.0.0.1:11434/v1', model: 'llama3.2:latest' },
      custom: { endpoint: 'http://127.0.0.1:8080/v1', model: 'default' }
    };
    const p = presets[presetId] || presets.custom;
    const epInput = document.getElementById('gw-endpoint-input');
    const modelInput = document.getElementById('gw-model-input');
    if (epInput) epInput.value = p.endpoint;
    if (modelInput) modelInput.value = p.model;
    if (window.GatewayProvider) window.GatewayProvider.setPreset(presetId);
    if (window.showToast) window.showToast('Selected preset: ' + presetId);
  };

  window.saveGatewaySettings = function () {
    const epInput = document.getElementById('gw-endpoint-input');
    const modelInput = document.getElementById('gw-model-input');
    const keyInput = document.getElementById('gw-key-input');
    const enabledCheckbox = document.getElementById('gw-enabled-toggle');

    if (window.GatewayProvider) {
      if (epInput && epInput.value) window.GatewayProvider.setEndpoint(epInput.value.trim());
      if (modelInput && modelInput.value) window.GatewayProvider.setModel(modelInput.value.trim());
      if (keyInput) window.GatewayProvider.setKey(keyInput.value.trim());
      if (enabledCheckbox) window.GatewayProvider.setEnabled(enabledCheckbox.checked);
    }
    if (window.showToast) window.showToast('AI Gateway preferences saved!');
    if (typeof openDomainPage === 'function') openDomainPage('settings', false);
  };

  window.testGatewayHealthUI = async function () {
    const badge = document.getElementById('gw-health-badge');
    if (badge) {
      badge.className = 'text-xs font-mono px-3 py-1 rounded-full bg-surface-container border border-outline-variant/30 text-amber-400 flex items-center gap-1.5';
      badge.innerHTML = '<span class="w-2 h-2 rounded-full bg-amber-400 animate-ping"></span> Probing gateway endpoint...';
    }

    if (!window.GatewayProvider) return;
    const epInput = document.getElementById('gw-endpoint-input');
    if (epInput && epInput.value.trim()) window.GatewayProvider.setEndpoint(epInput.value.trim());

    const res = await window.GatewayProvider.checkHealth(2500);
    if (badge) {
      if (res.ok) {
        badge.className = 'text-xs font-mono px-3 py-1 rounded-full bg-tertiary/15 border border-tertiary/40 text-tertiary flex items-center gap-1.5';
        badge.innerHTML = `<span class="w-2 h-2 rounded-full bg-tertiary"></span> Online: ${res.modelsCount || 0} models ready`;
        if (window.showToast) window.showToast('Gateway connection successful! ' + (res.modelsCount || 0) + ' models detected.');
      } else {
        badge.className = 'text-xs font-mono px-3 py-1 rounded-full bg-rose-500/15 border border-rose-500/40 text-rose-400 flex items-center gap-1.5';
        badge.innerHTML = `<span class="w-2 h-2 rounded-full bg-rose-500"></span> ${res.error || 'Offline'}`;
        if (window.showToast) window.showToast('Gateway connection failed: ' + (res.error || 'Offline'));
      }
    }
  };

  function renderGenericDomain(id, domain, s) {
    return `
      <div class="glass-surface p-6 rounded-xl border border-outline-variant/20 space-y-3">
        <h4 class="text-base font-bold text-white">${domain.name}</h4>
        <p class="text-xs text-outline font-mono">Interactive management for ${domain.name}. Real-time telemetry synchronized with persistent LocalStorage DB.</p>
      </div>
    `;
  }

  // Expose to window
  window._realOpenDomainPage = openDomainPage;
  window.openDomainPage = openDomainPage;
  window.renderDomainPage = renderDomainPage;
  window.returnToDomainsHub = returnToDomainsHub;

  // If a domain open request was queued before this file finished loading, execute immediately
  if (typeof window !== 'undefined' && window._pendingDomainOpen) {
    const pending = window._pendingDomainOpen;
    window._pendingDomainOpen = null;
    try { openDomainPage(pending.id, pending.pushHistory); } catch (e) { }
  }

  // Listen to DB changes and re-render if current domain page is visible
  document.addEventListener('DOMContentLoaded', () => {
    if (window.DB && typeof window.DB.onChange === 'function') {
      window.DB.onChange((change) => {
        if (currentDomainId === 'connect' && _connectMicActive) return;
        const page = document.getElementById('view-domain-page');
        const mobPage = document.getElementById('mobile-domain-view');
        const desktopVisible = page && !page.classList.contains('hidden') && !page.classList.contains('panel-hidden');
        const mobileVisible = mobPage && !mobPage.classList.contains('hidden');
        if ((desktopVisible || mobileVisible) && currentDomainId) {
          renderDomainPage(currentDomainId);
        }
      });
    }

    // Check URL hash on page load (never hijack top-level #workspace / #view-* tabs)
    const hash = window.location.hash ? window.location.hash.replace('#', '') : '';
    if (hash && hash !== 'workspace' && !hash.startsWith('view-') && (window.DOMAINS || []).some(d => d.id === hash || ALIAS_MAP[hash])) {
      openDomainPage(hash);
    }
  });

  // Export LifeOS data as downloadable JSON
  window.exportData = function () {
    if (!window.DB) return;
    const dataStr = JSON.stringify(window.DB.getAll(), null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `tadashi-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    if (typeof window.showToast === 'function') window.showToast('LifeOS data exported successfully! 💾');
  };


  // ============================================================
  // SHARED INLINE API KEY BAR + DOMAIN 24: CONNECT (PHONE <-> PC)
  // ============================================================
  function renderInlineApiKeyBar(prefix) {
    const activeProv = (window.AI && typeof window.AI.getActiveProvider === 'function') ? window.AI.getActiveProvider() : 'gemini';
    const hasKey = (window.AI && typeof window.AI.hasKey === 'function') ? window.AI.hasKey() : false;
    const masked = (window.AI && window.AI.getKey && window.AI.getKey(activeProv))
      ? `${window.AI.getKey(activeProv).slice(0, 6)}...${window.AI.getKey(activeProv).slice(-4)}`
      : '';
    return `
      <div class="pt-3 border-t border-outline-variant/15 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
          <span class="text-outline">Direct Key Entry (${Utils.escapeHtml(activeProv)}):
            <strong class="${hasKey ? 'text-tertiary' : 'text-amber-300'}">${hasKey ? (masked || 'Configured') : 'No API key saved'}</strong>
          </span>
          <span class="text-[10px] text-outline">Supports Gemini (AIza.../AQ.), OpenAI (sk-...), Claude (sk-ant-...), OpenRouter</span>
        </div>
        <div class="flex flex-col sm:flex-row gap-2">
          <input type="text" id="${prefix}-inline-api-key"
            autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"
            placeholder="Paste API key directly here and tap Save Key..."
            class="flex-1 bg-surface-container/70 border border-outline-variant/30 focus:border-primary-container rounded-lg px-3 py-2 text-xs font-mono text-white placeholder:text-outline/50 outline-none" />
          <div class="flex items-center gap-2 shrink-0">
            <button type="button" onclick="window.testInlineApiKeyUI('${prefix}')" class="px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/30 text-white font-mono text-xs font-semibold">Verify</button>
            <button type="button" onclick="window.saveInlineApiKeyUI('${prefix}')" class="px-3.5 py-2 rounded-lg bg-primary-container text-black font-mono text-xs font-bold hover:bg-surface-tint transition-all">Save Key</button>
          </div>
        </div>
        <div id="${prefix}-inline-key-msg" class="text-[11px] font-mono hidden"></div>
      </div>
    `;
  }

  window.saveInlineApiKeyUI = async function (prefix) {
    const inp = document.getElementById(`${prefix}-inline-api-key`);
    const msg = document.getElementById(`${prefix}-inline-key-msg`);
    const key = (inp ? inp.value : '').trim();
    if (!key) {
      if (msg) {
        msg.className = 'text-[11px] font-mono text-amber-300';
        msg.textContent = 'Paste an API key first.';
      }
      return;
    }
    if (!window.AI) return;
    const detected = window.AI.detectProvider(key);
    const provider = (detected && window.AI.PROVIDERS[detected]) ? detected : window.AI.getActiveProvider();
    if (typeof window.AI.setKeyAsync === 'function') {
      await window.AI.setKeyAsync(key, provider);
    } else {
      window.AI.setKey(key, provider);
    }
    window.AI.setActiveProvider(provider);
    if (inp) inp.value = '';
    const provName = (window.AI.PROVIDERS[provider] && window.AI.PROVIDERS[provider].name) || provider;
    if (msg) {
      msg.className = 'text-[11px] font-mono text-tertiary';
      msg.textContent = `✓ Saved & activated ${provName} key!`;
    }
    if (window.showToast) window.showToast(`✓ ${provName} API key saved!`);
    if (typeof window.updateProviderTabsHUD === 'function') window.updateProviderTabsHUD();
  };

  window.testInlineApiKeyUI = async function (prefix) {
    const inp = document.getElementById(`${prefix}-inline-api-key`);
    const msg = document.getElementById(`${prefix}-inline-key-msg`);
    const typed = (inp ? inp.value : '').trim();
    const key = typed || (window.AI ? window.AI.getKey() : '');
    if (!key || !window.AI) {
      if (msg) {
        msg.className = 'text-[11px] font-mono text-amber-300';
        msg.textContent = 'Paste a key to verify.';
      }
      return;
    }
    const detected = window.AI.detectProvider(key);
    const provider = (detected && window.AI.PROVIDERS[detected]) ? detected : window.AI.getActiveProvider();
    if (msg) {
      msg.className = 'text-[11px] font-mono text-outline';
      msg.textContent = `Testing ${provider} key against live API...`;
    }
    try {
      const res = await window.AI.testKey(key, provider);
      if (msg) {
        msg.className = 'text-[11px] font-mono text-tertiary';
        msg.textContent = `✓ ${res.message || 'Key verified!'}`;
      }
    } catch (err) {
      if (msg) {
        msg.className = 'text-[11px] font-mono text-rose-400';
        msg.textContent = `✗ ${err.message}`;
      }
    }
  };

  let _connectFeedAbort = null;
  let _connectFeedSeq = 0;
  let _connectFeedEntries = [];
  let _connectMicActive = false;
  let _connectRecognition = null;
  let _connectLastInterimAt = 0;
  let _connectPingInterval = null;

  window.stopConnectDomainLoops = function () {
    if (_connectFeedAbort) {
      try { _connectFeedAbort.abort(); } catch (e) { }
      _connectFeedAbort = null;
    }
    if (_connectPingInterval) {
      clearInterval(_connectPingInterval);
      _connectPingInterval = null;
    }
  };

  function _isAndroidClient() {
    return Boolean(window.TadashiAndroidBridge && typeof window.TadashiAndroidBridge.isAndroidApp === 'function' && window.TadashiAndroidBridge.isAndroidApp());
  }

  function _renderConnectTranscriptList(entries, interim) {
    const interimEl = document.getElementById('connect-live-interim');
    const feedEl = document.getElementById('connect-live-feed');
    if (interimEl) {
      if (interim && interim.text) {
        interimEl.classList.remove('hidden');
        interimEl.innerHTML = `
          <div class="flex items-center gap-2 text-[11px] font-mono text-primary-container mb-1">
            <span class="w-2 h-2 rounded-full bg-primary-container animate-ping"></span>
            <span>SPEAKING ON ${Utils.escapeHtml(interim.deviceName || 'PHONE')}:</span>
          </div>
          <p class="text-base sm:text-lg font-medium text-white">${Utils.escapeHtml(interim.text)}</p>
        `;
      } else {
        interimEl.classList.add('hidden');
        interimEl.innerHTML = '';
      }
    }
    if (!feedEl) return;
    if (!entries || entries.length === 0) {
      feedEl.innerHTML = '<div class="p-4 rounded-xl bg-surface-container/40 border border-outline-variant/20 text-xs font-mono text-outline text-center">No spoken phone transcripts yet. Tap <strong class="text-white">Start Phone Mic</strong> on your Android phone and speak — your words appear live here on your laptop.</div>';
      return;
    }
    const items = entries.slice().reverse();
    feedEl.innerHTML = items.map((item, idx) => {
      const realIdx = entries.length - 1 - idx;
      const t = item.createdAt ? new Date(item.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '';
      return `
        <div class="p-3.5 rounded-xl bg-surface-container-lowest/90 border border-primary-container/25 space-y-2">
          <div class="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-outline">
            <span class="text-primary-container font-semibold">${Utils.escapeHtml(item.deviceName || 'Android Phone')} · ${Utils.escapeHtml(item.lang || 'en-IN')}</span>
            <span>${Utils.escapeHtml(t)}</span>
          </div>
          <p class="text-sm sm:text-base text-white leading-relaxed">${Utils.escapeHtml(item.text)}</p>
          <div class="flex flex-wrap gap-1.5 pt-1 text-[11px] font-mono">
            <button type="button" onclick="window.createTaskFromConnectEntry(${realIdx})" class="px-2.5 py-1 rounded-lg bg-tertiary/15 border border-tertiary/30 text-tertiary font-semibold">+ Add Task</button>
            <button type="button" onclick="window.askTadashiFromConnectEntry(${realIdx})" class="px-2.5 py-1 rounded-lg bg-primary-container/15 border border-primary-container/30 text-primary-container font-semibold">Ask TADASHI AI</button>
            <button type="button" onclick="window.copyConnectEntry(${realIdx})" class="px-2.5 py-1 rounded-lg bg-surface-container border border-outline-variant/30 text-outline hover:text-white">Copy</button>
          </div>
        </div>
      `;
    }).join('');
  }

  window.copyConnectEntry = async function (idx) {
    const entry = _connectFeedEntries[idx];
    if (!entry) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(entry.text);
      }
      if (window.showToast) window.showToast('Copied spoken text to clipboard!');
    } catch (e) { }
  };

  window.createTaskFromConnectEntry = function (idx) {
    const entry = _connectFeedEntries[idx];
    if (!entry || !window.DB || !window.DB.tasks) return;
    window.DB.tasks.add({ title: entry.text, priority: 'high', status: 'todo' });
    if (window.SyncEngine && typeof window.SyncEngine.recordLocalMutation === 'function') {
      window.SyncEngine.recordLocalMutation({
        entityId: String(Date.now()),
        domain: 'tasks',
        operation: 'upsert',
        content: { title: entry.text, priority: 'high', status: 'todo' }
      }).catch(() => {});
    }
    if (window.showToast) window.showToast('Created task from phone voice transcript!');
  };

  window.askTadashiFromConnectEntry = function (idx) {
    const entry = _connectFeedEntries[idx];
    if (!entry) return;
    if (typeof window.openDomainPage === 'function') window.openDomainPage('tadashi');
    setTimeout(() => {
      const inp = document.getElementById('domain-ai-prompt-tadashi') || document.getElementById('copilot-input');
      if (inp) {
        inp.value = entry.text;
        inp.focus();
      }
    }, 120);
  };

  window.refreshConnectPcFeedOnce = async function () {
    const box = document.getElementById('connect-pc-gateway-status');
    const peersEl = document.getElementById('connect-peers-summary');
    const token = await _getPcAgentToken();
    const res = await fetch(`/api/connect/feed?sinceSeq=0&waitMs=0`, {
      headers: token ? { 'X-Tadashi-Local-Token': token } : {}
    });
    const d = await res.json();
    if (!res.ok || !d.ok) return d;

    const feed = d.feed || {};
    _connectFeedSeq = feed.seq || 0;
    _connectFeedEntries = Array.isArray(feed.entries) ? feed.entries : [];
    _renderConnectTranscriptList(_connectFeedEntries, feed.interim || null);

    if (box) {
      const lans = (d.lanAddresses || []).map(l => `<span class="px-2 py-0.5 rounded bg-surface-container border border-cyan-500/30 text-cyan-300 select-all">${Utils.escapeHtml(l.url)}</span>`).join(' ');
      const apkLinks = (d.lanAddresses || []).map(l => `<span class="px-2 py-0.5 rounded bg-tertiary/15 border border-tertiary/30 text-tertiary select-all">${Utils.escapeHtml(l.url)}/apk</span>`).join(' ');
      box.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p class="text-xs font-mono text-white">Gateway: <strong class="${d.running ? 'text-tertiary' : 'text-amber-300'}">${d.running ? Utils.escapeHtml(d.baseUrl) : 'STOPPED (click Start LAN Bridge)'}</strong> · ServerSeq: ${d.serverSeq || 0}</p>
            <div class="flex flex-wrap items-center gap-1.5 mt-1 text-[10px] font-mono text-outline">
              <span>Phone URLs:</span>
              ${lans || '<span class="text-outline">127.0.0.1:3443</span>'}
            </div>
            ${d.running ? `
              <div class="flex flex-wrap items-center gap-1.5 mt-1 text-[10px] font-mono text-outline">
                <span>Direct Phone APK Download (open in phone browser):</span>
                ${apkLinks || '<span class="text-tertiary">http://127.0.0.1:3443/apk</span>'}
              </div>
            ` : ''}
          </div>
          <div class="flex flex-wrap gap-2 text-xs font-mono">
            <button type="button" onclick="window.startConnectLanGatewayUI(${!d.running})" class="px-3 py-1.5 rounded-lg ${d.running ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40' : 'bg-tertiary text-black font-bold'}">${d.running ? 'Stop Bridge' : 'Start LAN Bridge (0.0.0.0:3443)'}</button>
            <button type="button" onclick="window.startConnectQrPairingUI()" class="px-3 py-1.5 rounded-lg bg-primary-container text-black font-bold">Generate Phone Pair URI</button>
          </div>
        </div>
        <div id="connect-qr-challenge-box" class="mt-2"></div>
      `;
    }

    if (peersEl) {
      const peers = Array.isArray(feed.peers) ? feed.peers : [];
      const devs = Array.isArray(d.devices) ? d.devices : [];
      peersEl.innerHTML = devs.length === 0
        ? '<p class="text-xs font-mono text-outline">No paired devices yet.</p>'
        : devs.map(dev => {
            const p = peers.find(x => x.deviceId === dev.deviceId);
            return `
              <div class="p-2.5 rounded-lg bg-surface-container/60 border border-outline-variant/20 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <div>
                  <span class="text-white font-semibold">${Utils.escapeHtml(dev.name)}</span>
                  <span class="text-[10px] text-outline">(${Utils.escapeHtml(dev.platform)})</span>
                  ${p ? `<span class="ml-2 text-[10px] text-tertiary">Last ping: ${Utils.escapeHtml(new Date(p.lastSeenAt).toLocaleTimeString())} · Replica: ${p.replicaCount || 0}</span>` : ''}
                  ${p && p.micActive ? '<span class="ml-2 px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px] animate-pulse">MIC LIVE</span>' : ''}
                </div>
                <span class="text-[10px] ${dev.revokedAt ? 'text-rose-400' : 'text-tertiary'}">${dev.revokedAt ? 'REVOKED' : 'ACTIVE'}</span>
              </div>
            `;
          }).join('');
    }
    return d;
  };

  window.startConnectLanGatewayUI = async function (enable) {
    const token = await _getPcAgentToken();
    const res = await fetch('/api/sync-gateway/toggle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { 'X-Tadashi-Local-Token': token } : {}) },
      body: JSON.stringify({ enabled: Boolean(enable), host: '0.0.0.0', port: 3443 })
    });
    const d = await res.json();
    if (window.showToast) window.showToast(d.ok ? (enable ? 'LAN Connect Bridge started on port 3443!' : 'LAN Bridge stopped.') : d.error);
    await window.refreshConnectPcFeedOnce();
  };

  window.startConnectQrPairingUI = async function () {
    const token = await _getPcAgentToken();
    const res = await fetch('/api/sync-gateway/pair/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { 'X-Tadashi-Local-Token': token } : {}) },
      body: JSON.stringify({ deviceName: 'Android Phone', platform: 'android' })
    });
    const d = await res.json();
    const box = document.getElementById('connect-qr-challenge-box');
    if (box && d.ok) {
      box.innerHTML = `
        <div class="p-3 rounded-xl bg-cyan-950/35 border border-cyan-500/40 space-y-2 text-xs font-mono">
          <p class="text-cyan-300 font-bold">1) Paste this Pairing URI into Android Connect (valid ${d.expiresInSec}s):</p>
          <p class="text-[11px] text-white break-all select-all bg-black/40 p-2 rounded-lg">${Utils.escapeHtml(d.qrPayload)}</p>
          <p class="text-cyan-300 font-bold">2) Tap Approve on Laptop, then tap Pair on Phone:</p>
          <button type="button" onclick="window.approveAndroidPairingUI('${Utils.escapeHtml(d.challengeId)}').then(()=>window.refreshConnectPcFeedOnce())" class="px-3 py-1.5 rounded-lg bg-tertiary text-black font-bold">Approve Device Now</button>
        </div>
      `;
    }
  };

  window.requestDataFromPhoneUI = async function () {
    const msg = document.getElementById('connect-data-status');
    try {
      const token = await _getPcAgentToken();
      await fetch('/api/connect/request-phone-sync', {
        method: 'POST',
        headers: token ? { 'X-Tadashi-Local-Token': token } : {}
      });
      if (window.PCVault && typeof window.PCVault.loadFromPC === 'function') {
        await window.PCVault.loadFromPC();
      }
      await window.refreshConnectPcFeedOnce();
      if (msg) msg.textContent = '✓ Pull request queued for phone & Laptop Master DB refreshed!';
      if (window.showToast) window.showToast('Pulling latest data from connected phone...');
    } catch (e) {
      if (msg) msg.textContent = '✗ ' + e.message;
    }
  };

  window.clearConnectVoiceFeedUI = async function () {
    const token = await _getPcAgentToken();
    await fetch('/api/connect/clear', {
      method: 'POST',
      headers: token ? { 'X-Tadashi-Local-Token': token } : {}
    });
    await window.refreshConnectPcFeedOnce();
  };

  window.sendPhoneDataToLaptopUI = async function () {
    const msg = document.getElementById('connect-data-status');
    if (!window.SyncEngine || typeof window.SyncEngine.sendPhoneSnapshotToPc !== 'function') {
      if (msg) msg.textContent = 'SyncEngine not available.';
      return;
    }
    if (msg) msg.textContent = 'Pushing phone data to laptop...';
    const res = await window.SyncEngine.sendPhoneSnapshotToPc();
    if (msg) {
      msg.textContent = res.ok
        ? `✓ Sent ${res.stagedCount} items (${res.replicaCount} total in encrypted replica) to Laptop!`
        : `✗ ${res.error || 'Sync failed — check pairing'}`;
    }
    if (window.showToast) window.showToast(res.ok ? 'Phone data sent to Laptop!' : (res.error || 'Sync failed'));
  };

  window.sendManualConnectTranscriptUI = async function () {
    const inp = document.getElementById('connect-manual-voice-input');
    const modeSel = document.getElementById('connect-mic-mode');
    const langSel = document.getElementById('connect-mic-lang');
    const statusEl = document.getElementById('connect-mic-status');
    const text = (inp ? inp.value : '').trim();
    if (!text) return;
    if (!window.SyncEngine || typeof window.SyncEngine.sendVoiceTranscript !== 'function') {
      if (statusEl) statusEl.textContent = 'Pair with Laptop first to stream voice.';
      return;
    }
    const mode = modeSel ? modeSel.value : 'display_only';
    const lang = langSel ? langSel.value : 'en-IN';
    const res = await window.SyncEngine.sendVoiceTranscript({ text, isFinal: true, lang, mode });
    if (res.ok) {
      if (inp) inp.value = '';
      if (statusEl) statusEl.textContent = '✓ Displayed on Laptop screen!';
    } else {
      if (statusEl) statusEl.textContent = `✗ ${res.error || 'Failed to stream to Laptop'}`;
    }
  };

  window.toggleConnectPhoneMic = function () {
    const btn = document.getElementById('connect-mic-toggle-btn');
    const statusEl = document.getElementById('connect-mic-status');
    const SR = (typeof window !== 'undefined') && (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (_connectMicActive) {
      _connectMicActive = false;
      if (_connectRecognition) {
        try { _connectRecognition.stop(); } catch (e) { }
        _connectRecognition = null;
      }
      if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-[18px]">mic</span><span>Start Phone Mic → Laptop</span>';
      if (statusEl) statusEl.textContent = 'Phone mic stopped.';
      if (window.SyncEngine && window.SyncEngine.pingConnectGateway) {
        window.SyncEngine.pingConnectGateway({ micActive: false }).catch(() => {});
      }
      return;
    }

    if (!SR) {
      if (statusEl) statusEl.textContent = 'Web Speech API unavailable here — use your keyboard Mic key inside the quick speech box below & tap Send.';
      return;
    }

    const langSel = document.getElementById('connect-mic-lang');
    const modeSel = document.getElementById('connect-mic-mode');
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = langSel ? langSel.value : 'en-IN';
    _connectRecognition = rec;
    _connectMicActive = true;

    if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-[18px] animate-pulse">graphic_eq</span><span>Stop Live Phone Mic</span>';
    if (statusEl) statusEl.textContent = 'Listening on phone mic — streaming to laptop...';

    rec.onresult = (event) => {
      if (!window.SyncEngine || typeof window.SyncEngine.sendVoiceTranscript !== 'function') return;
      let interimText = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = (result[0] && result[0].transcript) ? result[0].transcript.trim() : '';
        if (!transcript) continue;
        const mode = modeSel ? modeSel.value : 'display_only';
        if (result.isFinal) {
          window.SyncEngine.sendVoiceTranscript({
            text: transcript,
            isFinal: true,
            confidence: result[0] ? result[0].confidence : null,
            lang: rec.lang,
            mode,
            micActive: true
          }).catch(() => {});
          if (statusEl) statusEl.textContent = `Sent: "${transcript}"`;
        } else {
          interimText += (interimText ? ' ' : '') + transcript;
        }
      }
      const now = Date.now();
      if (interimText && now - _connectLastInterimAt >= 250) {
        _connectLastInterimAt = now;
        window.SyncEngine.sendVoiceTranscript({
          text: interimText,
          isFinal: false,
          lang: rec.lang,
          mode: modeSel ? modeSel.value : 'display_only',
          micActive: true
        }).catch(() => {});
      }
    };

    rec.onerror = (ev) => {
      if (statusEl) statusEl.textContent = `Mic warning (${ev.error || 'error'}) — you can also dictate into the box below.`;
      _connectMicActive = false;
      if (btn) btn.innerHTML = '<span class="material-symbols-outlined text-[18px]">mic</span><span>Start Phone Mic → Laptop</span>';
    };

    rec.onend = () => {
      if (_connectMicActive) {
        try { rec.start(); } catch (e) { _connectMicActive = false; }
      }
    };

    try {
      rec.start();
    } catch (err) {
      _connectMicActive = false;
      if (statusEl) statusEl.textContent = `Could not start mic: ${err.message}`;
    }
  };

  window.initConnectDomainUI = function () {
    window.stopConnectDomainLoops();
    if (_isAndroidClient()) {
      if (window.SyncEngine && window.SyncEngine.pingConnectGateway) {
        window.SyncEngine.pingConnectGateway({ micActive: _connectMicActive }).catch(() => {});
        _connectPingInterval = setInterval(() => {
          if (currentDomainId !== 'connect') return window.stopConnectDomainLoops();
          window.SyncEngine.pingConnectGateway({ micActive: _connectMicActive }).catch(() => {});
        }, 4000);
      }
      return;
    }

    (async () => {
      try {
        await window.refreshConnectPcFeedOnce();
      } catch (e) { }
      while (currentDomainId === 'connect') {
        _connectFeedAbort = (typeof AbortController !== 'undefined') ? new AbortController() : null;
        try {
          const token = await _getPcAgentToken();
          const res = await fetch(`/api/connect/feed?sinceSeq=${_connectFeedSeq}&waitMs=12000`, {
            headers: token ? { 'X-Tadashi-Local-Token': token } : {},
            signal: _connectFeedAbort ? _connectFeedAbort.signal : undefined
          });
          if (!res.ok) break;
          const d = await res.json();
          if (d && d.ok && d.feed) {
            _connectFeedSeq = d.feed.seq || _connectFeedSeq;
            _connectFeedEntries = Array.isArray(d.feed.entries) ? d.feed.entries : _connectFeedEntries;
            _renderConnectTranscriptList(_connectFeedEntries, d.feed.interim || null);
          }
        } catch (err) {
          if (err && err.name === 'AbortError') break;
          await new Promise(r => setTimeout(r, 1500));
        }
      }
    })();
  };

  function renderConnectDomain(s) {
    const isAndroid = _isAndroidClient();
    const pairedToken = (window.SyncEngine && window.SyncEngine.getSessionToken) ? window.SyncEngine.getSessionToken() : '';
    const savedEndpoint = (window.TadashiAndroidBridge && window.TadashiAndroidBridge.getPcEndpoint)
      ? window.TadashiAndroidBridge.getPcEndpoint()
      : '';

    return `
      <div class="space-y-6 max-w-6xl mx-auto pb-12" id="connect-domain-container">

        <!-- 1. Phone <-> Laptop Link Header & Quick Pairing -->
        <div class="p-5 rounded-2xl glass-surface border border-cyan-500/30 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 class="text-base font-bold text-white flex items-center gap-2">
                <span class="material-symbols-outlined text-primary-container">phonelink</span>
                Phone ↔ Laptop Direct Neural Link
              </h3>
              <p class="text-xs font-mono text-outline">Establish a trusted LAN or Tailscale bridge for live phone microphone streaming and phone data sync.</p>
            </div>
            <span class="text-xs font-mono px-3 py-1 rounded-full ${pairedToken || !isAndroid ? 'bg-tertiary/15 text-tertiary border border-tertiary/30' : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'}">
              ${isAndroid ? (pairedToken ? 'Phone Paired' : 'Unpaired') : 'Laptop Host Mode'}
            </span>
          </div>

          ${!isAndroid ? `
            <div id="connect-pc-gateway-status" class="p-3.5 rounded-xl bg-surface-container-lowest/80 border border-outline-variant/20 text-xs font-mono text-outline">
              Loading laptop LAN addresses &amp; gateway status...
            </div>
            <div id="connect-peers-summary" class="space-y-2"></div>
          ` : `
            <div class="space-y-2.5 text-xs font-mono">
              <div class="flex flex-col sm:flex-row gap-2">
                <input type="text" id="android-qr-pair-input"
                  placeholder="Paste QR pairing URI from Laptop (tadashi://pair?...)"
                  class="flex-1 bg-surface-container/70 border border-outline-variant/30 rounded-lg px-3 py-2 text-white placeholder:text-outline/50 outline-none" />
                <button type="button" onclick="window.pairAndroidWithQrUI()" class="px-4 py-2 rounded-lg bg-tertiary text-black font-bold shrink-0">Pair With Laptop</button>
              </div>
              <div class="flex flex-col sm:flex-row gap-2">
                <input type="text" id="android-pc-endpoint-input"
                  value="${Utils.escapeHtml(savedEndpoint)}"
                  placeholder="http://192.168.x.x:3443 or Tailscale URL"
                  class="flex-1 bg-surface-container/70 border border-outline-variant/30 rounded-lg px-3 py-2 text-white placeholder:text-outline/50 outline-none" />
                <button type="button" onclick="if(window.saveAndroidPcEndpointUI)window.saveAndroidPcEndpointUI();" class="px-3.5 py-2 rounded-lg bg-surface-container border border-outline-variant/30 text-white font-semibold shrink-0">Save Laptop URL</button>
              </div>
            </div>
          `}
        </div>

        <!-- 2. Live Phone Mic -> Laptop Display -->
        <div class="p-5 rounded-2xl glass-surface border border-primary-container/30 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 class="text-base font-bold text-white flex items-center gap-2">
                <span class="material-symbols-outlined text-primary-container">mic</span>
                Live Phone Mic → Laptop Display
              </h3>
              <p class="text-xs font-mono text-outline">Speak into your phone microphone — live transcripts stream onto your laptop screen in real time.</p>
            </div>
            ${!isAndroid ? `
              <button type="button" onclick="window.clearConnectVoiceFeedUI()" class="px-3 py-1.5 rounded-lg bg-surface-container border border-outline-variant/30 text-xs font-mono text-outline hover:text-white">Clear Display</button>
            ` : ''}
          </div>

          <div class="flex flex-wrap items-center gap-2 text-xs font-mono">
            <select id="connect-mic-lang" class="px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/30 text-white">
              <option value="en-IN">English (India)</option>
              <option value="hi-IN">Hindi (hi-IN)</option>
              <option value="en-US">English (US)</option>
            </select>
            <select id="connect-mic-mode" class="px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/30 text-white">
              <option value="display_only">Display Live on Laptop</option>
              <option value="send_to_assistant">Display + Flag for TADASHI AI</option>
            </select>
            <button type="button" id="connect-mic-toggle-btn" onclick="window.toggleConnectPhoneMic()" class="px-4 py-2 rounded-xl bg-gradient-to-r from-primary-container to-surface-tint text-black font-bold flex items-center gap-1.5 cyan-glow">
              <span class="material-symbols-outlined text-[18px]">mic</span>
              <span>Start Phone Mic → Laptop</span>
            </button>
          </div>
          <p id="connect-mic-status" class="text-[11px] font-mono text-outline">Ready to stream microphone transcripts from phone to laptop.</p>

          <div class="flex flex-col sm:flex-row gap-2">
            <input type="text" id="connect-manual-voice-input"
              placeholder="Or speak via phone keyboard mic / type text to project onto laptop..."
              onkeydown="if(event.key==='Enter') window.sendManualConnectTranscriptUI()"
              class="flex-1 bg-surface-container-lowest/80 border border-outline-variant/30 focus:border-primary-container rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-outline/50 outline-none" />
            <button type="button" onclick="window.sendManualConnectTranscriptUI()" class="px-4 py-2.5 rounded-xl bg-primary-container/20 border border-primary-container/40 text-primary-container font-mono text-xs font-bold shrink-0">Send to Laptop</button>
          </div>

          <div id="connect-live-interim" class="hidden p-4 rounded-xl bg-cyan-950/35 border border-primary-container/50 shadow-[0_0_18px_rgba(0,212,255,0.18)]"></div>
          <div id="connect-live-feed" class="space-y-2.5 max-h-[380px] overflow-y-auto">
            <div class="p-4 rounded-xl bg-surface-container/40 border border-outline-variant/20 text-xs font-mono text-outline text-center">
              ${isAndroid ? 'Streamed phrases you speak appear on your laptop Connect screen.' : 'Waiting for spoken transcripts from your paired Android phone...'}
            </div>
          </div>
        </div>

        <!-- 3. Take Data From Phone <-> Laptop -->
        <div class="p-5 rounded-2xl glass-surface border border-tertiary/30 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 class="text-base font-bold text-white flex items-center gap-2">
                <span class="material-symbols-outlined text-tertiary">sync</span>
                Take Data From Phone ↔ Laptop Master DB
              </h3>
              <p class="text-xs font-mono text-outline">Transfer tasks, goals, calendar, memories, fitness, nutrition &amp; contacts cleanly with exact-once Contract V1 sync.</p>
            </div>
            <div class="flex flex-wrap gap-2 text-xs font-mono">
              ${isAndroid ? `
                <button type="button" onclick="window.sendPhoneDataToLaptopUI()" class="px-4 py-2 rounded-xl bg-tertiary text-black font-bold">Send Phone Data to Laptop Now</button>
                <button type="button" onclick="if(window.syncAndroidNowUI)window.syncAndroidNowUI();" class="px-3.5 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-white">2-Way Sync</button>
              ` : `
                <button type="button" onclick="window.requestDataFromPhoneUI()" class="px-4 py-2 rounded-xl bg-tertiary text-black font-bold">Take Data From Phone Now</button>
                <button type="button" onclick="window.refreshConnectPcFeedOnce()" class="px-3.5 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-white">Refresh Telemetry</button>
              `}
            </div>
          </div>
          <p id="connect-data-status" class="text-xs font-mono text-outline">All offline phone edits queue safely in encrypted SQLCipher and converge cleanly when linked.</p>
        </div>

        <!-- 4. Direct API Key Fix & Verification -->
        <div class="p-5 rounded-2xl glass-surface border border-primary-container/25 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 class="text-sm font-bold text-white flex items-center gap-2">
                <span class="material-symbols-outlined text-primary-container text-[18px]">vpn_key</span>
                AI API Key Direct Setup (Phone &amp; Laptop)
              </h3>
              <p class="text-[11px] font-mono text-outline">Paste your Gemini / OpenAI / Claude key directly below if the key modal was hard to tap on mobile.</p>
            </div>
            <button type="button" onclick="if(typeof openApiKeyModal==='function')openApiKeyModal();" class="px-3.5 py-1.5 rounded-lg bg-surface-container border border-primary-container/30 text-primary-container font-mono text-xs font-semibold">Full Key Window</button>
          </div>
          ${renderInlineApiKeyBar('connect')}
        </div>

      </div>
    `;
  }

  // ============================================================
  // 23. UPDATE CENTER DOMAIN (Live In-App Patching & Manifest OTA)
  // ============================================================
  let _stagedManifest = null;
  let _stagedFilesMap = {};

  function renderUpdatesDomain(s) {
    const engine = (typeof window !== 'undefined' && window.UpdateEngine) ? window.UpdateEngine : null;
    const currentVer = engine ? engine.getCurrentVersion() : '5.9.0';
    const activePatches = engine ? engine.getActivePatches() : [];
    const hasBackup = engine ? engine.hasPreUpdateBackup() : false;
    const feedUrl = (engine && typeof engine.getUpdateFeedUrl === 'function') ? engine.getUpdateFeedUrl() : '';
    const pwaStatus = (typeof window !== 'undefined' && typeof window.getPwaInstallStatus === 'function')
      ? window.getPwaInstallStatus()
      : { isStandalone: false, canPromptInstall: false, swSupported: false, swActive: false, isFileProtocol: false };
    const history = (window.DB && window.DB.updates && typeof window.DB.updates.getHistory === 'function')
      ? window.DB.updates.getHistory()
      : [];

    return `
      <div class="space-y-6 max-w-6xl mx-auto pb-12" id="updates-domain-container">
        
        <!-- Top Status & Telemetry HUD -->
        <div class="glass-surface rounded-2xl p-6 border border-outline-variant/20 relative overflow-hidden">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div class="flex items-center gap-4">
              <div class="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary-container/30 to-secondary-container/20 border border-primary-container/40 flex items-center justify-center text-primary-container shadow-[0_0_20px_rgba(0,212,255,0.25)]">
                <span class="material-symbols-outlined text-[32px]">system_update</span>
              </div>
              <div>
                <div class="flex items-center gap-2.5 flex-wrap">
                  <h3 class="text-xl font-bold text-white font-mono">TADASHI Update Center</h3>
                  <span class="text-xs px-2.5 py-0.5 rounded-full font-mono font-semibold bg-primary-container/20 text-primary border border-primary-container/35">
                    v${currentVer} Live
                  </span>
                  <span class="text-xs px-2.5 py-0.5 rounded-full font-mono bg-tertiary/15 text-tertiary border border-tertiary/30 flex items-center gap-1">
                    <span class="w-1.5 h-1.5 rounded-full bg-tertiary animate-pulse"></span>Zero-Downtime OTA
                  </span>
                </div>
                <p class="text-xs text-outline font-mono mt-1">
                  Hot-patch code, CSS styles, domain templates, and schema migrations live while the app is running.
                </p>
              </div>
            </div>

            <!-- Fast Metrics -->
            <div class="flex items-center gap-3">
              <div class="px-4 py-2 rounded-xl bg-surface-container-lowest/60 border border-outline-variant/15 text-center">
                <span class="text-[10px] text-outline uppercase font-mono block">Active Patches</span>
                <span class="text-lg font-bold font-mono text-primary-container">${activePatches.length}</span>
              </div>
              <div class="px-4 py-2 rounded-xl bg-surface-container-lowest/60 border border-outline-variant/15 text-center">
                <span class="text-[10px] text-outline uppercase font-mono block">Safety Backup</span>
                <span class="text-xs font-bold font-mono ${hasBackup ? 'text-tertiary' : 'text-outline'} flex items-center justify-center gap-1 mt-1">
                  <span class="material-symbols-outlined text-[14px]">${hasBackup ? 'verified_user' : 'shield'}</span>
                  ${hasBackup ? 'Ready' : 'None'}
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- PC Desktop App & Offline Installation Card -->
        <div class="glass-surface rounded-2xl p-5 border border-primary-container/25 bg-primary-container/5 space-y-3">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div class="space-y-1">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="material-symbols-outlined text-primary-container text-[20px]">desktop_windows</span>
                <h4 class="text-sm font-bold text-white font-mono">Download / Run TADASHI on PC (No Terminal Required)</h4>
                <span class="text-[11px] px-2 py-0.5 rounded-full font-mono ${pwaStatus.isStandalone ? 'bg-tertiary/15 text-tertiary border border-tertiary/30' : 'bg-surface-container text-outline border border-outline-variant/25'}">
                  ${pwaStatus.isStandalone ? 'Installed PC App' : (pwaStatus.isFileProtocol ? 'Local File Mode' : 'Browser Mode')}
                </span>
                <span class="text-[11px] px-2 py-0.5 rounded-full font-mono ${pwaStatus.swActive ? 'bg-tertiary/15 text-tertiary border border-tertiary/30' : 'bg-amber-400/20 text-amber-300 border border-amber-400/40'}">
                  ${pwaStatus.swActive ? 'Offline Cache Ready' : (pwaStatus.isFileProtocol ? 'SW Disabled on file://' : 'Caching App Shell')}
                </span>
              </div>
              <p class="text-xs text-outline font-mono">
                Install TADASHI as a standalone PC desktop app for offline use and one-click Update Center patching.
              </p>
            </div>
            <div class="flex items-center gap-2.5 shrink-0 flex-wrap">
              ${pwaStatus.isStandalone ? `
                <span class="px-4 py-2 rounded-xl bg-tertiary/15 text-tertiary border border-tertiary/30 font-mono text-xs font-bold flex items-center gap-1.5">
                  <span class="material-symbols-outlined text-[16px]">check_circle</span>
                  Running as PC App
                </span>
              ` : `
                <button type="button" onclick="if(typeof window.installTadashiApp==='function') window.installTadashiApp();" class="px-4 py-2.5 rounded-xl bg-primary-container text-surface-container-lowest font-mono text-xs font-bold hover:bg-surface-tint transition-all flex items-center gap-2 cyan-glow active:scale-95">
                  <span class="material-symbols-outlined text-[16px]">download_for_offline</span>
                  ${pwaStatus.canPromptInstall ? 'Install App on PC' : 'Install / Download on PC'}
                </button>
              `}
              <button type="button" onclick="var g=document.getElementById('pc-install-guide'); if(g) g.classList.toggle('hidden');" class="px-3.5 py-2.5 rounded-xl bg-surface-container hover:bg-surface-container-high text-white font-mono text-xs border border-outline-variant/25 transition-all">
                PC Shortcut Guide
              </button>
            </div>
          </div>

          <div id="pc-install-guide" class="hidden pt-3 border-t border-outline-variant/15 text-xs font-mono text-on-surface/90 space-y-2">
            <p class="text-primary-container font-semibold">Two ways to launch TADASHI on Windows without typing localhost commands:</p>
            <ol class="list-decimal pl-5 space-y-1 text-outline">
              <li><span class="text-white font-semibold">Browser Desktop App (PWA):</span> In Chrome/Edge, click the <span class="text-primary-container">Install TADASHI</span> icon in the right side of the address bar (or Menu → Apps → Install this site as an app). Once installed, the offline Service Worker keeps it running and Update Center patches persist across restarts.</li>
              <li><span class="text-white font-semibold">Zero-Terminal Windows Shortcut:</span> Run <code class="text-primary-container">powershell -ExecutionPolicy Bypass -File scripts/install-desktop-shortcut.ps1</code> once to place a <span class="text-white">TADASHI LifeOS</span> icon on your Desktop. Double-clicking it silently starts the local server in the background and opens TADASHI in its own app window.</li>
            </ol>
          </div>
        </div>

        <!-- Navigation Tabs -->
        <div class="flex items-center gap-2 border-b border-outline-variant/15 pb-2 overflow-x-auto no-scrollbar" id="update-center-tabs">
          <button onclick="switchUpdateTab('apply')" id="tab-btn-apply" class="update-tab-btn px-4 py-2 rounded-xl font-mono text-xs font-semibold bg-primary-container/20 text-primary border border-primary-container/30 transition-all flex items-center gap-2">
            <span class="material-symbols-outlined text-[16px]">install_desktop</span>
            Apply Update Package
          </button>
          <button onclick="switchUpdateTab('patches')" id="tab-btn-patches" class="update-tab-btn px-4 py-2 rounded-xl font-mono text-xs font-medium text-outline hover:text-white hover:bg-surface-container transition-all flex items-center gap-2">
            <span class="material-symbols-outlined text-[16px]">memory</span>
            Active Live Patches (${activePatches.length})
          </button>
          <button onclick="switchUpdateTab('history')" id="tab-btn-history" class="update-tab-btn px-4 py-2 rounded-xl font-mono text-xs font-medium text-outline hover:text-white hover:bg-surface-container transition-all flex items-center gap-2">
            <span class="material-symbols-outlined text-[16px]">history</span>
            Rollback & History
          </button>
          <button onclick="switchUpdateTab('create')" id="tab-btn-create" class="update-tab-btn px-4 py-2 rounded-xl font-mono text-xs font-medium text-outline hover:text-white hover:bg-surface-container transition-all flex items-center gap-2">
            <span class="material-symbols-outlined text-[16px]">build</span>
            Manifest Generator
          </button>
        </div>

        <!-- TAB 1: APPLY UPDATE PACKAGE -->
        <div id="update-pane-apply" class="update-pane space-y-6">
          <!-- Remote / Local URL Update Fetcher -->
          <div class="glass-surface rounded-2xl p-5 border border-outline-variant/15 space-y-3">
            <div class="flex items-center justify-between flex-wrap gap-2">
              <h4 class="text-sm font-semibold text-white font-mono flex items-center gap-2">
                <span class="material-symbols-outlined text-primary-container text-[18px]">cloud_sync</span>
                Check &amp; Pull Update from URL
              </h4>
              <span class="text-[11px] text-outline font-mono">Fetches an update-manifest.json package directly into Update Center</span>
            </div>
            <div class="flex flex-col sm:flex-row gap-2.5">
              <input type="url" id="remote-manifest-url" value="${Utils.escapeHtml(feedUrl)}" placeholder="https://your-deployment.vercel.app/update-manifest.json (or ./update-manifest.json)" class="flex-1 rounded-xl bg-surface-container-lowest border border-outline-variant/30 px-3.5 py-2 font-mono text-xs text-white placeholder:text-outline/50 focus:outline-none focus:border-primary-container" />
              <button type="button" onclick="fetchRemoteUpdateManifest()" class="px-4 py-2 rounded-xl bg-primary-container/20 hover:bg-primary-container/30 text-primary border border-primary-container/35 font-mono text-xs font-bold transition-all flex items-center justify-center gap-2 shrink-0 active:scale-95">
                <span class="material-symbols-outlined text-[16px]">sync</span>
                Fetch &amp; Verify
              </button>
            </div>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            <!-- Upload Box -->
            <div class="glass-surface rounded-2xl p-6 border border-outline-variant/15 space-y-4">
              <div class="flex items-center justify-between">
                <h4 class="text-sm font-semibold text-white font-mono flex items-center gap-2">
                  <span class="material-symbols-outlined text-primary-container text-[18px]">upload_file</span>
                  Package Upload
                </h4>
                <span class="text-[11px] text-outline font-mono">update-manifest.json</span>
              </div>
              
              <div class="border-2 border-dashed border-outline-variant/30 hover:border-primary-container/60 rounded-xl p-6 text-center cursor-pointer transition-colors bg-surface-container-lowest/40" onclick="document.getElementById('manifest-file-input').click()">
                <input type="file" id="manifest-file-input" accept=".json" class="hidden" onchange="handleManifestFileUpload(event)" />
                <span class="material-symbols-outlined text-[36px] text-primary-container mb-2 block">cloud_upload</span>
                <span class="text-xs font-mono font-medium text-white block">Click to select update-manifest.json</span>
                <span class="text-[11px] font-mono text-outline mt-1 block">Drag and drop file here, or choose from files</span>
              </div>

              <!-- Folder / Structure Upload -->
              <div class="pt-2 border-t border-outline-variant/10">
                <label class="text-xs font-mono text-outline block mb-2">Or select codebase update files / folder:</label>
                <input type="file" id="codebase-files-input" multiple class="block w-full text-xs font-mono text-outline file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-mono file:bg-surface-container file:text-white hover:file:bg-surface-container-high cursor-pointer" onchange="handleFolderFilesUpload(event)" />
              </div>
            </div>

            <!-- Direct JSON Paste Box -->
            <div class="glass-surface rounded-2xl p-6 border border-outline-variant/15 space-y-4 flex flex-col">
              <div class="flex items-center justify-between">
                <h4 class="text-sm font-semibold text-white font-mono flex items-center gap-2">
                  <span class="material-symbols-outlined text-primary-container text-[18px]">code</span>
                  Paste Manifest JSON
                </h4>
                <button onclick="loadManifestTemplateIntoTextarea()" class="text-xs font-mono text-primary-container hover:underline">
                  Load Example Template
                </button>
              </div>

              <textarea id="raw-manifest-textarea" rows="8" placeholder='{"version": "5.9.1", "description": "Hotfix patch", "files": [...]}' class="w-full flex-1 rounded-xl bg-surface-container-lowest border border-outline-variant/30 p-3 font-mono text-xs text-white focus:outline-none focus:border-primary-container resize-none"></textarea>

              <div class="flex items-center gap-3 pt-2">
                <button onclick="validatePastedManifest()" class="flex-1 px-4 py-2 rounded-xl bg-surface-container hover:bg-surface-container-high text-white font-mono text-xs font-medium border border-outline-variant/20 transition-all flex items-center justify-center gap-2">
                  <span class="material-symbols-outlined text-[16px]">rule</span>
                  Validate Package
                </button>
              </div>
            </div>
          </div>

          <!-- Live Preview & Staging Card -->
          <div id="update-validation-preview" class="glass-surface rounded-2xl p-6 border border-outline-variant/15 hidden space-y-4">
            <!-- Dynamically populated by window.validateUpdatePackage -->
          </div>
        </div>

        <!-- TAB 2: ACTIVE LIVE PATCHES -->
        <div id="update-pane-patches" class="update-pane space-y-6 hidden">
          <div class="glass-surface rounded-2xl p-6 border border-outline-variant/15 space-y-4">
            <div class="flex items-center justify-between">
              <div>
                <h4 class="text-sm font-semibold text-white font-mono flex items-center gap-2">
                  <span class="material-symbols-outlined text-primary-container text-[18px]">memory</span>
                  Active In-Memory & Cache Patches
                </h4>
                <p class="text-xs text-outline font-mono mt-0.5">Currently applied hot-patches running in the browser and Service Worker CacheStorage.</p>
              </div>
              ${activePatches.length > 0 ? `
                <button onclick="flushLivePatches()" class="px-3 py-1.5 rounded-lg bg-error/15 text-error border border-error/30 text-xs font-mono hover:bg-error/25 transition-all">
                  Flush In-Memory Patches
                </button>
              ` : ''}
            </div>

            ${activePatches.length === 0 ? `
              <div class="py-10 text-center text-outline font-mono text-xs border border-dashed border-outline-variant/20 rounded-xl">
                <span class="material-symbols-outlined text-[32px] text-outline/50 mb-2 block">task_alt</span>
                Clean Base State: Zero runtime patches active. Running official build bundle.
              </div>
            ` : `
              <div class="divide-y divide-outline-variant/10 font-mono text-xs">
                ${activePatches.map((p, idx) => `
                  <div class="py-3 flex items-center justify-between gap-4">
                    <div class="flex items-center gap-3">
                      <span class="px-2 py-0.5 rounded bg-primary-container/15 text-primary text-[10px]">${p.path.endsWith('.css') ? 'CSS' : 'JS'}</span>
                      <span class="text-white font-medium">${p.path}</span>
                      <span class="text-outline text-[11px]">(${Math.round(p.sizeBytes / 1024 * 10) / 10 || 1} KB)</span>
                    </div>
                    <div class="flex items-center gap-3 text-outline text-[11px]">
                      <span>Applied: ${new Date(p.appliedAt).toLocaleTimeString()}</span>
                      <span class="px-2 py-0.5 rounded bg-surface-container text-white">v${p.version}</span>
                    </div>
                  </div>
                `).join('')}
              </div>
            `}
          </div>
        </div>

        <!-- TAB 3: ROLLBACK & HISTORY -->
        <div id="update-pane-history" class="update-pane space-y-6 hidden">
          
          <!-- Emergency Rollback Card -->
          <div class="glass-surface rounded-2xl p-6 border ${hasBackup ? 'border-primary-container/30 bg-primary-container/5' : 'border-outline-variant/15'} space-y-3">
            <div class="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h4 class="text-sm font-semibold text-white font-mono flex items-center gap-2">
                  <span class="material-symbols-outlined text-amber-400 text-[18px]">settings_backup_restore</span>
                  Emergency Safety Rollback
                </h4>
                <p class="text-xs text-outline font-mono mt-0.5">
                  Restores the exact codebase state and database snapshot saved prior to the last applied update.
                </p>
              </div>
              <button onclick="rollbackLiveUpdate()" ${hasBackup ? '' : 'disabled'} class="px-4 py-2 rounded-xl ${hasBackup ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30' : 'bg-surface-container text-outline opacity-50 cursor-not-allowed'} font-mono text-xs font-bold transition-all flex items-center gap-2">
                <span class="material-symbols-outlined text-[16px]">restore</span>
                Restore Pre-Update Backup
              </button>
            </div>
          </div>

          <!-- History Timeline -->
          <div class="glass-surface rounded-2xl p-6 border border-outline-variant/15 space-y-4">
            <h4 class="text-sm font-semibold text-white font-mono flex items-center gap-2">
              <span class="material-symbols-outlined text-primary-container text-[18px]">history</span>
              Update History Timeline
            </h4>
            
            <div class="space-y-3 font-mono text-xs">
              ${history.map(item => `
                <div class="p-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant/15 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <div class="flex items-center gap-2">
                      <span class="font-bold text-white">v${item.version}</span>
                      <span class="text-[10px] px-2 py-0.2 rounded bg-primary-container/15 text-primary border border-primary-container/20">${item.status}</span>
                      <span class="text-outline text-[11px]">${item.filesCount} file(s)</span>
                    </div>
                    <p class="text-outline mt-1 text-[11px]">${item.description}</p>
                  </div>
                  <div class="text-[11px] text-outline text-right shrink-0">
                    <div>${new Date(item.timestamp).toLocaleString()}</div>
                    <div class="text-[10px] text-outline/70">Author: ${item.author || 'System'}</div>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>

        <!-- TAB 4: MANIFEST GENERATOR -->
        <div id="update-pane-create" class="update-pane space-y-6 hidden">
          <div class="glass-surface rounded-2xl p-6 border border-outline-variant/15 space-y-4">
            <div>
              <h4 class="text-sm font-semibold text-white font-mono flex items-center gap-2">
                <span class="material-symbols-outlined text-primary-container text-[18px]">build</span>
                Generate Custom Update Manifest
              </h4>
              <p class="text-xs text-outline font-mono mt-0.5">
                Generate an update-manifest.json to distribute live patches across TADASHI instances.
              </p>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label class="text-xs font-mono text-outline block mb-1">Target Version</label>
                <input type="text" id="gen-version" value="5.9.1" class="w-full px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/30 text-white font-mono text-xs focus:border-primary-container outline-none" />
              </div>
              <div>
                <label class="text-xs font-mono text-outline block mb-1">Author</label>
                <input type="text" id="gen-author" value="Krishna Singh" class="w-full px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/30 text-white font-mono text-xs focus:border-primary-container outline-none" />
              </div>
              <div>
                <label class="text-xs font-mono text-outline block mb-1">Target File Path</label>
                <select id="gen-file-path" class="w-full px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/30 text-white font-mono text-xs focus:border-primary-container outline-none">
                  <option value="js/domain-pages.js">js/domain-pages.js</option>
                  <option value="css/tailwind.css">css/tailwind.css</option>
                  <option value="js/data.js">js/data.js</option>
                  <option value="js/db.js">js/db.js</option>
                  <option value="index.html">index.html</option>
                </select>
              </div>
            </div>

            <div>
              <label class="text-xs font-mono text-outline block mb-1">Patch Description</label>
              <input type="text" id="gen-desc" value="Live UI and feature enhancement" class="w-full px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/30 text-white font-mono text-xs focus:border-primary-container outline-none" />
            </div>

            <div>
              <label class="text-xs font-mono text-outline block mb-1">New / Updated File Content</label>
              <textarea id="gen-content" rows="6" placeholder="// Paste updated code here..." class="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/30 p-3 font-mono text-xs text-white focus:outline-none focus:border-primary-container resize-none"></textarea>
            </div>

            <div class="flex items-center gap-3 pt-2">
              <button onclick="generateAndDownloadManifest()" class="px-5 py-2.5 rounded-xl bg-primary-container text-surface-container-lowest font-mono text-xs font-bold hover:bg-surface-tint transition-all flex items-center gap-2 shadow-[0_0_14px_rgba(0,212,255,0.3)]">
                <span class="material-symbols-outlined text-[16px]">download</span>
                Download update-manifest.json
              </button>
              <button onclick="generateAndCopyManifest()" class="px-4 py-2.5 rounded-xl bg-surface-container hover:bg-surface-container-high text-white font-mono text-xs font-medium border border-outline-variant/20 transition-all flex items-center gap-2">
                <span class="material-symbols-outlined text-[16px]">content_copy</span>
                Copy JSON
              </button>
            </div>
          </div>
        </div>

      </div>
    `;
  }

  window.switchUpdateTab = function (tabName) {
    document.querySelectorAll('.update-pane').forEach(el => el.classList.add('hidden'));
    document.querySelectorAll('.update-tab-btn').forEach(btn => {
      btn.className = "update-tab-btn px-4 py-2 rounded-xl font-mono text-xs font-medium text-outline hover:text-white hover:bg-surface-container transition-all flex items-center gap-2";
    });
    const pane = document.getElementById('update-pane-' + tabName);
    const btn = document.getElementById('tab-btn-' + tabName);
    if (pane) pane.classList.remove('hidden');
    if (btn) {
      btn.className = "update-tab-btn px-4 py-2 rounded-xl font-mono text-xs font-semibold bg-primary-container/20 text-primary border border-primary-container/30 transition-all flex items-center gap-2";
    }
  };

  window.loadManifestTemplateIntoTextarea = function () {
    const textarea = document.getElementById('raw-manifest-textarea');
    if (!textarea) return;
    if (window.UpdateEngine && typeof window.UpdateEngine.generateManifestTemplate === 'function') {
      textarea.value = window.UpdateEngine.generateManifestTemplate();
    } else {
      textarea.value = JSON.stringify({
        version: "5.9.1",
        description: "Hotfix live update",
        author: "Krishna Singh",
        files: [
          {
            path: "css/tailwind.css",
            action: "replace",
            content: "/* New CSS overrides here */"
          }
        ]
      }, null, 2);
    }
  };

  window.handleManifestFileUpload = function (event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (e) {
      try {
        const parsed = JSON.parse(e.target.result);
        const textarea = document.getElementById('raw-manifest-textarea');
        if (textarea) textarea.value = JSON.stringify(parsed, null, 2);
        window.validateManifestObject(parsed, _stagedFilesMap);
      } catch (err) {
        alert('Invalid manifest JSON: ' + err.message);
      }
      event.target.value = '';
    };
    reader.readAsText(file);
  };

  window.handleFolderFilesUpload = function (event) {
    const files = event.target.files;
    if (!files || files.length === 0) return;
    _stagedFilesMap = {};
    let readCount = 0;
    let foundManifest = null;

    Array.from(files).forEach(f => {
      const path = f.webkitRelativePath || f.name;
      const reader = new FileReader();
      reader.onload = function (e) {
        const content = e.target.result;
        _stagedFilesMap[path] = content;
        if (f.name === 'update-manifest.json' || f.name.endsWith('manifest.json')) {
          try { foundManifest = JSON.parse(content); } catch (pe) { }
        }
        readCount++;
        if (readCount === files.length) {
          if (foundManifest) {
            window.validateManifestObject(foundManifest, _stagedFilesMap);
          } else {
            if (typeof window.showToast === 'function') {
              window.showToast(`Loaded ${files.length} codebase files. Provide manifest to apply.`);
            }
          }
        }
      };
      reader.readAsText(f);
    });
  };

  window.validatePastedManifest = function () {
    const textarea = document.getElementById('raw-manifest-textarea');
    if (!textarea || !textarea.value.trim()) {
      alert('Please paste manifest JSON or select a file first.');
      return;
    }
    try {
      const manifest = JSON.parse(textarea.value.trim());
      window.validateManifestObject(manifest, _stagedFilesMap);
    } catch (err) {
      alert('Invalid JSON: ' + err.message);
    }
  };

  window.validateManifestObject = function (manifest, filesMap = {}) {
    if (!window.UpdateEngine) {
      alert('UpdateEngine is not loaded.');
      return;
    }
    const res = window.UpdateEngine.validate(manifest, filesMap);
    _stagedManifest = res.ok ? manifest : null;
    const previewEl = document.getElementById('update-validation-preview');
    if (!previewEl) return;
    previewEl.classList.remove('hidden');

    if (!res.ok) {
      previewEl.innerHTML = `
        <div class="p-4 rounded-xl bg-error/15 border border-error/30 text-error font-mono text-xs space-y-2">
          <div class="font-bold flex items-center gap-2">
            <span class="material-symbols-outlined text-[18px]">error</span>
            Package Validation Failed
          </div>
          <ul class="list-disc pl-5 space-y-1">
            ${res.errors.map(e => `<li>${Utils.escapeHtml(e)}</li>`).join('')}
          </ul>
        </div>
      `;
      return;
    }

    const riskBadge = res.stats.riskLevel === 'high'
      ? '<span class="px-2 py-0.5 rounded font-mono text-[10px] bg-error/20 text-error border border-error/30">HIGH RISK (Core runtime/DB)</span>'
      : res.stats.riskLevel === 'medium'
        ? '<span class="px-2 py-0.5 rounded font-mono text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/30">MEDIUM RISK</span>'
        : '<span class="px-2 py-0.5 rounded font-mono text-[10px] bg-tertiary/20 text-tertiary border border-tertiary/30">LOW RISK (Clean)</span>';

    previewEl.innerHTML = `
      <div class="space-y-4">
        <div class="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-outline-variant/15">
          <div class="flex items-center gap-2.5">
            <span class="material-symbols-outlined text-tertiary text-[20px]">check_circle</span>
            <span class="font-mono font-bold text-sm text-white">Update Package Verified: v${Utils.escapeHtml(res.version)}</span>
            ${riskBadge}
          </div>
          <span class="text-xs text-outline font-mono">${res.stats.fileCount} file(s) · ${Math.round(res.stats.totalBytes / 1024 * 10) / 10 || 1} KB</span>
        </div>

        <p class="text-xs text-outline font-mono">${Utils.escapeHtml(res.description)} (Author: ${Utils.escapeHtml(res.author)})</p>

        <div class="space-y-1.5 font-mono text-xs max-h-48 overflow-y-auto custom-scrollbar">
          ${res.files.map(f => `
            <div class="px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/10 flex items-center justify-between gap-3">
              <div class="flex items-center gap-2">
                <span class="text-primary-container">${f.action === 'replace' ? '⚡ replace' : '📝 patch'}</span>
                <span class="text-white font-medium">${Utils.escapeHtml(f.path)}</span>
              </div>
              <span class="text-outline text-[11px]">${Math.round(f.sizeBytes / 1024 * 10) / 10 || 1} KB</span>
            </div>
          `).join('')}
        </div>

        <div class="pt-3 border-t border-outline-variant/15 flex items-center justify-between flex-wrap gap-3">
          <span class="text-[11px] font-mono text-tertiary flex items-center gap-1.5">
            <span class="material-symbols-outlined text-[14px]">shield</span>
            Automatic pre-update safety backup will be created before applying.
          </span>
          <button onclick="applyLiveUpdate()" class="px-5 py-2.5 rounded-xl bg-primary-container text-surface-container-lowest font-mono text-xs font-bold hover:bg-surface-tint transition-all flex items-center gap-2 shadow-[0_0_16px_rgba(0,212,255,0.35)] active:scale-95">
            <span class="material-symbols-outlined text-[18px]">bolt</span>
            Apply Live Update (Zero Downtime)
          </button>
        </div>
      </div>
    `;
  };

  window.applyLiveUpdate = async function () {
    if (!_stagedManifest) {
      alert('No validated manifest staged for live update.');
      return;
    }
    if (!confirm(`Apply Live Update v${_stagedManifest.version} now?\n\nThis will update your running LifeOS session with zero downtime. An automatic safety snapshot will be kept.`)) {
      return;
    }
    try {
      await window.UpdateEngine.apply(_stagedManifest, _stagedFilesMap);
      _stagedManifest = null;
      _stagedFilesMap = {};
    } catch (err) {
      alert('Failed to apply live update: ' + err.message);
    }
  };

  window.rollbackLiveUpdate = async function () {
    if (!window.UpdateEngine || !window.UpdateEngine.hasPreUpdateBackup()) {
      alert('No pre-update backup snapshot found.');
      return;
    }
    if (!confirm('ROLLBACK WARNING: This will revert recent live patches and restore your pre-update database snapshot.\n\nProceed with rollback?')) {
      return;
    }
    try {
      await window.UpdateEngine.rollback();
    } catch (err) {
      alert('Rollback failed: ' + err.message);
    }
  };

  window.fetchRemoteUpdateManifest = async function () {
    const input = document.getElementById('remote-manifest-url');
    const url = input ? input.value.trim() : '';
    if (!url) {
      if (typeof window.showToast === 'function') window.showToast('Enter an update-manifest.json URL first.');
      if (input) input.focus();
      return;
    }
    if (!window.UpdateEngine || typeof window.UpdateEngine.fetchManifest !== 'function') {
      if (typeof window.showToast === 'function') window.showToast('UpdateEngine is not loaded.');
      return;
    }
    try {
      if (typeof window.showToast === 'function') window.showToast('Checking update manifest...');
      const manifest = await window.UpdateEngine.fetchManifest(url);
      const textarea = document.getElementById('raw-manifest-textarea');
      if (textarea) textarea.value = JSON.stringify(manifest, null, 2);
      window.validateManifestObject(manifest, _stagedFilesMap);
      if (typeof window.showToast === 'function') window.showToast('Update manifest fetched & verified!');
    } catch (err) {
      if (typeof window.showToast === 'function') window.showToast('Update fetch failed: ' + err.message);
    }
  };

  window.flushLivePatches = async function () {
    if (!confirm('Flush all in-memory live patches and revert to base bundle?')) return;
    try {
      localStorage.removeItem('tadashi_live_patches');
      document.querySelectorAll('style[id^="tadashi-live-patch-"]').forEach(el => el.remove());
      if (window.UpdateEngine && typeof window.UpdateEngine.clearPatchCaches === 'function') {
        await window.UpdateEngine.clearPatchCaches();
      }
      if (typeof window.showToast === 'function') window.showToast('In-memory and cached patches flushed.');
      if (typeof window.renderDomainPage === 'function') window.renderDomainPage(window.currentDomainId || 'updates');
    } catch (e) { }
  };

  window.generateAndDownloadManifest = function () {
    const version = (document.getElementById('gen-version')?.value || '5.9.1').trim();
    const author = (document.getElementById('gen-author')?.value || 'Krishna Singh').trim();
    const filePath = (document.getElementById('gen-file-path')?.value || 'js/domain-pages.js').trim();
    const desc = (document.getElementById('gen-desc')?.value || 'Live update').trim();
    const content = document.getElementById('gen-content')?.value || '';

    const manifest = {
      version,
      timestamp: new Date().toISOString(),
      description: desc,
      author,
      requiresReload: false,
      files: [
        {
          path: filePath,
          action: 'replace',
          content
        }
      ],
      schemaMigrations: []
    };

    const jsonStr = JSON.stringify(manifest, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'update-manifest.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    if (typeof window.showToast === 'function') window.showToast('Downloaded update-manifest.json! 📦');
  };

  window.generateAndCopyManifest = function () {
    const version = (document.getElementById('gen-version')?.value || '5.9.1').trim();
    const author = (document.getElementById('gen-author')?.value || 'Krishna Singh').trim();
    const filePath = (document.getElementById('gen-file-path')?.value || 'js/domain-pages.js').trim();
    const desc = (document.getElementById('gen-desc')?.value || 'Live update').trim();
    const content = document.getElementById('gen-content')?.value || '';

    const manifest = {
      version,
      timestamp: new Date().toISOString(),
      description: desc,
      author,
      requiresReload: false,
      files: [{ path: filePath, action: 'replace', content }],
      schemaMigrations: []
    };

    const jsonStr = JSON.stringify(manifest, null, 2);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(jsonStr);
      if (typeof window.showToast === 'function') window.showToast('Manifest JSON copied to clipboard! 📋');
    } else {
      alert(jsonStr);
    }
  };

  // Import LifeOS data from user JSON file with validation & backup
  window.importData = function (event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (e) {
      try {
        const parsed = JSON.parse(e.target.result);
        if (!parsed || typeof parsed !== 'object') {
          throw new Error('Root structure must be a JSON object');
        }
        if (confirm('Importing this file will replace your current LifeOS database. A safety snapshot will be kept. Proceed?')) {
          if (window.DB && typeof window.DB.importState === 'function') {
            window.DB.importState(parsed);
          } else if (window.DB) {
            window.DB._state = parsed;
            window.DB._save();
          }
          if (typeof window.showToast === 'function') window.showToast('Data imported successfully! Reloading...');
          setTimeout(() => location.reload(), 500);
        }
      } catch (err) {
        alert('Failed to import data: Invalid or corrupted JSON file (' + err.message + ')');
      }
      event.target.value = '';
    };
    reader.readAsText(file);
  };

  window.confirmClearMockData = function () {
    if (confirm('Clear ALL demo/predicate mock items across all domains (tasks, goals, calendar, finance, fitness, relationships, shopping, travel, routines, knowledge, chat)?\n\nYour API keys, settings, and connectors will be preserved, and a safety backup will be saved.')) {
      if (window.DB && typeof window.DB.clearMockData === 'function') {
        window.DB.clearMockData();
        if (typeof window.showToast === 'function') window.showToast('All demo/predicate data cleared! Ready for your real data.');
        setTimeout(() => location.reload(), 450);
      }
    }
  };

  window.restorePreClearBackup = function () {
    if (!window.DB || !window.DB.hasPreClearBackup || !window.DB.hasPreClearBackup()) {
      if (typeof window.showToast === 'function') window.showToast('No pre-clear backup found.');
      return;
    }
    if (confirm('Restore your data from the backup saved before Clear Mock Data?')) {
      if (window.DB.restorePreClearBackup()) {
        if (typeof window.showToast === 'function') window.showToast('Pre-clear backup restored! Reloading...');
        setTimeout(() => location.reload(), 450);
      }
    }
  };

  // Safe guarded reset with pre-reset snapshot
  window.confirmResetDB = function () {
    if (confirm('CRITICAL WARNING: This will reset all 23 TADASHI domains back to default seed data.\n\nA safety backup will be stored before reset, so you can restore if needed.\n\nDo you wish to proceed?')) {
      if (window.DB) {
        window.DB.reset();
        if (typeof window.showToast === 'function') window.showToast('Database reset to defaults!');
        setTimeout(() => location.reload(), 400);
      }
    }
  };

  // Restore pre-reset backup
  window.restoreResetBackup = function () {
    if (!window.DB || !window.DB.hasPreResetBackup || !window.DB.hasPreResetBackup()) {
      alert('No safety backup found.');
      return;
    }
    if (confirm('Restore your data from the safety backup saved before the last reset?')) {
      if (window.DB.restorePreResetBackup()) {
        alert('Safety backup restored successfully! Reloading...');
        location.reload();
      } else {
        alert('Failed to restore backup.');
      }
    }
  };

})(window);
