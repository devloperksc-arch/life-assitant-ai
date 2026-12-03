// ============================================================
// TADASHI LifeOS — Universal App Connector Engine
// Connects TADASHI AI to Gmail (Apps Script / Proxy), Calendar,
// GitHub, Notion, Discord/Telegram webhooks, RSS/ICS, or any REST API.
// Security: never stores OAuth/API secrets in browser localStorage;
// authenticated requests route through backend TADASHI_CONN_* env proxy.
// ============================================================

(function (window) {
  'use strict';

  const STORAGE_KEY = 'tadashi_connectors_v1';
  const MAX_CACHED_ITEMS = 25;

  const PRESETS = {
    gmail_bridge: {
      id: 'gmail_bridge',
      label: 'Gmail + Calendar (Apps Script)',
      appType: 'gmail',
      icon: 'mail',
      color: '#f43f5e',
      mode: 'pull_and_push',
      syncTarget: 'tasks',
      endpointUrl: '',
      itemsPath: 'messages',
      secretEnvName: '',
      useBackendProxy: false,
      allowOutbound: true,
      fieldMap: { id: 'id', title: 'subject', summary: 'snippet', date: 'date', url: 'url', sender: 'from' },
      hint: 'Deploy the built-in Google Apps Script as a Web App on your Google account and paste its URL below. Zero Cloud Console setup required.'
    },
    gcal_ics: {
      id: 'gcal_ics',
      label: 'Google / Apple Calendar (.ics Feed)',
      appType: 'calendar',
      icon: 'calendar_month',
      color: '#00d4ff',
      mode: 'pull',
      syncTarget: 'calendar',
      endpointUrl: '',
      itemsPath: '',
      secretEnvName: '',
      useBackendProxy: true,
      allowOutbound: false,
      fieldMap: { id: 'uid', title: 'summary', summary: 'description', date: 'dtstart', url: 'url' },
      hint: 'Paste your private Calendar .ics feed URL (routed via local backend proxy to avoid CORS).'
    },
    github_issues: {
      id: 'github_issues',
      label: 'GitHub Repo Issues / Activity',
      appType: 'github',
      icon: 'code',
      color: '#a8e8ff',
      mode: 'pull',
      syncTarget: 'tasks',
      endpointUrl: 'https://api.github.com/repos/octocat/Hello-World/issues?state=open',
      itemsPath: '',
      secretEnvName: '',
      useBackendProxy: false,
      allowOutbound: false,
      fieldMap: { id: 'id', title: 'title', summary: 'body', date: 'updated_at', url: 'html_url' },
      hint: 'Works immediately for public repos, or set TADASHI_CONN_GITHUB_TOKEN in .env for private repos.'
    },
    notion_proxy: {
      id: 'notion_proxy',
      label: 'Notion / Todoist / Linear (Token Proxy)',
      appType: 'productivity',
      icon: 'checklist',
      color: '#d0bcff',
      mode: 'pull_and_push',
      syncTarget: 'tasks',
      endpointUrl: '',
      itemsPath: 'results',
      secretEnvName: 'TADASHI_CONN_NOTION_TOKEN',
      authScheme: 'Bearer',
      useBackendProxy: true,
      allowOutbound: true,
      fieldMap: { id: 'id', title: 'title', summary: 'summary', date: 'last_edited_time', url: 'url' },
      hint: 'Store your API token in .env as TADASHI_CONN_NOTION_TOKEN (never in browser storage) and enable Backend Proxy.'
    },
    webhook_out: {
      id: 'webhook_out',
      label: 'Discord / Slack / Telegram / n8n Webhook',
      appType: 'webhook',
      icon: 'send',
      color: '#6af7ba',
      mode: 'push',
      syncTarget: 'none',
      endpointUrl: '',
      itemsPath: '',
      secretEnvName: '',
      useBackendProxy: true,
      allowOutbound: true,
      fieldMap: {},
      hint: 'Send TADASHI reminders or summaries to any webhook. AI outbound sends always ask for your approval first.'
    },
    custom_rest: {
      id: 'custom_rest',
      label: 'Any App (REST JSON / RSS / n8n)',
      appType: 'custom',
      icon: 'hub',
      color: '#f59e0b',
      mode: 'pull',
      syncTarget: 'knowledge',
      endpointUrl: '',
      itemsPath: '',
      secretEnvName: '',
      useBackendProxy: false,
      allowOutbound: false,
      fieldMap: { id: 'id', title: 'title', summary: 'description', date: 'date', url: 'link' },
      hint: 'Connect any JSON endpoint, RSS/Atom feed, or local n8n/Home Assistant API.'
    }
  };

  function _stripHtml(str) {
    return String(str || '')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function _readStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function _writeStore(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
      localStorage.setItem('tadashi_db_updated_at', String(Date.now()));
      if (typeof window !== 'undefined' && window.PCVault && typeof window.PCVault.scheduleSync === 'function') {
        window.PCVault.scheduleSync();
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  function validateEndpointUrl(rawUrl) {
    let parsed;
    try {
      parsed = new URL(String(rawUrl || '').trim());
    } catch (e) {
      return { ok: false, error: 'Please enter a valid https:// (or local http://127.0.0.1) URL.' };
    }
    const host = parsed.hostname.toLowerCase();
    const isLoopback = host === '127.0.0.1' || host === 'localhost' || host === '[::1]';
    if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLoopback)) {
      return { ok: false, error: 'Only HTTPS URLs or http://localhost / 127.0.0.1 are allowed.' };
    }
    if (parsed.username || parsed.password) {
      return { ok: false, error: 'Do not embed credentials inside URLs. Use a TADASHI_CONN_* backend env secret instead.' };
    }
    return { ok: true, url: parsed.toString() };
  }

  function _getByPath(obj, dotPath) {
    if (!dotPath) return obj;
    return String(dotPath).split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
  }

  function _parseXmlFeed(xmlText) {
    const items = [];
    const entryMatches = xmlText.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) || [];
    for (let i = 0; i < Math.min(entryMatches.length, MAX_CACHED_ITEMS); i++) {
      const block = entryMatches[i];
      const pick = (tag) => {
        const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
        return m ? _stripHtml(m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')) : '';
      };
      const linkAttr = block.match(/<link[^>]*href=["']([^"']+)["']/i);
      items.push({
        externalId: pick('guid') || pick('id') || `feed_${i}`,
        title: (pick('title') || 'Untitled Feed Item').slice(0, 160),
        summary: (pick('description') || pick('summary') || pick('content')).slice(0, 320),
        date: pick('pubDate') || pick('updated') || pick('published') || '',
        url: pick('link') || (linkAttr ? linkAttr[1] : ''),
        sender: pick('author') || pick('dc:creator') || ''
      });
    }
    return items;
  }

  function _parseIcsFeed(icsText) {
    const events = [];
    const blocks = icsText.split(/BEGIN:VEVENT/i).slice(1);
    for (let i = 0; i < Math.min(blocks.length, MAX_CACHED_ITEMS); i++) {
      const b = blocks[i].split(/END:VEVENT/i)[0] || '';
      const unfolded = b.replace(/\r?\n[ \t]/g, '');
      const pick = (key) => {
        const m = unfolded.match(new RegExp(`^${key}(?:;[^:]*)?:(.*)$`, 'mi'));
        return m ? m[1].replace(/\\n/g, ' ').replace(/\\,/g, ',').trim() : '';
      };
      const dt = pick('DTSTART');
      const formattedDate = dt && /^\d{8}/.test(dt)
        ? `${dt.slice(0, 4)}-${dt.slice(4, 6)}-${dt.slice(6, 8)}`
        : dt;
      events.push({
        externalId: pick('UID') || `ics_${i}`,
        title: (pick('SUMMARY') || 'Calendar Event').slice(0, 160),
        summary: (pick('DESCRIPTION') || pick('LOCATION')).slice(0, 320),
        date: formattedDate,
        url: pick('URL') || '',
        sender: pick('ORGANIZER') || ''
      });
    }
    return events;
  }

  function normalizeResponse(rawInput, connector = {}) {
    if (rawInput === undefined || rawInput === null) return [];
    let text = typeof rawInput === 'string' ? rawInput.trim() : '';

    if (typeof rawInput === 'object') {
      return _normalizeJsonData(rawInput, connector);
    }

    if (text.startsWith('{') || text.startsWith('[')) {
      try {
        const parsed = JSON.parse(text);
        return _normalizeJsonData(parsed, connector);
      } catch (e) {}
    }

    if (/BEGIN:VEVENT/i.test(text)) {
      return _parseIcsFeed(text);
    }

    if (/<(rss|feed|item|entry)\b/i.test(text)) {
      return _parseXmlFeed(text);
    }

    return [{
      externalId: `txt_${Date.now()}`,
      title: (connector.name || 'App Update').slice(0, 120),
      summary: _stripHtml(text).slice(0, 320),
      date: new Date().toISOString(),
      url: connector.endpointUrl || '',
      sender: ''
    }];
  }

  function _normalizeJsonData(data, connector) {
    let arr = null;
    if (Array.isArray(data)) {
      arr = data;
    } else if (connector.itemsPath) {
      const candidate = _getByPath(data, connector.itemsPath);
      if (Array.isArray(candidate)) arr = candidate;
    }

    if (!arr && data && typeof data === 'object') {
      const commonKeys = ['items', 'messages', 'emails', 'events', 'results', 'data', 'tasks', 'records', 'entries'];
      for (const k of commonKeys) {
        if (Array.isArray(data[k])) {
          arr = data[k];
          break;
        }
      }
      if (!arr) arr = [data];
    }

    const fm = connector.fieldMap || {};
    return (arr || []).slice(0, MAX_CACHED_ITEMS).map((item, idx) => {
      if (!item || typeof item !== 'object') {
        return {
          externalId: `item_${idx}`,
          title: String(item || '').slice(0, 160),
          summary: '',
          date: '',
          url: '',
          sender: ''
        };
      }
      const pick = (customKey, fallbacks) => {
        const keys = customKey ? [customKey, ...fallbacks] : fallbacks;
        for (const k of keys) {
          const v = _getByPath(item, k);
          if (v !== undefined && v !== null && String(v).trim() !== '') {
            return typeof v === 'object' ? JSON.stringify(v) : String(v);
          }
        }
        return '';
      };

      const title = _stripHtml(pick(fm.title, ['subject', 'title', 'name', 'summary', 'headline', 'text']) || `Item #${idx + 1}`).slice(0, 160);
      const summary = _stripHtml(pick(fm.summary, ['snippet', 'body', 'description', 'preview', 'content', 'message'])).slice(0, 320);
      const date = pick(fm.date, ['date', 'created_at', 'updated_at', 'published', 'dtstart', 'timestamp']);
      const url = pick(fm.url, ['html_url', 'url', 'link', 'permalink']);
      const sender = _stripHtml(pick(fm.sender, ['from', 'sender', 'author', 'user.login'])).slice(0, 100);
      const externalId = pick(fm.id, ['id', 'uid', 'guid', 'messageId', 'key']) || `${connector.id || 'conn'}_${idx}_${title.slice(0, 24)}`;

      return { externalId, title, summary, date, url, sender };
    });
  }

  function _sanitizeConfig(input) {
    const clean = {
      id: String(input.id || `conn_${Date.now().toString(36)}`).replace(/[^a-zA-Z0-9_-]/g, '_'),
      name: String(input.name || 'Custom App').trim().slice(0, 80),
      appType: String(input.appType || 'custom').trim().slice(0, 32),
      icon: String(input.icon || 'hub').trim().slice(0, 32),
      color: String(input.color || '#00d4ff').trim().slice(0, 24),
      mode: ['pull', 'push', 'pull_and_push'].includes(input.mode) ? input.mode : 'pull',
      syncTarget: ['tasks', 'calendar', 'knowledge', 'finance', 'none'].includes(input.syncTarget) ? input.syncTarget : 'tasks',
      endpointUrl: String(input.endpointUrl || '').trim(),
      itemsPath: String(input.itemsPath || '').trim().slice(0, 80),
      secretEnvName: String(input.secretEnvName || '').trim().toUpperCase(),
      authScheme: input.authScheme === undefined ? 'Bearer' : String(input.authScheme).trim().slice(0, 24),
      useBackendProxy: Boolean(input.useBackendProxy || input.secretEnvName),
      allowOutbound: Boolean(input.allowOutbound || input.mode === 'push' || input.mode === 'pull_and_push'),
      autoImport: Boolean(input.autoImport),
      enabled: input.enabled !== false,
      fieldMap: (input.fieldMap && typeof input.fieldMap === 'object') ? input.fieldMap : {},
      lastSyncAt: input.lastSyncAt || null,
      lastStatus: input.lastStatus || 'configured',
      lastError: input.lastError || null,
      cachedItems: Array.isArray(input.cachedItems) ? input.cachedItems.slice(0, MAX_CACHED_ITEMS) : []
    };

    if (clean.secretEnvName && !/^TADASHI_CONN_[A-Z0-9_]{2,48}$/.test(clean.secretEnvName)) {
      throw new Error('Backend Secret Env Name must start with TADASHI_CONN_ (e.g. TADASHI_CONN_NOTION_TOKEN).');
    }
    const urlCheck = validateEndpointUrl(clean.endpointUrl);
    if (!urlCheck.ok) {
      throw new Error(urlCheck.error);
    }
    clean.endpointUrl = urlCheck.url;
    return clean;
  }

  let _localTokenCache = '';

  async function _getLocalToken() {
    if (_localTokenCache) return _localTokenCache;
    if (typeof fetch !== 'function' || typeof window === 'undefined' || !window.location || window.location.protocol === 'file:') {
      return '';
    }
    try {
      const res = await fetch('/api/local-session', { cache: 'no-store' });
      if (res && res.ok) {
        const data = await res.json();
        if (data && data.localToken) {
          _localTokenCache = String(data.localToken);
          return _localTokenCache;
        }
      }
    } catch (e) {}
    return '';
  }

  async function _callProxy(payload) {
    const token = await _getLocalToken();
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['X-Tadashi-Local-Token'] = token;
    const res = await fetch('/api/connectors/fetch', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || `Backend proxy HTTP ${res.status}`);
    }
    return data.rawText || '';
  }

  const ConnectorEngine = {
    STORAGE_KEY,
    PRESETS,
    normalizeResponse,
    validateEndpointUrl,

    listConnectors() {
      return _readStore();
    },

    getConnector(id) {
      return _readStore().find(c => c.id === id) || null;
    },

    saveConnector(config) {
      const sanitized = _sanitizeConfig(config);
      const list = _readStore();
      const idx = list.findIndex(c => c.id === sanitized.id);
      if (idx >= 0) {
        // Preserve cached items if not overwritten
        if (!config.cachedItems && Array.isArray(list[idx].cachedItems)) {
          sanitized.cachedItems = list[idx].cachedItems;
          sanitized.lastSyncAt = list[idx].lastSyncAt;
          sanitized.lastStatus = list[idx].lastStatus;
        }
        list[idx] = sanitized;
      } else {
        list.push(sanitized);
      }
      _writeStore(list);
      return sanitized;
    },

    deleteConnector(id) {
      const list = _readStore();
      const filtered = list.filter(c => c.id !== id);
      _writeStore(filtered);
      return filtered.length < list.length;
    },

    async listBackendSecrets() {
      if (typeof fetch !== 'function') return [];
      try {
        const token = await _getLocalToken();
        const headers = {};
        if (token) headers['X-Tadashi-Local-Token'] = token;
        const res = await fetch('/api/connectors/secrets', { headers });
        if (!res.ok) return [];
        const data = await res.json();
        return Array.isArray(data.secretEnvNames) ? data.secretEnvNames : [];
      } catch (e) {
        return [];
      }
    },

    async syncConnector(id) {
      const list = _readStore();
      const idx = list.findIndex(c => c.id === id);
      if (idx < 0) throw new Error(`Connector "${id}" not found.`);
      const conn = list[idx];
      if (conn.mode === 'push') {
        return { ok: true, connector: conn, items: [], message: 'Outbound-only webhook connector ready.' };
      }

      let rawText = '';
      try {
        if (conn.useBackendProxy || conn.secretEnvName) {
          rawText = await _callProxy({
            url: conn.endpointUrl,
            method: 'GET',
            secretEnvName: conn.secretEnvName || undefined,
            authScheme: conn.authScheme
          });
        } else {
          try {
            const res = await fetch(conn.endpointUrl, { method: 'GET' });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            rawText = await res.text();
          } catch (directErr) {
            // Fallback to local backend proxy on CORS failure when running on server
            rawText = await _callProxy({ url: conn.endpointUrl, method: 'GET' });
          }
        }

        const items = normalizeResponse(rawText, conn);
        conn.cachedItems = items;
        conn.lastSyncAt = new Date().toISOString();
        conn.lastStatus = 'synced';
        conn.lastError = null;
        list[idx] = conn;
        _writeStore(list);

        let importedCount = 0;
        if (conn.autoImport && conn.syncTarget && conn.syncTarget !== 'none') {
          const imp = this.importItemsToDomain(conn.id, conn.syncTarget);
          importedCount = imp.importedCount;
        }

        return { ok: true, connector: conn, items, importedCount };
      } catch (err) {
        conn.lastStatus = 'error';
        conn.lastError = err.message || 'Sync failed';
        list[idx] = conn;
        _writeStore(list);
        throw err;
      }
    },

    async syncAll() {
      const list = _readStore().filter(c => c.enabled !== false && c.mode !== 'push');
      const results = [];
      for (const c of list) {
        try {
          const r = await this.syncConnector(c.id);
          results.push({ id: c.id, name: c.name, ok: true, count: r.items.length, importedCount: r.importedCount });
        } catch (err) {
          results.push({ id: c.id, name: c.name, ok: false, error: err.message });
        }
      }
      return results;
    },

    importItemsToDomain(id, targetDomain) {
      const conn = this.getConnector(id);
      if (!conn) throw new Error(`Connector "${id}" not found.`);
      if (typeof window.DB === 'undefined') throw new Error('Database not initialized.');

      const domain = targetDomain || conn.syncTarget || 'tasks';
      const items = conn.cachedItems || [];
      let importedCount = 0;

      if (domain === 'tasks' && window.DB.tasks) {
        const existing = window.DB.tasks.list('all');
        const seen = new Set(existing.map(t => t.externalId).filter(Boolean));
        for (const item of items) {
          const extKey = `${conn.id}:${item.externalId}`;
          if (seen.has(extKey)) continue;
          window.DB.tasks.add({
            title: `[${conn.name}] ${item.title}`.slice(0, 140),
            priority: 'medium',
            project: conn.name,
            deadline: item.date && /^\d{4}-\d{2}-\d{2}/.test(item.date) ? item.date.slice(0, 10) : '',
            externalId: extKey
          });
          seen.add(extKey);
          importedCount++;
        }
      } else if (domain === 'calendar' && window.DB.calendar) {
        const existing = window.DB.calendar.list();
        const seen = new Set(existing.map(e => e.externalId).filter(Boolean));
        const today = new Date().toLocaleDateString('en-CA');
        for (const item of items) {
          const extKey = `${conn.id}:${item.externalId}`;
          if (seen.has(extKey)) continue;
          window.DB.calendar.add({
            title: `[${conn.name}] ${item.title}`.slice(0, 120),
            date: item.date && /^\d{4}-\d{2}-\d{2}/.test(item.date) ? item.date.slice(0, 10) : today,
            time: '10:00',
            domain: conn.appType || 'Connector',
            externalId: extKey
          });
          seen.add(extKey);
          importedCount++;
        }
      } else if (domain === 'knowledge' && window.DB.knowledge) {
        const existing = window.DB.knowledge.list();
        const seen = new Set(existing.map(n => n.externalId).filter(Boolean));
        for (const item of items) {
          const extKey = `${conn.id}:${item.externalId}`;
          if (seen.has(extKey)) continue;
          window.DB.knowledge.add({
            title: item.title.slice(0, 140),
            preview: item.summary || item.url || `Synced from ${conn.name}`,
            type: conn.name,
            tags: [conn.appType || 'connector'],
            externalId: extKey
          });
          seen.add(extKey);
          importedCount++;
        }
      }

      return { ok: true, domain, importedCount };
    },

    async sendAction(id, payload = {}) {
      const conn = this.getConnector(id);
      if (!conn) throw new Error(`Connector "${id}" not found.`);
      if (!conn.allowOutbound && conn.mode === 'pull') {
        throw new Error(`Connector "${conn.name}" is configured as read-only.`);
      }

      const bodyObj = {
        source: 'TADASHI LifeOS',
        timestamp: new Date().toISOString(),
        title: String(payload.title || ''),
        body: String(payload.body || payload.message || ''),
        text: String(payload.body || payload.message || payload.title || ''),
        content: String(payload.body || payload.message || payload.title || ''),
        recipient: payload.recipient ? String(payload.recipient) : undefined,
        meta: payload.meta || {}
      };

      if (conn.useBackendProxy || conn.secretEnvName) {
        const raw = await _callProxy({
          url: conn.endpointUrl,
          method: 'POST',
          secretEnvName: conn.secretEnvName || undefined,
          authScheme: conn.authScheme,
          body: bodyObj
        });
        return { ok: true, connector: conn.name, response: raw.slice(0, 300) };
      }

      const res = await fetch(conn.endpointUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyObj)
      });
      if (!res.ok) throw new Error(`Webhook returned HTTP ${res.status}`);
      return { ok: true, connector: conn.name, status: res.status };
    },

    buildAISummary() {
      const list = _readStore().filter(c => c.enabled !== false);
      if (!list.length) return '';
      const lines = ['CONNECTED EXTERNAL APPS (via Universal Connectors):'];
      for (const c of list) {
        const items = (c.cachedItems || []).slice(0, 5);
        lines.push(`- ${c.name} [${c.appType}, id=${c.id}, mode=${c.mode}, status=${c.lastStatus || 'ready'}]: ${items.length} recent item(s)`);
        for (const it of items) {
          lines.push(`  • ${it.title}${it.date ? ' (' + it.date.slice(0, 16) + ')' : ''}${it.summary ? ': ' + it.summary.slice(0, 100) : ''}`);
        }
      }
      return lines.join('\n');
    },

    getAppsScriptTemplate() {
      return `// Paste into https://script.google.com -> Deploy -> New deployment -> Web app
// Execute as: Me | Who has access: Anyone (keep the generated URL private!)
function doGet() {
  var threads = GmailApp.search('in:inbox is:unread', 0, 10);
  var messages = threads.map(function(t) {
    var m = t.getMessages()[t.getMessageCount() - 1];
    return {
      id: t.getId(),
      subject: m.getSubject(),
      from: m.getFrom(),
      date: m.getDate().toISOString(),
      snippet: m.getPlainBody().slice(0, 240),
      url: 'https://mail.google.com/mail/u/0/#inbox/' + t.getId()
    };
  });
  return ContentService.createTextOutput(JSON.stringify({ messages: messages }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var data = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  if (data.recipient && data.title) {
    GmailApp.createDraft(data.recipient, data.title, data.body || '');
    return ContentService.createTextOutput(JSON.stringify({ ok: true, action: 'draft_created' }))
      .setMimeType(ContentService.MimeType.JSON);
  }
  return ContentService.createTextOutput(JSON.stringify({ ok: false, error: 'Missing recipient or title' }))
    .setMimeType(ContentService.MimeType.JSON);
}`;
    }
  };

  window.ConnectorEngine = ConnectorEngine;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ConnectorEngine;
  }
})(typeof window !== 'undefined' ? window : global);
