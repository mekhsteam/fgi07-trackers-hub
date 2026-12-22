  // ===== part1_core.js =====
/* FGIp07 · универсальный фронтенд трекера (vanilla JS, без сборки).
   Один код обслуживает 5 MVP: продажи, B2B-портал, задачи/канбан, склад, магазин с ЛК.
   Всё, что отличает приложения, описано в config.json. */
(function () {
  'use strict';

  // Базовый путь приложения: '' в корне домена и '/sales' и т. п., если приложение
  // размещено в подпапке (хаб из нескольких MVP в одном контейнере).
  const APP_BASE = (function () {
    try {
      const s = document.currentScript && document.currentScript.src;
      if (s) return new URL(s).pathname.replace(/\/static\/app\.js$/, '');
    } catch (e) {}
    return '';
  })();

  // ---------------------------------------------------------------- state
  let CONFIG = null;
  const state = {
    data: null, user: null, view: 'dashboard', settings: {}, cart: [], cartOpen: false,
    modal: null, bellOpen: false, sidebarOpen: false, dragId: null,
    ui: {
      search: '', project: '', assignee: '', priority: '', status: '', kind: '', cat: '',
      catQ: '', whQ: '', whZone: '', movesQ: '', clientId: null, productsPeriod: 28,
      reportFrom: '', reportTo: '', pricesClient: null
    }
  };

  // ---------------------------------------------------------------- icons
  const ICONS = {
    dashboard: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    board: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    box: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.3 7L12 12l8.7-5M12 22V12"/>',
    cart: '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6"/>',
    receipt: '<path d="M4 2h16v20l-3-2-3 2-3-2-3 2-3-2V2z"/><path d="M8 7h8M8 11h8M8 15h5"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    history: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9.5" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.55-1 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h.09a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v.09a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.55 1z"/>',
    bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
    moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
    x: '<path d="M18 6L6 18M6 6l12 12"/>',
    edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
    trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6"/>',
    print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
    chevronDown: '<path d="M6 9l6 6 6-6"/>',
    menu: '<path d="M3 12h18M3 6h18M3 18h18"/>',
    message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/>',
    chart: '<path d="M18 20V10M12 20V4M6 20v-6"/>',
    arrowRight: '<path d="M5 12h14M12 5l7 7-7 7"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    tag: '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><circle cx="7" cy="7" r="1.5"/>',
    folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
    refresh: '<path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
    truck: '<rect x="1" y="3" width="15" height="13" rx="1"/><path d="M16 8h4l3 3v5h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
    wallet: '<path d="M20 12V8H6a2 2 0 0 1 0-4h12v4"/><path d="M4 6v12a2 2 0 0 0 2 2h14v-4"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/>'
  };
  function icon(name, size) {
    const s = size || 18;
    return '<svg class="icon" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || ICONS.box) + '</svg>';
  }

  // ---------------------------------------------------------------- helpers
  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function isoDate(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function todayIso() { return isoDate(new Date()); }
  function parseIso(iso) { const p = String(iso).slice(0, 10).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2] || 1); }
  function addDaysIso(iso, days) { const d = parseIso(iso); d.setDate(d.getDate() + days); return isoDate(d); }
  function fmtDate(iso) { if (!iso) return '—'; const p = String(iso).slice(0, 10).split('-'); return p[2] + '.' + p[1] + '.' + p[0]; }
  function fmtDateShort(iso) { if (!iso) return '—'; const p = String(iso).slice(0, 10).split('-'); return p[2] + '.' + p[1]; }
  function fmtDateTime(dt) { if (!dt) return '—'; const s = String(dt); return fmtDate(s) + ' ' + s.slice(11, 16); }
  function timeAgo(dt) {
    if (!dt) return '';
    const d = new Date(String(dt).replace(' ', 'T'));
    const diff = Math.max(0, (Date.now() - d.getTime()) / 1000);
    if (diff < 60) return 'только что';
    if (diff < 3600) return Math.floor(diff / 60) + ' мин назад';
    if (diff < 86400) return Math.floor(diff / 3600) + ' ч назад';
    if (diff < 86400 * 7) return Math.floor(diff / 86400) + ' дн назад';
    return fmtDateShort(isoDate(d));
  }
  function hexA(hex, a) {
    const h = String(hex || '#64748b').replace('#', '');
    const f = h.length === 3 ? h.split('').map(function (c) { return c + c; }).join('') : h;
    const n = parseInt(f, 16);
    if (isNaN(n)) return 'rgba(100,116,139,' + a + ')';
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function num(v) { return Number(v || 0).toLocaleString('ru-RU'); }
  function money(v) {
    const n = Number(v || 0);
    if (state.settings.currency === 'thousands') {
      return (n / 1000).toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' тыс. ₽';
    }
    return Math.round(n).toLocaleString('ru-RU') + ' ₽';
  }
  function plural(n, forms) {
    const a = Math.abs(Number(n)) % 100, b = a % 10;
    if (a > 10 && a < 20) return forms[2];
    if (b > 1 && b < 5) return forms[1];
    if (b === 1) return forms[0];
    return forms[2];
  }
  function initials(name) {
    const p = String(name || '').trim().split(/\s+/);
    return ((p[0] || '?').slice(0, 1) + (p[1] ? p[1].slice(0, 1) : '')).toUpperCase();
  }
  function catColor(c) {
    const palette = ['#2563eb', '#0d9488', '#d97706', '#7c3aed', '#db2777', '#0891b2', '#65a30d', '#ea580c', '#4f46e5', '#be123c'];
    let h = 0; const s = String(c || '');
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 997;
    return palette[h % palette.length];
  }
  function catBadge(c) {
    const color = catColor(c);
    return '<span class="cat-badge" style="color:' + color + ';background:' + hexA(color, .12) + '">' + esc(c || 'Без категории') + '</span>';
  }

  // ---------------------------------------------------------------- config helpers
  function can(perm) {
    if (!state.user || !CONFIG) return false;
    const c = (CONFIG.roles[state.user.role] || {}).can || [];
    return c.indexOf('*') >= 0 || c.indexOf(perm) >= 0;
  }
  function canOrder() { return !!(state.user && (CONFIG.roles[state.user.role] || {}).can_order); }
  function roleLabel(role) { const r = CONFIG.roles[role] || {}; return r.label || role; }
  function userById(id) { return state.data.users.find(function (u) { return u.id === id; }) || null; }
  function userName(id) { const u = userById(id); return u ? u.name : '—'; }
  function statusById(id) { return (CONFIG.app.statuses || []).find(function (s) { return s.id === id; }) || null; }
  function priorityById(id) { return (CONFIG.app.priorities || []).find(function (p) { return p.id === id; }) || null; }
  function statusBadge(id) {
    const st = statusById(id);
    if (!st) return '';
    return '<span class="badge" style="color:' + st.color + ';background:' + hexA(st.color, .12) + '"><span class="dot"></span>' + esc(st.label) + '</span>';
  }
  function priorityBadge(id) {
    const p = priorityById(id);
    if (!p) return '';
    return '<span class="prio" style="color:' + p.color + ';background:' + hexA(p.color, .12) + '">' + esc(p.label) + '</span>';
  }
  function avatar(u, cls) {
    if (!u) return '';
    return '<span class="avatar ' + (cls || '') + '" style="background:' + esc(u.color || '#64748b') + '" title="' + esc(u.name) + '">' + esc(initials(u.name)) + '</span>';
  }
  function userInline(u, cls) {
    if (!u) return '<span class="muted">—</span>';
    return '<span class="user-inline">' + avatar(u, cls || 'avatar-sm') + '<span class="uname">' + esc(u.name) + '</span></span>';
  }
  function logoMark(cls) {
    return '<span class="logo-mark ' + (cls || '') + '">' + icon(CONFIG.brand.logoIcon || 'box', 20) + '</span>';
  }
  function settingsKey() { return 'fgi07:' + CONFIG.slug + ':settings'; }
  function cartKey() { return 'fgi07:' + CONFIG.slug + ':cart:' + (state.user ? state.user.id : 'guest'); }
  function loadSettings() {
    const def = { period: CONFIG.app.default_period || 28, currency: 'rub', theme: CONFIG.app.default_theme || 'light' };
    try {
      const raw = localStorage.getItem(settingsKey());
      state.settings = raw ? Object.assign(def, JSON.parse(raw)) : def;
    } catch (e) { state.settings = def; }
    if (!CONFIG.app.theme_toggle) state.settings.theme = CONFIG.app.default_theme || 'light';
  }
  function saveSettings() { try { localStorage.setItem(settingsKey(), JSON.stringify(state.settings)); } catch (e) {} }
  function applyTheme() { document.documentElement.dataset.theme = state.settings.theme === 'dark' ? 'dark' : 'light'; }
  function loadCart() {
    try {
      const raw = localStorage.getItem(cartKey());
      const arr = raw ? JSON.parse(raw) : [];
      state.cart = Array.isArray(arr) ? arr.filter(function (l) { return state.data.catalog.some(function (p) { return p.id === l.product_id; }); }) : [];
    } catch (e) { state.cart = []; }
  }
  function saveCart() { try { localStorage.setItem(cartKey(), JSON.stringify(state.cart)); } catch (e) {} }
  function cartCount() { return state.cart.reduce(function (s, l) { return s + Number(l.qty || 0); }, 0); }
  function applyBrand() {
    const b = CONFIG.brand || {};
    const root = document.documentElement.style;
    if (b.primary) root.setProperty('--primary', b.primary);
    if (b.primaryRgb) root.setProperty('--primary-rgb', b.primaryRgb);
    if (b.primaryDark) root.setProperty('--primary-dark', b.primaryDark);
    if (b.accent) root.setProperty('--accent', b.accent);
    document.title = CONFIG.app.title;
  }

  // ---------------------------------------------------------------- api
  async function api(path, opts) {
    const o = opts || {};
    const init = { method: o.method || 'GET', credentials: 'same-origin', headers: {} };
    if (o.body !== undefined) { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(o.body); }
    const res = await fetch(APP_BASE + path, init);
    let data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    if (!res.ok) {
      const err = new Error((data && data.error) || ('Ошибка запроса (' + res.status + ')'));
      err.status = res.status;
      throw err;
    }
    return data;
  }

  // ---------------------------------------------------------------- toast
  function showToast(msg, type) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (type || 'success');
    const ic = type === 'error' ? 'alert' : 'check';
    el.innerHTML = icon(ic, 17) + '<span>' + esc(msg) + '</span>';
    root.appendChild(el);
    setTimeout(function () { el.style.opacity = '0'; el.style.transform = 'translateY(8px)'; el.style.transition = '.2s'; }, 3200);
    setTimeout(function () { el.remove(); }, 3500);
  }

  // ---------------------------------------------------------------- login
  function renderLogin() {
    const app = document.getElementById('app');
    const b = CONFIG.app;
    const demos = (CONFIG.demo_accounts || []).map(function (d, i) {
      return '<button type="button" class="demo-card" data-action="demo-login" data-idx="' + i + '">' +
        '<span class="logo-mark" style="width:34px;height:34px;border-radius:10px;background:' + esc(d.color || 'var(--primary)') + ';box-shadow:none">' + icon('user', 17) + '</span>' +
        '<span><span class="dname">' + esc(d.name) + '</span><br><span class="drole">' + esc(d.role_label) + (d.title ? ' · ' + esc(d.title) : '') + '</span></span>' +
        '<span class="dgo">Войти ' + icon('arrowRight', 15) + '</span></button>';
    }).join('');
    const points = (b.login_points || []).map(function (p) {
      return '<li><span class="tick">' + icon('check', 13) + '</span><span>' + esc(p) + '</span></li>';
    }).join('');
    app.innerHTML =
      '<div class="login">' +
        '<div class="login-brand">' +
          '<div class="login-logo">' + logoMark('lg') + '<span>' + esc(b.title) + '</span></div>' +
          '<div><h1>' + esc(b.headline || b.title) + '</h1><p class="lead" style="margin-top:14px">' + esc(b.tagline) + '</p></div>' +
          '<ul class="login-points">' + points + '</ul>' +
          '<div class="login-foot">Учебный MVP по реальному заказу · демо-данные вымышленные</div>' +
        '</div>' +
        '<div class="login-panel">' +
          '<form class="login-card" data-form="login" novalidate>' +
            '<div><h2>Вход в систему</h2><p class="muted small" style="margin-top:4px">Введите e-mail и пароль или выберите демо-доступ ниже</p></div>' +
            '<div class="field"><label for="login-email">E-mail</label><input class="input" id="login-email" name="email" type="email" autocomplete="username" placeholder="name@company.ru" required></div>' +
            '<div class="field"><label for="login-pass">Пароль</label><input class="input" id="login-pass" name="password" type="password" autocomplete="current-password" placeholder="••••••••" required></div>' +
            '<div class="form-error" id="login-error"></div>' +
            '<button class="btn btn-primary btn-block" type="submit">Войти</button>' +
          '</form>' +
          '<div class="demo-list"><div class="demo-title">Демо-доступы · нажмите, чтобы войти</div>' + demos + '</div>' +
        '</div>' +
      '</div>';
  }

  async function doLogin(email, password) {
    try {
      await api('/api/login', { method: 'POST', body: { email: email, password: password } });
      await loadBootstrap();
      afterLogin();
    } catch (e) {
      const el = document.getElementById('login-error');
      if (el) el.textContent = e.message || 'Не удалось войти';
      else showToast(e.message, 'error');
    }
  }

  async function loadBootstrap() {
    state.data = await api('/api/bootstrap');
    state.user = state.data.user;
  }

  function afterLogin() {
    loadSettings();
    applyTheme();
    loadCart();
    state.view = 'dashboard';
    state.modal = null; state.cartOpen = false; state.bellOpen = false; state.sidebarOpen = false;
    render();
  }

  async function logout() {
    try { await api('/api/logout', { method: 'POST' }); } catch (e) {}
    state.user = null; state.data = null; state.modal = null; state.cartOpen = false; state.cart = []; state.bellOpen = false;
    renderLogin();
  }

  // ---------------------------------------------------------------- shell
  function navItems() {
    const f = CONFIG.app.features || {};
    const L = CONFIG.app.labels || {};
    const items = [];
    if (f.dashboard) items.push({ id: 'dashboard', label: L.dashboard || 'Обзор', icon: 'dashboard' });
    if (f.board && can('view.all')) items.push({ id: 'board', label: L.board || 'Канбан', icon: 'board' });
    if (f.list && can('view.all')) items.push({ id: 'list', label: L.list || 'Список', icon: 'list' });
    if (f.weeks) items.push({ id: 'weeks', label: 'Недели', icon: 'calendar' });
    if (f.products) items.push({ id: 'products', label: 'Товары', icon: 'chart' });
    if (f.catalog) items.push({ id: 'catalog', label: L.catalog || 'Каталог', icon: 'box' });
    if (f.orders) items.push({ id: 'orders', label: canOrder() ? 'Мои заказы' : (L.orders || 'Заказы'), icon: 'receipt' });
    if (f.warehouse) items.push({ id: 'warehouse', label: 'Поиск по складу', icon: 'search' });
    if (f.moves) items.push({ id: 'moves', label: 'История операций', icon: 'history' });
    if (f.reports) items.push({ id: 'reports', label: 'Отчёты', icon: 'chart' });
    if (f.prices && can('price.manage')) items.push({ id: 'prices', label: 'Клиенты и цены', icon: 'tag' });
    if (f.import && can('import')) items.push({ id: 'import', label: L.import || 'Импорт из Битрикс24', icon: 'upload' });
    if (f.team && can('user.manage')) items.push({ id: 'team', label: 'Команда', icon: 'users' });
    if (f.settings) items.push({ id: 'settings', label: 'Настройки', icon: 'settings' });
    return items;
  }

  function viewMeta() {
    const v = state.view, L = CONFIG.app.labels || {}, f = CONFIG.app.features || {};
    const kind = CONFIG.app.item_kind;
    const addBtn = function (action, label) {
      return '<button class="btn btn-primary" data-action="' + action + '">' + icon('plus', 17) + '<span class="btn-label">' + esc(label) + '</span></button>';
    };
    switch (v) {
      case 'dashboard': {
        let actions = '';
        if (kind === 'sale' && can('item.create')) actions = addBtn('add-sale', 'Добавить продажу');
        else if (kind === 'task' && can('item.create')) actions = addBtn('add-task', 'Новая задача');
        else if (kind === 'order' && canOrder()) actions = '<button class="btn btn-primary" data-action="nav" data-view="catalog">' + icon('box', 17) + '<span class="btn-label">В каталог</span></button>';
        else if (kind === 'order' && can('item.create')) actions = '';
        return { title: L.dashboard || 'Обзор', sub: CONFIG.app.tagline, actions: actions };
      }
      case 'board':
        return { title: L.board || 'Канбан', sub: 'Перетаскивайте карточки между колонками или меняйте статус в карточке', actions: can('item.create') ? addBtn('add-task', L.add_item || 'Новая задача') : '' };
      case 'list':
        return { title: L.list || 'Список', sub: 'Все записи с фильтрами и выгрузкой', actions: (kind === 'sale' && can('item.create')) ? addBtn('add-sale', 'Добавить продажу') : '' };
      case 'catalog':
        return { title: 'Каталог', sub: 'Актуальные остатки и цены', actions: can('catalog.manage') ? addBtn('add-product', 'Добавить товар') : '' };
      case 'orders':
        return { title: canOrder() ? 'Мои заказы' : 'Заказы', sub: canOrder() ? 'История заказов и статусы обработки' : 'Все заказы клиентов и статусы обработки', actions: canOrder() ? '<button class="btn btn-primary" data-action="nav" data-view="catalog">' + icon('box', 17) + '<span class="btn-label">В каталог</span></button>' : '' };
      case 'weeks': return { title: 'Недели', sub: 'Выручка, количество продаж и динамика по неделям', actions: '' };
      case 'products': return { title: 'Товары', sub: 'Рейтинг продаж по товарам за период', actions: '' };
      case 'warehouse': return { title: 'Поиск по складу', sub: 'Точное местоположение товара: стеллаж и ячейка', actions: can('catalog.manage') ? addBtn('add-product', 'Добавить товар') : '' };
      case 'moves': return { title: 'История операций', sub: 'Кто, когда и куда перемещал товар', actions: '' };
      case 'reports': return { title: 'Отчёты', sub: 'Список заказов и итоговая сумма за выбранный период', actions: '' };
      case 'prices': return { title: 'Клиенты и цены', sub: 'Персональные прайс-листы для постоянных клиентов', actions: '' };
      case 'team': return { title: 'Команда', sub: 'Пользователи, роли и права доступа', actions: can('user.manage') ? addBtn('add-user', 'Пользователь') : '' };
      case 'settings': return { title: 'Настройки', sub: 'Период отображения, единицы сумм и тема оформления', actions: '' };
      case 'import': return { title: L.import || 'Импорт из Битрикс24', sub: 'Перенос задач и проектов из выгрузки CSV в трекер', actions: '' };
    }
    return { title: CONFIG.app.title, sub: '', actions: '' };
  }

  function topbarActions() {
    const meta = viewMeta();
    const cart = (canOrder() && (CONFIG.app.features || {}).cart)
      ? '<button class="btn btn-outline cart-btn" data-action="toggle-cart" title="Корзина">' + icon('cart', 17) + '<span class="btn-label">Корзина</span>' + (cartCount() ? '<span class="cart-count">' + cartCount() + '</span>' : '') + '</button>'
      : '';
    return meta.actions + cart;
  }

  function bellHtml() {
    const list = (state.data.notifications || []).slice(0, 12);
    const unread = list.filter(function (n) { return !n.read; }).length;
    let pop = '';
    if (state.bellOpen) {
      const rows = list.length ? list.map(function (n) {
        return '<div class="notif-item ' + (n.read ? 'read' : 'unread') + '"><span class="n-dot"></span><div><div>' + esc(n.text) + '</div><div class="notif-time">' + timeAgo(n.created_at) + '</div></div></div>';
      }).join('') : '<div class="empty" style="padding:22px"><div class="e-text">Уведомлений пока нет</div></div>';
      pop = '<div class="popover"><div class="popover-head"><b>Уведомления</b>' + (unread ? '<button class="btn-link small" data-action="read-notifications">Прочитать все</button>' : '<span class="muted small">все прочитаны</span>') + '</div><div class="notif-list">' + rows + '</div></div>';
    }
    return '<div class="notif-wrap"><button class="icon-btn" data-action="toggle-bell" aria-label="Уведомления">' + icon('bell') + (unread ? '<span class="dot-badge">' + unread + '</span>' : '') + '</button>' + pop + '</div>';
  }

  function themeToggleHtml() {
    if (!CONFIG.app.theme_toggle) return '';
    const dark = state.settings.theme === 'dark';
    return '<button class="icon-btn" data-action="toggle-theme" title="Светлая / тёмная тема" aria-label="Сменить тему">' + icon(dark ? 'sun' : 'moon') + '</button>';
  }

  function render() {
    if (!state.user || !state.data) { renderLogin(); return; }
    const items = navItems();
    if (!items.some(function (i) { return i.id === state.view; })) state.view = items.length ? items[0].id : 'dashboard';
    const meta = viewMeta();
    const nav = items.map(function (it) {
      return '<a class="nav-item ' + (state.view === it.id ? 'active' : '') + '" data-action="nav" data-view="' + it.id + '">' + icon(it.icon, 18) + '<span>' + esc(it.label) + '</span>' +
        (it.id === 'catalog' && canOrder() && cartCount() ? '<span class="nav-count">' + cartCount() + '</span>' : '') + '</a>';
    }).join('');
    const u = state.user;
    const app = document.getElementById('app');
    app.innerHTML =
      '<div class="layout">' +
        (state.sidebarOpen ? '<div class="sidebar-overlay" data-action="close-sidebar"></div>' : '') +
        '<aside class="sidebar ' + (state.sidebarOpen ? 'open' : '') + '">' +
          '<div class="side-brand">' + logoMark() + '<div><div class="side-title">' + esc(CONFIG.app.title) + '</div><div class="side-sub">' + esc(CONFIG.app.short || '') + '</div></div>' +
            '<button class="icon-btn side-close" data-action="close-sidebar" aria-label="Закрыть меню">' + icon('x') + '</button></div>' +
          '<nav class="side-nav">' + nav + '</nav>' +
          '<div class="side-user">' + avatar(u) + '<div style="min-width:0"><div class="uname">' + esc(u.name) + '</div><div class="urole">' + esc(roleLabel(u.role)) + (u.title ? ' · ' + esc(u.title) : '') + '</div></div>' +
            '<button class="icon-btn" data-action="logout" title="Выйти">' + icon('logout', 17) + '</button></div>' +
        '</aside>' +
        '<div class="main">' +
          '<header class="topbar">' +
            '<button class="icon-btn menu-btn" data-action="open-sidebar" aria-label="Меню">' + icon('menu') + '</button>' +
            '<div class="tb-title"><h1>' + esc(meta.title) + '</h1>' + (meta.sub ? '<div class="sub">' + esc(meta.sub) + '</div>' : '') + '</div>' +
            '<div class="topbar-actions">' + topbarActions() + bellHtml() + themeToggleHtml() + '</div>' +
          '</header>' +
          '<div class="view" id="view">' + renderView() + '</div>' +
        '</div>' +
      '</div>';
    renderOverlays();
    afterRenderView();
  }

  function renderViewArea(focusId) {
    const view = document.getElementById('view');
    if (!view) return;
    view.innerHTML = renderView();
    afterRenderView();
    if (focusId) {
      const el = document.getElementById(focusId);
      if (el) { el.focus(); try { el.setSelectionRange(el.value.length, el.value.length); } catch (e) {} }
    }
  }

  async function refresh() {
    try {
      state.data = await api('/api/bootstrap');
      state.user = state.data.user;
    } catch (e) {
      if (e.status === 401) { await logout(); return; }
      showToast(e.message, 'error'); return;
    }
    render();
  }

  // ===== part2_dashboard.js =====
  // ---------------------------------------------------------------- sales helpers
  function sales() {
    return (state.data.items || []).filter(function (i) { return i.meta && i.meta.sold_at; }).map(function (i) {
      return {
        id: i.id, product: i.meta.product || i.title, category: i.meta.category || 'Без категории',
        qty: Number(i.meta.qty || 1), price: Number(i.meta.price || i.amount || 0), amount: Number(i.amount || 0),
        date: String(i.meta.sold_at).slice(0, 10), note: i.meta.note || i.description || '', raw: i
      };
    });
  }
  function sumBy(arr, fn) { return arr.reduce(function (s, x) { return s + Number(fn(x) || 0); }, 0); }
  function inRange(sale, fromIso, toIso) { return sale.date >= fromIso && sale.date <= toIso; }
  function weekRange(offset) {
    const to = addDaysIso(todayIso(), -7 * (offset || 0));
    return { from: addDaysIso(to, -6), to: to };
  }
  function deltaHtml(cur, prev) {
    if (!prev) {
      if (!cur) return '<span class="delta flat">0%</span>';
      return '<span class="delta up">+100%</span>';
    }
    const pct = Math.round((cur - prev) / prev * 100);
    const cls = pct > 0 ? 'up' : (pct < 0 ? 'down' : 'flat');
    return '<span class="delta ' + cls + '">' + (pct > 0 ? '+' : '') + pct + '%</span>';
  }
  function statCard(label, value, sub, ic, tone) {
    const style = tone ? ' style="background:' + hexA(tone, .12) + ';color:' + tone + '"' : '';
    return '<div class="stat-card"><div class="s-top"><span class="s-label">' + esc(label) + '</span><span class="s-icon"' + style + '>' + icon(ic || 'chart', 18) + '</span></div>' +
      '<div class="s-value">' + value + '</div><div class="s-sub">' + (sub || '') + '</div></div>';
  }
  function emptyBlock(ic, title, text, btn) {
    return '<div class="empty"><div class="e-icon">' + icon(ic || 'box', 22) + '</div><div class="e-title">' + esc(title) + '</div>' + (text ? '<div class="e-text">' + esc(text) + '</div>' : '') + (btn || '') + '</div>';
  }

  // ---------------------------------------------------------------- dashboard widgets
  const WIDGETS = {
    sales_metrics: function () {
      const all = sales();
      const w = weekRange(0), pw = weekRange(1);
      const cur = all.filter(function (s) { return inRange(s, w.from, w.to); });
      const prev = all.filter(function (s) { return inRange(s, pw.from, pw.to); });
      const curRev = sumBy(cur, function (s) { return s.amount; });
      const prevRev = sumBy(prev, function (s) { return s.amount; });
      const monthStart = todayIso().slice(0, 8) + '01';
      const monthRev = sumBy(all.filter(function (s) { return s.date >= monthStart && s.date <= todayIso(); }), function (s) { return s.amount; });
      const monthName = new Date().toLocaleString('ru-RU', { month: 'long' });
      const html = '<div class="stats-grid">' +
        statCard('Продаж за неделю', num(cur.length) + ' <span style="font-size:14px;font-weight:600;color:var(--muted)">' + plural(cur.length, ['чек', 'чека', 'чеков']) + '</span>', 'к прошлой неделе ' + deltaHtml(cur.length, prev.length), 'receipt') +
        statCard('Выручка за неделю', money(curRev), deltaHtml(curRev, prevRev) + ' <span>к прошлой неделе</span>', 'wallet', CONFIG.brand.primary) +
        statCard('Товаров продано', num(sumBy(cur, function (s) { return s.qty; })) + ' <span style="font-size:14px;font-weight:600;color:var(--muted)">шт.</span>', 'за последние 7 дней', 'box', '#0d9488') +
        statCard('Итого за месяц', money(monthRev), 'за ' + monthName + ' (с 1 числа)', 'chart', '#d97706') +
        '</div>';
      return { cls: 'span-12', html: html };
    },
    revenue_chart: function () {
      const days = Number(state.settings.period || CONFIG.app.default_period || 28);
      const all = sales();
      const map = {};
      all.forEach(function (s) { map[s.date] = (map[s.date] || 0) + s.amount; });
      const arr = [];
      for (let i = days - 1; i >= 0; i--) {
        const iso = addDaysIso(todayIso(), -i);
        arr.push({ iso: iso, sum: map[iso] || 0 });
      }
      const max = Math.max.apply(null, arr.map(function (x) { return x.sum; }).concat([1]));
      const step = days <= 7 ? 1 : (days <= 14 ? 2 : 7);
      const total = sumBy(arr, function (x) { return x.sum; });
      const best = arr.reduce(function (a, b) { return b.sum > a.sum ? b : a; }, arr[0] || { iso: todayIso(), sum: 0 });
      const avg = total / days;
      const bars = arr.map(function (x, i) {
        const pct = x.sum > 0 ? Math.max(4, Math.round(x.sum / max * 100)) : 0;
        const showLabel = ((days - 1 - i) % step === 0);
        return '<div class="bar-col"><div class="bar ' + (x.sum ? '' : 'zero') + '" style="height:' + (x.sum ? pct : 2) + '%" data-tip="' + fmtDateShort(x.iso) + ' · ' + esc(money(x.sum)) + '"></div>' +
          '<div class="bar-label">' + (showLabel ? fmtDateShort(x.iso) : '') + '</div></div>';
      }).join('');
      const html = '<div class="card"><div class="card-head"><div><h3>Выручка по дням</h3><div class="sub">Последние ' + days + ' ' + plural(days, ['день', 'дня', 'дней']) + ' · наведите на столбец</div></div>' +
        '<button class="btn btn-sm btn-outline" data-action="nav" data-view="settings">' + icon('settings', 15) + ' Период</button></div>' +
        '<div class="card-body"><div class="bars">' + bars + '</div>' +
        '<div class="chart-meta"><div><div class="cm-label">Выручка за период</div><div class="cm-value">' + money(total) + '</div></div>' +
        '<div><div class="cm-label">В среднем за день</div><div class="cm-value">' + money(avg) + '</div></div>' +
        '<div><div class="cm-label">Лучший день</div><div class="cm-value">' + fmtDateShort(best.iso) + ' · ' + money(best.sum) + '</div></div></div></div></div>';
      return { cls: 'span-8', html: html };
    },
    top_products_week: function () {
      const w = weekRange(0);
      const rows = {};
      sales().filter(function (s) { return inRange(s, w.from, w.to); }).forEach(function (s) {
        const k = s.product;
        if (!rows[k]) rows[k] = { product: k, category: s.category, qty: 0, sum: 0 };
        rows[k].qty += s.qty; rows[k].sum += s.amount;
      });
      const list = Object.keys(rows).map(function (k) { return rows[k]; }).sort(function (a, b) { return b.qty - a.qty; }).slice(0, 5);
      const body = list.length ? '<div class="table-wrap"><table class="table"><thead><tr><th>Товар</th><th class="right">Кол-во</th><th class="right">Сумма</th></tr></thead><tbody>' +
        list.map(function (r) {
          return '<tr><td><div class="cell-main">' + esc(r.product) + '</div><div style="margin-top:4px">' + catBadge(r.category) + '</div></td><td class="right num">' + num(r.qty) + ' шт.</td><td class="right num">' + money(r.sum) + '</td></tr>';
        }).join('') + '</tbody></table></div>'
        : emptyBlock('box', 'На этой неделе продаж пока нет', 'Добавьте первую продажу — блок заполнится автоматически.');
      const html = '<div class="card" style="height:100%"><div class="card-head"><div><h3>Товары недели</h3><div class="sub">' + fmtDateShort(w.from) + ' — ' + fmtDateShort(w.to) + '</div></div>' +
        (can('item.create') ? '<button class="btn btn-sm btn-primary" data-action="add-sale">' + icon('plus', 15) + ' Продажа</button>' : '') + '</div>' +
        '<div class="card-body" style="padding-left:0;padding-right:0">' + body + '</div></div>';
      return { cls: 'span-4', html: html };
    },
    recent_sales: function () {
      const list = sales().sort(function (a, b) { return a.date < b.date ? 1 : (a.date > b.date ? -1 : b.id - a.id); }).slice(0, 6);
      const body = list.length ? '<div class="table-wrap"><table class="table"><thead><tr><th>Дата</th><th>Товар</th><th class="right">Кол-во</th><th class="right">Сумма</th></tr></thead><tbody>' +
        list.map(function (s) {
          return '<tr class="clickable" data-action="open-item" data-id="' + s.id + '"><td class="nowrap muted">' + fmtDateShort(s.date) + '</td><td><div class="cell-main">' + esc(s.product) + '</div><div class="cell-sub">' + esc(s.category) + '</div></td><td class="right num">' + num(s.qty) + '</td><td class="right num">' + money(s.amount) + '</td></tr>';
        }).join('') + '</tbody></table></div>'
        : emptyBlock('receipt', 'Продаж пока нет', 'Нажмите «Добавить продажу», чтобы внести первую запись.');
      const html = '<div class="card"><div class="card-head"><div><h3>Последние продажи</h3><div class="sub">Свежие записи за всё время</div></div>' +
        '<button class="btn-link small" data-action="nav" data-view="list">Все продажи →</button></div><div class="card-body" style="padding-left:0;padding-right:0">' + body + '</div></div>';
      return { cls: 'span-7', html: html };
    },
    activity: function () {
      if (!can('view.all')) return null;
      const rows = (state.data.activity || []).slice(0, 9);
      const body = rows.length ? '<div class="feed">' + rows.map(function (a) {
        const u = userById(a.user_id);
        return '<div class="feed-item">' + (u ? avatar(u, 'avatar-sm') : '') + '<div><div class="feed-text">' + esc(a.text) + '</div><div class="feed-time">' + (u ? esc(u.name) + ' · ' : '') + timeAgo(a.created_at) + '</div></div></div>';
      }).join('') + '</div>' : emptyBlock('history', 'Событий пока нет', 'Здесь появится история действий команды.');
      const html = '<div class="card" style="height:100%"><div class="card-head"><div><h3>Лента событий</h3><div class="sub">Что происходило в системе</div></div></div><div class="card-body">' + body + '</div></div>';
      return { cls: 'span-5', html: html };
    },
    order_stats: function () {
      const orders = (state.data.items || []).filter(function (i) { return i.meta && i.meta.lines; });
      const cancelIds = CONFIG.app.cancel_statuses || [];
      const doneIds = CONFIG.app.done_statuses || [];
      const active = orders.filter(function (o) { return cancelIds.indexOf(o.status) < 0 && doneIds.indexOf(o.status) < 0; });
      const staff = can('view.all');
      const monthStart = todayIso().slice(0, 8) + '01';
      const monthOrders = orders.filter(function (o) { return String(o.created_at).slice(0, 10) >= monthStart && cancelIds.indexOf(o.status) < 0; });
      const newCount = orders.filter(function (o) { return o.status === (CONFIG.app.statuses[0] || {}).id; }).length;
      const cards = staff
        ? statCard('Всего заказов', num(orders.length), 'новых: ' + newCount + ' · в работе: ' + active.length, 'receipt', CONFIG.brand.primary) +
          statCard('В работе', num(active.length), 'сумма ' + money(sumBy(active, function (o) { return o.amount; })), 'truck', '#d97706') +
          statCard('Оформлено за месяц', num(monthOrders.length), 'на сумму ' + money(sumBy(monthOrders, function (o) { return o.amount; })), 'wallet', '#0d9488') +
          statCard('Позиций в каталоге', num(state.data.catalog.length), 'актуальные остатки', 'box', '#7c3aed')
        : statCard('Мои заказы', num(orders.length), 'в работе: ' + active.length, 'receipt', CONFIG.brand.primary) +
          statCard('В работе', num(active.length), 'ожидают обработки или доставки', 'truck', '#d97706') +
          statCard('Сумма за месяц', money(sumBy(monthOrders, function (o) { return o.amount; })), 'заказов за месяц: ' + monthOrders.length, 'wallet', '#0d9488') +
          statCard('Позиций в каталоге', num(state.data.catalog.length), 'цены и остатки обновлены', 'box', '#7c3aed');
      return { cls: 'span-12', html: '<div class="stats-grid">' + cards + '</div>' };
    },
    recent_orders: function () {
      const orders = (state.data.items || []).filter(function (i) { return i.meta && i.meta.lines; })
        .sort(function (a, b) { return String(b.created_at) < String(a.created_at) ? -1 : 1; }).slice(0, 7);
      const staff = can('view.all');
      const body = orders.length ? '<div class="table-wrap"><table class="table"><thead><tr><th>Заказ</th>' + (staff ? '<th>Клиент</th>' : '') + '<th>Дата</th><th class="right">Позиций</th><th class="right">Сумма</th><th>Статус</th></tr></thead><tbody>' +
        orders.map(function (o) {
          const qty = sumBy(o.meta.lines || [], function (l) { return l.qty; });
          return '<tr class="clickable" data-action="open-item" data-id="' + o.id + '"><td class="cell-main">' + esc(o.title) + '</td>' + (staff ? '<td>' + esc(userName(o.client_id)) + '</td>' : '') +
            '<td class="nowrap muted">' + fmtDateShort(o.created_at) + '</td><td class="right num">' + num(qty) + '</td><td class="right num">' + money(o.amount) + '</td><td>' + statusBadge(o.status) + '</td></tr>';
        }).join('') + '</tbody></table></div>'
        : emptyBlock('receipt', 'Заказов пока нет', canOrder() ? 'Перейдите в каталог и оформите первый заказ.' : 'Заказы клиентов появятся здесь сразу после оформления.');
      const html = '<div class="card"><div class="card-head"><div><h3>' + (staff ? 'Последние заказы' : 'Мои последние заказы') + '</h3><div class="sub">Статусы обновляются менеджером</div></div>' +
        '<button class="btn-link small" data-action="nav" data-view="orders">' + (staff ? 'Все заказы' : 'Все мои заказы') + ' →</button></div><div class="card-body" style="padding-left:0;padding-right:0">' + body + '</div></div>';
      return { cls: staff ? 'span-7' : 'span-12', html: html };
    },
    quick_catalog: function () {
      if (!canOrder()) return null;
      const prods = state.data.catalog.slice(0, 6);
      const cards = prods.map(function (p) { return prodCard(p, true); }).join('');
      return { cls: 'span-12', html: '<div class="card"><div class="card-head"><div><h3>Быстрый заказ</h3><div class="sub">Популярные позиции из каталога</div></div>' +
        '<button class="btn btn-sm btn-outline" data-action="nav" data-view="catalog">Весь каталог ' + icon('arrowRight', 15) + '</button></div><div class="card-body"><div class="prod-grid">' + cards + '</div></div></div>' };
    },
    task_stats: function () {
      const tasks = state.data.items || [];
      const cancelIds = CONFIG.app.cancel_statuses || [];
      const doneIds = CONFIG.app.done_statuses || [];
      const open = tasks.filter(function (t) { return cancelIds.indexOf(t.status) < 0 && doneIds.indexOf(t.status) < 0; });
      const inWork = tasks.filter(function (t) { return t.status === 'inprogress' || t.status === 'review'; });
      const overdue = open.filter(function (t) { return t.due_date && t.due_date < todayIso(); });
      const done = tasks.filter(function (t) { return doneIds.indexOf(t.status) >= 0; });
      const pct = tasks.length ? Math.round(done.length / tasks.length * 100) : 0;
      const cards = statCard('Всего задач', num(tasks.length), 'в ' + num(state.data.projects.length) + ' ' + plural(state.data.projects.length, ['проекте', 'проектах', 'проектах']), 'list', CONFIG.brand.primary) +
        statCard('В работе', num(inWork.length), 'включая проверку', 'refresh', '#2563eb') +
        statCard('Просрочено', num(overdue.length), overdue.length ? 'требуют внимания' : 'сроки соблюдаются', 'alert', overdue.length ? '#dc2626' : '#16a34a') +
        statCard('Готово', num(done.length), pct + '% от всех задач', 'check', '#16a34a');
      const segs = (CONFIG.app.statuses || []).map(function (st) {
        const n = tasks.filter(function (t) { return t.status === st.id; }).length;
        return n ? '<span style="width:' + (n / Math.max(tasks.length, 1) * 100) + '%;background:' + st.color + '"></span>' : '';
      }).join('');
      const legend = (CONFIG.app.statuses || []).map(function (st) {
        const n = tasks.filter(function (t) { return t.status === st.id; }).length;
        return '<span class="legend-item"><span class="chip-dot" style="background:' + st.color + '"></span>' + esc(st.label) + ' <b>' + n + '</b></span>';
      }).join('');
      const html = '<div class="stats-grid">' + cards + '</div>' +
        '<div class="card card-pad" style="margin-top:16px"><div class="row-between" style="margin-bottom:10px"><b style="font-size:13.5px">Распределение по статусам</b><span class="muted small">' + num(tasks.length) + ' ' + plural(tasks.length, ['задача', 'задачи', 'задач']) + '</span></div>' +
        '<div class="pbar" style="height:12px">' + segs + '</div><div class="legend">' + legend + '</div></div>';
      return { cls: 'span-12', html: html };
    },
    my_tasks: function () {
      const doneIds = CONFIG.app.done_statuses || [];
      const mine = (state.data.items || []).filter(function (t) { return t.assignee_id === state.user.id && doneIds.indexOf(t.status) < 0; })
        .sort(function (a, b) { return (a.due_date || '9999') < (b.due_date || '9999') ? -1 : 1; }).slice(0, 8);
      const body = mine.length ? '<div class="list-rows">' + mine.map(function (t) {
        const overdue = t.due_date && t.due_date < todayIso();
        const pr = t.project_id ? (state.data.projects.find(function (p) { return p.id === t.project_id; }) || {}) : {};
        return '<div class="list-row" data-action="open-item" data-id="' + t.id + '"><span class="chip-dot" style="background:' + (statusById(t.status) || {}).color + '"></span>' +
          '<div style="min-width:0"><div class="lr-title">' + esc(t.title) + '</div><div class="lr-sub">' + esc(pr.name || 'Без проекта') + (t.due_date ? ' · срок ' + fmtDateShort(t.due_date) : '') + '</div></div>' +
          '<div class="lr-side">' + priorityBadge(t.priority) + (overdue ? '<span class="badge" style="color:#dc2626;background:rgba(220,38,38,.1)">Просрочено</span>' : '') + '</div></div>';
      }).join('') + '</div>'
        : emptyBlock('check', 'На вас нет активных задач', 'Назначенные задачи появятся в этом списке.');
      const html = '<div class="card"><div class="card-head"><div><h3>Мои задачи</h3><div class="sub">Назначены на ' + esc(state.user.name) + '</div></div>' +
        '<button class="btn-link small" data-action="nav" data-view="board">Открыть канбан →</button></div><div class="card-body">' + body + '</div></div>';
      return { cls: 'span-7', html: html };
    },
    warehouse_stats: function () {
      const cat = state.data.catalog || [];
      const total = sumBy(cat, function (p) { return p.stock; });
      const reserved = sumBy(cat, function (p) { return p.reserved; });
      const low = cat.filter(function (p) { return p.stock <= 0 || (p.min_stock > 0 && p.stock <= p.min_stock); });
      const cats = {};
      cat.forEach(function (p) { cats[p.category || '—'] = 1; });
      const cards = statCard('Позиций в каталоге', num(cat.length), num(Object.keys(cats).length) + ' ' + plural(Object.keys(cats).length, ['категория', 'категории', 'категорий']), 'box', CONFIG.brand.primary) +
        statCard('Всего на складе', num(total) + ' <span style="font-size:14px;font-weight:600;color:var(--muted)">шт.</span>', 'в брони: ' + num(reserved) + ' шт.', 'package', '#0d9488') +
        statCard('Свободно к отгрузке', num(total - reserved) + ' <span style="font-size:14px;font-weight:600;color:var(--muted)">шт.</span>', 'за вычетом броней', 'truck', '#2563eb') +
        statCard('Требует пополнения', num(low.length), low.length ? 'остаток на минимуме или ниже' : 'все позиции в норме', 'alert', low.length ? '#d97706' : '#16a34a');
      const html = '<div class="stats-grid">' + cards + '</div>' +
        '<div class="card card-pad" style="margin-top:16px"><div style="font-weight:700;font-size:14px;margin-bottom:4px">Быстрый поиск товара</div>' +
        '<div class="muted small" style="margin-bottom:10px">Введите название, артикул или ячейку — например, «A-01-2» или «кабель»</div>' +
        '<form class="quick-search-big" data-form="wh-quick"><div class="search-wrap">' + icon('search', 19) + '<input class="input" name="q" placeholder="Что найти на складе?" autocomplete="off"></div>' +
        '<button class="btn btn-primary" type="submit">' + icon('search', 17) + ' Найти</button></form></div>';
      return { cls: 'span-12', html: html };
    },
    low_stock: function () {
      const low = (state.data.catalog || []).filter(function (p) { return p.stock <= 0 || (p.min_stock > 0 && p.stock <= p.min_stock); })
        .sort(function (a, b) { return a.stock - b.stock; });
      const body = low.length ? '<div class="table-wrap"><table class="table"><thead><tr><th>Товар</th><th>Ячейка</th><th class="right">Остаток</th><th class="right">Минимум</th><th></th></tr></thead><tbody>' +
        low.map(function (p) {
          const st = stockStatus(p);
          return '<tr><td><div class="cell-main">' + esc(p.name) + '</div><div class="cell-sub">' + esc(p.sku) + '</div></td><td>' + locationBadge(p.location) + '</td>' +
            '<td class="right num ' + st.cls + '">' + num(p.stock) + ' ' + esc(p.unit) + '</td><td class="right num muted">' + num(p.min_stock) + '</td>' +
            '<td class="right">' + (can('stock.move') ? '<button class="btn btn-sm btn-outline" data-action="stock-op" data-id="' + p.id + '" data-kind="receive">' + icon('plus', 14) + ' Пополнить</button>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div>'
        : emptyBlock('check', 'Все позиции в норме', 'Товары с остатком на минимуме или ниже появятся здесь.');
      const html = '<div class="card"><div class="card-head"><div><h3>Требует пополнения</h3><div class="sub">Остаток достиг минимального значения</div></div>' +
        '<button class="btn-link small" data-action="nav" data-view="warehouse">Весь склад →</button></div><div class="card-body" style="padding-left:0;padding-right:0">' + body + '</div></div>';
      return { cls: 'span-7', html: html };
    },
    recent_moves: function () {
      const rows = (state.data.moves || []).slice(0, 7);
      const body = rows.length ? '<div class="feed">' + rows.map(function (m) {
        const k = moveKind(m.kind);
        return '<div class="feed-item"><span class="s-icon" style="width:32px;height:32px;border-radius:9px;background:' + hexA(k.color, .12) + ';color:' + k.color + ';display:inline-flex;align-items:center;justify-content:center;flex:none">' + icon(k.icon, 16) + '</span>' +
          '<div><div class="feed-text"><b>' + esc(m.product_name) + '</b> — ' + esc(k.label.toLowerCase()) + ', ' + num(m.qty) + ' ' + esc(m.unit) + '</div>' +
          '<div class="feed-time">' + esc(m.from_loc || '—') + ' → ' + esc(m.to_loc || '—') + ' · ' + esc(userName(m.user_id)) + ' · ' + timeAgo(m.created_at) + '</div></div></div>';
      }).join('') + '</div>' : emptyBlock('history', 'Операций пока нет', 'Перемещения, брони и поступления появятся здесь.');
      const html = '<div class="card" style="height:100%"><div class="card-head"><div><h3>Последние операции</h3><div class="sub">Движение товара в реальном времени</div></div>' +
        '<button class="btn-link small" data-action="nav" data-view="moves">Вся история →</button></div><div class="card-body">' + body + '</div></div>';
      return { cls: 'span-5', html: html };
    }
  };

  function renderDashboard() {
    const widgets = CONFIG.app.dashboard || ['activity'];
    const parts = [];
    widgets.forEach(function (w) {
      if (!WIDGETS[w]) return;
      const r = WIDGETS[w]();
      if (!r) return;
      parts.push('<section class="' + (r.cls || 'span-12') + '">' + r.html + '</section>');
    });
    return '<div class="dash-grid">' + parts.join('') + '</div>';
  }

  // ===== part3_board_catalog.js =====
  // ---------------------------------------------------------------- shared filters
  function filteredItems() {
    let arr = (state.data.items || []).slice();
    const u = state.ui;
    const q = (u.search || '').trim().toLowerCase();
    if (q) arr = arr.filter(function (i) { return ((i.title || '') + ' ' + (i.description || '') + ' ' + (i.tags || '')).toLowerCase().indexOf(q) >= 0; });
    if (u.status) arr = arr.filter(function (i) { return i.status === u.status; });
    if (u.project) arr = arr.filter(function (i) { return String(i.project_id || '') === String(u.project); });
    if (u.assignee) arr = arr.filter(function (i) { return String(i.assignee_id || '') === String(u.assignee); });
    if (u.priority) arr = arr.filter(function (i) { return i.priority === u.priority; });
    return arr;
  }
  function filtersActive() { const u = state.ui; return !!(u.search || u.status || u.project || u.assignee || u.priority); }
  function resetFilters() { const u = state.ui; u.search = ''; u.status = ''; u.project = ''; u.assignee = ''; u.priority = ''; }

  // ---------------------------------------------------------------- board
  function kcard(it) {
    const as = userById(it.assignee_id);
    const pr = priorityById(it.priority);
    const project = it.project_id ? (state.data.projects.find(function (p) { return p.id === it.project_id; }) || {}) : {};
    const client = userById(it.client_id);
    const comments = (state.data.comments || []).filter(function (c) { return c.item_id === it.id; }).length;
    const cancelIds = CONFIG.app.cancel_statuses || [];
    const doneIds = CONFIG.app.done_statuses || [];
    const overdue = it.due_date && cancelIds.indexOf(it.status) < 0 && doneIds.indexOf(it.status) < 0 && it.due_date < todayIso();
    const tags = (it.tags || '').split(',').map(function (t) { return t.trim(); }).filter(Boolean).slice(0, 2);
    return '<article class="kcard" draggable="true" data-action="open-item" data-id="' + it.id + '">' +
      '<div class="kcard-top">' + (pr ? '<span class="prio" style="color:' + pr.color + ';background:' + hexA(pr.color, .12) + '">' + esc(pr.label) + '</span>' : '') +
        tags.map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('') + '</div>' +
      '<div class="kcard-title">' + esc(it.title) + '</div>' +
      (it.description ? '<div class="kcard-desc">' + esc(it.description) + '</div>' : '') +
      '<div class="kcard-meta">' +
        (project.name ? '<span class="mi">' + icon('folder', 13) + esc(project.name) + '</span>' : '') +
        (client ? '<span class="mi">' + icon('user', 13) + esc(client.name) + '</span>' : '') +
        (it.due_date ? '<span class="mi ' + (overdue ? 'due-over' : '') + '">' + icon('calendar', 13) + fmtDateShort(it.due_date) + '</span>' : '') +
        (comments ? '<span class="mi">' + icon('message', 13) + comments + '</span>' : '') +
        '<span class="kcard-amount">' + (it.amount ? money(it.amount) : '') + '</span>' +
        (as ? avatar(as, 'avatar-sm') : '') +
      '</div></article>';
  }

  function renderBoard() {
    const f = CONFIG.app.board_filters || [];
    const items = filteredItems();
    const toolbar = '<div class="board-toolbar">' +
      '<div class="search-wrap">' + icon('search', 17) + '<input class="input input-sm" id="board-search" data-live="board-search" placeholder="Поиск по названию и описанию…" value="' + esc(state.ui.search) + '"></div>' +
      (f.indexOf('project') >= 0 ? '<select class="select select-sm" data-change="filter-project"><option value="">Все проекты</option>' + state.data.projects.map(function (p) { return '<option value="' + p.id + '" ' + (String(state.ui.project) === String(p.id) ? 'selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</select>' : '') +
      (f.indexOf('assignee') >= 0 ? '<select class="select select-sm" data-change="filter-assignee"><option value="">Все исполнители</option>' + state.data.users.map(function (u) { return '<option value="' + u.id + '" ' + (String(state.ui.assignee) === String(u.id) ? 'selected' : '') + '>' + esc(u.name) + '</option>'; }).join('') + '</select>' : '') +
      (f.indexOf('priority') >= 0 ? '<select class="select select-sm" data-change="filter-priority"><option value="">Любой приоритет</option>' + (CONFIG.app.priorities || []).map(function (p) { return '<option value="' + p.id + '" ' + (state.ui.priority === p.id ? 'selected' : '') + '>' + esc(p.label) + '</option>'; }).join('') + '</select>' : '') +
      (filtersActive() ? '<button class="btn btn-sm btn-ghost" data-action="reset-filters">' + icon('x', 15) + ' Сбросить</button>' : '') +
      '<span class="muted small" style="margin-left:auto">Показано: <b>' + items.length + '</b></span></div>';
    const cols = (CONFIG.app.statuses || []).map(function (st) {
      const list = items.filter(function (i) { return i.status === st.id; });
      return '<div class="kcol"><div class="kcol-head"><span class="dot" style="background:' + st.color + '"></span><span>' + esc(st.label) + '</span><span class="kcount">' + list.length + '</span></div>' +
        '<div class="kcol-body" data-drop="' + st.id + '">' + (list.length ? list.map(kcard).join('') : '<div class="kempty">Перетащите карточку сюда</div>') + '</div></div>';
    }).join('');
    return toolbar + '<div class="kanban">' + cols + '</div>';
  }

  function bindBoardDnd() {
    if (state.view !== 'board') return;
    document.querySelectorAll('.kcard').forEach(function (card) {
      card.addEventListener('dragstart', function (e) {
        state.dragId = Number(card.dataset.id);
        card.classList.add('dragging');
        try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', card.dataset.id); } catch (err) {}
      });
      card.addEventListener('dragend', function () {
        card.classList.remove('dragging');
        document.querySelectorAll('.kcol-body').forEach(function (x) { x.classList.remove('dragover'); });
        state.dragId = null;
      });
    });
    document.querySelectorAll('.kcol-body').forEach(function (body) {
      body.addEventListener('dragover', function (e) { e.preventDefault(); body.classList.add('dragover'); });
      body.addEventListener('dragleave', function () { body.classList.remove('dragover'); });
      body.addEventListener('drop', function (e) {
        e.preventDefault(); body.classList.remove('dragover');
        let id = state.dragId;
        if (!id) { try { id = Number(e.dataTransfer.getData('text/plain')); } catch (err) {} }
        if (id) moveItem(id, body.dataset.drop);
      });
    });
  }

  async function moveItem(id, status) {
    const it = (state.data.items || []).find(function (i) { return i.id === id; });
    if (!it || it.status === status) return;
    if (!can('item.move')) { showToast('Недостаточно прав для смены статуса', 'error'); return; }
    try {
      await api('/api/items/' + id + '/move', { method: 'POST', body: { status: status } });
      await refresh();
      showToast('Статус изменён: ' + ((statusById(status) || {}).label || status));
    } catch (e) {
      showToast(e.message, 'error');
      renderOverlays();
      renderViewArea();
    }
  }

  // ---------------------------------------------------------------- list views
  function filterToolbar(kind) {
    const f = CONFIG.app.board_filters || [];
    let html = '<div class="board-toolbar">' +
      '<div class="search-wrap">' + icon('search', 17) + '<input class="input input-sm" id="list-search" data-live="list-search" placeholder="Поиск…" value="' + esc(state.ui.search) + '"></div>';
    if (kind === 'task' || kind === 'order') {
      html += '<select class="select select-sm" data-change="filter-status"><option value="">Все статусы</option>' + (CONFIG.app.statuses || []).map(function (s) { return '<option value="' + s.id + '" ' + (state.ui.status === s.id ? 'selected' : '') + '>' + esc(s.label) + '</option>'; }).join('') + '</select>';
    }
    if (kind === 'task') {
      if (f.indexOf('project') >= 0) html += '<select class="select select-sm" data-change="filter-project"><option value="">Все проекты</option>' + state.data.projects.map(function (p) { return '<option value="' + p.id + '" ' + (String(state.ui.project) === String(p.id) ? 'selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</select>';
      if (f.indexOf('assignee') >= 0) html += '<select class="select select-sm" data-change="filter-assignee"><option value="">Все исполнители</option>' + state.data.users.map(function (u) { return '<option value="' + u.id + '" ' + (String(state.ui.assignee) === String(u.id) ? 'selected' : '') + '>' + esc(u.name) + '</option>'; }).join('') + '</select>';
      if (f.indexOf('priority') >= 0) html += '<select class="select select-sm" data-change="filter-priority"><option value="">Любой приоритет</option>' + (CONFIG.app.priorities || []).map(function (p) { return '<option value="' + p.id + '" ' + (state.ui.priority === p.id ? 'selected' : '') + '>' + esc(p.label) + '</option>'; }).join('') + '</select>';
    }
    if (filtersActive()) html += '<button class="btn btn-sm btn-ghost" data-action="reset-filters">' + icon('x', 15) + ' Сбросить</button>';
    if (can('export')) html += '<a class="btn btn-sm btn-outline" style="margin-left:auto" href="' + APP_BASE + '/api/export.csv" download>' + icon('download', 15) + ' Экспорт CSV</a>';
    html += '</div>';
    return html;
  }

  function salesTable() {
    const list = filteredItems().filter(function (i) { return i.meta && i.meta.sold_at; }).map(function (i) {
      return { id: i.id, product: i.meta.product || i.title, category: i.meta.category || '—', qty: Number(i.meta.qty || 1), price: Number(i.meta.price || 0), amount: Number(i.amount || 0), date: String(i.meta.sold_at).slice(0, 10), note: i.meta.note || '' };
    }).sort(function (a, b) { return a.date < b.date ? 1 : (a.date > b.date ? -1 : b.id - a.id); });
    if (!list.length) return '<div class="card">' + emptyBlock('receipt', 'Продаж не найдено', filtersActive() ? 'Попробуйте изменить условия поиска.' : 'Добавьте первую продажу — она появится в списке.') + '</div>';
    const total = sumBy(list, function (s) { return s.amount; });
    return '<div class="card"><div class="table-wrap"><table class="table"><thead><tr><th>Дата</th><th>Товар</th><th>Категория</th><th class="right">Кол-во</th><th class="right">Цена</th><th class="right">Сумма</th><th></th></tr></thead><tbody>' +
      list.map(function (s) {
        return '<tr><td class="nowrap muted">' + fmtDate(s.date) + '</td><td><div class="cell-main">' + esc(s.product) + '</div>' + (s.note ? '<div class="cell-sub">' + esc(s.note) + '</div>' : '') + '</td><td>' + catBadge(s.category) + '</td>' +
          '<td class="right num">' + num(s.qty) + '</td><td class="right num">' + money(s.price) + '</td><td class="right num">' + money(s.amount) + '</td>' +
          '<td class="right"><div class="action-cell">' + (can('item.edit') ? '<button class="btn btn-sm btn-ghost" data-action="edit-sale" data-id="' + s.id + '" title="Редактировать">' + icon('edit', 15) + '</button>' : '') +
          (can('item.delete') ? '<button class="btn btn-sm btn-ghost" data-action="ask-delete" data-id="' + s.id + '" title="Удалить">' + icon('trash', 15) + '</button>' : '') + '</div></td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<div class="card-foot row-between"><span class="muted small">Записей: <b>' + list.length + '</b></span><span style="font-weight:700">Итого: ' + money(total) + '</span></div></div>';
  }

  function tasksTable() {
    const list = filteredItems().sort(function (a, b) { return b.id - a.id; });
    if (!list.length) return '<div class="card">' + emptyBlock('list', 'Задач не найдено', filtersActive() ? 'Попробуйте изменить условия поиска.' : 'Создайте первую задачу.') + '</div>';
    return '<div class="card"><div class="table-wrap"><table class="table"><thead><tr><th>Задача</th><th>Проект</th><th>Исполнитель</th><th>Приоритет</th><th>Срок</th><th>Статус</th><th class="right">Обсуждение</th></tr></thead><tbody>' +
      list.map(function (t) {
        const project = state.data.projects.find(function (p) { return p.id === t.project_id; });
        const as = userById(t.assignee_id);
        const doneIds = CONFIG.app.done_statuses || [];
        const overdue = t.due_date && doneIds.indexOf(t.status) < 0 && t.due_date < todayIso();
        const cc = (state.data.comments || []).filter(function (c) { return c.item_id === t.id; }).length;
        return '<tr class="clickable" data-action="open-item" data-id="' + t.id + '"><td><div class="cell-main">' + esc(t.title) + '</div>' + (t.tags ? '<div class="cell-sub">' + esc(t.tags) + '</div>' : '') + '</td>' +
          '<td class="muted">' + esc(project ? project.name : '—') + '</td><td>' + userInline(as) + '</td><td>' + priorityBadge(t.priority) + '</td>' +
          '<td class="nowrap ' + (overdue ? 'stock-out' : 'muted') + '" style="' + (overdue ? 'font-weight:700' : '') + '">' + (t.due_date ? fmtDateShort(t.due_date) : '—') + '</td><td>' + statusBadge(t.status) + '</td>' +
          '<td class="right muted">' + (cc ? icon('message', 14) + ' ' + cc : '—') + '</td></tr>';
      }).join('') + '</tbody></table></div><div class="card-foot muted small">Показано задач: <b>' + list.length + '</b></div></div>';
  }

  function ordersTable() {
    const staff = can('view.all');
    const list = filteredItems().filter(function (i) { return i.meta && i.meta.lines; })
      .sort(function (a, b) { return String(b.created_at) < String(a.created_at) ? -1 : 1; });
    if (!list.length) return '<div class="card">' + emptyBlock('receipt', 'Заказов не найдено', filtersActive() ? 'Попробуйте изменить условия поиска.' : (canOrder() ? 'Перейдите в каталог и оформите первый заказ.' : 'Заказы клиентов появятся здесь после оформления.'), canOrder() && !filtersActive() ? '<button class="btn btn-primary btn-sm" data-action="nav" data-view="catalog">Перейти в каталог</button>' : '') + '</div>';
    return '<div class="card"><div class="table-wrap"><table class="table"><thead><tr><th>Заказ</th>' + (staff ? '<th>Клиент</th>' : '') + '<th>Дата</th><th class="right">Позиций</th><th class="right">Сумма</th><th>Статус</th><th></th></tr></thead><tbody>' +
      list.map(function (o) {
        const qty = sumBy(o.meta.lines || [], function (l) { return l.qty; });
        const client = userById(o.client_id);
        return '<tr class="clickable" data-action="open-item" data-id="' + o.id + '"><td class="cell-main">' + esc(o.title) + '</td>' + (staff ? '<td>' + userInline(client) + '</td>' : '') +
          '<td class="nowrap muted">' + fmtDate(o.created_at) + '</td><td class="right num">' + num(qty) + '</td><td class="right num">' + money(o.amount) + '</td><td>' + statusBadge(o.status) + '</td>' +
          '<td class="right"><button class="btn btn-sm btn-outline" data-action="open-item" data-id="' + o.id + '">' + icon('receipt', 14) + ' Детали</button></td></tr>';
      }).join('') + '</tbody></table></div><div class="card-foot muted small">Показано заказов: <b>' + list.length + '</b></div></div>';
  }

  function renderList() {
    const kind = CONFIG.app.item_kind;
    if (kind === 'sale') return filterToolbar('sale') + salesTable();
    if (kind === 'task') return filterToolbar('task') + tasksTable();
    return filterToolbar('order') + ordersTable();
  }
  function renderOrders() { return filterToolbar('order') + ordersTable(); }

  // ---------------------------------------------------------------- catalog
  function stockStatus(p) {
    if (Number(p.stock) <= 0) return { key: 'out', label: 'Нет в наличии', cls: 'stock-out' };
    if (Number(p.min_stock) > 0 && Number(p.stock) <= Number(p.min_stock)) return { key: 'low', label: 'Мало на складе', cls: 'stock-low' };
    return { key: 'ok', label: 'В наличии', cls: 'stock-ok' };
  }
  function locationBadge(loc) {
    const l = String(loc || '').trim();
    if (!l) return '<span class="muted">—</span>';
    const z = l.slice(0, 1).toUpperCase();
    const cls = 'zone-' + (z === 'A' || z === 'B' || z === 'C' || z === 'D' ? z.toLowerCase() : 'a');
    return '<span class="location-badge ' + cls + '">' + icon('box', 14) + esc(l) + '</span>';
  }

  function prodCard(p, compact) {
    const free = Number(p.stock) - Number(p.reserved || 0);
    const st = free <= 0 ? { cls: 'stock-out', label: 'Нет в наличии' } : (Number(p.min_stock) > 0 && free <= Number(p.min_stock) ? { cls: 'stock-low', label: 'Мало на складе' } : { cls: 'stock-ok', label: 'В наличии' });
    let actions = '';
    if (canOrder()) {
      actions += '<div class="qty-box"><button type="button" data-action="qty-minus" data-pid="' + p.id + '" aria-label="Меньше">−</button>' +
        '<input id="qty-' + p.id + '" type="number" min="1" max="' + Math.max(free, 1) + '" value="1" aria-label="Количество">' +
        '<button type="button" data-action="qty-plus" data-pid="' + p.id + '" aria-label="Больше">+</button></div>' +
        '<button class="btn btn-primary btn-sm" data-action="add-to-cart" data-pid="' + p.id + '" ' + (free <= 0 ? 'disabled' : '') + '>' + icon('cart', 15) + ' В корзину</button>';
    }
    if (can('catalog.manage')) {
      actions += '<button class="icon-btn" data-action="edit-product" data-id="' + p.id + '" title="Редактировать товар" style="width:36px;height:36px;border:1px solid var(--border)">' + icon('edit', 15) + '</button>';
    }
    return '<article class="prod-card">' +
      '<div class="row-between" style="gap:6px"><span class="prod-sku">' + esc(p.sku) + '</span>' + catBadge(p.category) + '</div>' +
      '<div class="prod-name">' + esc(p.name) + '</div>' +
      (!compact && p.description ? '<div class="prod-desc">' + esc(p.description) + '</div>' : '') +
      '<div class="stock-line ' + st.cls + '">' + esc(st.label) + (free > 0 ? ' · ' + num(free) + ' ' + esc(p.unit) : '') + '</div>' +
      '<div class="prod-foot"><div><div class="prod-price">' + money(p.price) + '</div>' + (can('catalog.manage') && p.price !== p.base_price ? '<div class="prod-old">база: ' + money(p.base_price) + '</div>' : '') + '</div>' +
        '<div class="row" style="gap:6px">' + actions + '</div></div></article>';
  }

  function catalogFiltered() {
    const q = (state.ui.catQ || '').trim().toLowerCase();
    return state.data.catalog.filter(function (p) {
      if (state.ui.cat && p.category !== state.ui.cat) return false;
      if (!q) return true;
      return ((p.name || '') + ' ' + (p.sku || '') + ' ' + (p.description || '') + ' ' + (p.category || '')).toLowerCase().indexOf(q) >= 0;
    });
  }
  function renderCatalogResults() {
    const list = catalogFiltered();
    if (!list.length) return emptyBlock('search', 'Товары не найдены', 'Измените запрос или выберите другую категорию.');
    return '<div class="prod-grid">' + list.map(function (p) { return prodCard(p, false); }).join('') + '</div>';
  }
  function renderCatalog() {
    const cats = Array.from(new Set(state.data.catalog.map(function (p) { return p.category || 'Без категории'; })));
    const chips = '<button class="chip ' + (!state.ui.cat ? 'active' : '') + '" data-action="set-cat" data-cat="">Все товары</button>' +
      cats.map(function (c) { return '<button class="chip ' + (state.ui.cat === c ? 'active' : '') + '" data-action="set-cat" data-cat="' + esc(c) + '">' + esc(c) + '</button>'; }).join('');
    const clientNote = canOrder() ? '<div class="alert" style="margin-bottom:14px">' + icon('tag', 17) + '<div>Вы вошли как <b>' + esc(state.user.name) + '</b>. В каталоге показаны ваши персональные цены и актуальные остатки.' +
      (CONFIG.app.manager_name ? ' Ваш менеджер — <b>' + esc(CONFIG.app.manager_name) + '</b>.' : '') + '</div></div>' : '';
    return clientNote +
      '<div class="board-toolbar"><div class="search-wrap">' + icon('search', 17) + '<input class="input input-sm" id="cat-search" data-live="cat-search" placeholder="Поиск по названию, артикулу или описанию…" value="' + esc(state.ui.catQ) + '"></div>' +
      '<span class="muted small" id="catalog-count">Найдено: <b>' + catalogFiltered().length + '</b></span></div>' +
      '<div class="row" style="gap:8px;margin-bottom:16px">' + chips + '</div>' +
      '<div id="catalog-results">' + renderCatalogResults() + '</div>';
  }

  // ---------------------------------------------------------------- cart
  function cartLines() {
    const out = [];
    state.cart.forEach(function (l) {
      const p = state.data.catalog.find(function (x) { return x.id === l.product_id; });
      if (!p) return;
      out.push({ product: p, qty: Number(l.qty || 0), sum: Number(p.price || 0) * Number(l.qty || 0) });
    });
    return out;
  }
  function addToCart(pid) {
    const p = state.data.catalog.find(function (x) { return x.id === pid; });
    if (!p) return;
    const free = Number(p.stock) - Number(p.reserved || 0);
    const input = document.getElementById('qty-' + pid);
    let qty = input ? parseInt(input.value, 10) : 1;
    if (!qty || qty < 1) qty = 1;
    const existing = state.cart.find(function (l) { return l.product_id === pid; });
    const already = existing ? existing.qty : 0;
    if (free <= 0) { showToast('Товара нет в наличии', 'error'); return; }
    if (already + qty > free) {
      qty = free - already;
      if (qty <= 0) { showToast('В корзине уже максимальное доступное количество', 'error'); return; }
      showToast('Добавлено максимально доступное количество: ' + (already + qty) + ' ' + p.unit);
    } else {
      showToast('«' + p.name + '» добавлен в корзину');
    }
    if (existing) existing.qty += qty; else state.cart.push({ product_id: pid, qty: qty });
    saveCart();
    render();
  }
  function cartStep(pid, delta) {
    const l = state.cart.find(function (x) { return x.product_id === pid; });
    if (!l) return;
    const p = state.data.catalog.find(function (x) { return x.id === pid; });
    const free = p ? Number(p.stock) - Number(p.reserved || 0) : 9999;
    const next = l.qty + delta;
    if (next <= 0) { state.cart = state.cart.filter(function (x) { return x.product_id !== pid; }); }
    else if (next > free) { showToast('Доступно только ' + free + ' ' + (p ? p.unit : 'шт.'), 'error'); return; }
    else l.qty = next;
    saveCart();
    render();
  }
  function cartRemove(pid) {
    state.cart = state.cart.filter(function (x) { return x.product_id !== pid; });
    saveCart();
    render();
  }
  function cartHtml() {
    const lines = cartLines();
    const total = sumBy(lines, function (l) { return l.sum; });
    const body = lines.length ? lines.map(function (l) {
      const p = l.product;
      return '<div class="cart-line"><div class="cl-info"><div class="cl-name">' + esc(p.name) + '</div><div class="cl-sub">' + esc(p.sku) + ' · ' + money(p.price) + ' / ' + esc(p.unit) + '</div>' +
        '<div class="row" style="margin-top:8px;gap:8px"><div class="qty-box"><button type="button" data-action="cart-dec" data-pid="' + p.id + '">−</button><input type="number" value="' + l.qty + '" readonly aria-label="Количество"><button type="button" data-action="cart-inc" data-pid="' + p.id + '">+</button></div>' +
        '<span class="muted small">доступно: ' + num(Number(p.stock) - Number(p.reserved || 0)) + '</span></div></div>' +
        '<div style="text-align:right"><div style="font-weight:800;white-space:nowrap">' + money(l.sum) + '</div><button class="icon-btn" data-action="cart-remove" data-pid="' + p.id + '" title="Удалить" style="width:30px;height:30px;margin-top:4px">' + icon('trash', 15) + '</button></div></div>';
    }).join('') : emptyBlock('cart', 'Корзина пуста', 'Добавьте товары из каталога, чтобы оформить заказ.', '<button class="btn btn-primary btn-sm" data-action="nav" data-view="catalog" data-close-cart="1">Перейти в каталог</button>');
    return '<div class="drawer-backdrop" data-action="close-cart"></div><aside class="drawer" aria-label="Корзина">' +
      '<div class="drawer-head"><div><h3>Корзина</h3><div class="muted small">' + lines.length + ' ' + plural(lines.length, ['позиция', 'позиции', 'позиций']) + '</div></div><button class="icon-btn" data-action="close-cart" aria-label="Закрыть">' + icon('x') + '</button></div>' +
      '<div class="drawer-body">' + body + '</div>' +
      (lines.length ? '<div class="drawer-foot"><div class="cart-total"><span>Итого</span><span>' + money(total) + '</span></div>' +
        '<div class="field"><label for="cart-comment">Комментарий к заказу</label><textarea class="textarea" id="cart-comment" placeholder="Например: нужна доставка до офиса, контактное лицо…" style="min-height:64px"></textarea></div>' +
        '<button class="btn btn-primary btn-block" data-action="submit-order">' + icon('check', 17) + ' Оформить заказ</button>' +
        '<div class="muted small center">После оформления заказ поступит менеджеру, а статус появится в «Моих заказах»</div></div>' : '') +
      '</aside>';
  }

  async function submitOrder() {
    if (!state.cart.length) { showToast('Корзина пуста', 'error'); return; }
    const commentEl = document.getElementById('cart-comment');
    const btn = document.querySelector('[data-action="submit-order"]');
    if (btn) { btn.disabled = true; btn.textContent = 'Оформляем…'; }
    try {
      const res = await api('/api/orders', { method: 'POST', body: { items: state.cart.map(function (l) { return { product_id: l.product_id, qty: l.qty }; }), comment: commentEl ? commentEl.value : '' } });
      state.cart = []; saveCart(); state.cartOpen = false;
      await refresh();
      state.view = 'orders'; render();
      showToast((res.item ? res.item.title : 'Заказ') + ' успешно оформлен');
    } catch (e) {
      showToast(e.message, 'error');
      if (btn) { btn.disabled = false; btn.innerHTML = icon('check', 17) + ' Оформить заказ'; }
    }
  }

  // ===== part4_views.js =====
  // ---------------------------------------------------------------- sales: weeks & products
  function renderWeeks() {
    const all = sales();
    const today = parseIso(todayIso());
    const dow = (today.getDay() + 6) % 7;
    const monday = addDaysIso(todayIso(), -dow);
    const rows = [];
    for (let i = 0; i < 8; i++) {
      const start = addDaysIso(monday, -7 * i), end = addDaysIso(start, 6);
      const prevStart = addDaysIso(start, -7), prevEnd = addDaysIso(start, -1);
      const cur = all.filter(function (s) { return inRange(s, start, end); });
      const prev = all.filter(function (s) { return inRange(s, prevStart, prevEnd); });
      rows.push({ i: i, start: start, end: end, rev: sumBy(cur, function (s) { return s.amount; }), prevRev: sumBy(prev, function (s) { return s.amount; }), count: cur.length, qty: sumBy(cur, function (s) { return s.qty; }) });
    }
    const totalRev = sumBy(rows, function (r) { return r.rev; });
    const best = rows.reduce(function (a, b) { return b.rev > a.rev ? b : a; }, rows[0]);
    const cards = '<div class="stats-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:18px">' +
      statCard('Выручка за 8 недель', money(totalRev), 'включая текущую неделю', 'wallet', CONFIG.brand.primary) +
      statCard('Лучшая неделя', money(best.rev), fmtDateShort(best.start) + ' — ' + fmtDateShort(best.end), 'chart', '#0d9488') +
      statCard('В среднем за неделю', money(totalRev / 8), 'по 8 неделям', 'receipt', '#d97706') + '</div>';
    const body = '<div class="card"><div class="table-wrap"><table class="table"><thead><tr><th>Период</th><th class="right">Выручка</th><th class="right">Продаж</th><th class="right">Штук</th><th class="right">Динамика к прошлой</th></tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr><td><div class="cell-main">' + fmtDateShort(r.start) + ' — ' + fmtDateShort(r.end) + '</div>' + (r.i === 0 ? '<div class="cell-sub">текущая неделя</div>' : '') + '</td>' +
          '<td class="right num">' + money(r.rev) + '</td><td class="right num">' + num(r.count) + '</td><td class="right num">' + num(r.qty) + '</td><td class="right">' + deltaHtml(r.rev, r.prevRev) + '</td></tr>';
      }).join('') + '</tbody></table></div></div>';
    return cards + body;
  }

  function renderProducts() {
    const period = Number(state.ui.productsPeriod || 28);
    const from = period > 0 ? addDaysIso(todayIso(), -(period - 1)) : '0000-01-01';
    const agg = {};
    sales().filter(function (s) { return s.date >= from && s.date <= todayIso(); }).forEach(function (s) {
      const k = s.product + '||' + s.category;
      if (!agg[k]) agg[k] = { product: s.product, category: s.category, qty: 0, sum: 0 };
      agg[k].qty += s.qty; agg[k].sum += s.amount;
    });
    const list = Object.keys(agg).map(function (k) { return agg[k]; }).sort(function (a, b) { return b.qty - a.qty || b.sum - a.sum; });
    const maxQty = list.length ? list[0].qty : 1;
    const totalSum = sumBy(list, function (r) { return r.sum; });
    const opts = [[14, '2 недели'], [28, '4 недели'], [56, '8 недель'], [0, 'Всё время']];
    const seg = '<div class="seg">' + opts.map(function (o) { return '<button class="' + (period === o[0] ? 'active' : '') + '" data-action="set-products-period" data-val="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>';
    const body = list.length ? '<div class="card"><div class="card-head"><div><h3>Топ товаров</h3><div class="sub">' + (period > 0 ? 'Последние ' + period + ' ' + plural(period, ['день', 'дня', 'дней']) : 'За всё время') + ' · выручка ' + money(totalSum) + '</div></div>' + seg + '</div>' +
      '<div class="card-body" style="padding-left:0;padding-right:0"><div class="table-wrap"><table class="table"><thead><tr><th>#</th><th>Товар</th><th>Категория</th><th class="right">Кол-во</th><th class="right">Выручка</th><th style="width:160px">Доля</th></tr></thead><tbody>' +
      list.map(function (r, i) {
        return '<tr><td><span class="rank ' + (i < 3 ? 'top' : '') + '">' + (i + 1) + '</span></td><td class="cell-main">' + esc(r.product) + '</td><td>' + catBadge(r.category) + '</td>' +
          '<td class="right num">' + num(r.qty) + ' шт.</td><td class="right num">' + money(r.sum) + '</td>' +
          '<td><div class="sharebar"><span style="width:' + Math.max(4, Math.round(r.qty / maxQty * 100)) + '%"></span></div></td></tr>';
      }).join('') + '</tbody></table></div></div></div>'
      : '<div class="card">' + emptyBlock('chart', 'Нет продаж за выбранный период', 'Выберите другой период или добавьте продажу.') + '</div>';
    return body;
  }

  // ---------------------------------------------------------------- warehouse
  function whFiltered() {
    const q = (state.ui.whQ || '').trim().toLowerCase();
    return (state.data.catalog || []).filter(function (p) {
      if (state.ui.whZone && String(p.location || '').toUpperCase().slice(0, 1) !== state.ui.whZone) return false;
      if (state.ui.cat && p.category !== state.ui.cat) return false;
      if (!q) return true;
      return ((p.name || '') + ' ' + (p.sku || '') + ' ' + (p.location || '') + ' ' + (p.category || '') + ' ' + (p.description || '')).toLowerCase().indexOf(q) >= 0;
    });
  }
  function renderWhResults() {
    const list = whFiltered().sort(function (a, b) { return String(a.location).localeCompare(String(b.location)) || a.name.localeCompare(b.name); });
    if (!list.length) return emptyBlock('search', 'Ничего не найдено', 'Проверьте написание или выберите другую зону / категорию.');
    return '<table class="table"><thead><tr><th>Товар</th><th>Категория</th><th>Ячейка</th><th class="right">Остаток</th><th class="right">Резерв</th><th class="right">Свободно</th><th>Статус</th><th></th></tr></thead><tbody>' +
      list.map(function (p) {
        const st = stockStatus(p);
        const free = Number(p.stock) - Number(p.reserved || 0);
        return '<tr><td><div class="cell-main" style="cursor:pointer" data-action="open-product" data-id="' + p.id + '">' + esc(p.name) + '</div><div class="cell-sub">' + esc(p.sku) + (p.description ? ' · ' + esc(p.description) : '') + '</div></td>' +
          '<td class="hide-mobile">' + catBadge(p.category) + '</td><td>' + locationBadge(p.location) + '</td>' +
          '<td class="right num">' + num(p.stock) + ' ' + esc(p.unit) + '</td><td class="right num ' + (p.reserved ? '' : 'muted') + '">' + num(p.reserved) + '</td>' +
          '<td class="right num" style="font-weight:800">' + num(free) + '</td><td><span class="badge ' + st.cls + '" style="background:transparent;padding-left:0">' + icon(st.key === 'ok' ? 'check' : 'alert', 14) + ' ' + esc(st.label) + '</span></td>' +
          '<td><div class="action-cell">' + (can('stock.move') ? '<button class="btn btn-sm btn-outline" data-action="stock-op" data-id="' + p.id + '" data-kind="move">' + icon('refresh', 14) + ' Операция</button>' : '') +
          (can('catalog.manage') ? '<button class="btn btn-sm btn-ghost" data-action="edit-product" data-id="' + p.id + '" title="Редактировать">' + icon('edit', 15) + '</button>' : '') + '</div></td></tr>';
      }).join('') + '</tbody></table>';
  }
  function renderWarehouse() {
    const cat = state.data.catalog || [];
    const cats = Array.from(new Set(cat.map(function (p) { return p.category || 'Без категории'; })));
    const zones = Array.from(new Set(cat.map(function (p) { return String(p.location || '').toUpperCase().slice(0, 1); }).filter(Boolean))).sort();
    const zoneChips = '<button class="chip ' + (!state.ui.whZone ? 'active' : '') + '" data-action="set-zone" data-zone="">Все зоны</button>' +
      zones.map(function (z) { return '<button class="chip ' + (state.ui.whZone === z ? 'active' : '') + '" data-action="set-zone" data-zone="' + esc(z) + '">Зона ' + esc(z) + '</button>'; }).join('');
    return '<div class="wh-search"><div class="search-wrap">' + icon('search', 19) + '<input class="input" id="wh-search" data-live="wh-search" placeholder="Название, артикул или ячейка — например, A-01-2 или «кабель»" value="' + esc(state.ui.whQ) + '" autocomplete="off"></div>' +
      '<select class="select" data-change="wh-cat" style="width:auto;min-width:180px"><option value="">Все категории</option>' + cats.map(function (c) { return '<option value="' + esc(c) + '" ' + (state.ui.cat === c ? 'selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></div>' +
      '<div class="row-between" style="margin-bottom:12px"><div class="row" style="gap:8px">' + zoneChips + '</div>' +
      '<div class="row" style="gap:10px">' + (can('export') ? '<a class="btn btn-sm btn-outline" href="' + APP_BASE + '/api/export.csv" download>' + icon('download', 15) + ' Экспорт остатков</a>' : '') +
      '<span class="muted small" id="wh-count">Найдено: <b>' + whFiltered().length + '</b> из ' + cat.length + '</span></div></div>' +
      '<div class="card"><div class="table-wrap" id="wh-results">' + renderWhResults() + '</div></div>';
  }

  function moveKind(kind) {
    const map = {
      move: { label: 'Перемещение', color: '#2563eb', icon: 'refresh' },
      reserve: { label: 'Бронь', color: '#d97706', icon: 'tag' },
      release: { label: 'Снятие брони', color: '#0d9488', icon: 'check' },
      receive: { label: 'Поступление', color: '#16a34a', icon: 'plus' },
      writeoff: { label: 'Списание', color: '#dc2626', icon: 'minus' }
    };
    return map[kind] || { label: kind, color: '#64748b', icon: 'history' };
  }
  function movesFiltered() {
    const q = (state.ui.movesQ || '').trim().toLowerCase();
    return (state.data.moves || []).filter(function (m) {
      if (state.ui.kind && m.kind !== state.ui.kind) return false;
      if (!q) return true;
      return ((m.product_name || '') + ' ' + (m.sku || '') + ' ' + (m.from_loc || '') + ' ' + (m.to_loc || '') + ' ' + (m.note || '') + ' ' + userName(m.user_id)).toLowerCase().indexOf(q) >= 0;
    });
  }
  function renderMovesResults() {
    const list = movesFiltered();
    if (!list.length) return emptyBlock('history', 'Операций не найдено', 'Измените фильтр или выполните первую складскую операцию.');
    return '<table class="table"><thead><tr><th>Дата и время</th><th>Товар</th><th>Операция</th><th class="right">Кол-во</th><th>Откуда → Куда</th><th>Сотрудник</th><th>Комментарий</th></tr></thead><tbody>' +
      list.map(function (m) {
        const k = moveKind(m.kind);
        return '<tr><td class="nowrap muted">' + fmtDateTime(m.created_at) + '</td><td><div class="cell-main">' + esc(m.product_name) + '</div><div class="cell-sub">' + esc(m.sku) + '</div></td>' +
          '<td><span class="badge" style="color:' + k.color + ';background:' + hexA(k.color, .12) + '">' + icon(k.icon, 13) + ' ' + esc(k.label) + '</span></td>' +
          '<td class="right num">' + num(m.qty) + ' ' + esc(m.unit) + '</td><td class="nowrap">' + esc(m.from_loc || '—') + ' <span class="muted">→</span> ' + esc(m.to_loc || '—') + '</td>' +
          '<td>' + userInline(userById(m.user_id)) + '</td><td class="muted small">' + (m.note ? esc(m.note) : '—') + '</td></tr>';
      }).join('') + '</tbody></table>';
  }
  function renderMoves() {
    const kinds = [['', 'Все операции'], ['move', 'Перемещение'], ['reserve', 'Бронь'], ['release', 'Снятие брони'], ['receive', 'Поступление'], ['writeoff', 'Списание']];
    return '<div class="board-toolbar"><div class="search-wrap">' + icon('search', 17) + '<input class="input input-sm" id="moves-search" data-live="moves-search" placeholder="Поиск по товару, ячейке, сотруднику…" value="' + esc(state.ui.movesQ) + '"></div>' +
      '<select class="select select-sm" data-change="filter-kind">' + kinds.map(function (k) { return '<option value="' + k[0] + '" ' + (state.ui.kind === k[0] ? 'selected' : '') + '>' + k[1] + '</option>'; }).join('') + '</select>' +
      '<span class="muted small" style="margin-left:auto">Операций: <b>' + movesFiltered().length + '</b></span></div>' +
      '<div class="card"><div class="table-wrap" id="moves-results">' + renderMovesResults() + '</div></div>';
  }

  // ---------------------------------------------------------------- reports (store)
  function reportRange() {
    const defFrom = todayIso().slice(0, 8) + '01';
    return { from: state.ui.reportFrom || defFrom, to: state.ui.reportTo || todayIso() };
  }
  function reportOrders() {
    const r = reportRange();
    const cancelIds = CONFIG.app.cancel_statuses || [];
    return (state.data.items || []).filter(function (i) {
      if (!i.meta || !i.meta.lines) return false;
      if (cancelIds.indexOf(i.status) >= 0) return false;
      const d = String(i.created_at).slice(0, 10);
      return d >= r.from && d <= r.to;
    }).sort(function (a, b) { return String(a.created_at) < String(b.created_at) ? -1 : 1; });
  }
  function reportStats() {
    const list = reportOrders();
    const total = sumBy(list, function (o) { return o.amount; });
    const qty = sumBy(list, function (o) { return sumBy(o.meta.lines || [], function (l) { return l.qty; }); });
    return { list: list, total: total, qty: qty, avg: list.length ? total / list.length : 0 };
  }
  function renderReports() {
    const r = reportRange();
    const st = reportStats();
    const staff = can('view.all');
    const presets = [['month', 'Текущий месяц'], ['prev', 'Прошлый месяц'], ['week', 'Последние 7 дней']];
    const cards = '<div class="stats-grid" style="margin-bottom:18px">' +
      statCard('Заказов за период', num(st.list.length), fmtDate(r.from) + ' — ' + fmtDate(r.to), 'receipt', CONFIG.brand.primary) +
      statCard('Общая сумма', money(st.total), 'без НДС', 'wallet', '#0d9488') +
      statCard('Средний чек', money(st.avg), 'на один заказ', 'chart', '#d97706') +
      statCard('Позиций в заказах', num(st.qty) + ' <span style="font-size:14px;font-weight:600;color:var(--muted)">шт.</span>', 'суммарно по всем заказам', 'box', '#7c3aed') + '</div>';
    let breakdown = '';
    if (staff && st.list.length) {
      breakdown = '<div class="row" style="gap:8px;margin-bottom:14px">' + (CONFIG.app.statuses || []).map(function (s) {
        const arr = st.list.filter(function (o) { return o.status === s.id; });
        if (!arr.length) return '';
        return '<span class="badge" style="height:30px;color:' + s.color + ';background:' + hexA(s.color, .12) + '"><span class="dot"></span>' + esc(s.label) + ': ' + arr.length + ' · ' + money(sumBy(arr, function (o) { return o.amount; })) + '</span>';
      }).join('') + '</div>';
    }
    const rows = st.list.length ? '<div class="table-wrap"><table class="table"><thead><tr><th>№</th><th>Дата</th>' + (staff ? '<th>Клиент</th>' : '') + '<th class="right">Позиций</th><th class="right">Сумма</th><th>Статус</th></tr></thead><tbody>' +
      st.list.map(function (o) {
        const q = sumBy(o.meta.lines || [], function (l) { return l.qty; });
        return '<tr class="clickable" data-action="open-item" data-id="' + o.id + '"><td class="cell-main">' + esc(o.title) + '</td><td class="nowrap muted">' + fmtDate(o.created_at) + '</td>' +
          (staff ? '<td>' + esc(userName(o.client_id)) + '</td>' : '') + '<td class="right num">' + num(q) + '</td><td class="right num">' + money(o.amount) + '</td><td>' + statusBadge(o.status) + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<div class="card-foot row-between"><span class="muted small">Заказов: <b>' + st.list.length + '</b></span><span style="font-weight:800">Итого: ' + money(st.total) + '</span></div>'
      : emptyBlock('receipt', 'За выбранный период заказов нет', 'Измените период или оформите заказ в каталоге.');
    const toolbar = '<div class="card card-pad" style="margin-bottom:18px"><div class="row" style="gap:12px">' +
      '<div class="seg">' + presets.map(function (p) { return '<button data-action="report-preset" data-preset="' + p[0] + '">' + p[1] + '</button>'; }).join('') + '</div>' +
      '<div class="field" style="flex-direction:row;align-items:center;gap:8px"><label style="white-space:nowrap">С</label><input class="input input-sm" type="date" style="width:150px" data-change="report-from" value="' + esc(r.from) + '"></div>' +
      '<div class="field" style="flex-direction:row;align-items:center;gap:8px"><label style="white-space:nowrap">По</label><input class="input input-sm" type="date" style="width:150px" data-change="report-to" value="' + esc(r.to) + '"></div>' +
      '<div class="row" style="margin-left:auto;gap:8px"><button class="btn btn-sm btn-outline" data-action="report-print">' + icon('print', 15) + ' Печать</button>' +
      '<button class="btn btn-sm btn-outline" data-action="report-csv">' + icon('download', 15) + ' CSV</button></div></div>' +
      '<div class="hint-line">В отчёт и общую сумму не входят заказы со статусом «Отменён».</div></div>';
    return toolbar + cards + breakdown + '<div class="card"><div class="card-head"><div><h3>Список заказов за период</h3><div class="sub">' + fmtDate(r.from) + ' — ' + fmtDate(r.to) + '</div></div></div><div class="card-body" style="padding-left:0;padding-right:0">' + rows + '</div></div>';
  }

  // ---------------------------------------------------------------- prices (portal)
  function renderPrices() {
    const clients = state.data.users.filter(function (u) { return (CONFIG.roles[u.role] || {}).can_order; });
    if (!clients.length) return '<div class="card">' + emptyBlock('users', 'Нет клиентов с правом заказа', 'Добавьте клиента в разделе «Команда» с ролью «Клиент».') + '</div>';
    let cid = Number(state.ui.pricesClient || 0);
    if (!cid || !clients.some(function (c) { return c.id === cid; })) cid = clients[0].id;
    state.ui.pricesClient = cid;
    const client = clients.find(function (c) { return c.id === cid; });
    const priceFor = function (p) { const row = state.data.prices.find(function (x) { return x.user_id === cid && x.product_id === p.id; }); return row ? Number(row.price) : Number(p.base_price); };
    const rows = state.data.catalog.map(function (p) {
      const pr = priceFor(p);
      const disc = p.base_price > 0 ? Math.round((1 - pr / p.base_price) * 100) : 0;
      return '<tr><td><div class="cell-main">' + esc(p.name) + '</div><div class="cell-sub">' + esc(p.sku) + '</div></td><td>' + catBadge(p.category) + '</td>' +
        '<td class="right num muted">' + money(p.base_price) + '</td>' +
        '<td class="right"><input class="input input-sm" style="width:110px;text-align:right;display:inline-block" type="number" min="0" step="0.01" data-price-input="1" data-pid="' + p.id + '" data-base="' + p.base_price + '" id="price-' + p.id + '" value="' + pr + '"></td>' +
        '<td class="right"><span class="badge" id="disc-' + p.id + '" style="' + (disc > 0 ? 'color:#0d9488;background:rgba(13,148,136,.12)' : '') + '">' + (disc > 0 ? '−' + disc + '%' : '0%') + '</span></td>' +
        '<td class="right"><button class="btn btn-sm btn-outline" data-action="save-price" data-pid="' + p.id + '">Сохранить</button></td></tr>';
    }).join('');
    return '<div class="card card-pad" style="margin-bottom:16px"><div class="row" style="gap:14px">' +
      '<div class="field" style="flex-direction:row;align-items:center;gap:10px"><label style="white-space:nowrap">Клиент</label><select class="select" data-change="price-client" style="width:auto;min-width:240px">' +
      clients.map(function (c) { return '<option value="' + c.id + '" ' + (c.id === cid ? 'selected' : '') + '>' + esc(c.name) + ' · ' + esc(c.email) + '</option>'; }).join('') + '</select></div>' +
      '<div class="muted small" style="margin-left:auto">' + icon('tag', 15) + ' Персональные цены видны только выбранному клиенту</div></div></div>' +
      '<div class="card"><div class="table-wrap"><table class="table"><thead><tr><th>Товар</th><th>Категория</th><th class="right">Базовая цена</th><th class="right">Цена для клиента</th><th class="right">Скидка</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
  }

  // ---------------------------------------------------------------- team
  function renderTeam() {
    const roles = CONFIG.roles;
    const rows = state.data.users.map(function (u) {
      const self = u.id === state.user.id;
      return '<tr><td>' + userInline(u) + '<div class="cell-sub" style="margin-left:34px">' + esc(u.email) + '</div></td><td class="muted">' + (u.title ? esc(u.title) : '—') + '</td>' +
        '<td><select class="select select-sm" style="width:auto;min-width:170px" data-change="role" data-uid="' + u.id + '" ' + (self ? 'disabled title="Нельзя изменить собственную роль"' : '') + '>' +
        Object.keys(roles).map(function (r) { return '<option value="' + r + '" ' + (u.role === r ? 'selected' : '') + '>' + esc(roles[r].label) + '</option>'; }).join('') + '</select>' + (self ? ' <span class="muted small">это вы</span>' : '') + '</td>' +
        '<td class="muted nowrap">' + fmtDate(u.created_at) + '</td></tr>';
    }).join('');
    return '<div class="alert" style="margin-bottom:14px">' + icon('users', 17) + '<div>Роли определяют доступ: <b>' + Object.keys(roles).map(function (r) { return esc(roles[r].label); }).join(', ') + '</b>. Новые пользователи получают пароль <b>demo1234</b> — его можно сменить при необходимости.</div></div>' +
      '<div class="card"><div class="table-wrap"><table class="table"><thead><tr><th>Пользователь</th><th>Должность</th><th>Роль</th><th>Добавлен</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
  }
  async function changeRole(uid, role) {
    try { await api('/api/users/' + uid, { method: 'PATCH', body: { role: role } }); await refresh(); showToast('Роль пользователя обновлена'); }
    catch (e) { showToast(e.message, 'error'); renderViewArea(); }
  }

  // ---------------------------------------------------------------- settings (sales)
  function renderSettings() {
    const editable = can('item.create');
    const periods = CONFIG.app.period_options || [7, 14, 28, 56];
    const plabels = { 7: '1 неделя', 14: '2 недели', 28: '4 недели', 56: '8 недель' };
    const periodSeg = '<div class="seg">' + periods.map(function (p) {
      return '<button class="' + (Number(state.settings.period) === p ? 'active' : '') + '" data-action="set-period" data-val="' + p + '" ' + (!editable ? 'disabled' : '') + '>' + (plabels[p] || p + ' дней') + '</button>';
    }).join('') + '</div>';
    const curSeg = '<div class="seg">' + [['rub', 'Рубли, ₽'], ['thousands', 'Тысячи рублей']].map(function (c) {
      return '<button class="' + (state.settings.currency === c[0] ? 'active' : '') + '" data-action="set-currency" data-val="' + c[0] + '" ' + (!editable ? 'disabled' : '') + '>' + c[1] + '</button>';
    }).join('') + '</div>';
    const themeSeg = CONFIG.app.theme_toggle ? '<div class="seg">' + [['light', 'Светлая'], ['dark', 'Тёмная']].map(function (t) {
      return '<button class="' + (state.settings.theme === t[0] ? 'active' : '') + '" data-action="set-theme" data-val="' + t[0] + '">' + t[1] + '</button>';
    }).join('') + '</div>' : '<span class="muted small">Тема зафиксирована в оформлении приложения</span>';
    const note = editable ? '' : '<div class="alert warn" style="margin-bottom:16px">' + icon('alert', 17) + '<div>Вы вошли в режиме <b>«Посетитель»</b>: данные доступны только для просмотра. Изменение периода и единиц сумм доступно владельцу.</div></div>';
    return note + '<div class="settings-grid">' +
      '<div class="card set-card"><h4>Период отображения</h4><p>Сколько дней показывать на графике выручки и в разделе «Товары».</p>' + periodSeg + '</div>' +
      '<div class="card set-card"><h4>Единицы измерения сумм</h4><p>В рублях или в тысячах рублей — во всех отчётах и на дашборде.</p>' + curSeg + '</div>' +
      '<div class="card set-card"><h4>Тема оформления</h4><p>Тёмная тема включена по умолчанию, светлую можно выбрать в любой момент.</p>' + themeSeg + '</div>' +
      '<div class="card set-card"><h4>Текущий пользователь</h4><p>' + esc(state.user.name) + ' · ' + esc(roleLabel(state.user.role)) + '<br>' + esc(state.user.email) + '</p><div class="muted small">Права: ' + (editable ? 'полный доступ, включая добавление продаж и настройки' : 'только просмотр статистики') + '</div></div>' +
      '</div>';
  }

  // ---------------------------------------------------------------- import (taskboard)
  function importSample() {
    const execs = state.data.users.filter(function (u) { return u.role === 'executor'; });
    const e1 = execs[0] ? execs[0].email : '';
    const e2 = execs[1] ? execs[1].email : e1;
    return [
      'Название;Статус;Приоритет;Срок;Исполнитель',
      'Проверить перенос договоров;todo;high;' + addDaysIso(todayIso(), 3) + ';' + e1,
      'Донастроить обмен с 1С по оплатам;inprogress;medium;' + addDaysIso(todayIso(), 5) + ';' + e2,
      'Собрать пожелания по отчётам;backlog;low;' + addDaysIso(todayIso(), 10) + ';' + e1,
      'Согласовать шаблон уведомлений;review;high;' + addDaysIso(todayIso(), 1) + ';' + e2
    ].join('\n');
  }
  function renderImport() {
    const sample = importSample();
    const map = [['Надо сделать', 'К выполнению'], ['В работе', 'В работе'], ['На проверке', 'На проверке'], ['Завершено', 'Готово']];
    return '<div class="two-col">' +
      '<div class="card"><div class="card-head"><div><h3>Импорт задач из CSV</h3><div class="sub">Выгрузка из Битрикс24 → TaskBoard</div></div></div><div class="card-body">' +
        '<div class="alert" style="margin-bottom:14px">' + icon('upload', 17) + '<div>Вставьте строки из выгрузки Битрикс24 или используйте пример. После импорта задачи появятся на канбане и в списке.</div></div>' +
        '<form data-form="import"><div class="field"><label for="import-csv">Данные CSV (разделитель «;»)</label>' +
        '<textarea class="textarea" id="import-csv" name="csv" style="min-height:230px;font-family:Consolas,\'Cascadia Code\',monospace;font-size:12.5px">' + esc(sample) + '</textarea></div>' +
        '<div class="row" style="margin-top:14px"><button class="btn btn-primary" type="submit">' + icon('upload', 17) + ' Импортировать</button>' +
        '<button class="btn btn-outline" type="button" data-action="import-sample">Заполнить пример</button></div></form></div></div>' +
      '<div class="stack">' +
        '<div class="card card-pad"><h4 style="margin-bottom:10px">Формат файла</h4><div class="code-block">Название;Статус;Приоритет;Срок;Исполнитель</div>' +
          '<p class="muted small" style="margin-top:10px">Статусы: <b>backlog, todo, inprogress, review, done</b>. Приоритеты: <b>low, medium, high, critical</b>. Срок — в формате ГГГГ-ММ-ДД. Исполнитель — имя или e-mail. Строка заголовков необязательна.</p></div>' +
        '<div class="card card-pad"><h4 style="margin-bottom:10px">Карта статусов при переезде</h4>' +
          map.map(function (m) { return '<div style="padding:6px 0;font-size:13.5px"><b>' + m[0] + '</b><span class="map-arrow">→</span>' + m[1] + '</div>'; }).join('') + '</div>' +
        '<div class="card card-pad"><h4 style="margin-bottom:8px">Экспорт и сверка</h4><p class="muted small" style="margin-bottom:12px">Выгрузите задачи в CSV, чтобы сверить состав после переноса.</p>' +
          '<a class="btn btn-outline" href="' + APP_BASE + '/api/export.csv" download>' + icon('download', 17) + ' Скачать CSV</a></div>' +
      '</div></div>';
  }

  // ---------------------------------------------------------------- view dispatch
  function renderView() {
    switch (state.view) {
      case 'dashboard': return renderDashboard();
      case 'board': return renderBoard();
      case 'list': return renderList();
      case 'catalog': return renderCatalog();
      case 'orders': return renderOrders();
      case 'weeks': return renderWeeks();
      case 'products': return renderProducts();
      case 'warehouse': return renderWarehouse();
      case 'moves': return renderMoves();
      case 'reports': return renderReports();
      case 'prices': return renderPrices();
      case 'team': return renderTeam();
      case 'settings': return renderSettings();
      case 'import': return renderImport();
    }
    return '';
  }

  // ===== part5_modals.js =====
  // ---------------------------------------------------------------- overlays & modals
  function renderOverlays() {
    const root = document.getElementById('modal-root');
    if (!root) return;
    let html = '';
    if (state.modal) html += modalHtml();
    if (state.cartOpen) html += cartHtml();
    root.innerHTML = html;
  }

  function modalHtml() {
    const m = state.modal;
    if (!m) return '';
    let title = '', sub = '', body = '', cls = '';
    switch (m.type) {
      case 'sale':
        title = m.editId ? 'Редактировать продажу' : 'Новая продажа';
        sub = m.editId ? 'Изменения сразу пересчитают дашборд, недели и рейтинг товаров' : 'Запись сразу появится на дашборде и в списке продаж';
        body = saleForm(m.editId);
        break;
      case 'task':
        title = m.editId ? 'Редактировать задачу' : 'Новая задача';
        sub = m.editId ? 'Измените параметры и сохраните' : 'Задача появится на канбане в выбранном статусе';
        body = taskForm(m.editId);
        break;
      case 'product':
        title = m.editId ? 'Редактировать товар' : 'Новый товар';
        sub = m.editId ? 'Изменения цены и остатка сразу видны в каталоге' : 'Добавьте позицию в каталог';
        body = productForm(m.editId);
        break;
      case 'stock':
        title = 'Складская операция';
        sub = 'Каждое действие фиксируется в истории';
        body = stockForm();
        cls = '';
        break;
      case 'order': {
        const o = (state.data.items || []).find(function (i) { return i.id === m.id; });
        if (!o) return '';
        title = esc(o.title);
        sub = 'Заказ от ' + fmtDateTime(o.created_at);
        body = orderDetailHtml(o);
        cls = 'modal-lg';
        break;
      }
      case 'task-detail': {
        const t = (state.data.items || []).find(function (i) { return i.id === m.id; });
        if (!t) return '';
        title = esc(t.title);
        sub = 'Задача #' + t.id + ' · создана ' + fmtDateTime(t.created_at);
        body = taskDetailHtml(t);
        cls = 'modal-lg';
        break;
      }
      case 'product-detail': {
        const p = (state.data.catalog || []).find(function (x) { return x.id === m.id; });
        if (!p) return '';
        title = esc(p.name);
        sub = 'Артикул ' + esc(p.sku);
        body = productDetailHtml(p);
        break;
      }
      case 'user':
        title = 'Новый пользователь';
        sub = 'Пользователь сразу сможет войти с указанным паролем';
        body = userForm();
        cls = 'modal-sm';
        break;
      case 'confirm':
        title = esc(m.title || 'Подтвердите действие');
        body = '<p style="font-size:14px;line-height:1.55">' + esc(m.text || '') + '</p>' +
          '<div class="form-actions"><button class="btn btn-outline" data-action="close-modal">Отмена</button>' +
          '<button class="btn btn-danger-solid" data-action="confirm-yes">' + esc(m.label || 'Подтвердить') + '</button></div>';
        cls = 'modal-sm';
        break;
    }
    return '<div class="modal-backdrop" data-action="modal-backdrop"><div class="modal ' + cls + '" role="dialog" aria-modal="true">' +
      '<div class="modal-head"><div><h3>' + title + '</h3>' + (sub ? '<div class="sub">' + sub + '</div>' : '') + '</div>' +
      '<button class="icon-btn" data-action="close-modal" aria-label="Закрыть">' + icon('x') + '</button></div>' +
      '<div class="modal-body">' + body + '</div></div></div>';
  }

  function closeModal() { state.modal = null; renderOverlays(); }

  // ---------------------------------------------------------------- sale form
  function saleForm(editId) {
    const it = editId ? (state.data.items || []).find(function (i) { return i.id === editId; }) : null;
    const meta = it ? (it.meta || {}) : {};
    const cats = Array.from(new Set(state.data.catalog.map(function (p) { return p.category; }).filter(Boolean)));
    const opts = state.data.catalog.map(function (p) { return '<option value="' + esc(p.name) + '"></option>'; }).join('');
    const total = Number(meta.qty || 1) * Number(meta.price || 0);
    return '<form data-form="sale">' +
      '<div class="form-grid">' +
        '<div class="field full"><label for="sale-product">Товар</label><input class="input" id="sale-product" name="product" list="sale-products-list" value="' + esc(meta.product || (it ? it.title : '')) + '" placeholder="Начните вводить название или выберите из списка" autocomplete="off" required>' +
          '<datalist id="sale-products-list">' + opts + '</datalist></div>' +
        '<div class="field"><label for="sale-category">Категория</label><input class="input" id="sale-category" name="category" list="sale-cats-list" value="' + esc(meta.category || '') + '" placeholder="Например, Бумага" required>' +
          '<datalist id="sale-cats-list">' + cats.map(function (c) { return '<option value="' + esc(c) + '"></option>'; }).join('') + '</datalist></div>' +
        '<div class="field"><label for="sale-date">Дата продажи</label><input class="input" id="sale-date" name="date" type="date" value="' + esc(meta.sold_at || todayIso()) + '" required></div>' +
        '<div class="field"><label for="sale-qty">Количество, шт.</label><input class="input" id="sale-qty" name="qty" type="number" min="1" step="1" value="' + esc(meta.qty || 1) + '" required></div>' +
        '<div class="field"><label for="sale-price">Цена за единицу, ₽</label><input class="input" id="sale-price" name="price" type="number" min="0" step="0.01" value="' + esc(meta.price || (state.data.catalog[0] ? state.data.catalog[0].base_price : '')) + '" required></div>' +
        '<div class="field full"><label for="sale-note">Комментарий</label><textarea class="textarea" id="sale-note" name="note" placeholder="Необязательно: номер заказа, покупатель, скидка…" style="min-height:70px">' + esc(meta.note || '') + '</textarea></div>' +
      '</div>' +
      '<div class="row-between" style="margin-top:14px;padding:12px 14px;background:var(--surface-2);border:1px solid var(--border);border-radius:12px">' +
        '<span class="muted small">Итого по продаже</span><b id="sale-total" style="font-size:20px">' + money(total) + '</b></div>' +
      '<div class="form-actions"><button type="button" class="btn btn-outline" data-action="close-modal">Отмена</button>' +
      '<button type="submit" class="btn btn-primary">' + icon('check', 17) + (editId ? ' Сохранить изменения' : ' Добавить продажу') + '</button></div>' +
      '</form>';
  }
  function autofillSaleProduct(val) {
    const p = (state.data.catalog || []).find(function (x) { return x.name.toLowerCase() === String(val || '').trim().toLowerCase(); });
    if (!p) return;
    const cat = document.getElementById('sale-category');
    const price = document.getElementById('sale-price');
    if (cat) cat.value = p.category || '';
    if (price) price.value = p.base_price;
    updateSaleTotal();
  }
  function updateSaleTotal() {
    const qty = Number((document.getElementById('sale-qty') || {}).value || 0);
    const price = Number((document.getElementById('sale-price') || {}).value || 0);
    const el = document.getElementById('sale-total');
    if (el) el.textContent = money(qty * price);
  }

  // ---------------------------------------------------------------- task form
  function taskForm(editId) {
    const t = editId ? (state.data.items || []).find(function (i) { return i.id === editId; }) : null;
    const statuses = CONFIG.app.statuses || [];
    const defStatus = (statuses.find(function (s) { return s.id === 'todo'; }) || statuses[0] || {}).id;
    const curStatus = t ? t.status : defStatus;
    const pr = CONFIG.app.priorities || [];
    return '<form data-form="task"><div class="form-grid">' +
      '<div class="field full"><label for="task-title">Название задачи</label><input class="input" id="task-title" name="title" value="' + esc(t ? t.title : '') + '" placeholder="Что нужно сделать?" required></div>' +
      '<div class="field full"><label for="task-desc">Описание</label><textarea class="textarea" id="task-desc" name="description" placeholder="Детали, критерии готовности, ссылки…">' + esc(t ? t.description : '') + '</textarea></div>' +
      '<div class="field"><label for="task-project">Проект</label><select class="select" id="task-project" name="project_id"><option value="">Без проекта</option>' +
        state.data.projects.map(function (p) { return '<option value="' + p.id + '" ' + (t && t.project_id === p.id ? 'selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="task-status">Статус</label><select class="select" id="task-status" name="status">' +
        statuses.map(function (s) { return '<option value="' + s.id + '" ' + (curStatus === s.id ? 'selected' : '') + '>' + esc(s.label) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="task-priority">Приоритет</label><select class="select" id="task-priority" name="priority">' +
        pr.map(function (p) { return '<option value="' + p.id + '" ' + ((t ? t.priority : 'medium') === p.id ? 'selected' : '') + '>' + esc(p.label) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="task-assignee">Исполнитель</label><select class="select" id="task-assignee" name="assignee_id"><option value="">Не назначен</option>' +
        state.data.users.map(function (u) { return '<option value="' + u.id + '" ' + (t && t.assignee_id === u.id ? 'selected' : '') + '>' + esc(u.name) + ' · ' + esc(roleLabel(u.role)) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="task-due">Срок</label><input class="input" id="task-due" name="due_date" type="date" value="' + esc(t && t.due_date ? t.due_date : '') + '"></div>' +
      '<div class="field"><label for="task-tags">Теги</label><input class="input" id="task-tags" name="tags" value="' + esc(t ? t.tags : '') + '" placeholder="через запятую: интеграция, 1С"></div>' +
      '</div><div class="form-actions"><button type="button" class="btn btn-outline" data-action="close-modal">Отмена</button>' +
      '<button type="submit" class="btn btn-primary">' + icon('check', 17) + (editId ? ' Сохранить изменения' : ' Создать задачу') + '</button></div></form>';
  }

  // ---------------------------------------------------------------- product form
  function productForm(editId) {
    const p = editId ? (state.data.catalog || []).find(function (x) { return x.id === editId; }) : null;
    const cats = Array.from(new Set(state.data.catalog.map(function (x) { return x.category; }).filter(Boolean)));
    const wh = !!(CONFIG.app.features || {}).warehouse;
    return '<form data-form="product"><div class="form-grid">' +
      '<div class="field"><label for="prod-sku">Артикул</label><input class="input" id="prod-sku" name="sku" value="' + esc(p ? p.sku : '') + '" placeholder="Например, ORG-001" ' + (editId ? 'disabled' : 'required') + '></div>' +
      '<div class="field"><label for="prod-name">Название</label><input class="input" id="prod-name" name="name" value="' + esc(p ? p.name : '') + '" required></div>' +
      '<div class="field"><label for="prod-cat">Категория</label><input class="input" id="prod-cat" name="category" list="prod-cats" value="' + esc(p ? p.category : '') + '" placeholder="Например, Бумага"><datalist id="prod-cats">' + cats.map(function (c) { return '<option value="' + esc(c) + '"></option>'; }).join('') + '</datalist></div>' +
      '<div class="field"><label for="prod-unit">Единица</label><input class="input" id="prod-unit" name="unit" value="' + esc(p ? p.unit : 'шт') + '" placeholder="шт / упак / пач"></div>' +
      '<div class="field"><label for="prod-price">Цена, ₽</label><input class="input" id="prod-price" name="base_price" type="number" min="0" step="0.01" value="' + esc(p ? p.base_price : '') + '" required></div>' +
      '<div class="field"><label for="prod-stock">Остаток на складе</label><input class="input" id="prod-stock" name="stock" type="number" min="0" step="1" value="' + esc(p ? p.stock : 0) + '" required></div>' +
      (wh ? '<div class="field"><label for="prod-loc">Ячейка (стеллаж-ряд-место)</label><input class="input" id="prod-loc" name="location" value="' + esc(p ? p.location : '') + '" placeholder="A-01-2"></div>' +
        '<div class="field"><label for="prod-min">Минимальный остаток</label><input class="input" id="prod-min" name="min_stock" type="number" min="0" step="1" value="' + esc(p ? p.min_stock : 0) + '"></div>' : '') +
      '<div class="field full"><label for="prod-desc">Описание</label><textarea class="textarea" id="prod-desc" name="description" style="min-height:64px" placeholder="Кратко о товаре">' + esc(p ? p.description : '') + '</textarea></div>' +
      '</div><div class="form-actions"><button type="button" class="btn btn-outline" data-action="close-modal">Отмена</button>' +
      '<button type="submit" class="btn btn-primary">' + icon('check', 17) + (editId ? ' Сохранить' : ' Добавить товар') + '</button></div></form>';
  }

  // ---------------------------------------------------------------- stock form
  function stockForm() {
    const m = state.modal;
    const p = (state.data.catalog || []).find(function (x) { return x.id === m.productId; });
    if (!p) return '';
    const free = Number(p.stock) - Number(p.reserved || 0);
    const kinds = [['move', 'Переместить в другую ячейку'], ['reserve', 'Забронировать'], ['release', 'Снять бронь'], ['receive', 'Поступление на склад']];
    if (can('catalog.manage')) kinds.push(['writeoff', 'Списать (недостача, брак)']);
    const cur = m.kind || 'move';
    return '<div class="card card-pad" style="background:var(--surface-2);margin-bottom:14px"><div class="row-between">' +
        '<div><div style="font-weight:700">' + esc(p.name) + '</div><div class="muted small">' + esc(p.sku) + ' · ' + esc(p.category) + '</div></div>' + locationBadge(p.location) + '</div>' +
        '<div class="row" style="margin-top:12px;gap:18px"><span class="small">Остаток: <b>' + num(p.stock) + ' ' + esc(p.unit) + '</b></span><span class="small">Резерв: <b>' + num(p.reserved) + '</b></span><span class="small">Свободно: <b>' + num(free) + '</b></span></div></div>' +
      '<form data-form="stock"><div class="form-grid">' +
        '<div class="field full"><label for="stock-kind">Операция</label><select class="select" id="stock-kind" name="kind" data-change="stock-kind">' +
          kinds.map(function (k) { return '<option value="' + k[0] + '" ' + (cur === k[0] ? 'selected' : '') + '>' + k[1] + '</option>'; }).join('') + '</select></div>' +
        '<div class="field" id="stock-qty-field"' + (cur === 'move' ? ' style="display:none"' : '') + '><label for="stock-qty">Количество, ' + esc(p.unit) + '</label><input class="input" id="stock-qty" name="qty" type="number" min="1" step="1" value="' + (cur === 'move' ? Math.max(1, Number(p.stock) || 0) : 1) + '" required></div>' +
        '<div class="field" id="stock-toloc"><label for="stock-loc">Новая ячейка</label><input class="input" id="stock-loc" name="to_loc" placeholder="Например, B-02-1" value=""></div>' +
        '<div class="field full"><label for="stock-note">Комментарий</label><input class="input" id="stock-note" name="note" placeholder="Например: комплектация заказа №1042, инвентаризация"></div>' +
      '</div>' +
      '<div class="alert" id="stock-hint" style="margin-top:14px">' + icon('alert', 17) + '<div id="stock-hint-text">' + stockHintText(cur, p) + '</div></div>' +
      '<div class="form-actions"><button type="button" class="btn btn-outline" data-action="close-modal">Отмена</button>' +
      '<button type="submit" class="btn btn-primary">' + icon('check', 17) + ' Выполнить</button></div></form>';
  }
  function stockHintText(kind, p) {
    if (kind === 'move') return 'Товар хранится в одной ячейке: в новую ячейку будет перенесён весь остаток — ' + num(p.stock) + ' ' + p.unit + '.';
    if (kind === 'reserve') return 'Бронь резервирует часть свободного остатка. Свободно сейчас: ' + (Number(p.stock) - Number(p.reserved || 0)) + ' ' + p.unit + '.';
    if (kind === 'release') return 'Снимается бронь. Сейчас в брони: ' + Number(p.reserved || 0) + ' ' + p.unit + '.';
    if (kind === 'receive') return 'Поступление увеличит остаток товара в текущей ячейке.';
    return 'Списание уменьшит остаток. Операция попадёт в журнал и уведомит администратора склада.';
  }
  function toggleStockFields(kind) {
    const p = (state.data.catalog || []).find(function (x) { return x.id === state.modal.productId; });
    const box = document.getElementById('stock-toloc');
    if (box) box.style.display = kind === 'move' ? '' : 'none';
    const hint = document.getElementById('stock-hint-text');
    if (hint && p) hint.textContent = stockHintText(kind, p);
    const qtyField = document.getElementById('stock-qty-field');
    if (qtyField) qtyField.style.display = kind === 'move' ? 'none' : '';
    const qty = document.getElementById('stock-qty');
    if (qty) {
      if (kind === 'move') { qty.removeAttribute('max'); qty.value = p && Number(p.stock) > 0 ? Number(p.stock) : 1; }
      else { qty.value = 1; if (kind === 'release') { qty.max = p ? p.reserved : 1; } else { qty.removeAttribute('max'); } }
    }
  }

  // ---------------------------------------------------------------- user form
  function userForm() {
    return '<form data-form="user">' +
      '<div class="field" style="margin-bottom:12px"><label for="user-name">Имя и фамилия</label><input class="input" id="user-name" name="name" placeholder="Например, Мария Орлова" required></div>' +
      '<div class="field" style="margin-bottom:12px"><label for="user-email">E-mail</label><input class="input" id="user-email" name="email" type="email" placeholder="name@company.ru" required></div>' +
      '<div class="field" style="margin-bottom:12px"><label for="user-title">Должность</label><input class="input" id="user-title" name="title" placeholder="Например, менеджер по продажам"></div>' +
      '<div class="field" style="margin-bottom:12px"><label for="user-role">Роль</label><select class="select" id="user-role" name="role">' +
        Object.keys(CONFIG.roles).map(function (r) { return '<option value="' + r + '">' + esc(CONFIG.roles[r].label) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="user-pass">Пароль</label><input class="input" id="user-pass" name="password" value="demo1234" required></div>' +
      '<div class="form-actions"><button type="button" class="btn btn-outline" data-action="close-modal">Отмена</button>' +
      '<button type="submit" class="btn btn-primary">' + icon('check', 17) + ' Создать</button></div></form>';
  }

  // ---------------------------------------------------------------- comments block
  function commentsBlock(itemId) {
    const list = (state.data.comments || []).filter(function (c) { return c.item_id === itemId; }).sort(function (a, b) { return a.id - b.id; });
    const html = list.map(function (c) {
      const u = userById(c.user_id);
      return '<div class="comment">' + (u ? avatar(u, 'avatar-sm') : '') + '<div class="c-body"><div class="c-head"><span class="c-author">' + esc(u ? u.name : 'Пользователь') + '</span><span class="c-time">' + timeAgo(c.created_at) + '</span></div><div class="c-text">' + esc(c.text) + '</div></div></div>';
    }).join('');
    const form = can('comment') ? '<form data-form="comment" data-item="' + itemId + '" style="margin-top:12px"><div class="field"><textarea class="textarea" name="text" placeholder="Написать комментарий…" style="min-height:68px" required></textarea></div>' +
      '<div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn btn-primary btn-sm" type="submit">' + icon('message', 15) + ' Отправить</button></div></form>' : '';
    return '<div class="section-title">Обсуждение' + (list.length ? ' (' + list.length + ')' : '') + '</div>' +
      '<div class="comments">' + (list.length ? html : '<div class="muted small">Комментариев пока нет' + (can('comment') ? ' — начните обсуждение первым.' : '.') + '</div>') + '</div>' + form;
  }

  // ---------------------------------------------------------------- order detail
  function orderDetailHtml(o) {
    const meta = o.meta || {};
    const lines = meta.lines || [];
    const client = userById(o.client_id);
    const qty = sumBy(lines, function (l) { return l.qty; });
    const canMove = can('item.move');
    const lineRows = lines.map(function (l) {
      return '<tr><td><div class="cell-main">' + esc(l.name) + '</div><div class="cell-sub">' + esc(l.sku || '') + '</div></td><td class="right num">' + num(l.qty) + ' ' + esc(l.unit || 'шт') + '</td>' +
        '<td class="right num">' + money(l.price) + '</td><td class="right num">' + money(l.sum) + '</td></tr>';
    }).join('');
    let statusBox = '';
    if (canMove) {
      statusBox = '<div class="card card-pad" style="margin-top:16px;background:var(--surface-2)"><div class="row" style="gap:10px">' +
        '<label class="label" for="order-status-select" style="white-space:nowrap">Статус заказа</label>' +
        '<select class="select" id="order-status-select" style="width:auto;min-width:190px" data-change="order-status" data-id="' + o.id + '">' +
        (CONFIG.app.statuses || []).map(function (s) { return '<option value="' + s.id + '" ' + (o.status === s.id ? 'selected' : '') + '>' + esc(s.label) + '</option>'; }).join('') + '</select>' +
        '<span class="muted small">Клиент сразу увидит новый статус в личном кабинете</span></div></div>';
    }
    return '<div class="row-between" style="margin-bottom:10px">' + statusBadge(o.status) + '<span class="muted small">Обновлён: ' + fmtDateTime(o.updated_at) + '</span></div>' +
      '<div class="detail-grid">' +
        '<div class="detail-item"><div class="di-label">Заказ</div><div class="di-value">' + esc(o.title) + '</div></div>' +
        '<div class="detail-item"><div class="di-label">Клиент</div><div class="di-value">' + (client ? userInline(client) : '—') + '</div></div>' +
        '<div class="detail-item"><div class="di-label">Менеджер</div><div class="di-value">' + userInline(userById(o.assignee_id)) + '</div></div>' +
        '<div class="detail-item"><div class="di-label">Состав</div><div class="di-value">' + lines.length + ' ' + plural(lines.length, ['позиция', 'позиции', 'позиций']) + ' · ' + num(qty) + ' шт.</div></div>' +
      '</div>' +
      '<div class="table-wrap" style="border:1px solid var(--border);border-radius:12px"><table class="table"><thead><tr><th>Товар</th><th class="right">Кол-во</th><th class="right">Цена</th><th class="right">Сумма</th></tr></thead><tbody>' + lineRows + '</tbody></table></div>' +
      '<div class="row-between" style="margin-top:12px;font-size:17px"><span>Итого к оплате</span><b>' + money(o.amount) + '</b></div>' +
      (o.description ? '<div style="margin-top:12px"><div class="section-title" style="margin-top:0">Комментарий к заказу</div><div class="desc-box">' + esc(o.description) + '</div></div>' : '') +
      statusBox +
      '<div class="row" style="margin-top:16px;justify-content:space-between">' +
        '<button class="btn btn-outline" data-action="invoice-print" data-id="' + o.id + '">' + icon('print', 16) + ' Счёт на оплату</button>' +
        (!canMove ? '<span class="muted small">Статус заказа обновляет менеджер</span>' : '<span class="muted small">Отмена заказа вернёт товар на склад</span>') +
      '</div>' + commentsBlock(o.id);
  }

  // ---------------------------------------------------------------- task detail
  function taskDetailHtml(t) {
    const project = state.data.projects.find(function (p) { return p.id === t.project_id; });
    const author = userById(t.author_id);
    const as = userById(t.assignee_id);
    const doneIds = CONFIG.app.done_statuses || [];
    const overdue = t.due_date && doneIds.indexOf(t.status) < 0 && t.due_date < todayIso();
    const canEdit = can('item.edit') && (can('item.edit.any') || t.assignee_id === state.user.id);
    const canStatus = can('item.move') && (can('item.edit.any') || t.assignee_id === state.user.id);
    const statusSel = canStatus
      ? '<select class="select select-sm" style="width:auto;min-width:180px" data-change="order-status" data-id="' + t.id + '">' + (CONFIG.app.statuses || []).map(function (s) { return '<option value="' + s.id + '" ' + (t.status === s.id ? 'selected' : '') + '>' + esc(s.label) + '</option>'; }).join('') + '</select>'
      : statusBadge(t.status);
    const tags = (t.tags || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    return '<div class="row-between" style="margin-bottom:10px"><div class="row" style="gap:8px">' + statusSel + priorityBadge(t.priority) + (overdue ? '<span class="badge" style="color:#dc2626;background:rgba(220,38,38,.1)">Просрочено</span>' : '') + '</div>' +
      '<span class="muted small">Обновлена: ' + fmtDateTime(t.updated_at) + '</span></div>' +
      (t.description ? '<div class="desc-box">' + esc(t.description) + '</div>' : '<div class="muted small">Описание не заполнено</div>') +
      '<div class="detail-grid">' +
        '<div class="detail-item"><div class="di-label">Проект</div><div class="di-value">' + esc(project ? project.name : 'Без проекта') + '</div></div>' +
        '<div class="detail-item"><div class="di-label">Исполнитель</div><div class="di-value">' + (as ? userInline(as) : '<span class="muted">Не назначен</span>') + '</div></div>' +
        '<div class="detail-item"><div class="di-label">Автор</div><div class="di-value">' + (author ? userInline(author) : '—') + '</div></div>' +
        '<div class="detail-item"><div class="di-label">Срок</div><div class="di-value ' + (overdue ? 'stock-out' : '') + '">' + (t.due_date ? fmtDate(t.due_date) : 'Не указан') + '</div></div>' +
      '</div>' +
      (tags.length ? '<div class="row" style="gap:6px;margin-bottom:6px">' + tags.map(function (x) { return '<span class="tag">' + esc(x) + '</span>'; }).join('') + '</div>' : '') +
      '<div class="row" style="margin-top:14px;gap:8px">' +
        (canEdit ? '<button class="btn btn-outline btn-sm" data-action="edit-task" data-id="' + t.id + '">' + icon('edit', 15) + ' Редактировать</button>' : '') +
        (can('item.delete') ? '<button class="btn btn-danger btn-sm" data-action="ask-delete" data-id="' + t.id + '">' + icon('trash', 15) + ' Удалить</button>' : '') +
      '</div>' + commentsBlock(t.id);
  }

  // ---------------------------------------------------------------- product detail (warehouse)
  function productDetailHtml(p) {
    const st = stockStatus(p);
    const free = Number(p.stock) - Number(p.reserved || 0);
    const moves = (state.data.moves || []).filter(function (m) { return m.product_id === p.id; }).slice(0, 8);
    const ops = [];
    if (can('stock.move')) {
      ops.push('<button class="btn btn-sm btn-outline" data-action="stock-op" data-id="' + p.id + '" data-kind="move">' + icon('refresh', 14) + ' Переместить</button>');
      ops.push('<button class="btn btn-sm btn-outline" data-action="stock-op" data-id="' + p.id + '" data-kind="reserve">' + icon('tag', 14) + ' Забронировать</button>');
      if (p.reserved > 0) ops.push('<button class="btn btn-sm btn-outline" data-action="stock-op" data-id="' + p.id + '" data-kind="release">' + icon('check', 14) + ' Снять бронь</button>');
      ops.push('<button class="btn btn-sm btn-outline" data-action="stock-op" data-id="' + p.id + '" data-kind="receive">' + icon('plus', 14) + ' Поступление</button>');
    }
    const moveRows = moves.length ? '<div class="table-wrap" style="border:1px solid var(--border);border-radius:12px"><table class="table"><thead><tr><th>Когда</th><th>Операция</th><th class="right">Кол-во</th><th>Откуда → Куда</th><th>Кто</th></tr></thead><tbody>' +
      moves.map(function (m) {
        const k = moveKind(m.kind);
        return '<tr><td class="nowrap muted">' + fmtDateTime(m.created_at) + '</td><td><span class="badge" style="color:' + k.color + ';background:' + hexA(k.color, .12) + '">' + esc(k.label) + '</span></td><td class="right num">' + num(m.qty) + '</td>' +
          '<td class="nowrap">' + esc(m.from_loc || '—') + ' → ' + esc(m.to_loc || '—') + '</td><td>' + esc(userName(m.user_id)) + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="muted small">Операций по этому товару ещё не было.</div>';
    return '<div class="row-between" style="margin-bottom:10px"><div class="row" style="gap:8px">' + catBadge(p.category) + locationBadge(p.location) + '<span class="badge ' + st.cls + '" style="background:transparent">' + esc(st.label) + '</span></div>' +
      '<span class="muted small">Цена: <b>' + money(p.base_price) + '</b></span></div>' +
      '<div class="stats-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));gap:10px">' +
        '<div class="stat-card" style="padding:12px 14px"><div class="s-label">Остаток</div><div class="s-value" style="font-size:22px">' + num(p.stock) + '</div><div class="s-sub">' + esc(p.unit) + ' · минимум ' + num(p.min_stock) + '</div></div>' +
        '<div class="stat-card" style="padding:12px 14px"><div class="s-label">В брони</div><div class="s-value" style="font-size:22px">' + num(p.reserved) + '</div><div class="s-sub">зарезервировано</div></div>' +
        '<div class="stat-card" style="padding:12px 14px"><div class="s-label">Свободно</div><div class="s-value" style="font-size:22px">' + num(free) + '</div><div class="s-sub">к отгрузке</div></div>' +
      '</div>' +
      (p.description ? '<div class="desc-box" style="margin-top:12px">' + esc(p.description) + '</div>' : '') +
      (ops.length ? '<div class="row" style="margin-top:14px;gap:8px">' + ops.join('') + '</div>' : '') +
      '<div class="section-title">История перемещений</div>' + moveRows;
  }

  // ---------------------------------------------------------------- printing
  function printHtml(title, bodyHtml) {
    const css = 'body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:28px;font-size:13px;line-height:1.45}' +
      'h1{font-size:20px;margin:0 0 4px}h2{font-size:15px;margin:22px 0 8px}.muted{color:#555}.small{font-size:11.5px;color:#555}' +
      'table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid #999;padding:6px 8px;text-align:left;vertical-align:top}' +
      'th{background:#f0f0f0;font-size:11.5px;text-transform:uppercase;letter-spacing:.03em}td.r,th.r{text-align:right;white-space:nowrap}' +
      '.tot{font-weight:bold;font-size:15px}.head{display:flex;justify-content:space-between;gap:20px;margin-bottom:16px;border-bottom:2px solid #111;padding-bottom:10px}' +
      '.sign{margin-top:40px;display:flex;justify-content:space-between;gap:40px}.sign div{flex:1}.line{border-bottom:1px solid #333;height:26px}';
    const html = '<!doctype html><html><head><meta charset="utf-8"><title>' + esc(title) + '</title><style>' + css + '</style></head><body>' + bodyHtml + '</body></html>';
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    document.body.appendChild(frame);
    const doc = frame.contentWindow.document;
    doc.open(); doc.write(html); doc.close();
    setTimeout(function () {
      try { frame.contentWindow.focus(); frame.contentWindow.print(); } catch (e) {}
      setTimeout(function () { frame.remove(); }, 60000);
    }, 250);
  }

  function printInvoice(id) {
    const o = (state.data.items || []).find(function (i) { return i.id === id; });
    if (!o) return;
    const lines = (o.meta && o.meta.lines) || [];
    const client = userById(o.client_id);
    const company = CONFIG.app.company || 'ООО «Поставщик»';
    const rows = lines.map(function (l, i) {
      return '<tr><td>' + (i + 1) + '</td><td>' + esc(l.name) + '<br><span class="small">' + esc(l.sku || '') + '</span></td><td class="r">' + esc(l.unit || 'шт') + '</td><td class="r">' + num(l.qty) + '</td><td class="r">' + money(l.price) + '</td><td class="r">' + money(l.sum) + '</td></tr>';
    }).join('');
    const body = '<div class="head"><div><h1>' + esc(company) + '</h1><div class="small">ИНН 0000000000 · КПП 000000000 · р/с 00000000000000000000</div></div>' +
      '<div style="text-align:right"><h1>Счёт на оплату № ' + esc(o.title.replace(/\D+/g, '') || o.id) + '</h1><div class="small">от ' + fmtDate(o.created_at) + '</div></div></div>' +
      '<p><b>Поставщик:</b> ' + esc(company) + '<br><b>Покупатель:</b> ' + esc(client ? client.name : '—') + (client ? ', ' + esc(client.email) : '') + '<br><b>Основание:</b> ' + esc(o.title) + ' от ' + fmtDate(o.created_at) + '</p>' +
      '<table><thead><tr><th>№</th><th>Наименование товара</th><th class="r">Ед.</th><th class="r">Кол-во</th><th class="r">Цена</th><th class="r">Сумма</th></tr></thead><tbody>' + rows +
      '<tr><td colspan="5" class="r tot">Итого:</td><td class="r tot">' + money(o.amount) + '</td></tr><tr><td colspan="5" class="r">В том числе НДС:</td><td class="r">без НДС</td></tr></tbody></table>' +
      (o.description ? '<p class="small" style="margin-top:10px">Комментарий: ' + esc(o.description) + '</p>' : '') +
      '<p class="small" style="margin-top:10px">Всего наименований: ' + lines.length + ', на сумму ' + money(o.amount) + '. Оплата счёта означает согласие с условиями поставки.</p>' +
      '<div class="sign"><div><div class="small">Руководитель</div><div class="line"></div></div><div><div class="small">Главный бухгалтер</div><div class="line"></div></div></div>';
    printHtml('Счёт ' + o.title, body);
  }

  function printReport() {
    const r = reportRange();
    const st = reportStats();
    const staff = can('view.all');
    const rows = st.list.map(function (o) {
      const q = sumBy(o.meta.lines || [], function (l) { return l.qty; });
      return '<tr><td>' + esc(o.title) + '</td><td>' + fmtDate(o.created_at) + '</td>' + (staff ? '<td>' + esc(userName(o.client_id)) + '</td>' : '') +
        '<td class="r">' + num(q) + '</td><td class="r">' + money(o.amount) + '</td><td>' + esc(userName(o.assignee_id)) + '</td></tr>';
    }).join('');
    const body = '<div class="head"><div><h1>' + esc(CONFIG.app.company || CONFIG.app.title) + '</h1><div class="small">Отчёт по заказам за период ' + fmtDate(r.from) + ' — ' + fmtDate(r.to) + '</div></div>' +
      '<div style="text-align:right"><div class="small">Сформирован</div><b>' + fmtDate(todayIso()) + '</b></div></div>' +
      '<p><b>Заказов:</b> ' + st.list.length + ' · <b>Общая сумма:</b> ' + money(st.total) + ' · <b>Средний чек:</b> ' + money(st.avg) + ' · <b>Позиций:</b> ' + st.qty + ' шт.</p>' +
      '<table><thead><tr><th>Заказ</th><th>Дата</th>' + (staff ? '<th>Клиент</th>' : '') + '<th class="r">Позиций</th><th class="r">Сумма</th><th>Статус</th></tr></thead><tbody>' + rows +
      '<tr><td colspan="' + (staff ? 4 : 3) + '" class="r tot">Итого:</td><td class="r tot">' + money(st.total) + '</td><td></td></tr></tbody></table>' +
      '<div class="sign"><div><div class="small">Ответственный</div><div class="line"></div></div><div></div></div>';
    printHtml('Отчёт по заказам', body);
  }

  function downloadCsv(filename, rows) {
    const csv = '\ufeff' + rows.map(function (r) {
      return r.map(function (c) { return '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"'; }).join(';');
    }).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function reportCsv() {
    const r = reportRange();
    const st = reportStats();
    const staff = can('view.all');
    const rows = [['Заказ', 'Дата'].concat(staff ? ['Клиент'] : []).concat(['Позиций', 'Сумма', 'Статус'])];
    st.list.forEach(function (o) {
      const q = sumBy(o.meta.lines || [], function (l) { return l.qty; });
      rows.push([o.title, fmtDate(o.created_at)].concat(staff ? [userName(o.client_id)] : []).concat([q, Number(o.amount), (statusById(o.status) || {}).label || o.status]));
    });
    rows.push(['ИТОГО', r.from + ' — ' + r.to].concat(staff ? [''] : []).concat([st.qty, Number(st.total), '']));
    downloadCsv('otchet-zakazy-' + r.from + '_' + r.to + '.csv', rows);
  }

  // ===== part6_events.js =====
  // ---------------------------------------------------------------- events: click
  async function handleAction(action, el, e) {
    const d = el.dataset;
    switch (action) {
      case 'demo-login': {
        const acc = (CONFIG.demo_accounts || [])[Number(d.idx)];
        if (!acc) return;
        const em = document.getElementById('login-email');
        const pw = document.getElementById('login-pass');
        if (em) em.value = acc.email;
        if (pw) pw.value = acc.password;
        await doLogin(acc.email, acc.password);
        return;
      }
      case 'nav': {
        if (state.view !== d.view) {
          // при переходе в другой раздел сбрасываем поиск и фильтры: иначе поиск из списка
          // неожиданно скрывает карточки на канбане и наоборот
          const u = state.ui;
          u.search = ''; u.project = ''; u.assignee = ''; u.priority = ''; u.status = '';
          u.kind = ''; u.cat = ''; u.catQ = ''; u.whQ = ''; u.whZone = ''; u.movesQ = '';
        }
        state.view = d.view;
        state.cartOpen = false; state.bellOpen = false; state.sidebarOpen = false;
        render();
        window.scrollTo(0, 0);
        return;
      }
      case 'open-sidebar': state.sidebarOpen = true; render(); return;
      case 'close-sidebar': state.sidebarOpen = false; render(); return;
      case 'logout': await logout(); return;
      case 'toggle-cart': state.cartOpen = !state.cartOpen; state.bellOpen = false; render(); return;
      case 'close-cart': state.cartOpen = false; renderOverlays(); return;
      case 'toggle-bell': state.bellOpen = !state.bellOpen; render(); return;
      case 'read-notifications':
        try { await api('/api/notifications/read', { method: 'POST' }); await refresh(); } catch (err) { showToast(err.message, 'error'); }
        return;
      case 'toggle-theme':
        state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
        saveSettings(); applyTheme(); render(); return;
      case 'add-sale': state.modal = { type: 'sale' }; renderOverlays(); focusFirst(); return;
      case 'edit-sale': state.modal = { type: 'sale', editId: Number(d.id) }; renderOverlays(); focusFirst(); return;
      case 'add-task': state.modal = { type: 'task' }; renderOverlays(); focusFirst(); return;
      case 'edit-task': state.modal = { type: 'task', editId: Number(d.id) }; renderOverlays(); focusFirst(); return;
      case 'add-product': state.modal = { type: 'product' }; renderOverlays(); focusFirst(); return;
      case 'edit-product': state.modal = { type: 'product', editId: Number(d.id) }; renderOverlays(); focusFirst(); return;
      case 'add-user': state.modal = { type: 'user' }; renderOverlays(); focusFirst(); return;
      case 'stock-op': state.modal = { type: 'stock', productId: Number(d.id), kind: d.kind || 'move' }; renderOverlays(); toggleStockFields(d.kind || 'move'); return;
      case 'open-product': state.modal = { type: 'product-detail', id: Number(d.id) }; renderOverlays(); return;
      case 'open-item': {
        const it = (state.data.items || []).find(function (i) { return i.id === Number(d.id); });
        if (!it) return;
        if (it.meta && it.meta.lines) { state.modal = { type: 'order', id: it.id }; renderOverlays(); return; }
        if (it.meta && it.meta.sold_at) {
          if (can('item.edit')) { state.modal = { type: 'sale', editId: it.id }; renderOverlays(); focusFirst(); }
          else showToast('Режим просмотра: редактирование недоступно', 'error');
          return;
        }
        state.modal = { type: 'task-detail', id: it.id }; renderOverlays(); return;
      }
      case 'close-modal': state.modal = null; renderOverlays(); return;
      case 'modal-backdrop':
        if (e.target === el) { state.modal = null; renderOverlays(); }
        return;
      case 'ask-delete': {
        const it = (state.data.items || []).find(function (i) { return i.id === Number(d.id); });
        state.modal = { type: 'confirm', title: 'Удалить запись?', text: 'Запись «' + (it ? it.title : '') + '» будет удалена вместе с комментариями. Действие нельзя отменить.', action: 'delete', id: Number(d.id), label: 'Удалить' };
        renderOverlays(); return;
      }
      case 'confirm-yes': {
        const m = state.modal;
        if (!m) return;
        if (m.action === 'delete') {
          try {
            await api('/api/items/' + m.id, { method: 'DELETE' });
            state.modal = null; renderOverlays();
            await refresh();
            showToast('Запись удалена');
          } catch (err) { showToast(err.message, 'error'); }
        }
        return;
      }
      case 'reset-filters': resetFilters(); renderViewArea(); return;
      case 'set-cat': state.ui.cat = d.cat || ''; renderViewArea(); return;
      case 'set-zone': state.ui.whZone = d.zone || ''; renderViewArea(); return;
      case 'set-products-period': state.ui.productsPeriod = Number(d.val) || 28; renderViewArea(); return;
      case 'qty-minus': case 'qty-plus': {
        const inp = document.getElementById('qty-' + d.pid);
        if (!inp) return;
        const max = Number(inp.max || 999);
        let v = parseInt(inp.value, 10) || 1;
        v = action === 'qty-plus' ? Math.min(max, v + 1) : Math.max(1, v - 1);
        inp.value = v;
        return;
      }
      case 'add-to-cart': addToCart(Number(d.pid)); return;
      case 'cart-dec': cartStep(Number(d.pid), -1); return;
      case 'cart-inc': cartStep(Number(d.pid), 1); return;
      case 'cart-remove': cartRemove(Number(d.pid)); return;
      case 'submit-order': await submitOrder(); return;
      case 'report-preset': {
        const p = d.preset;
        const t = todayIso();
        if (p === 'month') { state.ui.reportFrom = t.slice(0, 8) + '01'; state.ui.reportTo = t; }
        else if (p === 'week') { state.ui.reportFrom = addDaysIso(t, -6); state.ui.reportTo = t; }
        else if (p === 'prev') {
          const first = parseIso(t.slice(0, 8) + '01');
          const lastPrev = new Date(first.getFullYear(), first.getMonth(), 0);
          const firstPrev = new Date(lastPrev.getFullYear(), lastPrev.getMonth(), 1);
          state.ui.reportFrom = isoDate(firstPrev); state.ui.reportTo = isoDate(lastPrev);
        }
        renderViewArea(); return;
      }
      case 'report-print': printReport(); return;
      case 'report-csv': reportCsv(); return;
      case 'save-price': {
        const inp = document.getElementById('price-' + d.pid);
        const val = inp ? Number(inp.value) : NaN;
        if (!isFinite(val) || val < 0) { showToast('Введите корректную цену', 'error'); return; }
        try {
          await api('/api/prices', { method: 'POST', body: { user_id: state.ui.pricesClient, product_id: Number(d.pid), price: val } });
          await refresh();
          showToast('Цена для клиента сохранена');
        } catch (err) { showToast(err.message, 'error'); }
        return;
      }
      case 'set-period':
        if (!can('item.create')) { showToast('Изменение периода доступно владельцу', 'error'); return; }
        state.settings.period = Number(d.val); saveSettings(); render(); showToast('Период изменён: ' + d.val + ' дн.'); return;
      case 'set-currency':
        if (!can('item.create')) { showToast('Изменение единиц доступно владельцу', 'error'); return; }
        state.settings.currency = d.val; saveSettings(); render(); showToast('Единицы сумм изменены'); return;
      case 'set-theme':
        state.settings.theme = d.val; saveSettings(); applyTheme(); render(); return;
      case 'import-sample': {
        const ta = document.getElementById('import-csv');
        if (ta) ta.value = importSample();
        return;
      }
      case 'invoice-print': printInvoice(Number(d.id)); return;
    }
  }

  function focusFirst() {
    setTimeout(function () {
      const root = document.querySelector('.modal-body');
      if (!root) return;
      const el = root.querySelector('input:not([disabled]):not([type=hidden]), textarea, select');
      if (el) try { el.focus(); } catch (e) {}
    }, 30);
  }

  document.addEventListener('click', function (e) {
    const el = e.target.closest ? e.target.closest('[data-action]') : null;
    if (!el) return;
    const action = el.dataset.action;
    // подложка модального окна оборачивает само окно: клики внутри окна (поля, кнопки форм)
    // не должны перехватываться как клик по подложке и не должны отменять отправку формы
    if (action === 'modal-backdrop' && e.target !== el) return;
    if (el.tagName === 'A' && el.getAttribute('href')) return;
    e.preventDefault();
    handleAction(action, el, e).catch(function (err) { showToast(err.message || 'Ошибка', 'error'); });
  });

  // ---------------------------------------------------------------- events: change
  document.addEventListener('change', async function (e) {
    const el = e.target.closest ? e.target.closest('[data-change]') : null;
    if (!el) return;
    const kind = el.dataset.change;
    const v = el.value;
    switch (kind) {
      case 'filter-project': state.ui.project = v; renderViewArea(); return;
      case 'filter-assignee': state.ui.assignee = v; renderViewArea(); return;
      case 'filter-priority': state.ui.priority = v; renderViewArea(); return;
      case 'filter-status': state.ui.status = v; renderViewArea(); return;
      case 'filter-kind': state.ui.kind = v; renderViewArea(); return;
      case 'wh-cat': state.ui.cat = v; renderViewArea(); return;
      case 'stock-kind': toggleStockFields(v); return;
      case 'order-status': await moveItem(Number(el.dataset.id), v); return;
      case 'price-client': state.ui.pricesClient = Number(v); renderViewArea(); return;
      case 'role': await changeRole(Number(el.dataset.uid), v); return;
      case 'report-from': state.ui.reportFrom = v; renderViewArea(); return;
      case 'report-to': state.ui.reportTo = v; renderViewArea(); return;
    }
  });

  // ---------------------------------------------------------------- events: input
  document.addEventListener('input', function (e) {
    const el = e.target;
    if (!el || !el.dataset) return;
    if (el.dataset.live) {
      const which = el.dataset.live;
      if (which === 'board-search') { state.ui.search = el.value; renderViewArea('board-search'); return; }
      if (which === 'list-search') { state.ui.search = el.value; renderViewArea('list-search'); return; }
      if (which === 'cat-search') {
        state.ui.catQ = el.value;
        const res = document.getElementById('catalog-results');
        if (res) res.innerHTML = renderCatalogResults();
        const cnt = document.getElementById('catalog-count');
        if (cnt) cnt.innerHTML = 'Найдено: <b>' + catalogFiltered().length + '</b>';
        return;
      }
      if (which === 'wh-search') {
        state.ui.whQ = el.value;
        const res = document.getElementById('wh-results');
        if (res) res.innerHTML = renderWhResults();
        const cnt = document.getElementById('wh-count');
        if (cnt) cnt.innerHTML = 'Найдено: <b>' + whFiltered().length + '</b>';
        return;
      }
      if (which === 'moves-search') {
        state.ui.movesQ = el.value;
        const res = document.getElementById('moves-results');
        if (res) res.innerHTML = renderMovesResults();
        return;
      }
    }
    if (el.dataset.priceInput) {
      const pid = el.dataset.pid, base = Number(el.dataset.base || 0), val = Number(el.value || 0);
      const badge = document.getElementById('disc-' + pid);
      if (badge) {
        const disc = base > 0 ? Math.round((1 - val / base) * 100) : 0;
        badge.textContent = disc > 0 ? '−' + disc + '%' : '0%';
        badge.style.color = disc > 0 ? '#0d9488' : '';
        badge.style.background = disc > 0 ? 'rgba(13,148,136,.12)' : '';
      }
      return;
    }
    // live total in sale form
    if (el.id === 'sale-qty' || el.id === 'sale-price') { updateSaleTotal(); return; }
    if (el.id === 'sale-product') { autofillSaleProduct(el.value); return; }
  });

  // ---------------------------------------------------------------- events: submit
  document.addEventListener('submit', async function (e) {
    const form = e.target.closest ? e.target.closest('form[data-form]') : null;
    if (!form) return;
    e.preventDefault();
    const kind = form.dataset.form;
    const fd = new FormData(form);
    const get = function (k) { return String(fd.get(k) == null ? '' : fd.get(k)).trim(); };
    const btn = form.querySelector('button[type="submit"]');
    const lock = function () { if (btn) { btn.disabled = true; } };
    const unlock = function () { if (btn) { btn.disabled = false; } };
    try {
      if (kind === 'login') {
        lock();
        await doLogin(get('email'), get('password'));
        unlock();
        return;
      }
      if (kind === 'sale') {
        const product = get('product'), category = get('category'), date = get('date');
        const qty = Number(get('qty')), price = Number(get('price')), note = get('note');
        if (!product) { showToast('Укажите товар', 'error'); return; }
        if (!date) { showToast('Укажите дату продажи', 'error'); return; }
        if (!(qty > 0)) { showToast('Количество должно быть больше нуля', 'error'); return; }
        if (!(price >= 0)) { showToast('Укажите цену', 'error'); return; }
        const amount = Math.round(qty * price * 100) / 100;
        const meta = { product: product, category: category || 'Без категории', qty: qty, price: price, sold_at: date, note: note };
        const payload = { title: product + ' × ' + qty, description: note, amount: amount, meta: meta };
        lock();
        if (state.modal && state.modal.editId) {
          await api('/api/items/' + state.modal.editId, { method: 'PATCH', body: payload });
          showToast('Продажа обновлена');
        } else {
          payload.status = (CONFIG.app.statuses[0] || {}).id || 'done';
          await api('/api/items', { method: 'POST', body: payload });
          showToast('Продажа добавлена: ' + money(amount));
        }
        state.modal = null; renderOverlays();
        await refresh();
        return;
      }
      if (kind === 'task') {
        const title = get('title');
        if (!title) { showToast('Укажите название задачи', 'error'); return; }
        const payload = {
          title: title, description: get('description'), status: get('status'), priority: get('priority'),
          project_id: get('project_id') ? Number(get('project_id')) : null,
          assignee_id: get('assignee_id') ? Number(get('assignee_id')) : null,
          due_date: get('due_date'), tags: get('tags')
        };
        lock();
        if (state.modal && state.modal.editId) {
          await api('/api/items/' + state.modal.editId, { method: 'PATCH', body: payload });
          showToast('Задача обновлена');
        } else {
          await api('/api/items', { method: 'POST', body: payload });
          showToast('Задача создана');
        }
        state.modal = null; renderOverlays();
        await refresh();
        return;
      }
      if (kind === 'product') {
        const payload = {
          name: get('name'), category: get('category'), unit: get('unit') || 'шт',
          base_price: Number(get('base_price') || 0), stock: parseInt(get('stock') || '0', 10),
          description: get('description'), location: get('location'), min_stock: parseInt(get('min_stock') || '0', 10)
        };
        if (!payload.name) { showToast('Укажите название товара', 'error'); return; }
        if (!(payload.base_price >= 0) || !(payload.stock >= 0)) { showToast('Проверьте цену и остаток', 'error'); return; }
        lock();
        if (state.modal && state.modal.editId) {
          await api('/api/catalog/' + state.modal.editId, { method: 'PATCH', body: payload });
          showToast('Товар обновлён');
        } else {
          payload.sku = get('sku');
          if (!payload.sku) { showToast('Укажите артикул', 'error'); unlock(); return; }
          await api('/api/catalog', { method: 'POST', body: payload });
          showToast('Товар добавлен в каталог');
        }
        state.modal = null; renderOverlays();
        await refresh();
        return;
      }
      if (kind === 'stock') {
        const m = state.modal || {};
        const payload = {
          product_id: m.productId, kind: get('kind'), qty: parseInt(get('qty') || '0', 10),
          to_loc: get('to_loc'), note: get('note')
        };
        lock();
        const res = await api('/api/stock/move', { method: 'POST', body: payload });
        state.modal = null; renderOverlays();
        await refresh();
        const k = moveKind(payload.kind);
        const doneQty = res.move && res.move.qty ? res.move.qty : payload.qty;
        showToast(k.label + ': ' + (res.product ? res.product.name : '') + ' — ' + doneQty + ' ' + (res.product ? res.product.unit : 'шт.'));
        return;
      }
      if (kind === 'user') {
        const payload = { name: get('name'), email: get('email'), title: get('title'), role: get('role'), password: get('password') || 'demo1234' };
        if (!payload.name || !payload.email) { showToast('Заполните имя и e-mail', 'error'); return; }
        lock();
        await api('/api/users', { method: 'POST', body: payload });
        state.modal = null; renderOverlays();
        await refresh();
        showToast('Пользователь создан');
        return;
      }
      if (kind === 'comment') {
        const itemId = Number(form.dataset.item);
        const text = get('text');
        if (!text) { showToast('Комментарий пуст', 'error'); return; }
        lock();
        await api('/api/items/' + itemId + '/comments', { method: 'POST', body: { text: text } });
        await refresh();
        showToast('Комментарий добавлен');
        return;
      }
      if (kind === 'import') {
        const csv = String(fd.get('csv') || '');
        if (!csv.trim()) { showToast('Вставьте данные CSV', 'error'); return; }
        lock();
        const res = await api('/api/import', { method: 'POST', body: { csv: csv } });
        await refresh();
        showToast('Импортировано задач: ' + res.imported);
        return;
      }
      if (kind === 'wh-quick') {
        state.ui.whQ = get('q');
        state.ui.whZone = '';
        state.view = 'warehouse';
        render();
        const inp = document.getElementById('wh-search');
        if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
        return;
      }
    } catch (err) {
      unlock();
      showToast(err.message || 'Не удалось выполнить действие', 'error');
    }
  });

  // ---------------------------------------------------------------- events: keyboard
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (state.modal) { state.modal = null; renderOverlays(); }
      else if (state.cartOpen) { state.cartOpen = false; renderOverlays(); }
      else if (state.bellOpen) { state.bellOpen = false; render(); }
    }
  });

  function afterRenderView() { bindBoardDnd(); }

  // ---------------------------------------------------------------- boot
  async function boot() {
    try {
      CONFIG = await api('/api/config');
    } catch (e) {
      document.getElementById('app').innerHTML = '<div style="padding:40px;font-family:sans-serif">Не удалось загрузить конфигурацию приложения. Обновите страницу.</div>';
      return;
    }
    applyBrand();
    loadSettings();
    applyTheme();
    try {
      const me = await api('/api/me');
      if (me && me.user) {
        await loadBootstrap();
        afterLogin();
      } else {
        renderLogin();
      }
    } catch (e) {
      state.user = null; state.data = null;
      renderLogin();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
