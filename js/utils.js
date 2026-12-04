// ============================================================
// TADASHI Utilities
// ============================================================

const Utils = {
  TIMEZONE: 'Asia/Kolkata',
  _WEEKDAYS: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  _MONTHS_SHORT: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],

  // Deterministic Asia/Kolkata calendar date parts
  istParts(date = new Date()) {
    const dt = (date instanceof Date && !isNaN(date)) ? date : new Date();
    try {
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
      const iso = `${map.year}-${map.month}-${map.day}`;
      const weekday = map.weekday || this._WEEKDAYS[new Date(Date.UTC(year, month - 1, day, 12, 0, 0)).getUTCDay()];
      const weekdayIndex = this._WEEKDAYS.indexOf(weekday);
      const hh = map.hour === '24' ? '00' : (map.hour || '00');
      const mm = map.minute || '00';
      return { year, month, day, iso, weekday, weekdayIndex, time: `${hh}:${mm}` };
    } catch (_) {
      const utc = new Date(dt.getTime() + 330 * 60000);
      const year = utc.getUTCFullYear();
      const month = utc.getUTCMonth() + 1;
      const day = utc.getUTCDate();
      const weekdayIndex = utc.getUTCDay();
      return {
        year,
        month,
        day,
        iso: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
        weekday: this._WEEKDAYS[weekdayIndex],
        weekdayIndex,
        time: `${String(utc.getUTCHours()).padStart(2, '0')}:${String(utc.getUTCMinutes()).padStart(2, '0')}`
      };
    }
  },

  dateMetaForIso(iso) {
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
    const weekday = this._WEEKDAYS[weekdayIndex];
    const monthShort = this._MONTHS_SHORT[month - 1];
    return {
      iso: `${m[1]}-${m[2]}-${m[3]}`,
      year,
      month,
      day,
      weekday,
      weekdayIndex,
      shortLabel: `${weekday}, ${monthShort} ${day}`,
      fullLabel: `${weekday}, ${monthShort} ${day}, ${year}`
    };
  },

  addDaysIso(iso, deltaDays = 0) {
    const base = this.dateMetaForIso(iso || this.today());
    if (!base) return null;
    const utcNoon = new Date(Date.UTC(base.year, base.month - 1, base.day + Number(deltaDays || 0), 12, 0, 0));
    const y = utcNoon.getUTCFullYear();
    const mo = String(utcNoon.getUTCMonth() + 1).padStart(2, '0');
    const da = String(utcNoon.getUTCDate()).padStart(2, '0');
    return this.dateMetaForIso(`${y}-${mo}-${da}`);
  },

  // Date helpers (Asia/Kolkata unified source of truth)
  now() { return new Date(); },
  today() { return this.istParts().iso; },
  formatDate(dateStr) {
    if (!dateStr) return '—';
    const meta = this.dateMetaForIso(dateStr);
    if (meta) return `${meta.day} ${this._MONTHS_SHORT[meta.month - 1]} ${meta.year}`;
    const d = new Date(dateStr);
    return isNaN(d) ? String(dateStr) : d.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day:'numeric', month:'short', year:'numeric' });
  },
  formatDateShort(dateStr) {
    if (!dateStr) return '—';
    const meta = this.dateMetaForIso(dateStr);
    if (meta) return `${meta.day} ${this._MONTHS_SHORT[meta.month - 1]}`;
    const d = new Date(dateStr);
    return isNaN(d) ? String(dateStr) : d.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day:'numeric', month:'short' });
  },
  daysUntil(dateStr) {
    if (!dateStr) return null;
    const target = this.dateMetaForIso(dateStr);
    const cur = this.dateMetaForIso(this.today());
    if (target && cur) {
      const tMs = Date.UTC(target.year, target.month - 1, target.day);
      const cMs = Date.UTC(cur.year, cur.month - 1, cur.day);
      return Math.round((tMs - cMs) / (1000 * 60 * 60 * 24));
    }
    const diff = new Date(dateStr) - new Date();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  },
  timeNow() {
    return this.istParts().time;
  },
  dateNow() {
    const p = this.istParts();
    return new Date(Date.UTC(p.year, p.month - 1, p.day, 12, 0, 0)).toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    });
  },

  // Number helpers
  pct(val, total) { return total ? Math.round(val/total*100) : 0; },
  fmt(n) { return n.toLocaleString('en-IN'); },
  fmtCurrency(n) { return '₹' + Math.abs(n).toLocaleString('en-IN'); },

  // Priority color
  priorityColor(p) {
    const map = { high:'red', medium:'amber', low:'green' };
    return map[p] || 'cyan';
  },

  // Status color
  statusColor(s) {
    const map = { active:'green', done:'green', 'in-progress':'cyan', todo:'amber', 'on-hold':'violet', planned:'violet', overdue:'red', due:'amber', ok:'green', upcoming:'cyan', watching:'cyan', reading:'cyan', 'want-to-watch':'violet', watched:'green' };
    return map[s] || 'cyan';
  },

  // Days until color — uses real hex values (--accent-* vars not defined in live app)
  deadlineColor(dateStr) {
    const days = Utils.daysUntil(dateStr);
    if (days === null) return '#859398';
    if (days < 0) return '#f43f5e';
    if (days <= 2) return '#f43f5e';
    if (days <= 5) return '#f59e0b';
    return '#859398';
  },

  // HTML helpers
  el(tag, attrs, ...children) {
    const e = document.createElement(tag);
    if (attrs) {
      for (const [k,v] of Object.entries(attrs)) {
        if (k === 'class') e.className = v;
        else if (k === 'onclick') e.onclick = v;
        else if (k === 'id') e.id = v;
        else if (k === 'style') e.style.cssText = v;
        else if (k.startsWith('data-')) e.setAttribute(k, v);
        else e.setAttribute(k, v);
      }
    }
    for (const c of children) {
      if (c === null || c === undefined) continue;
      if (typeof c === 'string') e.appendChild(document.createTextNode(c));
      else e.appendChild(c);
    }
    return e;
  },
  html(str) {
    const d = document.createElement('div');
    d.innerHTML = str;
    return d;
  },
  setHTML(el, str) { el.innerHTML = str; return el; },

  // Progress arc SVG — default colour uses real hex (#00d4ff) since --accent-cyan is not defined in live app
  arc(pct, size=60, stroke=4, color='#00d4ff') {
    const r = (size-stroke*2)/2;
    const circ = 2*Math.PI*r;
    const offset = circ - (pct/100)*circ;
    return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="transform:rotate(-90deg)">
      <circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="${stroke}"/>
      <circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}"
        stroke-dasharray="${circ}" stroke-dashoffset="${offset}" stroke-linecap="round"/>
    </svg>`;
  },

  // Parse markdown safely (escapes HTML first to prevent XSS)
  md(text) {
    if (!text) return '';
    const esc = this.escapeHtml(text);
    return esc
      .replace(/```([\s\S]*?)```/g, '<pre style="background:rgba(0,0,0,0.45);padding:10px 12px;border-radius:6px;overflow-x:auto;margin:8px 0;font-family:Consolas,monospace;font-size:12px;border:1px solid rgba(255,255,255,0.08)"><code>$1</code></pre>')
      .replace(/`([^`]+)`/g, '<code style="background:rgba(255,255,255,0.12);padding:2px 6px;border-radius:4px;font-size:11px;font-family:Consolas,monospace;color:#00d4ff">$1</code>')
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/\n/g, '<br>');
  },

  // Animate number
  animateNumber(el, from, to, duration=600, suffix='') {
    const start = performance.now();
    const update = (time) => {
      const p = Math.min((time - start) / duration, 1);
      const ease = p < 0.5 ? 2*p*p : -1+(4-2*p)*p;
      el.textContent = Math.round(from + (to-from)*ease) + suffix;
      if (p < 1) requestAnimationFrame(update);
    };
    requestAnimationFrame(update);
  },

  // Simple chart bars — default colour uses real hex since --accent-cyan is not defined in live app
  miniChart(data, color='#00d4ff') {
    const max = Math.max(...data);
    return data.map(v => {
      const h = max ? Math.round((v/max)*60) : 4;
      return `<div class="chart-bar" style="height:${h}px;background:${color}"></div>`;
    }).join('');
  },

  // Safely escape HTML for user-generated content in innerHTML
  escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
};

// Expose on window & globalThis for all modules & domain pages
if (typeof window !== 'undefined') {
  window.Utils = Utils;
}
if (typeof globalThis !== 'undefined') {
  globalThis.Utils = Utils;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = Utils;
}
