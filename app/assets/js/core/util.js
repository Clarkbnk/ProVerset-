/* PRO VERSETS+ — utilitaires, icônes SVG, création de DOM */
(function (PV) {
  'use strict';

  const ICONS = {
    home: '<path d="M3 11.2 12 4l9 7.2V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v16H6.5A2.5 2.5 0 0 0 4 21.5V5.5z"/><path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H19"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0V4z"/><path d="M8 6H5.5A2.5 2.5 0 0 0 8 10.5M16 6h2.5A2.5 2.5 0 0 1 16 10.5"/><path d="M12 13v4M9 20h6l-.5-3h-5z"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-6M22 20H2"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    play: '<path d="M7 4.5v15l13-7.5z"/>',
    arrowRight: '<path d="M4 12h15M13 6l6 6-6 6"/>',
    chevron: '<path d="m9 5 7 7-7 7"/>',
    chevronDown: '<path d="m5 9 7 7 7-7"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>',
    check: '<path d="m4 12.5 5 5L20 6.5"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    bell: '<path d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5h-15S6 13 6 9z"/><path d="M10 18a2 2 0 0 0 4 0"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.5 6M20 5v6h-6"/>',
    volume: '<path d="M11 5 6.5 9H3v6h3.5L11 19z"/><path d="M15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.2-5.4-2.9-5.4 2.9 1-6.2L3.2 9.5l6.1-.9z"/>',
    crown: '<path d="M3 18h18l-1.5-9-5 3.5L12 5l-2.5 7.5-5-3.5z"/>',
    medal: '<circle cx="12" cy="14" r="5"/><path d="M8 3h8l-2 6h-4z"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-6 7-6s7 2.5 7 6"/><path d="M17 4.5a3.5 3.5 0 0 1 0 7M18 14c2.5.6 4 2.6 4 6"/>',
    wifi: '<path d="M2.5 9a15 15 0 0 1 19 0M6 12.5a10 10 0 0 1 12 0M9.5 16a5 5 0 0 1 5 0"/><circle cx="12" cy="19.5" r="1"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2 2 2 0 1 1-4 0 1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 4.6 15a2 2 0 1 1 0-4 1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 11 4.6a2 2 0 1 1 4 0 1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 22 11a2 2 0 1 1 0 4z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
    flame: '<path d="M12 22c4 0 7-2.7 7-6.5 0-4.5-4.5-6-4.5-9.5 0-1.5.5-3 .5-3S9 5 9 9c0 1 .3 2 .3 2S8 9.5 7 8.5C5.7 7.3 5 9 5 11c0 6 3.5 11 7 11z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.5l3.5 2"/>',
    download: '<path d="M12 3v12M7 11l5 5 5-5M4 20h16"/>',
    share: '<path d="M12 16V3m-4 4 4-4 4 4M6 10H4v11h16V10h-2"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="1.5"/><path d="m4 18 6-5 3 3 3-4 4 5"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
    sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"/>',
    heart: '<path d="M12 20s-7-4.5-7-9.5A3.9 3.9 0 0 1 12 7a3.9 3.9 0 0 1 7 3.5c0 5-7 9.5-7 9.5z"/>',
    offline: '<path d="M3 3l18 18"/><path d="M8.5 8.7A6 6 0 0 0 6 12.5M2.5 9a13 13 0 0 1 4-2.6M21.5 9A15 15 0 0 0 12 6"/><circle cx="12" cy="19.5" r="1"/>',
    arrowUp: '<path d="M12 20V4M6 10l6-6 6 6"/>',
    arrowDown: '<path d="M12 4v16M6 14l6 6 6-6"/>',
    edit: '<path d="M4 20h4l10-10-4-4L4 16z"/><path d="M14 6l4 4"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    playCircle: '<circle cx="12" cy="12" r="9"/><path d="m10 8.5 5.5 3.5L10 15.5z"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
    route: '<path d="M6 20c0-4 3-4 3-8s-3-4-3-8"/><circle cx="6" cy="4" r="1.6"/><circle cx="6" cy="20" r="1.6"/><path d="M14 6h5M14 12h5M14 18h5"/>',
    pause: '<rect x="7" y="5" width="3.6" height="14" rx="1"/><rect x="13.4" y="5" width="3.6" height="14" rx="1"/>',
    bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5.9 1.2.9 1.9V17h5.2v-1.2c0-.7.3-1.4.9-1.9A6 6 0 0 0 12 3z"/>',
    puzzle: '<path d="M10 4h4v3a2 2 0 1 0 4 0h2v4h-3a2 2 0 1 0 0 4h3v5h-5v-3a2 2 0 1 0-4 0v3H6v-5H3a2 2 0 1 0 0-4h3V7h4z"/>',
    gift: '<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M3 12h18M12 8v13"/><path d="M12 8C10 8 7.5 7 8 4.5 8.5 3 11 3.5 12 8zM12 8c2 0 4.5-1 4-3.5C15.5 3 13 3.5 12 8z"/>',
    diamond: '<path d="M7 3h10l4 6-9 12L3 9z"/><path d="M3 9h18M9.5 3 12 9l2.5-6M12 9v12"/>',
    laurel: '<path d="M12 21c-4-3-6-7-5-12"/><path d="M12 21c4-3 6-7 5-12"/><path d="M7 9c-2 0-3-2-3-4 2 0 3 2 3 4z"/><path d="M9 14c-2 0-3-2-3-4 2 0 3 2 3 4z"/><path d="M17 9c2 0 3-2 3-4-2 0-3 2-3 4z"/><path d="M15 14c2 0 3-2 3-4-2 0-3 2-3 4z"/>'
  };

  function icon(name, cls) {
    const p = ICONS[name] || ICONS.info;
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"
      stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
      ${cls ? `class="${cls}"` : ''}>${p}</svg>`;
  }

  /**
   * Créateur d'éléments : h('div', {class:'x', onclick: fn}, 'texte', childNode)
   */
  function h(tag, props, ...children) {
    const node = document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (v === null || v === undefined || v === false) continue;
        if (k === 'class') node.className = v;
        else if (k === 'dataset') Object.assign(node.dataset, v);
        else if (k === 'style' && typeof v === 'object') {
          for (const [sk, sv] of Object.entries(v)) {
            if (sk.startsWith('--')) node.style.setProperty(sk, sv);
            else node.style[sk] = sv;
          }
        }
        else if (k === 'html') node.innerHTML = v;
        else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
        else if (k === 'value') node.value = v;
        else if (k === 'checked' || k === 'disabled' || k === 'selected') node[k] = !!v;
        else if (k === 'aria' && typeof v === 'object') {
          for (const [ak, av] of Object.entries(v)) node.setAttribute('aria-' + ak, av);
        }
        else node.setAttribute(k, v === true ? '' : v);
      }
    }
    appendChildren(node, children);
    return node;
  }

  function appendChildren(node, children) {
    for (const child of children.flat(4)) {
      if (child === null || child === undefined || child === false) continue;
      if (child instanceof Node) { node.appendChild(child); continue; }
      const str = String(child);
      // Les icônes sont fournies sous forme de balisage SVG : on les insère comme éléments.
      if (/^\s*<svg[\s>]/.test(str)) node.insertAdjacentHTML('beforeend', str);
      else node.appendChild(document.createTextNode(str));
    }
  }

  function frag(...children) {
    const f = document.createDocumentFragment();
    appendChildren(f, children);
    return f;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
    return node;
  }

  const DAY = 86400000;
  const frDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  const frDateShort = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit' });
  const frDateTime = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const frMonth = new Intl.DateTimeFormat('fr-FR', { month: 'short' });

  function dayKey(ts) {
    const d = new Date(ts);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function startOfDay(ts) {
    const d = new Date(ts);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }
  function daysBetween(a, b) {
    return Math.round((startOfDay(b) - startOfDay(a)) / DAY);
  }
  function addDays(ts, n) {
    const d = new Date(ts);
    d.setDate(d.getDate() + n);
    return d.getTime();
  }
  function fmtDate(ts) { return frDate.format(new Date(ts)); }
  function fmtDateShort(ts) { return frDateShort.format(new Date(ts)); }
  function fmtDateTime(ts) { return frDateTime.format(new Date(ts)); }
  function fmtMonth(ts) { return frMonth.format(new Date(ts)).replace('.', ''); }
  function fmtDuration(ms) {
    const min = Math.round(ms / 60000);
    if (min < 60) return `${min} min`;
    const h = Math.floor(min / 60);
    const m = min % 60;
    return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')}`;
  }
  function fmtRelative(ts) {
    const d = daysBetween(ts, Date.now());
    if (d <= 0) return "aujourd'hui";
    if (d === 1) return 'hier';
    if (d < 7) return `il y a ${d} jours`;
    if (d < 31) return `il y a ${Math.floor(d / 7)} sem.`;
    return fmtDate(ts);
  }
  function plural(n, one, many) { return n > 1 ? many : one; }

  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  }

  function debounce(fn, wait) {
    let t;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), wait);
    };
  }

  /* Générateur pseudo-aléatoire déterministe (données de démonstration reproductibles) */
  function rng(seed) {
    let s = seed >>> 0 || 1;
    return function () {
      s ^= s << 13; s >>>= 0;
      s ^= s >> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }

  function normalizeText(s) {
    return (s || '')
      .toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[«»"“”'’`]/g, ' ')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function tokens(s) { return normalizeText(s).split(' ').filter(Boolean); }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function capitalize(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }

  /** Paramètres de requête du hash courant (#/route?x=1&y=2). */
  function query() {
    const hash = location.hash || '';
    const i = hash.indexOf('?');
    if (i === -1) return {};
    const out = {};
    for (const part of hash.slice(i + 1).split('&')) {
      if (!part) continue;
      const [k, v] = part.split('=');
      out[decodeURIComponent(k)] = decodeURIComponent(v || '');
    }
    return out;
  }

  function groupBy(arr, fn) {
    const m = new Map();
    for (const item of arr) {
      const k = fn(item);
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(item);
    }
    return m;
  }

  function sum(arr, fn) { return arr.reduce((a, x) => a + (fn ? fn(x) : x), 0); }

  function pct(a, b) { return b ? Math.round((a / b) * 100) : 0; }

  /** Origine publique des liens partagés : le site en ligne, même depuis l'application mobile. */
  function publicOrigin() { return window.PV_NATIVE?.publicOrigin || location.origin; }

  PV.util = {
    icon, h, frag, clear, ICONS,
    DAY, dayKey, startOfDay, daysBetween, addDays,
    fmtDate, fmtDateShort, fmtDateTime, fmtMonth, fmtDuration, fmtRelative,
    plural, clamp, uid, debounce, rng,
    normalizeText, tokens, escapeHtml, capitalize, groupBy, sum, pct, query, publicOrigin
  };
})(window.PV = window.PV || {});
