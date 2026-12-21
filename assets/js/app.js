/* Train Sim Germany – App-Logik (Routing, Live-Daten, Rendering) */
(function () {
  'use strict';

  const D = window.TSG;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  // ---------- Hilfsfunktionen ----------
  const pad = (n) => String(n).padStart(2, '0');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Symbole im MVB-Stil (aus assets/js/symbole.js). Alte Namen wie icon('ph-house') werden dort
  // automatisch in die neuen Symbole übersetzt (z. B. 'ph-house' → 'haus').
  const icon = (name, cls = '') => {
    const neu = window.symbolFuerAltenNamen ? window.symbolFuerAltenNamen(name) : null;
    if (neu) return window.symbol(neu, `ic ${cls}`.trim());
    return `<i class="i ${name} ic ${cls}" aria-hidden="true"></i>`;
  };
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss');

  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* Speicher nicht verfügbar */ }
    },
  };

  // ---------- Einzelne Seiten ----------
  // Jede Seite ist eine eigene HTML-Datei (wie bei der MVB). Diese Liste sagt, welche Seite in welcher Datei steckt.
  // Links innerhalb einer Seite stehen hinter dem #, z. B. server.html#/abc = Server „abc“.
  const SEITEN_DATEI = {
    home: 'index.html', trainings: 'trainings.html', news: 'neuigkeiten.html', server: 'server.html', spieler: 'spieler.html',
    karriere: 'karriere.html', statistiken: 'statistiken.html', einstellungen: 'einstellungen.html',
    netz: 'netz.html', faq: 'faq.html', entwickler: 'team.html',
  };
  // Die Seite, die gerade offen ist. Steht im HTML: <body data-page="server">
  const HIER = document.body.dataset.page || 'home';
  // Adresse der Webseite ohne Dateinamen, z. B. https://name.github.io/Train-Sim-Germany/
  const seitenBasis = () => location.origin + location.pathname.replace(/[^/]*$/, '');
  // Alter Link → neuer Link. Beispiele:
  //   '#/server/abc'      → 'server.html#/abc'
  //   '#/trainings?t=5'   → 'trainings.html#/?t=5'
  function seitenLink(link) {
    const text = String(link || '');
    if (!text.startsWith('#')) return text;
    const [weg, frage] = text.replace(/^#\/?/, '').split('?');
    const teile = weg.split('/');
    const seite = teile.shift() || 'home';
    const datei = SEITEN_DATEI[seite] || 'index.html';
    const unter = teile.join('/');
    if (!unter && !frage) return datei;
    return `${datei}#/${unter}${frage ? `?${frage}` : ''}`;
  }
  // Zu einer Seite gehen. Ist es dieselbe Datei, ändert sich nur der Teil hinter # (die Seite lädt nicht neu).
  function gehe(link) {
    const ziel = seitenLink(link);
    const [datei, hinten] = ziel.split('#');
    if (datei !== SEITEN_DATEI[HIER]) { location.href = ziel; return; }
    const neu = hinten ? `#${hinten}` : '#/';
    if (location.hash === neu || (neu === '#/' && !location.hash)) route(); else gehe(neu);
  }
  // Adresse oben im Browser ändern, ohne die Seite zu wechseln
  const adresseErsetzen = (link) => history.replaceState(null, '', seitenLink(link));
  // Alle alten Links „#/…“ im HTML automatisch in neue Links umschreiben (auch in Inhalten, die später dazukommen)
  function linksAnpassen(bereich) {
    if (!bereich || bereich.nodeType !== 1) return;
    const liste = bereich.matches('a[href^="#/"]') ? [bereich] : [];
    liste.concat(Array.from(bereich.querySelectorAll('a[href^="#/"]'))).forEach((a) => a.setAttribute('href', seitenLink(a.getAttribute('href'))));
  }
  linksAnpassen(document.body);
  new MutationObserver((aenderungen) => aenderungen.forEach((m) => m.addedNodes.forEach(linksAnpassen)))
    .observe(document.body, { childList: true, subtree: true });
  // Symbole im HTML einsetzen: <span data-symbol="pfeil"></span> wird zum Bild aus symbole.js
  if (window.symboleEinsetzen) window.symboleEinsetzen(document);

  // ---------- Bewegung & Haptik ----------
  // Animationen (aus, wenn das Gerät „Bewegung reduzieren“ meldet oder sie in den Einstellungen aus sind) und
  // spürbares Feedback beim Tippen: Vibration (Android) bzw. der System-Schalter von iOS (Safari ab 17.4).
  const fx = { haptics: store.get('tsg-haptics', true) !== false, motion: store.get('tsg-motion', true) !== false, season: store.get('tsg-season', true) !== false };
  // Wie bei der MVB: keine Animationen. „off“ schaltet in style.css alle Bewegungen ab.
  document.documentElement.dataset.motion = 'off';
  const reducedMotion = () => true;
  const canVibrate = typeof navigator.vibrate === 'function';
  const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const hapticsAvailable = () => canVibrate || isApple;
  const HAPTIC = { tap: 8, select: 12, success: [12, 70, 20], warn: [20, 80, 20], error: [30, 60, 30, 60, 30] };
  let iosSwitch = null;
  function haptic(kind = 'tap') {
    if (!fx.haptics) return;
    try {
      if (canVibrate) { navigator.vibrate(HAPTIC[kind] || 8); return; }
      if (!isApple) return;
      if (!iosSwitch) {
        iosSwitch = document.createElement('label');
        iosSwitch.className = 'haptic-switch';
        iosSwitch.setAttribute('aria-hidden', 'true');
        iosSwitch.innerHTML = '<input type="checkbox" switch tabindex="-1">';
        document.body.appendChild(iosSwitch);
      }
      iosSwitch.click();
    } catch (e) { /* ohne Feedback */ }
  }
  function setHaptics(on, { quiet = false } = {}) {
    fx.haptics = !!on;
    store.set('tsg-haptics', fx.haptics);
    if (!quiet) { settingsChanged(); if (on) haptic('success'); }
    renderFxSettings();
  }
  function setMotion(on, { quiet = false } = {}) {
    fx.motion = !!on;
    store.set('tsg-motion', fx.motion);
    if (!quiet) settingsChanged();
    renderFxSettings();
  }
  function renderFxSettings() {
    const box = $('[data-fx]');
    if (!box) return;
    const sysReduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const row = (attr, title, text, on, off, note) => `<label class="toggle${off ? ' is-disabled' : ''}">
        <span class="toggle__text"><b>${title}</b><small>${text}</small>${note ? `<small class="toggle__note">${icon('ph-info')}${note}</small>` : ''}</span>
        <input type="checkbox" role="switch" ${attr}${on ? ' checked' : ''}${off ? ' disabled' : ''}>
        <span class="toggle__ui" aria-hidden="true"></span>
      </label>`;
    void sysReduced;
    box.innerHTML = row('data-fx-haptics', t('Haptisches Feedback'), t('Ein leichtes Vibrieren beim Tippen, Kaufen und Verfolgen.'), fx.haptics && hapticsAvailable(), !hapticsAvailable(),
        hapticsAvailable() ? '' : t('Dieses Gerät kann nicht vibrieren.'));
  }

  // Elemente erscheinen nacheinander – nur nach einer Eingabe (Tippen, Seitenwechsel), nicht bei Aktualisierungen im Hintergrund
  let lastInput = Date.now();
  ['pointerdown', 'keydown', 'hashchange'].forEach((ev) => window.addEventListener(ev, () => { lastInput = Date.now(); }, true));
  function reveal(box) {
    if (!box || reducedMotion() || Date.now() - lastInput > 1500) return;
    Array.from(box.children).forEach((el, i) => el.style.setProperty('--i', Math.min(i, 14)));
    box.classList.remove('is-revealing');
    void box.offsetWidth;
    box.classList.add('is-revealing');
    clearTimeout(box.revealTimer);
    box.revealTimer = setTimeout(() => box.classList.remove('is-revealing'), 1400);
  }
  // Zahlen zählen vom letzten angezeigten Wert (beim ersten Mal von 0) zum neuen hoch
  const countMemo = new Map();
  function countUp(root) {
    if (!root) return;
    $$('[data-count]', root).forEach((el) => {
      const to = +el.dataset.count || 0;
      const key = el.dataset.countKey || '';
      const from = key && countMemo.has(key) ? countMemo.get(key) : 0;
      if (key) countMemo.set(key, to);
      const f = FORMATS[el.dataset.fmt] || FORMATS.fmt;
      if (from === to || reducedMotion()) { el.textContent = f(to); return; }
      const t0 = performance.now();
      const dur = Math.min(1200, 600 + Math.log10(Math.abs(to - from) + 1) * 120);
      el.textContent = f(from);
      const step = (nowT) => {
        const k = Math.min(1, (nowT - t0) / dur);
        el.textContent = f(from + (to - from) * (1 - Math.pow(1 - k, 3)));
        if (k < 1 && el.isConnected) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }
  // Münzen fliegen nach einem Kauf aus dem Knopf
  function coinBurst(x, y) {
    if (reducedMotion()) return;
    const layer = document.createElement('div');
    layer.className = 'coin-burst';
    layer.style.left = `${x}px`;
    layer.style.top = `${y}px`;
    for (let i = 0; i < 16; i++) {
      const c = document.createElement('i');
      const a = (Math.PI * 2 * i) / 16 + Math.random() * 0.5;
      const d = 50 + Math.random() * 80;
      c.style.setProperty('--dx', `${(Math.cos(a) * d).toFixed(1)}px`);
      c.style.setProperty('--dy', `${(Math.sin(a) * d - 50).toFixed(1)}px`);
      c.style.setProperty('--r', `${Math.round(Math.random() * 540 - 270)}deg`);
      c.style.animationDelay = `${Math.round(Math.random() * 80)}ms`;
      layer.appendChild(c);
    }
    document.body.appendChild(layer);
    setTimeout(() => layer.remove(), 1300);
  }
  // Leichtes Tippen bei jedem Knopf, Reiter, Chip und Schalter
  document.addEventListener('click', (e) => {
    const el = e.target.closest('button, a[href], [role="tab"], .chip, input[type="checkbox"], input[type="radio"], summary');
    if (!el || el.disabled || el.closest('.haptic-switch') || (el.matches('input') && el.closest('label') && e.target !== el)) return;
    haptic(el.matches('input, [role="tab"], .chip, [role="switch"]') ? 'select' : 'tap');
  }, true);

  // ---------- Sprache ----------
  // Ausgangstext ist Deutsch. Übersetzungen: assets/js/i18n/<sprache>.js ({ "deutscher Text": "Übersetzung" }).
  // „auto“ übernimmt die Sprache des Geräts; wird sie nicht angeboten, gilt Englisch.
  const LANGS = [
    { code: 'de', name: 'Deutsch', flag: 'de', locale: 'de-DE' },
    { code: 'en', name: 'English', flag: 'gb', locale: 'en-GB' },
    { code: 'fr', name: 'Français', flag: 'fr', locale: 'fr-FR' },
    { code: 'es', name: 'Español', flag: 'es', locale: 'es-ES' },
    { code: 'it', name: 'Italiano', flag: 'it', locale: 'it-IT' },
    { code: 'nl', name: 'Nederlands', flag: 'nl', locale: 'nl-NL' },
    { code: 'pl', name: 'Polski', flag: 'pl', locale: 'pl-PL' },
    { code: 'tr', name: 'Türkçe', flag: 'tr', locale: 'tr-TR' },
  ];
  const langOf = (code) => LANGS.find((l) => l.code === code);
  function deviceLang() {
    for (const l of navigator.languages || [navigator.language || 'de']) {
      const hit = langOf(String(l).slice(0, 2).toLowerCase());
      if (hit) return hit.code;
    }
    return 'en';
  }
  const langSetting = () => (langOf(store.get('tsg-lang', 'auto')) ? store.get('tsg-lang', 'auto') : 'auto');
  let lang = 'de';
  let locale = 'de-DE';
  let dict = {};
  // t('Text') bzw. t('Noch {n} Plätze', { n: 3 }) – fehlt eine Übersetzung, bleibt der deutsche Text
  function t(s, vars) {
    let out = (lang !== 'de' && dict[s]) || s;
    if (vars) out = out.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
    return out;
  }

  // Zahlen und Daten im Format der gewählten Sprache
  let nf = new Intl.NumberFormat(locale);
  let nf1 = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  let nfc = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 });
  const fmt = (n) => nf.format(n);
  const compact = (n) => (n >= 1e3 ? nfc.format(n) : fmt(n));
  const dtf = (opts) => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...opts });
  const fmtDate = (ts) => new Intl.DateTimeFormat(locale).format(new Date(ts));
  const pct = (v, digits = 0) => new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: digits }).format(v / 100);
  function setLocale() {
    locale = langOf(lang).locale;
    nf = new Intl.NumberFormat(locale);
    nf1 = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
    nfc = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 });
  }

  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  const AVATAR_COLORS = [
    ['#EC0016', '#9B000E'], ['#1455C0', '#0C3992'], ['#408335', '#2A5A22'], ['#814997', '#5A2F6B'],
    ['#F39200', '#B35900'], ['#A9455D', '#74283A'], ['#00A099', '#006A65'], ['#646973', '#3C414B'],
  ];
  function initials(name) {
    const parts = name.replace(/[^A-Za-zÄÖÜäöüß_ ]/g, '').split(/[_ ]+/).filter(Boolean);
    if (!parts.length) return name.slice(0, 2);
    return parts.length > 1 ? parts[0][0] + parts[1][0] : parts[0].slice(0, 2);
  }
  function avatar(name, cls = '') {
    const [a1, a2] = AVATAR_COLORS[hash(name) % AVATAR_COLORS.length];
    return `<span class="avatar ${cls}" style="--a1:${a1};--a2:${a2}" aria-hidden="true">${esc(initials(name))}</span>`;
  }

  // Spielzeit = Uhrzeit in Deutschland
  const berlinFmt = new Intl.DateTimeFormat('de-DE', {
    timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  });
  function berlinNow() {
    const p = {};
    berlinFmt.formatToParts(new Date()).forEach((x) => { p[x.type] = x.value; });
    const y = +p.year, mo = +p.month, d = +p.day, h = +p.hour % 24, m = +p.minute, s = +p.second;
    const day = Math.floor(Date.UTC(y, mo - 1, d) / 864e5);
    return { y, mo, d, h, m, s, day, abs: day * 1440 + h * 60 + m, absSec: (day * 1440 + h * 60 + m) * 60 + s };
  }
  const hhmm = (abs) => { const m = ((abs % 1440) + 1440) % 1440; return pad(Math.floor(m / 60)) + ':' + pad(m % 60); };
  const dateOf = (day) => new Date(day * 864e5); // UTC-Datum des Kalendertags
  const wdShort = (day) => dtf({ weekday: 'short' }).format(dateOf(day)).replace(/\.$/, '');
  const wdLong = (day) => dtf({ weekday: 'long' }).format(dateOf(day));
  // Kurzer Wochentag ab Montag (0 = Mo … 6 = So), z. B. für den Tage-Regler
  const dayShort = (i) => wdShort(19723 + i); // 19723 = Montag, 1. Januar 2024
  function dayName(day, { long = false } = {}) {
    const today = berlinNow().day;
    const dt = dateOf(day);
    const dm = dtf({ day: 'numeric', month: 'long' }).format(dt);
    if (day === today) return long ? `${t('Heute')}, ${dm}` : t('Heute');
    if (day === today + 1) return long ? `${t('Morgen')}, ${dm}` : t('Morgen');
    return long ? dtf({ weekday: 'long', day: 'numeric', month: 'long' }).format(dt) : dtf({ weekday: 'short', day: 'numeric', month: 'short' }).format(dt);
  }
  function relTime(absMin) {
    const diff = absMin - berlinNow().abs;
    if (diff <= 0) return t('läuft gerade');
    if (diff < 60) return t('in {n} Min.', { n: diff });
    if (diff < 24 * 60) return t('in {n} Std.', { n: Math.round(diff / 60) });
    const d = Math.round(diff / 1440);
    return d === 1 ? t('in 1 Tag') : t('in {n} Tagen', { n: d });
  }

  // ---------- Ränge & Ausbildung ----------
  const RANKS = D.ranks;
  const rankIdx = (name) => RANKS.findIndex((r) => r.name === name);
  const rankOf = (name) => RANKS[Math.max(0, rankIdx(name))];
  const typeOf = (name) => D.trainingTypes.find((tt) => tt.name === name);
  // Nächster Rang mit eigenem Training (z. B. Conductor → Signaller)
  function nextRank(rank) {
    for (let i = rankIdx(rank) + 1; i < RANKS.length; i++) if (typeOf(RANKS[i].name)) return RANKS[i];
    return null;
  }
  // Voraussetzung = der Rang davor (Teamränge ohne Training zählen nicht)
  function reqFor(type) {
    for (let i = rankIdx(type) - 1; i > 0; i--) if (!RANKS[i].staff) return RANKS[i].name;
    return RANKS[0].name;
  }
  // Trainings, die der Spieler sieht: nur das für seinen nächsten Rang.
  // Teamränge (Supervisor, Management) leiten Trainings und sehen deshalb alle.
  function myTrainingTypes() {
    if (rankOf(state.rank).staff) return null;
    const next = nextRank(state.rank);
    return next ? [next.name] : [];
  }
  const roleBadge = (role) => `<span class="role" style="--rc:${rankOf(role).color}">${esc(role)}</span>`;

  // ---------- Zustand ----------
  const state = {
    page: 'home',
    serverType: 'all',
    serverQuery: '',
    // Server-Details (#/server/<id>): Ansicht und Filter
    serverId: null,
    sdTab: 'trains',
    sdCat: 'all',
    sdRole: 'all',
    board: { name: '', cat: 'all', back: 0, more: 0 },
    tripMid: true,
    range: '24',
    rank: rankIdx(store.get('tsg-rank', '')) >= 0 ? store.get('tsg-rank', '') : D.me.rank,
    trainingDay: null,
    showAll: false,
    tgFilter: 'alle',
    bell: store.get('tsg-bell', false),
    favs: new Set(store.get('tsg-favs', [])),
    online: D.stats.online,
    updatedAt: Date.now(),
    // Neuigkeiten & Karriere
    newsCat: 'all',
    jobId: null,
    jobApply: false,
    applications: store.get('tsg-applications', {}),
    // Mit Roblox verbundenes Profil: { userId, username, displayName, avatar, oauth }
    profile: store.get('tsg-profile', null),
    // Rang kommt aus der Roblox-Gruppe (Roblox-Login)
    rankFromGroup: false,
    groupRole: null,
  };

  // ---------- Kennzahlen ----------
  // Nur echte Zahlen: Roblox und Discord (Spieler online, Besuche, Gruppe) und das Spiel selbst (backend/game.js:
  // Fahrten, km, Pünktlichkeit, Spieler je Stunde). Was noch nicht passiert ist, steht auf 0.
  const EMPTY_GAME = {
    today: { trips: 0, km: 0, punctual: 0, cats: {}, routes: {} }, week: { trips: 0, km: 0, punctual: 0, routes: {} },
    total: { trips: 0, km: 0, punctual: 0 }, hours: [], live: { servers: 0, players: 0, trains: 0 },
  };
  const game = { data: null, at: 0, busy: false, cached: false };
  // Letzter Stand aus dem Speicher, bis die frischen Zahlen da sind
  const G = () => {
    if (!game.data && !game.cached) { game.cached = true; if (apiReady()) game.data = store.get('tsg-gamestats', null); }
    return game.data || EMPTY_GAME;
  };
  async function loadGameStats(force = false) {
    if (!apiReady() || game.busy || (!force && Date.now() - game.at < 60000)) return;
    game.busy = true;
    try {
      game.data = await api('/api/gamestats');
      store.set('tsg-gamestats', game.data);
    } catch (e) { /* alter Stand bleibt */ }
    game.busy = false;
    game.at = Date.now();
    if (state.page === 'statistiken') RENDER.statistiken();
    if (state.page === 'home') { renderHomeKpis(); renderRoles(); }
  }
  const punctualPct = (x) => (x && x.trips ? (x.punctual / x.trips) * 100 : 0);
  // Spieler je Stunde, fehlende Stunden = 0; die laufende Stunde mindestens mit der Zahl von jetzt
  function hourSeries(n) {
    const map = new Map(G().hours.map(([h, v]) => [h, v]));
    const cur = Math.floor(Date.now() / 3600000);
    return Array.from({ length: n }, (_, i) => {
      const h = cur - (n - 1) + i;
      const v = map.get(h) || 0;
      return { h, value: h === cur ? Math.max(v, state.online) : v };
    });
  }
  function sparkline(values) {
    const w = 64, h = 26, min = Math.min(...values), max = Math.max(...values);
    const x = (i) => (i / (values.length - 1)) * w;
    const y = (v) => (max === min ? h - 4 : h - 3 - ((v - min) / (max - min)) * (h - 6));
    const d = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
    const last = values.length - 1;
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${d}"/><circle cx="${x(last).toFixed(1)}" cy="${y(values[last]).toFixed(1)}" r="4"/></svg>`;
  }
  // Zahl, die beim Erscheinen hochzählt (siehe countUp)
  // exact: genaue Zahl wie bei Roblox (ab 10 Millionen kurz)
  const FORMATS = { fmt: (n) => fmt(Math.round(n)), exact: (n) => (n >= 1e7 ? compact(Math.round(n)) : fmt(Math.round(n))), compact: (n) => compact(Math.round(n)), pct: (n) => pct(n, 1), km: (n) => compact(Math.round(n)) };
  const countHtml = (n, format = 'fmt', key = '') => `<span data-count="${+n || 0}" data-fmt="${format}" data-count-key="${esc(key)}">${FORMATS[format](+n || 0)}</span>`;
  // sym = Name eines Symbols aus symbole.js (modern, mit rotem Akzent); ic = altes Schrift-Symbol (z. B. Discord-Logo)
  function kpi({ label, num, format = 'fmt', ic, sym = '', live = false, spark = null, note = '', key = '', bindKey = '' }) {
    const value = bindKey ? `<span data-bind="${bindKey}">${FORMATS[format](num)}</span>` : countHtml(num, format, key || label);
    return `<div class="kpi">
      <span class="kpi__label"><span class="kpi__icon">${sym ? window.symbol(sym) : icon(ic)}</span>${label}</span>
      <span class="kpi__value">${value}</span>
      <span class="kpi__foot">${live ? `<span class="delta delta--live"><span class="live-dot live-dot--sm"></span>${t('Live')}</span>` : `<span class="delta delta--note">${note}</span>`}${spark ? sparkline(spark) : ''}</span>
    </div>`;
  }
  function renderHomeKpis() {
    const g = G();
    const sv = liveMode() && live.data ? live.data.servers : null;
    const box = $('[data-kpis="home"]');
    if (!box) { renderHomeNumbers(); return; }
    box.innerHTML = [
      kpi({ label: t('Spieler online'), num: state.online, ic: 'ph-users-three', live: !!state.liveOnline, spark: hourSeries(12).map((x) => x.value), bindKey: 'online' }),
      kpi({ label: t('Aktive Server'), num: sv ? sv.length : g.live.servers, ic: 'ph-hard-drives', live: liveMode(), note: t('aus dem Spiel'), key: 'home-servers' }),
      kpi({ label: t('Züge unterwegs'), num: sv ? sv.reduce((n, s) => n + (s.trains || 0), 0) : g.live.trains, ic: 'ph-train', live: liveMode(), note: t('aus dem Spiel'), key: 'home-trains' }),
      kpi({ label: t('Pünktlichkeit'), num: punctualPct(g.today), format: 'pct', ic: 'ph-clock', note: t('heute · {n} Fahrten', { n: fmt(g.today.trips) }), key: 'home-punct' }),
    ].join('');
    countUp(box);
  }
  function renderStatsKpis() {
    const s = D.stats;
    const g = G();
    const L = !!state.liveStats;
    const head = $('[data-visits-delta]');
    if (head) {
      head.hidden = !L;
      head.className = 'delta delta--live';
      head.innerHTML = `<span class="live-dot live-dot--sm"></span>${t('Live')}`;
    }
    const box = $('[data-kpis="stats"]');
    box.innerHTML = [
      kpi({ label: t('Besuche gesamt'), num: s.visits, format: 'exact', live: L && !s.restricted, note: s.restricted ? t('verschiedene Spieler') : t('laut Roblox'), sym: 'spielkonsole', key: 'st-visits' }),
      kpi({ label: t('Favoriten'), num: s.favorites, format: 'exact', live: L, sym: 'stern', key: 'st-favs' }),
      kpi({ label: t('Gruppenmitglieder'), num: s.groupMembers, format: 'compact', live: L, sym: 'gruppe', key: 'st-group' }),
      kpi({ label: 'Discord', num: s.discordMembers, format: 'compact', live: L, ic: 'si-discord', key: 'st-discord' }),
      kpi({ label: t('Gefahrene km'), num: g.total.km, format: 'km', note: t('gesamt'), sym: 'linie', key: 'st-km' }),
      kpi({ label: t('Fahrten heute'), num: g.today.trips, note: t('heute'), sym: 'zug', key: 'st-trips' }),
    ].join('');
    countUp(box);
  }

  // ---------- Diagramme ----------
  function chartData(range) {
    if (range === '24') {
      return hourSeries(24).map((x) => {
        const h = Math.floor(((berlinOf(x.h * 3600000).abs % 1440) + 1440) % 1440 / 60);
        return { label: `${pad(h)}:00`, tick: h % 3 === 0 ? `${pad(h)}` : '', value: x.value, tip: t('{time} Uhr', { time: `${pad(h)}:00` }) };
      });
    }
    const n = range === '7' ? 7 : 30;
    const now = berlinNow();
    const peak = new Map();
    hourSeries(n * 24 + 26).forEach((x) => {
      const day = berlinOf(x.h * 3600000).day;
      peak.set(day, Math.max(peak.get(day) || 0, x.value));
    });
    return Array.from({ length: n }, (_, i) => {
      const day = now.day - (n - 1) + i;
      const label = dtf({ day: '2-digit', month: '2-digit' }).format(dateOf(day));
      return {
        label, value: peak.get(day) || 0,
        tick: n === 7 ? wdShort(day) : i % 5 === 4 || i === 0 ? label : '',
        tip: `${wdLong(day)}, ${label} · ${t('Tageshöchstwert')}`,
      };
    });
  }
  function niceMax(v) {
    if (!(v > 0)) return 10;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const n = v / p;
    return Math.max(10, (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p);
  }
  function renderChart() {
    const el = $('[data-chart="online"]');
    if (!el || !el.clientWidth) return;
    const data = chartData(state.range);
    const W = el.clientWidth, H = el.clientHeight;
    const m = { l: 40, r: 54, t: 14, b: 28 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const yMax = niceMax(Math.max(...data.map((d) => d.value)) * 1.08);
    const x = (i) => m.l + (i / (data.length - 1)) * iw;
    const y = (v) => m.t + ih - (v / yMax) * ih;
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * yMax);
    const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(d.value).toFixed(1)}`).join(' ');
    const area = `${line} L${x(data.length - 1).toFixed(1)} ${y(0)} L${x(0)} ${y(0)} Z`;
    const last = data[data.length - 1];
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
      ${ticks.map((tk) => `<line class="gridline" x1="${m.l}" x2="${W - m.r}" y1="${y(tk).toFixed(1)}" y2="${y(tk).toFixed(1)}"/><text x="${m.l - 10}" y="${(y(tk) + 4).toFixed(1)}" text-anchor="end">${compact(tk)}</text>`).join('')}
      ${data.map((d, i) => (d.tick ? `<text x="${x(i).toFixed(1)}" y="${H - 8}" text-anchor="middle">${d.tick}</text>` : '')).join('')}
      <path class="viz-area" d="${area}"/>
      <path class="viz-line" d="${line}"/>
      <circle class="viz-dot" cx="${x(data.length - 1).toFixed(1)}" cy="${y(last.value).toFixed(1)}" r="5"/>
      <text class="end-label" x="${(x(data.length - 1) + 10).toFixed(1)}" y="${(y(last.value) + 4).toFixed(1)}">${fmt(last.value)}</text>
      <line class="crosshair" data-cross x1="0" x2="0" y1="${m.t}" y2="${m.t + ih}" visibility="hidden"/>
      <circle class="viz-dot" data-hover-dot r="5" cx="0" cy="0" visibility="hidden"/>
      <rect class="hit" x="${m.l}" y="${m.t}" width="${iw}" height="${ih}"/>
    </svg>
    <table class="sr-only"><caption>${t('Spieler online')}</caption><tbody>${data.map((d) => `<tr><th>${d.label}</th><td>${fmt(d.value)}</td></tr>`).join('')}</tbody></table>`;
    const svg = $('svg', el), cross = $('[data-cross]', el), dot = $('[data-hover-dot]', el), hit = $('.hit', el);
    const move = (e) => {
      const r = svg.getBoundingClientRect();
      const px = e.clientX - r.left;
      const i = Math.max(0, Math.min(data.length - 1, Math.round(((px - m.l) / iw) * (data.length - 1))));
      const cx = x(i), cy = y(data[i].value);
      cross.setAttribute('x1', cx); cross.setAttribute('x2', cx); cross.setAttribute('visibility', 'visible');
      dot.setAttribute('cx', cx); dot.setAttribute('cy', cy); dot.setAttribute('visibility', 'visible');
      showTip(`<b>${t('{n} Spieler', { n: fmt(data[i].value) })}</b><span>${esc(data[i].tip)}</span>`, r.left + cx, r.top + cy);
    };
    const leave = () => { cross.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); hideTip(); };
    hit.addEventListener('pointermove', move);
    hit.addEventListener('pointerdown', move);
    hit.addEventListener('pointerleave', leave);
    $('[data-chart-sub]').textContent = state.range === '24' ? t('Letzte 24 Stunden, stündlich') : t('Letzte {n} Tage, Tageshöchstwert', { n: state.range });
  }

  // Zuggattungen für „Fahrten nach Zuggattung“ (Gattung aus dem Spiel bzw. aus dem Fahrzeug)
  const TRAIN_SHARE = [['ICE', ['ice']], ['Eurocity', ['ec']], ['Intercity', ['ic']], ['Regional-Express', ['ire', 're']], ['Regionalbahn', ['rb']], ['S-Bahn', ['s']], ['Güterverkehr', ['g']]];
  function renderBars() {
    const g = G();
    const cats = g.today.cats || {};
    const total = Object.values(cats).reduce((a, b) => a + b, 0);
    const rows = TRAIN_SHARE.map(([label, cs]) => ({ label, value: total ? (cs.reduce((n, c) => n + (cats[c] || 0), 0) / total) * 100 : 0 }));
    const max = Math.max(...rows.map((d) => d.value));
    $('[data-hbars]').innerHTML = rows.map((d) => `<div class="hbar" data-tip="<b>${pct(d.value)}</b><span>${esc(t(d.label))}</span>">
      <span class="hbar__label">${esc(t(d.label))}</span>
      <span class="hbar__track"><span class="hbar__fill" style="width:${max ? (d.value / max) * 86 : 0}%"></span><span class="hbar__value">${pct(d.value)}</span></span>
    </div>`).join('');

    // Pünktlichkeit nach Netz: Fahrten der letzten 7 Tage auf den Strecken des Netzes
    $('[data-meters]').innerHTML = D.nets.map((net) => {
      const r = net.routes.reduce((a, no) => { const x = g.week.routes[no]; if (x) { a.n += x.n; a.ok += x.ok; } return a; }, { n: 0, ok: 0 });
      const v = r.n ? (r.ok / r.n) * 100 : 0;
      const s = !r.n ? ['none', t('Keine Fahrten'), 'ph-info'] : v >= 93 ? ['ok', t('Gut'), 'ph-check'] : v >= 88 ? ['warn', t('Angespannt'), 'ph-warning'] : ['bad', t('Kritisch'), 'ph-warning'];
      return `<li>
        <span class="m-label">${esc(t(net.label))}</span>
        <span class="m-value"><span class="state state--${s[0]}">${icon(s[2])}${s[1]}</span>${pct(v, 1)}</span>
        <span class="bar bar--${s[0]}"><span style="width:${v}%"></span></span>
      </li>`;
    }).join('');

    const top = D.routes.map((r) => ({ route: r, value: (g.week.routes[r.no] || {}).n || 0 })).sort((a, b) => b.value - a.value).slice(0, 5);
    $('[data-top-routes]').innerHTML = routeList(top, Math.max(...top.map((d) => d.value)));
  }

  // Strecken über ihre Nummer (R001, R002, …)
  const routeOf = (no) => D.routes.find((r) => r.no === no) || { no, title: no, cat: 're', line: '' };
  const routeNo = (r) => `<span class="route-no">${esc(r.no)}</span>`;
  // Streifendiagramm als Rangliste (Statistikseite und Meine Statistik)
  const routeList = (rows, max) => rows.map((d, i) => `<li>
      <span class="rank-num">${i + 1}</span>
      <span class="r-main">${d.route.line ? lineMark(d.route.cat, d.route.line) : routeNo(d.route)}<span>${esc(t(d.route.title))}</span></span>
      <span class="r-val">${fmt(d.value)} <small>${t('Fahrten')}</small></span>
      <span class="r-bar"><span style="width:${max ? (d.value / max) * 100 : 0}%"></span></span>
    </li>`).join('');
  // Streifendiagramm mit Balken (Zuggattungen, Meine Statistik)
  const hbarList = (rows, unit) => {
    const max = Math.max(...rows.map((d) => d.value), 1);
    return rows.map((d) => `<div class="hbar" data-tip="<b>${fmt(d.value)} ${unit}</b><span>${esc(t(d.label))}</span>">
      <span class="hbar__label">${esc(t(d.label))}</span>
      <span class="hbar__track"><span class="hbar__fill" style="width:${(d.value / max) * 86}%"></span><span class="hbar__value">${fmt(d.value)}</span></span>
    </div>`).join('');
  };

  // ---------- Strecken & News ----------
  // Einstieg und Rollen (Startseite)
  function renderRoles() {
    if (!$('[data-roles]')) return;
    const rk = (name, color) => `<b class="rk" style="--rc:${esc(color || rankOf(name).color)}">${esc(name)}</b>`;
    const fill = (text, rank, color, team = rank) => esc(t(text))
      .replace(/\{rank\}/g, rk(rank, color))
      .replace(/\{team\}/g, rk(team, color))
      .replace('{group}', `<a href="${esc(D.links.group)}" target="_blank" rel="noopener">${t('Train Sim Germany Gruppe auf Roblox')}${icon('ph-arrow-square-out')}</a>`);
    const start = `<article class="role-card role-card--start">
      <div class="role-card__media"><img src="assets/img/group.svg" alt="${esc(t('Roblox-Spieler winken auf dem Bahnsteig vor einem Regionalzug'))}" loading="lazy"></div>
      <div class="role-card__body">
        <h3>${t('Starte jetzt bei Train Sim Germany!')}</h3>
        <div class="start-actions">
          <a class="btn btn--primary btn--lg btn--block" href="${esc(D.links.play)}" target="_blank" rel="noopener">${icon('phf-play')}${t('Server beitreten')}</a>
          <p>${t('Deine Reise beginnt auf Roblox.')}</p>
          <a class="btn btn--outline btn--lg btn--block" href="${esc(D.links.group)}" target="_blank" rel="noopener">${icon('ph-user-plus')}${t('Roblox-Gruppe beitreten')}</a>
          <p>${t('Für Ränge und Trainings.')}</p>
          <a class="btn btn--outline btn--lg btn--block btn--discord" href="${esc(D.links.discord)}" target="_blank" rel="noopener">${icon('si-discord')}${t('Discord-Community beitreten')}</a>
          <p>${t('Triff {n} andere Spieler auf Discord.', { n: `<span data-bind="discordMembers">${compact(D.stats.discordMembers)}</span>` })}</p>
        </div>
      </div>
    </article>`;
    // Eine Karte je Team aus Studio (Attribut „Extern“), in der Reihenfolge aus Studio, mit Name, TeamColor und Spielerzahl.
    // Text und Bild kommen aus data.js → roleCards (passend zum Team, z. B. „Driver“ → Qualified Driver).
    // Ohne Teams aus dem Spiel (kein Backend): die Karten aus data.js mit den Rollen.
    const teams = liveTeams();
    const karten = teams.length
      ? teams.map((tm) => ({ c: cardOf(tm.name), name: tm.name, color: teamColor(tm), n: tm.n || 0, team: true }))
      : D.roleCards.map((c) => { const x = inGameRole(c.rank); return { c, name: c.rank, color: x.color, n: x.n, team: false }; });
    $('[data-roles]').innerHTML = start + karten.map(({ c, name, color, n, team }) => {
      const chip = team ? `<span class="role-card__team" style="--rc:${esc(color)};--ink:${inkOn(color)}" title="${esc(t('Team im Spiel'))}"><i aria-hidden="true"></i>${esc(name)}</span>` : '';
      const zahl = team ? t('<b>{n}</b> gerade im Team {team}', { n: fmt(n), team: esc(name) }) : t('<b>{n}</b> gerade im Spiel als {rank}', { n: fmt(n), rank: esc(name) });
      return `<article class="role-card">
      <div class="role-card__media"><img src="assets/img/${c.img}" alt="" loading="lazy">${chip}</div>
      <div class="role-card__body">
        <h3>${fill(c.title, c.rank || name, color, name)}</h3>
        <p>${fill(c.text, c.rank || name, color, name)}</p>
        <span class="count-pill count-pill--live" style="--rc:${esc(color)}"><i class="count-pill__dot" aria-hidden="true"></i>${zahl}</span>
      </div>
    </article>`;
    }).join('');
  }
  // Teams aus dem Spiel (live oder zuletzt bekannt), sortiert nach ihrer Zahl in Studio
  function liveTeams() {
    if (!liveMode()) return [];
    const L = G().live || {};
    const teams = (live.data && live.data.teams) || L.teams || [];
    return [...teams].sort((a, b) => (a.order ?? 1e9) - (b.order ?? 1e9));
  }
  // Text und Bild für ein Team: Karte der passenden Rolle, sonst eine allgemeine Karte mit dem Teamnamen
  function cardOf(teamName) {
    const role = roleOfTeam(teamName);
    return D.roleCards.find((c) => c.rank === role)
      || { rank: null, img: 'hero.svg', title: 'Spiel im Team {team}.', text: 'Wähle im Spiel das Team {team} und leg los.' };
  }
  // Wie viele gerade im Spiel diese Rolle haben: Team mit dem Namen der Rolle (Farbe aus dem Spiel), sonst aus dem
  // Teamnamen abgeleitet (z. B. „Driver“ → Qualified Driver). Ohne Backend: die Demo-Server.
  function inGameRole(rank) {
    const fallback = { name: rank, color: rankOf(rank).color };
    if (!liveMode()) {
      const n = D.servers.reduce((sum, sv) => sum + serverModel(sv).players.filter((p) => p.role === rank).length, 0);
      return { ...fallback, n };
    }
    const L = G().live || {};
    const teams = (live.data && live.data.teams) || L.teams || [];
    const team = teams.find((x) => sameTeam(x.name, rank));
    if (team) return { name: team.name, team: team.name, color: teamColor(team), n: team.n || 0 };
    // Teams, deren Name zur Rolle passt (z. B. „Driver“ → Qualified Driver): Farbe aus dem Spiel, Spieler zusammen
    const near = teams.filter((x) => roleOfTeam(x.name) === rank);
    if (near.length) return { name: rank, team: near.map((x) => x.name).join(' · '), color: teamColor(near[0]), n: near.reduce((n, x) => n + (x.n || 0), 0) };
    return { ...fallback, n: (L.roles && L.roles[rank]) || 0 };
  }
  // Lesbare Schrift auf einer Teamfarbe (helle Farben wie Gold → dunkle Schrift)
  function inkOn(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!m) return '#fff';
    const n = parseInt(m[1], 16);
    const lin = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    const lum = 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
    return lum > 0.42 ? '#131821' : '#fff';
  }
  // Wie backend/game.js → gameRole: Teamname aus dem Spiel → feste Rolle
  const ROLE_WORDS = [
    ['Supervisor', /supervisor|aufsicht|manager|director|engineer|public relations|moderat|admin/], ['Signaller', /signal|stellwerk|fahrdienst|dispatch/],
    ['Conductor', /conductor|zugbegleit|schaffner|guard/], ['Platform Staff', /platform|bahnsteig/], ['Learning Driver', /learning|trainee|azubi|ausbildung/],
    ['Qualified Driver', /driver|lokf|fahrer/],
  ];
  const roleOfTeam = (name) => { const v = String(name || '').toLowerCase(); const hit = ROLE_WORDS.find(([, re]) => re.test(v)); return hit ? hit[0] : 'Passenger'; };

  function renderRoutes() {
    if (!$('[data-routes]')) return;
    $('[data-routes]').innerHTML = D.routes.map((r) => {
      const fav = state.favs.has(r.title);
      return `<article class="scard">
        <div class="scard__media">
          <img src="assets/img/${r.img}" alt="${esc(t('Illustration der Strecke {name}', { name: t(r.title) }))}" loading="lazy">
          <button class="glass-btn" type="button" aria-pressed="${fav}" aria-label="${esc(t('{name} merken', { name: t(r.title) }))}" data-fav="${esc(r.title)}">${icon('ph-heart', 'fav-off')}${icon('phf-heart', 'fav-on')}</button>
          <span class="line line--${r.cat}">${esc(r.line)}</span>
        </div>
        <div class="scard__body">
          <h3>${routeNo(r)}<span>${esc(t(r.title))}</span></h3>
          <p>${esc(r.from)} → ${esc(r.to)}</p>
          <small>${fmt(r.km)} km · ${t('{d} Std.', { d: r.dur })} · ${t('{n} Halte', { n: r.stops })}</small>
        </div>
      </article>`;
    }).join('');
  }

  function renderNews() {
    const box = $('[data-news]');
    if (box) box.innerHTML = newsItems().slice(0, 3).map(newsCard).join('');
    renderHomeNews();
  }

  // ---------- Server ----------
  const CREW = D.crew;
  const serverById = (id) => D.servers.find((s) => s.id === id);
  // Laufzeit in Minuten → „6 Std. 12 Min.“
  const uptime = (min) => (min >= 60 ? t('{h} Std. {m} Min.', { h: Math.floor(min / 60), m: pad(min % 60) }) : t('{m} Min.', { m: min }));

  // ---------- Fahrplan: Züge, Spieler und Stationen eines Servers ----------
  // Jede Linie aus D.lines fährt im Takt in beide Richtungen. Daraus ergeben sich die Züge, die gerade
  // unterwegs sind, und die nächsten Abfahrten an jedem Bahnhof (Demo – später live aus dem Spiel).
  const CATS = [
    { id: 'ice', name: 'ICE' }, { id: 'ec', name: 'EC' }, { id: 'ic', name: 'IC' }, { id: 'ire', name: 'IRE' },
    { id: 're', name: 'RE' }, { id: 'rb', name: 'RB' }, { id: 's', name: 'S-Bahn' },
  ];
  const CAT_ORDER = CATS.map((c) => c.id);
  const MAX_DELAY = 16;
  const lineEnd = (L) => L.stops[L.stops.length - 1][1];
  const lineOffset = (L, dir) => (dir ? (L.offset + Math.floor(L.every / 2)) % L.every : L.offset);
  const lineBadge = (L) => `<span class="line line--${L.cat}">${esc(L.name)}</span>`;
  const lineChip = (L) => `<span class="line line--${L.cat} line--chip">${icon('ph-train')}${esc(L.name)}</span>`;
  // Eine Fahrt: dir 0 = Richtung wie in data.js, 1 = Gegenrichtung, start = Abfahrt am ersten Halt (Minuten)
  function tripOf(lineId, dir, start) {
    const L = D.lines[lineId];
    const end = lineEnd(L);
    const raw = dir ? L.stops.map(([name, m]) => [name, end - m]).reverse() : L.stops;
    // 1 Minute Halt an jedem Zwischenhalt
    const stops = raw.map(([name, m], i) => ({ name, arr: start + m, dep: start + m + (i > 0 && i < raw.length - 1 ? 1 : 0) }));
    const perDay = 1440 / L.every;
    const idx = ((((start - lineOffset(L, dir)) / L.every) % perDay) + perDay) % perDay;
    const h = hash(`${lineId}/${dir}/${start}`);
    const r = h % 100;
    const delay = r < 60 ? 0 : r < 80 ? 1 + ((h >>> 8) % 2) : r < 94 ? 3 + ((h >>> 8) % 4) : 7 + ((h >>> 8) % 9);
    return {
      id: `${lineId}~${dir}~${start}`, lineId, line: L, dir, start, stops, delay,
      no: `${L.name.split(' ')[0]} ${L.no + idx * 2 + dir}`, from: stops[0].name, to: stops[stops.length - 1].name,
    };
  }
  function tripById(id) {
    const [lineId, dir, start] = String(id).split('~');
    return D.lines[lineId] ? tripOf(lineId, +dir, +start) : null;
  }
  function tripsBetween(lineId, dir, a, b) {
    const L = D.lines[lineId];
    const off = lineOffset(L, dir);
    const out = [];
    for (let k = Math.ceil((a - off) / L.every); off + k * L.every <= b; k++) out.push(tripOf(lineId, dir, off + k * L.every));
    return out;
  }
  // Wo ist der Zug gerade? now = Minuten mit Sekundenanteil
  function tripState(tr, now) {
    const at = now - tr.delay;
    const s = tr.stops;
    const last = s.length - 1;
    if (at < s[0].dep) return { phase: 'wait', i: 0, at, progress: 0 };
    if (at >= s[last].arr) return { phase: 'done', i: last, at, progress: 1 };
    const progress = (at - s[0].dep) / (s[last].arr - s[0].dep);
    for (let i = 0; i < last; i++) {
      if (at < s[i].dep) return { phase: 'stop', i, at, progress };
      if (at < s[i + 1].arr) return { phase: 'run', i, at, progress, seg: (at - s[i].dep) / (s[i + 1].arr - s[i].dep) };
    }
    return { phase: 'done', i: last, at, progress: 1 };
  }
  // Züge, die gerade fahren, an einem Bahnhof halten oder in den nächsten 3 Minuten abfahren
  function serverTrains(s, now) {
    const out = [];
    s.lines.forEach((lineId) => {
      const L = D.lines[lineId];
      [0, 1].forEach((dir) => tripsBetween(lineId, dir, now - lineEnd(L) - MAX_DELAY, now + 3).forEach((tr) => {
        const st = tripState(tr, now);
        if (st.phase === 'done' || (st.phase === 'wait' && tr.stops[0].dep - st.at > 3)) return;
        tr.st = st;
        out.push(tr);
      }));
    });
    return out.sort((a, b) => CAT_ORDER.indexOf(a.line.cat) - CAT_ORDER.indexOf(b.line.cat)
      || a.line.name.localeCompare(b.line.name, 'de', { numeric: true }) || a.start - b.start);
  }
  // Bahnhöfe des Servers, wichtige zuerst. box = mit Stellwerk
  function serverStations(s) {
    const map = new Map();
    s.lines.forEach((lineId) => D.lines[lineId].stops.forEach(([name]) => {
      if (!map.has(name)) map.set(name, { name, lines: [] });
      const st = map.get(name);
      if (!st.lines.includes(lineId)) st.lines.push(lineId);
    }));
    return Array.from(map.values()).map((st) => {
      const big = /Hbf|Fernbf|Główny|Centralna/.test(st.name);
      st.platforms = big ? Math.min(16, 4 + st.lines.length * 2) : Math.max(2, Math.min(6, st.lines.length + 1));
      st.box = big || st.lines.length >= 3;
      st.staff = [];
      st.signallers = [];
      return st;
    }).sort((a, b) => b.box - a.box || b.lines.length - a.lines.length || a.name.localeCompare(b.name, 'de'));
  }
  const platformOf = (st, lineId, dir) => (st ? 1 + (hash(`${st.name}/${lineId}/${dir}`) % st.platforms) : 1);
  // Gleis einer Fahrt an einem Bahnhof: planmäßig je Linie und Richtung, ab und zu ein Gleiswechsel
  function gleisOf(st, tr) {
    const plan = platformOf(st, tr.lineId, tr.dir);
    if (!st || st.platforms < 2 || hash(`${tr.id}@${st.name}`) % 11) return { n: plan, plan, changed: false };
    return { n: 1 + ((plan + (hash(tr.id) % (st.platforms - 1))) % st.platforms), plan, changed: true };
  }
  // Gleis als Schild: dunkelblau (Start und Ziel), grau (Zwischenhalt), rot bei Gleiswechsel
  const glHtml = (g, strong) => `<span class="gl${g.changed ? ' is-changed' : strong ? ' is-strong' : ''}"${g.changed ? ` title="${esc(t('Gleiswechsel – planmäßig Gl. {n}', { n: g.plan }))}"` : ''}>${t('Gl. {n}', { n: g.n })}</span>`;

  // Spieler: Namen aus D.crew und erzeugte Roblox-Namen, Rollen nach festen Anteilen (Rest = Fahrgäste)
  const NAME_A = ['Lok', 'Bahn', 'Gleis', 'Signal', 'Weichen', 'Takt', 'Zug', 'Schiene', 'Express', 'Regio', 'Rail', 'Tf', 'Strecke', 'Bahnhof', 'Rangier', 'Kelle'];
  const NAME_B = ['Max', 'Lena', 'Tom', 'Mia', 'Ben', 'Emma', 'Paul', 'Lea', 'Finn', 'Noah', 'Jana', 'Luca', 'Nele', 'Timo', 'Ida', 'Ole', 'Fan', 'Profi', 'Held', 'Fuchs'];
  // Rollen im Spiel: Ränge der Gruppe plus Fahrgäste (kein Rang)
  const ROLE_SHARE = [['Qualified Driver', 0.24], ['Learning Driver', 0.1], ['Conductor', 0.14], ['Platform Staff', 0.12], ['Signaller', 0.08]];
  const ROLE_ORDER = ['Supervisor', 'Signaller', 'Platform Staff', 'Qualified Driver', 'Learning Driver', 'Conductor', 'Passenger'];
  const ROLE_LABEL = {
    'Qualified Driver': 'Lokführer', 'Learning Driver': 'Lokführer in Ausbildung', Conductor: 'Zugbegleiter', 'Platform Staff': 'Bahnsteigpersonal',
    Signaller: 'Fahrdienstleiter', Supervisor: 'Aufsicht', Passenger: 'Fahrgäste',
  };
  const PASSENGER = { name: 'Passenger', prefix: 'FG', label: 'Fahrgast', color: '#878C96' };
  const roleRank = (r) => (r === 'Passenger' ? PASSENGER : rankOf(r));
  const DRIVERS = ['Qualified Driver', 'Learning Driver'];
  const playerCache = {};
  function serverPlayers(s) {
    if (playerCache[s.id]) return playerCache[s.id];
    const n = s.players;
    const host = s.type === 'training' ? (D.trainings.find((x) => x.server === s.name) || {}).host : null;
    const names = host ? [host] : [];
    CREW.forEach((name, i) => { if ((hash(s.id) + i) % 3 === 0 && !names.includes(name)) names.push(name); });
    for (let i = 0; names.length < n; i++) {
      const h = hash(`${s.id}#${i}`);
      const a = NAME_A[h % NAME_A.length];
      const b = NAME_B[(h >>> 5) % NAME_B.length];
      const k = (h >>> 11) % 100;
      const name = [`${a}_${b}`, `${b}${a}${pad(k)}`, `${a}${b}${2005 + (k % 14)}`, `${b}_${a}${k}`][(h >>> 18) % 4];
      if (!names.includes(name)) names.push(name);
    }
    const roles = [];
    if (host) roles.push('Supervisor');
    if (s.focus) for (let i = Math.round((n - roles.length) * 0.6); i > 0; i--) roles.push(s.focus);
    ROLE_SHARE.forEach(([role, share]) => {
      const want = Math.max(role === 'Signaller' && n >= 6 ? 1 : 0, Math.round(n * share));
      for (let i = roles.filter((r) => r === role).length; i < want && roles.length < n; i++) roles.push(role);
    });
    if (n >= 25 && roles.length < n) roles.push('Supervisor');
    while (roles.length < n) roles.push('Passenger');
    // Gemischte Reihenfolge, die Trainingsleitung behält ihre Rolle
    const rest = names.slice(host ? 1 : 0, n).sort((x, y) => hash(x + s.id) - hash(y + s.id));
    const list = (host ? [host] : []).concat(rest).map((name, i) => ({
      name, role: roles[i], since: 3 + (hash(`${name}@${s.id}`) % Math.max(4, Math.min(s.uptime, 300))),
    }));
    playerCache[s.id] = list.sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role) || a.name.localeCompare(b.name));
    return playerCache[s.id];
  }
  // Wer sitzt in welchem Zug? Einmal vergeben, bleibt ein Spieler bis zum Ende der Fahrt in seinem Zug.
  const seatMemo = {};
  function serverModel(s) {
    const now = berlinNow().absSec / 60;
    const trains = serverTrains(s, now);
    const stations = serverStations(s);
    const stationMap = new Map(stations.map((st) => [st.name, st]));
    const players = serverPlayers(s).map((p) => ({ ...p }));
    const active = new Map(trains.map((tr) => [tr.id, tr]));
    const memo = seatMemo[s.id] || (seatMemo[s.id] = new Map());
    players.forEach((p) => { const id = memo.get(p.name); if (id && active.has(id)) p.trainId = id; });
    trains.forEach((tr) => { tr.crew = {}; tr.riders = []; });
    const seat = (roles, key, eligible) => {
      const pool = players.filter((p) => roles.includes(p.role));
      pool.forEach((p) => { if (p.trainId) active.get(p.trainId).crew[key] = p; });
      trains.filter(eligible).sort((a, b) => a.start - b.start).forEach((tr) => {
        if (tr.crew[key]) return;
        const free = pool.filter((p) => !p.trainId);
        if (!free.length) return;
        const p = free.reduce((best, x) => (hash(x.name + tr.id) > hash(best.name + tr.id) ? x : best));
        p.trainId = tr.id;
        tr.crew[key] = p;
        memo.set(p.name, tr.id);
      });
    };
    seat(DRIVERS, 'Driver', () => true);
    seat(['Conductor'], 'Conductor', (tr) => tr.crew.Driver && tr.line.cat !== 's');
    const hubs = stations.slice(0, Math.min(3, stations.length));
    const boxes = stations.filter((st) => st.box);
    let staffN = 0;
    let boxN = 0;
    players.forEach((p) => {
      if (p.trainId) {
        p.train = active.get(p.trainId);
        if (p.role === 'Passenger') p.train.riders.push(p);
      } else if (p.role === 'Platform Staff') {
        p.station = stations[staffN++ % stations.length];
        p.station.staff.push(p);
      } else if (p.role === 'Signaller') {
        p.station = (boxes.length ? boxes : stations)[boxN++ % (boxes.length || stations.length)];
        p.station.signallers.push(p);
      } else if (p.role === 'Passenger' && trains.length && hash(p.name) % 10 < 7) {
        // Fahrgäste: 70 % sitzen in einem Zug, die anderen warten am Bahnsteig
        const tr = trains.reduce((best, x) => (hash(p.name + x.id) > hash(p.name + best.id) ? x : best));
        p.train = tr;
        tr.riders.push(p);
        memo.set(p.name, tr.id);
      } else if (p.role !== 'Supervisor') {
        p.station = hubs[hash(p.name) % hubs.length];
        p.waiting = true;
      }
    });
    // Bahnsteige auf das Platform Staff eines Bahnhofs aufteilen
    stations.forEach((st) => st.staff.forEach((p, k) => {
      const per = Math.ceil(st.platforms / st.staff.length);
      p.tracks = [k * per + 1, Math.min(st.platforms, (k + 1) * per)];
    }));
    return { s, now, trains, stations, stationMap, players };
  }
  const tracksText = (p) => (p.tracks[0] === p.tracks[1] ? t('Gleis {n}', { n: p.tracks[0] }) : t('Gleis {a}–{b}', { a: p.tracks[0], b: p.tracks[1] }));
  function roleCounts(players) {
    const out = ROLE_ORDER.map((role) => [role, players.filter((p) => p.role === role).length]).filter(([, n]) => n);
    // Fahrgäste zuletzt
    return out.sort((a, b) => (a[0] === 'Passenger') - (b[0] === 'Passenger') || rankIdx(b[0]) - rankIdx(a[0]));
  }

  // ---------- Live-Server aus dem Spiel ----------
  // Mit Backend zeigt die Server-Seite nur echte Server (gemeldet von game/TSGAppSync.server.lua), private nur, wenn
  // der Besitzer sie zeigt. Ohne Backend bleibt die Demo aus data.js.
  const live = { data: null, at: 0, busy: false, detail: {}, detailAt: {} };
  const liveMode = () => apiReady();
  // Rollen im Spiel von Passenger bis Supervisor (wie backend/game.js)
  const GAME_ROLES = ['Passenger', 'Learning Driver', 'Qualified Driver', 'Platform Staff', 'Conductor', 'Signaller', 'Supervisor'];
  // Teams aus dem Spiel (Attribut „Extern“): Name, Farbe und Reihenfolge wie im Teams-Service. Team mit der Zahl 2 fertigt ab.
  const DISPATCH_ORDER = 2;
  const sameTeam = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase();
  const teamColor = (x) => (x && x.color) || '#878C96';
  // Gruppen für Listen: alle Teams in ihrer Reihenfolge (auch leere), wer in keinem ist, kommt unter „Weitere Spieler“.
  // Ohne Teams aus dem Spiel: die festen Rollen von Supervisor bis Passenger (nur mit Spielern).
  function teamGroups(people, teams) {
    if (Array.isArray(teams) && teams.length) {
      const groups = teams.map((x) => ({ key: x.name, name: x.name, color: teamColor(x), sub: '', list: people.filter((p) => sameTeam(p.team, x.name)), team: x }));
      const rest = people.filter((p) => !teams.some((x) => sameTeam(p.team, x.name)));
      if (rest.length) groups.push({ key: '_rest', name: t('Weitere Spieler'), color: '#878C96', sub: t('ohne Team aus der App'), list: rest });
      return groups;
    }
    return [...GAME_ROLES].reverse().map((r) => ({ key: r, name: r, color: roleRank(r).color, sub: t(ROLE_LABEL[r]), list: people.filter((p) => p.role === r) })).filter((g) => g.list.length);
  }
  // Abfertigung: Team mit der Zahl 2; meldet das Spiel gar keine Zahlen, das Team für Bahnsteigpersonal (z. B. „Platform Staff“)
  function dispatchTeam(teams) {
    if (!Array.isArray(teams)) return null;
    const two = teams.find((x) => x.order != null && Number(x.order) === DISPATCH_ORDER);
    if (two) return two;
    return teams.every((x) => x.order == null) ? teams.find((x) => roleOfTeam(x.name) === 'Platform Staff') || null : null;
  }
  async function loadLive(force = false) {
    if (!liveMode() || live.busy || (!force && live.data && Date.now() - live.at < 25000)) return;
    live.busy = true;
    try { live.data = await api('/api/servers'); } catch (e) { live.data = live.data || { servers: [], avatars: {}, online: 0, error: true }; } finally { live.busy = false; live.at = Date.now(); }
    D.stats.servers = live.data.servers.length;
    if (state.page === 'server' && !state.serverId && modal.hidden) renderServers();
    if (state.page === 'home') { renderHomeKpis(); renderRoles(); }
    if (modalView && modalView.name === 'server-players') refreshModal();
    bind();
  }
  async function loadLiveDetail(id, force = false) {
    if (!liveMode() || (!force && live.detail[id] && Date.now() - (live.detailAt[id] || 0) < 20000)) return;
    live.detailAt[id] = Date.now();
    try { live.detail[id] = await api(`/api/servers/${encodeURIComponent(id)}`); } catch (e) { live.detail[id] = { error: e.status || true }; }
    if (state.page === 'server' && state.serverId === id && modal.hidden) renderServerDetail();
    if (modalView && modalView.name === 'server-players' && modalView.arg === id) refreshModal();
  }
  const liveServer = (id) => (live.data ? live.data.servers.find((s) => s.id === id) : null);
  const shortId = (id) => String(id).slice(0, 8);
  // Profilbild eines Spielers: Roblox-Bild, sonst Initialen
  function personPic(p, avatars = {}, cls = '') {
    const url = p.id && avatars[p.id];
    const name = p.name || p.dn || '?';
    return url ? `<span class="avatar avatar--img ${cls}" aria-hidden="true"><img src="${esc(url)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"></span>` : avatar(name, cls);
  }
  const personName = (p) => (p.dn && p.name && p.dn !== p.name ? `${esc(p.dn)} <small>@${esc(p.name)}</small>` : esc(p.dn || p.name || t('Spieler')));
  // Was jemand gerade macht (Live): Zug mit Linie, sonst Bahnhof
  function doingHtml(p) {
    if (p.line || p.train) {
      const L = lineByName(p.line);
      return `${icon('ph-train')}<span>${p.line ? `<span class="line line--${L ? L.cat : catOfTrain(p.veh) || 're'}">${esc(p.line)}</span>` : ''}${p.train ? `<b>${esc(p.train)}</b>` : ''}${p.dest ? ` ${t('nach {to}', { to: esc(p.dest) })}` : ''}</span>`;
    }
    if (p.at) return `${icon('ph-map-pin')}<span>${esc(p.at)}</span>`;
    return '';
  }
  const lineByName = (name) => (name ? Object.values(D.lines).find((L) => L.name.replace(/\s+/g, '') === String(name).replace(/\s+/g, '')) : null);
  const catOfTrain = (veh) => { const x = veh && D.trains.find((tr) => tr.id === veh); return x ? x.cat : null; };
  const trainName = (veh) => { const x = veh && D.trains.find((tr) => tr.id === veh); return x ? x.name : veh || ''; };

  // Einheitliche Karte für Demo- und Live-Server
  function serverCardModel(s) {
    if (s.live) return s;
    const m = serverModel(s);
    const roles = Object.fromEntries(GAME_ROLES.map((r) => [r, m.players.filter((p) => p.role === r).length]));
    const people = [...m.players].sort((a, b) => GAME_ROLES.indexOf(b.role) - GAME_ROLES.indexOf(a.role)).map((p) => ({ name: p.name, role: p.role }));
    return {
      id: s.id, title: t(s.name), sub: `${s.region} · v${s.version}`, private: s.type === 'vip', type: s.type,
      players: s.players, max: s.max, roles, people, avatars: {}, demo: true,
    };
  }
  function liveCardModel(s) {
    const p = s.pserver;
    return {
      live: true, id: s.id, private: s.private, type: s.private ? 'private' : 'public', players: s.players, max: s.max,
      title: s.private ? (p ? p.name : t('Privater Server')) : t('Öffentlicher Server'),
      sub: `${t('seit {time}', { time: uptime(Math.max(1, Math.round((Date.now() - s.since) / 60000))) })}${s.version ? ` · v${s.version}` : ''}`,
      roles: s.roles, teams: s.teams || null, people: s.people, avatars: (live.data && live.data.avatars) || {}, pserver: p,
    };
  }
  // Auslastung als Balken aus 12 Segmenten (wie die Auslastungsanzeige am Bahnsteig)
  function loadMeter(players, max) {
    const ratio = max ? Math.min(1, players / max) : 0;
    const on = Math.round(ratio * 12);
    const level = max && players >= max ? 'bad' : ratio >= 0.85 ? 'warn' : 'ok';
    return `<span class="sv-meter sv-meter--${level}" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<i${i < on ? ' class="is-on"' : ''}></i>`).join('')}</span>`;
  }
  // Teams (oder Rollen) eines Servers als kleine Farbpunkte mit Anzahl
  function teamDots(c) {
    const groups = teamGroups(c.people || [], c.teams).filter((g) => g.list.length).slice(0, 4);
    if (!groups.length) return '';
    return `<ul class="sv-card__teams">${groups.map((g) => `<li style="--rc:${esc(g.color)}"><i></i><span>${esc(g.name)}</span><b>${g.list.length}</b></li>`).join('')}</ul>`;
  }
  function serverCard(s) {
    const c = s.live ? s : serverCardModel(s);
    const shown = c.people.slice(0, 3);
    const more = Math.max(0, c.players - shown.length);
    const kind = c.private ? t('Privat') : c.type === 'training' ? t('Training') : c.type === 'event' ? t('Event') : t('Öffentlich');
    const full = c.max && c.players >= c.max;
    return `<article class="sv-card${c.private ? ' is-private' : ''}">
      <div class="sv-card__top">
        <span class="sv-card__kind">${window.symbol(c.private ? 'schloss' : 'wlan')}${kind}</span>
        <span class="sv-card__live"><i></i>${full ? t('Voll') : t('Live')}</span>
      </div>
      <h3 class="sv-card__title">${esc(c.title)}</h3>
      <p class="sv-card__sub">${c.sub ? `${esc(c.sub)} · ` : ''}<button class="sv-card__id" type="button" data-copy="${esc(c.id)}" title="${esc(t('Server-ID kopieren'))}">#${esc(shortId(c.id))}${icon('ph-copy')}</button></p>
      <div class="sv-card__load">
        <span class="sv-card__count"><b>${countHtml(c.players, 'fmt', `sv-${c.id}`)}</b><small>/ ${fmt(c.max)} ${t('Spieler')}</small></span>
        ${loadMeter(c.players, c.max)}
      </div>
      ${teamDots(c)}
      <footer class="sv-card__foot">
        <button class="sv-card__people" type="button" data-server-people="${esc(c.id)}"${c.players ? '' : ' disabled'} aria-label="${esc(t('Alle Spieler ansehen'))}">
          <span class="avatars">${shown.map((p) => personPic(p, c.avatars)).join('')}${more ? `<span class="avatar avatar--more">+${more > 99 ? '99' : more}</span>` : ''}</span>
          <small>${c.players ? t('Alle ansehen') : t('Noch leer')}</small>
        </button>
        ${c.pserver && c.pserver.mine ? `<button class="sv-card__icon" type="button" data-pserver-edit="${esc(c.pserver.id)}" aria-label="${esc(t('Bearbeiten'))}" title="${esc(t('Bearbeiten'))}">${icon('ph-gear-six')}</button>` : ''}
        <a class="sv-card__go" href="#/server/${encodeURIComponent(c.id)}">${t('Details')}${icon('ph-arrow-right')}</a>
      </footer>
    </article>`;
  }

  function renderServers() {
    const isLive = liveMode();
    if (isLive && !live.data) loadLive();
    const list0 = isLive ? (live.data ? live.data.servers.map(liveCardModel) : null) : D.servers;
    const all = list0 || [];
    const players = isLive ? Math.max(state.online, live.data ? live.data.online : 0) : state.online;
    const free = all.reduce((sum, x) => sum + Math.max(0, x.max - x.players), 0);
    // Drei Kacheln wie auf „Unser Netz“: Symbol, große Zahl, Beschriftung
    $('[data-server-stats]').innerHTML = [[players, t('Spieler online'), 'spieler'], [all.length, t('Server'), 'server'], [free, t('Freie Plätze'), 'sitzplatz']]
      .map(([n, label, sym]) => `<div class="kachel kachel-zahl"><span class="kachel-symbol">${window.symbol(sym)}</span><h3>${fmt(n)}</h3><span class="kachel-text">${label}</span></div>`).join('');
    const types = isLive ? [['all', t('Alle')], ['public', t('Öffentlich')], ['private', t('Privat')], ['free', t('Freie Plätze')]]
      : [['all', t('Alle')], ['public', t('Öffentlich')], ['free', t('Freie Plätze')], ['event', t('Event')], ['training', t('Training')], ['vip', 'VIP']];
    if (!types.some(([id]) => id === state.serverType)) state.serverType = 'all';
    $('[data-server-filter]').innerHTML = types.map(([id, label]) => `<button type="button" aria-selected="${state.serverType === id}" data-type="${id}">${label}</button>`).join('');

    const q = norm(state.serverQuery.trim());
    const list = all.filter((s) => {
      if (state.serverType === 'free' && s.players >= s.max * 0.8) return false;
      if (state.serverType === 'private' && !s.private) return false;
      if (!['all', 'free', 'private'].includes(state.serverType) && s.type !== state.serverType) return false;
      const text = isLive ? `${s.title} ${s.id} ${s.people.map((p) => `${p.name || ''} ${p.dn || ''}`).join(' ')}` : `${s.name} ${s.id} ${s.network} ${s.region} ${s.lines.map((id) => D.lines[id].name).join(' ')}`;
      return !q || norm(text).includes(q);
    });
    // Private Server bleiben dauerhaft auf der Seite – auch wenn gerade niemand darauf spielt
    const running = new Set(all.filter((s) => s.pserver).map((s) => s.pserver.id));
    const offline = isLive && ps.list ? [...ps.list.mine, ...ps.list.visible].filter((p, i, arr) => !p.online && !running.has(p.id) && arr.findIndex((x) => x.id === p.id) === i)
      .filter((p) => ['all', 'private'].includes(state.serverType) && (!q || norm(`${p.name} ${p.ownerName || ''} ${p.id}`).includes(q))) : [];
    const status = $('[data-game-status]');
    if (status) status.innerHTML = isLive ? gameStatusHtml() : '';
    const box = $('[data-servers]');
    if (!list0) { box.innerHTML = `<div class="sv-card sv-card--skeleton" aria-hidden="true"></div>`.repeat(3); return; }
    if (!all.length && !offline.length) {
      box.innerHTML = `<div class="sv-empty">
        <span class="sv-empty__ic">${icon('ph-cell-signal-high')}</span>
        <h3>${t('Gerade läuft kein Server')}</h3>
        <p>${t('Sobald jemand Train Sim Germany spielt, erscheint der Server hier – mit Spielern und Rollen. Private Server erscheinen, wenn ihr Besitzer sie zeigt.')}</p>
        <a class="site-btn site-btn--brand" href="${esc(D.links.play)}" target="_blank" rel="noopener">${icon('phf-play')}${t('Jetzt spielen')}</a>
      </div>`;
      return;
    }
    box.innerHTML = list.length || offline.length ? list.map(serverCard).join('') + offline.map(offlineCard).join('') : `<p class="sv-none">${t('Kein Server gefunden. Versuch einen anderen Filter.')}</p>`;
    reveal(box);
    countUp(box);
  }
  // Privater Server, auf dem gerade niemand spielt
  function offlineCard(p) {
    return `<article class="sv-card is-private is-offline">
      <div class="sv-card__top">
        <span class="sv-card__kind">${window.symbol('schloss')}${t('Privat')}</span>
        <span class="sv-card__live is-off"><i></i>${t('Offline')}</span>
      </div>
      <h3 class="sv-card__title">${esc(p.name)}</h3>
      <p class="sv-card__sub">${p.ownerName ? t('von {name}', { name: esc(p.ownerName) }) : t('Privater Server')}${p.lastSeen ? ` · ${t('zuletzt {when}', { when: agoText(p.lastSeen) })}` : ''}</p>
      <div class="sv-card__load">
        <span class="sv-card__count"><b>0</b><small>/ ${fmt(p.max || 0)} ${t('Spieler')}</small></span>
        ${loadMeter(0, p.max || 1)}
      </div>
      <ul class="sv-card__tags">${p.join === 'app' ? `<li>${icon('phf-play')}${t('Über die App')}</li>` : `<li>${icon('ph-lock')}${t('Nur über Roblox')}</li>`}${p.access === 'members' ? `<li>${icon('ph-users-three')}${t('Nur Mitglieder')}</li>` : ''}</ul>
      <footer class="sv-card__foot">
        ${p.canJoin && p.link ? `<a class="sv-card__go sv-card__go--brand" href="${esc(p.link)}" target="_blank" rel="noopener">${icon('phf-play')}${t('Starten')}</a>` : '<span></span>'}
        ${p.mine ? `<button class="sv-card__icon" type="button" data-pserver-edit="${esc(p.id)}" aria-label="${esc(t('Bearbeiten'))}" title="${esc(t('Bearbeiten'))}">${icon('ph-gear-six')}</button>` : ''}
      </footer>
    </article>`;
  }
  // Verbindung zum Spiel (nur fürs Team): fehlt der Schlüssel, passt er nicht oder meldet sich das Spiel nicht?
  const gstat = { data: null, at: 0 };
  const SCRIPT_PATH = 'game/TSGAppSync.server.lua';
  const SCRIPT_URL = `https://github.com/Loris6/Train-Sim-Germany/blob/main/${SCRIPT_PATH}`;
  async function copyGameScript(btn) {
    btn.disabled = true;
    let code = '';
    for (const url of [SCRIPT_PATH, `https://raw.githubusercontent.com/Loris6/Train-Sim-Germany/main/${SCRIPT_PATH}`]) {
      try { const r = await fetch(url, { cache: 'no-store' }); if (r.ok) { code = await r.text(); break; } } catch (e) { /* nächste Quelle */ }
    }
    btn.disabled = false;
    if (!code) { toast(t('Das Skript konnte nicht geladen werden. Öffne es auf GitHub.')); return; }
    try { await navigator.clipboard.writeText(code); toast(t('Skript kopiert – in Roblox Studio in das neue Script einfügen.')); } catch (e) { window.open(SCRIPT_URL, '_blank', 'noopener'); }
  }
  async function loadGameStatus() {
    if (!apiReady() || Date.now() - gstat.at < 60000) return;
    gstat.at = Date.now();
    try { gstat.data = await api('/api/game/status'); } catch (e) { gstat.data = null; }
    if (state.page === 'server' && !state.serverId) renderServers();
  }
  // Teams aus dem Spiel (nur fürs Team): kommen sie an, und wenn nicht, woran liegt es?
  function teamsStatusHtml(g) {
    const k = g.teams;
    const old = (g.scripts || []).some((v) => v < (g.script || 3)) || (k && (k.script || 1) < (g.script || 3));
    let cls = 'is-ok';
    let body;
    if (!k) {
      cls = 'is-warn';
      body = t('Das Spiel hat noch keine Teams gemeldet. Im Spiel läuft noch das alte Skript – das neue TSGAppSync einfügen, veröffentlichen und einen neuen Server starten.');
    } else if (!k.teams.length) {
      cls = 'is-warn';
      body = k.names.length
        ? t('Kein Team hat „Extern“ (als Attribut oder als Werte-Objekt im Team). Teams im Spiel: {list}', { list: k.names.map(esc).join(', ') })
        : t('Im Teams-Service des Spiels gibt es keine Teams.');
    } else {
      const dot = (x) => `<span class="tstat"><i style="--rc:${esc(teamColor(x))}"></i>${esc(x.name)}${x.order != null ? ` <small>${esc(String(x.order))}</small>` : ''}</span>`;
      body = `${t('Teams aus dem Spiel ({when}):', { when: agoText(k.at) })} ${k.teams.map(dot).join('')}`;
      if (k.teams.every((x) => x.order == null)) {
        cls = 'is-warn';
        const keys = k.keys ? k.teams.map((x) => `${esc(x.name)}: ${(k.keys[x.name] || []).map(esc).join(', ') || '–'}`).join(' · ') : '';
        body += `<br>${t('Keine Zahl für die Reihenfolge gefunden – die Teams stehen alphabetisch, die Abfertigung nutzt das Team für Bahnsteigpersonal.')}${keys ? `<br><small>${t('Am Team gefunden:')} ${keys}</small>` : ''}`;
      } else if (!k.teams.some((x) => x.order != null && Number(x.order) === DISPATCH_ORDER)) body += `<br>${t('Kein Team hat die Zahl 2 – die Abfertigung bleibt leer.')}`;
    }
    if (old) { cls = 'is-warn'; body += `<br>${t('Im Spiel läuft noch eine alte Version von TSGAppSync (Version {v}, aktuell {now}) – neues Skript einfügen und veröffentlichen.', { v: (k && k.script) || 1, now: g.script || 3 })}`; }
    return `<p class="game-link game-link--teams ${cls}">${icon(cls === 'is-ok' ? 'ph-users-three' : 'ph-warning')}<span>${body}</span></p>`;
  }
  function gameStatusHtml() {
    if (!isTeam('Public Relations Department')) return '';
    loadGameStatus();
    const g = gstat.data;
    if (!g) return '';
    const fresh = g.lastSync && Date.now() - g.lastSync < 10 * 60000;
    const rejected = g.lastReject && (!g.lastSync || g.lastReject.at > g.lastSync);
    if (g.configured && fresh && !rejected) {
      return `<p class="game-link is-ok">${icon('phf-check-circle')}<span>${t('Verbindung zum Spiel steht · letzte Meldung {when}', { when: agoText(g.lastSync) })}</span></p>${teamsStatusHtml(g)}`;
    }
    const host = esc(String(API).replace(/^https?:\/\//, ''));
    const steps = `<ol class="game-link__steps">
      <li>${t('Einen langen Zufallswert als Schlüssel ausdenken (z. B. 40 Zeichen).')}</li>
      <li>${t('GitHub → Repository → Settings → Secrets and variables → Actions: Secret {name} mit diesem Wert anlegen.', { name: '<code>GAME_API_KEY</code>' })}</li>
      <li>${t('Roblox Creator Dashboard → dein Spiel → Secrets: {name} mit demselben Wert, Domain {domain}.', { name: '<code>tsg_game_key</code>', domain: `<code>${host}</code>` })}</li>
      <li>${t('GitHub → Actions → „Backend veröffentlichen“ → „Run workflow“.')}</li>
    </ol>`;
    // TSGAppSync ist das Skript im Spiel, das Server und Spieler an die App meldet – ohne es meldet sich das Spiel nie
    const script = `<div class="game-link__script">
      <p>${t('{name} ist das Skript, das im Spiel läuft und der App Server, private Server und Spieler meldet. Ohne dieses Skript im Spiel bleibt die Server-Seite leer.', { name: '<b>TSGAppSync</b>' })}</p>
      <ol class="game-link__steps">
        <li>${t('Roblox Studio → Explorer → {where} → „+“ → {kind}, Name {name}.', { where: '<code>ServerScriptService</code>', kind: '<code>Script</code>', name: '<code>TSGAppSync</code>' })}</li>
        <li>${t('Den ganzen Inhalt des Skripts hineinkopieren (Knopf unten).')}</li>
        <li>${t('Home → Game Settings → Security → „Allow HTTP Requests“ einschalten.')}</li>
        <li>${t('Secret {name} im Creator Dashboard (Domain {domain}). Zum Testen in Studio zusätzlich unter Game Settings → Security → Secrets.', { name: '<code>tsg_game_key</code>', domain: `<code>${host}</code>` })}</li>
        <li>${t('File → Publish to Roblox und einem echten Server beitreten. In der Ausgabe (F9) steht dann „[TSG] Mit der App verbunden“ – oder was noch fehlt.')}</li>
      </ol>
      <div class="game-link__btns">
        <button class="btn btn--primary btn--sm" type="button" data-copy-script>${icon('ph-copy')}${t('Skript kopieren')}</button>
        <a class="btn btn--soft btn--sm" href="${SCRIPT_URL}" target="_blank" rel="noopener">${icon('ph-arrow-square-out')}${t('Auf GitHub ansehen')}</a>
      </div>
    </div>`;
    let title;
    let text;
    let help = '';
    if (!g.configured) {
      title = t('Dem Backend fehlt der Spiel-Schlüssel');
      text = t('Ohne GAME_API_KEY lehnt das Backend alle Meldungen aus dem Spiel ab – deshalb erscheinen hier keine Server, auch keine privaten.');
      help = steps;
    } else if (rejected && g.lastReject.reason === 'bad_key') {
      title = t('Der Schlüssel des Spiels passt nicht');
      text = t('Das Spiel meldet sich ({when}), aber sein Secret tsg_game_key ist nicht derselbe Wert wie GAME_API_KEY im Backend.', { when: agoText(g.lastReject.at) });
      help = steps;
    } else if (!g.lastSync) {
      title = t('Noch keine Meldung aus dem Spiel');
      text = t('Das Backend hat den Schlüssel, aber das Spiel hat sich noch nie gemeldet.');
      help = script;
    } else {
      title = t('Das Spiel meldet sich gerade nicht');
      text = t('Letzte Meldung {when}. Läuft gerade ein Server mit TSGAppSync?', { when: agoText(g.lastSync) });
      help = script;
    }
    return `<div class="game-link"><span class="game-link__ic">${icon('ph-warning')}</span><div class="game-link__body"><b>${title}</b><p>${text}</p>${help}<small>${t('Nur für das Team sichtbar.')}</small></div></div>${g.lastSync ? teamsStatusHtml(g) : ''}`;
  }

  // Alle Spieler eines Servers (Sheet)
  function serverPeopleView(id) {
    let people = null;
    let teams = null;
    let avatars = {};
    let title = '';
    if (liveMode()) {
      const d = live.detail[id];
      if (!d) { loadLiveDetail(id); return `<div class="sheet-loading">${icon('ph-spinner-gap')}<span>${t('Wird geladen …')}</span></div>`; }
      if (d.error) return `<p class="muted">${t('Dieser Server ist nicht mehr online.')}</p>`;
      people = d.server.people;
      teams = d.server.teams;
      avatars = d.avatars || {};
      title = d.server.private && d.server.pserver ? d.server.pserver.name : t('Öffentlicher Server');
    } else {
      const s = serverById(id);
      if (!s) return `<p class="muted">${t('Diesen Server gibt es nicht mehr.')}</p>`;
      people = serverModel(s).players.map((p) => ({ name: p.name, role: p.role, line: p.train ? p.train.line.name : null, dest: p.train ? p.train.to : null, at: p.station ? p.station.name : null }));
      title = t(s.name);
    }
    const groups = teamGroups(people, teams);
    return `<p class="sp-head">${icon('ph-users-three')}<span><b>${esc(title)}</b> · ${t('{n} Spieler', { n: fmt(people.length) })}</span></p>
      ${groups.map((g) => `<section class="sp-group">
        <h3 class="pgroup__title"><i style="--rc:${esc(g.color)}"></i>${esc(g.name)}<small>${g.sub ? `${esc(g.sub)} · ` : ''}${g.list.length}</small></h3>
        ${g.list.length ? '' : `<p class="team-empty">${t('Noch niemand in diesem Team')}</p>`}
        <ul class="sp-list">${g.list.map((p) => `<li>${p.id ? `<button class="sp-row" type="button" data-player="${esc(p.id)}">` : '<div class="sp-row">'}
          ${personPic(p, avatars)}<span class="sp-row__main"><b>${personName(p)}</b><span class="sp-row__doing">${doingHtml(p)}</span></span>
          ${p.id ? icon('ph-caret-right', 'sp-row__chev') : ''}${p.id ? '</button>' : '</div>'}</li>`).join('')}</ul>
      </section>`).join('')}`;
  }

  // Weitere Halte eines Zuges aus dem Spiel: Linie aus dem Fahrplan, ab dem gemeldeten nächsten Halt bis zum Ziel
  function liveStopsHtml(tr) {
    const L = lineByName(tr.line);
    if (!L || !tr.next) return '';
    const names = L.stops.map(([n]) => n);
    const i = names.indexOf(tr.next);
    const d = tr.dest ? names.indexOf(tr.dest) : -1;
    if (i < 0) return '';
    // Richtung aus dem Ziel: bis zum Ziel, in Fahrtrichtung
    const rest = d < 0 ? names.slice(i) : d >= i ? names.slice(i, d + 1) : names.slice(d, i + 1).reverse();
    return `<ol class="stoplist stoplist--live" aria-label="${esc(t('Weitere Halte'))}">${rest.map((n, k) => `<li class="stoplist__row is-${k === 0 ? 'next' : 'future'}"><i aria-hidden="true"></i><span class="stoplist__name">${esc(n)}</span></li>`).join('')}</ol>`;
  }

  // Eine Zahl in den Server-Details: Symbol, Beschriftung, Wert
  const statKachel = (sym, label, wert) => `<div class="stat"><span class="stat__symbol">${window.symbol(sym)}</span><span>${label}</span><b>${wert}</b></div>`;

  // Server-Details mit echten Daten: Spieler nach Rollen und Züge
  function renderLiveDetail() {
    const id = state.serverId;
    const head = $('[data-sd-head]');
    const body = $('[data-sd-body]');
    const back = `<a class="back-link" href="#/server">${icon('ph-arrow-left')}${t('Alle Server')}</a>`;
    const d = live.detail[id];
    if (!d) {
      loadLiveDetail(id);
      head.innerHTML = `${back}<h1 class="appbar__value">${t('Server')}</h1>`;
      body.innerHTML = `<div class="sheet-loading">${icon('ph-spinner-gap')}<span>${t('Wird geladen …')}</span></div>`;
      return;
    }
    if (d.error) {
      head.innerHTML = `${back}<h1 class="appbar__value">${t('Server nicht gefunden')}</h1>`;
      body.innerHTML = `<p class="empty">${t('Diesen Server gibt es nicht mehr. Vielleicht wurde er gerade geschlossen.')}</p>`;
      return;
    }
    const s = d.server;
    const p = s.pserver;
    const avatars = d.avatars || {};
    const full = s.max && s.players >= s.max;
    const joinHref = s.private ? (p && p.canJoin && p.link ? p.link : null) : joinUrl({ id: s.id });
    const title = s.private ? (p ? p.name : t('Privater Server')) : t('Öffentlicher Server');
    head.innerHTML = `${back}
      <div class="appbar">
        <div class="appbar__title">
          <span class="appbar__label"><span class="live-dot"></span>${t('Live')}${s.version ? ` · v${esc(s.version)}` : ''} · ${s.private ? t('Privat') : t('Öffentlich')}</span>
          <h1 class="appbar__value">${esc(title)}<button class="sd-copy" type="button" data-copy="${esc(s.id)}" aria-label="${esc(t('Server-ID kopieren'))}" title="${esc(t('Server-ID kopieren'))}">${icon('ph-copy')}</button></h1>
        </div>
        <div class="appbar__actions">${full ? `<button class="btn btn--soft btn--sm" type="button" disabled>${t('Voll')}</button>`
          : joinHref ? `<a class="btn btn--primary btn--sm" href="${esc(joinHref)}" target="_blank" rel="noopener">${icon('phf-play')}${t('Beitreten')}</a>`
            : `<span class="ps-note">${icon('ph-lock')}${t('Beitreten nur über Roblox')}</span>`}</div>
      </div>
      ${p && p.ownerName ? `<p class="sd-net">${icon('ph-user')}${t('Privater Server von {name}', { name: esc(p.ownerName) })}</p>` : ''}`;
    const stats = `<div class="stat-row stat-row--4">
      ${statKachel('spieler', t('Spieler'), `${s.players}/${s.max}`)}
      ${statKachel('zug', t('Züge unterwegs'), s.trainList.length)}
      ${statKachel('uhr', t('Laufzeit'), uptime(Math.max(1, Math.round((Date.now() - s.since) / 60000))))}
      ${statKachel('server', t('Version'), s.version ? `v${esc(s.version)}` : '–')}
    </div>`;
    const row = (x) => `<li><button class="sp-row" type="button" data-player="${esc(x.id)}">
      ${personPic(x, avatars)}<span class="sp-row__main"><b>${personName(x)}</b><span class="sp-row__doing">${doingHtml(x)}</span></span>${icon('ph-caret-right', 'sp-row__chev')}</button></li>`;
    // ic: Symbol aus symbole.js (z. B. 'zug') oder altes Schrift-Symbol ('ph-…')
    const secHead = (ic, label, n, color = '') => `<h2 class="sd-sec__title">${color ? `<i class="sd-sec__dot" style="--rc:${esc(color)}"></i>` : ic.startsWith('ph-') ? icon(ic) : window.symbol(ic)}<span>${label}</span>${n ? `<small>${n}</small>` : ''}</h2>`;
    // 1. Abfertigung: Bahnhöfe, an denen gerade jemand aus dem Team mit der Zahl 2 abfertigt (ohne Teams: Bahnsteigpersonal)
    const dt = dispatchTeam(s.teams);
    const staff = s.people.filter((x) => (dt ? sameTeam(x.team, dt.name) : !s.teams && x.role === 'Platform Staff'));
    const stations = new Map();
    staff.forEach((x) => { const k = x.at || ''; if (!stations.has(k)) stations.set(k, []); stations.get(k).push(x); });
    const nextAt = (name) => s.trainList.filter((tr) => name && tr.next === name);
    const lineTag = (tr) => (tr.line ? `<span class="line line--${(lineByName(tr.line) || {}).cat || catOfTrain(tr.veh) || 're'}">${esc(tr.line)}</span>` : '');
    const dispatch = `<section class="sd-sec">
      ${secHead('flagge', dt ? t('Abfertigung · {team}', { team: esc(dt.name) }) : t('Abfertigung'), stations.size ? t('{n} Bahnhöfe', { n: stations.size }) : '', dt ? teamColor(dt) : '')}
      ${stations.size ? `<div class="disp-grid" data-reveal>${[...stations].map(([name, list]) => `<article class="disp" style="--rc:${esc(dt ? teamColor(dt) : roleRank('Platform Staff').color)}">
          <header class="disp__head"><span class="disp__ic">${icon('ph-map-pin')}</span><div><h3>${name ? esc(name) : t('Bahnhof nicht gemeldet')}</h3><small>${list.length === 1 ? t('1 Person fertigt ab') : t('{n} Personen fertigen ab', { n: list.length })}</small></div></header>
          ${nextAt(name).length ? `<p class="disp__next">${icon('ph-train')}<span>${nextAt(name).map((tr) => `${lineTag(tr)} ${tr.dest ? t('nach {to}', { to: esc(tr.dest) }) : esc(tr.train || '')}`).join(' · ')}</span></p>` : ''}
          <ul class="sp-list">${list.map(row).join('')}</ul>
        </article>`).join('')}</div>`
        : `<p class="team-empty">${dt || !s.teams ? t('Gerade fertigt niemand ab.') : t('Kein Team hat die Zahl 2 – im Spiel am Team für die Abfertigung als zweites Attribut 2 eintragen.')}</p>`}
    </section>`;
    // 2. Züge
    const byId = new Map(s.people.map((x) => [x.id, x]));
    const teamOf = (x) => (s.teams || []).find((tm) => sameTeam(tm.name, x.team));
    const trains = `<section class="sd-sec">${secHead('zug', t('Züge'), s.trainList.length ? fmt(s.trainList.length) : '')}
      ${s.trainList.length ? `<div class="train-grid" data-reveal>${s.trainList.map((tr) => {
        const L = lineByName(tr.line);
        const cat = L ? L.cat : catOfTrain(tr.veh) || 're';
        return `<article class="ltrain">
          <div class="ltrain__head">${tr.line ? `<span class="line line--${cat}">${esc(tr.line)}</span>` : `<span class="line line--${cat}">${icon('ph-train')}</span>`}
            <div class="ltrain__title"><h3>${tr.dest ? t('nach {to}', { to: esc(tr.dest) }) : esc(tr.train || t('Zug'))}</h3><small>${[tr.train, trainName(tr.veh)].filter(Boolean).map(esc).join(' · ')}</small></div></div>
          ${tr.next ? `<p class="train__now">${icon('ph-map-pin')}<span>${t('Nächster Halt')}: <b>${esc(tr.next)}</b></span></p>` : ''}
          ${liveStopsHtml(tr)}
          <div class="ltrain__crew">${tr.crew.map((c) => { const x = byId.get(c.id) || c; const tm = teamOf(x); return `<button class="crew crew--btn" type="button" data-player="${esc(c.id)}">${personPic(x, avatars)}<span class="crew__text"><small${tm ? ` style="color:${esc(teamColor(tm))}"` : ''}>${esc(tm ? tm.name : t(roleRank(c.role).label))}</small><b>${esc(x.dn || x.name || t('Spieler'))}</b></span></button>`; }).join('')}</div>
        </article>`;
      }).join('')}</div>` : `<p class="team-empty">${t('Kein Zug gemeldet. Züge erscheinen hier, sobald das Spiel Linie und Zugnummer der Fahrer meldet.')}</p>`}
    </section>`;
    // 3. Alle Teams aus dem Teams-Service, auch leere; wer neu dazukommt, steht unter den Spielern, die schon im Team sind
    const groups = teamGroups(s.people, s.teams);
    const teams = `<section class="sd-sec">${secHead('gruppe', s.teams ? t('Teams') : t('Spieler'), t('{n} Spieler', { n: fmt(s.people.length) }))}
      ${groups.length ? `<div data-reveal>${groups.map((g) => `<section class="pgroup${g.list.length ? '' : ' is-empty'}">
          <h3 class="pgroup__title"><i style="--rc:${esc(g.color)}"></i>${esc(g.name)}<small>${g.sub ? `${esc(g.sub)} · ` : ''}${g.list.length}</small></h3>
          ${g.list.length ? `<ul class="sp-list sp-list--card">${g.list.map(row).join('')}</ul>` : `<p class="team-empty">${t('Noch niemand in diesem Team')}</p>`}
        </section>`).join('')}</div>` : `<p class="empty">${t('Gerade ist niemand auf diesem Server.')}</p>`}
    </section>`;
    body.innerHTML = stats + dispatch + trains + teams;
    $$('[data-reveal]', body).forEach((x) => reveal(x));
  }

  // ---------- Server-Details ----------
  const delayHtml = (d) => (d ? `<span class="delay delay--${d > 5 ? 'bad' : 'warn'}">${t('+{n} Min.', { n: d })}</span>` : `<span class="delay delay--ok">${t('pünktlich')}</span>`);
  // Uhrzeit nach Fahrplan, darunter die erwartete Zeit (grün = pünktlich, rot = verspätet)
  const timeHtml = (sched, delay) => `<b>${hhmm(sched)}</b><small class="${delay ? 'is-late' : 'is-ok'}">${hhmm(sched + delay)}</small>`;
  const riders = (n) => (n === 1 ? t('1 Fahrgast') : t('{n} Fahrgäste', { n }));
  const stationBtn = (name) => `<button class="link-btn" type="button" data-station="${esc(name)}">${esc(name)}</button>`;
  const crewHtml = (p, role) => {
    const r = roleRank(p ? p.role : role);
    return `<span class="crew">${p ? avatar(p.name) : `<span class="crew__ai">${icon('ph-game-controller')}</span>`}
      <span class="crew__text"><small>${esc(t(r.label))}</small><b>${p ? esc(p.name) : t('KI')}</b></span></span>`;
  };
  function trainWhere(m, tr) {
    const st = tr.st;
    const stop = tr.stops[st.i];
    const gleis = gleisOf(m.stationMap.get(stop.name), tr).n;
    if (st.phase === 'wait') return t('Steht in {station} auf Gleis {n} bereit', { station: stop.name, n: gleis });
    if (st.phase === 'stop') return t('Hält in {station} auf Gleis {n}', { station: stop.name, n: gleis });
    return t('Zwischen {a} und {b}', { a: stop.name, b: tr.stops[st.i + 1].name });
  }
  // Zeit an einem Halt: bei Verspätung die Fahrplanzeit durchgestrichen, abgesetzt dahinter die neue Zeit
  const stopTime = (sched, delay) => (delay
    ? `<span class="st-time is-delayed"><s>${hhmm(sched)}</s><i class="st-time__sep" aria-hidden="true"></i><b class="${delay > 5 ? 'is-bad' : 'is-warn'}">${hhmm(sched + delay)}</b></span>`
    : `<span class="st-time"><b>${hhmm(sched)}</b></span>`);
  // Stand eines Halts in der Fahrt: passed (vorbei) | here (Zug steht hier) | next (nächster Halt) | future
  function stopPhase(tr, i) {
    const st = tr.st;
    if (st.phase === 'done') return 'passed';
    if (st.phase === 'wait') return i === 0 ? 'here' : 'future';
    if (st.phase === 'stop') return i < st.i ? 'passed' : i === st.i ? 'here' : 'future';
    return i <= st.i ? 'passed' : i === st.i + 1 ? 'next' : 'future';
  }
  function trainCard(m, tr) {
    const st = tr.st;
    const pctDone = Math.max(0, Math.min(100, st.progress * 100));
    const lastI = tr.stops.length - 1;
    return `<article class="train">
      <div class="train__head">
        ${lineBadge(tr.line)}
        <div class="train__title"><h3>${t('nach {to}', { to: esc(tr.to) })}</h3><small>${esc(tr.no)} · ${esc(tr.line.train)}</small></div>
        ${delayHtml(tr.delay)}
      </div>
      <p class="train__now">${icon(st.phase === 'run' ? 'ph-train' : 'ph-map-pin')}<span>${esc(trainWhere(m, tr))}</span></p>
      <div class="train__track" aria-hidden="true"><span style="width:${pctDone}%"></span><i style="left:${pctDone}%"></i></div>
      <ol class="stoplist" aria-label="${esc(t('Fahrtverlauf'))}">${tr.stops.map((stop, i) => `<li class="stoplist__row is-${stopPhase(tr, i)}">
          <i aria-hidden="true"></i><span class="stoplist__name">${esc(stop.name)}</span>
          ${i === lastI ? `<small class="stoplist__an">${t('an')}</small>` : ''}${stopTime(i === lastI ? stop.arr : stop.dep, tr.delay)}
        </li>`).join('')}</ol>
      <div class="train__crew">
        ${crewHtml(tr.crew.Driver, 'Qualified Driver')}
        ${tr.crew.Conductor ? crewHtml(tr.crew.Conductor, 'Conductor') : ''}
        ${tr.riders.length ? `<span class="crew crew--riders">${icon('ph-users-three')}${riders(tr.riders.length)}</span>` : ''}
      </div>
      <button class="sd-btn" type="button" data-trip="${esc(tr.id)}">${icon('ph-path')}<span>${t('Details')}<small>${t('Fahrtverlauf')}</small></span>${icon('ph-arrow-right', 'sd-btn__arrow')}</button>
    </article>`;
  }
  function playerWhere(p) {
    if (p.role === 'Supervisor') return p.station ? `${icon('ph-cell-signal-high')}<span>${t('Aufsicht im Betrieb')}</span>` : `${icon('ph-calendar-blank')}<span>${t('Leitet das Training')}</span>`;
    if (p.train) {
      return `${icon('ph-train')}<button class="link-btn" type="button" data-trip="${esc(p.train.id)}">${lineBadge(p.train.line)}<span>${t('nach {to}', { to: esc(p.train.to) })}</span></button>`;
    }
    if (!p.station) return '';
    if (p.role === 'Platform Staff') return `${icon('ph-map-pin')}<span>${stationBtn(p.station.name)} · ${tracksText(p)}</span>`;
    if (p.role === 'Signaller') return `${icon('ph-traffic-signal')}<span>${t('Stellwerk')} ${stationBtn(p.station.name)}</span>`;
    return `${icon('ph-clock')}<span>${t('Wartet in')} ${stationBtn(p.station.name)}</span>`;
  }
  function playerRow(p) {
    const r = roleRank(p.role);
    return `<li class="player">
      ${avatar(p.name)}
      <div class="player__main"><b>${esc(p.name)}</b><span class="player__where">${playerWhere(p)}</span></div>
      <span class="player__side">${rankPill(r)}<small>${t('seit {time}', { time: uptime(p.since) })}</small></span>
    </li>`;
  }
  function stationCard(m, st) {
    const deps = departures(m, st, 1);
    const next = deps[0];
    return `<button class="station" type="button" data-station="${esc(st.name)}">
      <span class="station__head">
        <span class="station__ic">${icon('ph-signpost')}</span>
        <span class="station__name"><b>${esc(st.name)}</b><small>${t('{n} Gleise', { n: st.platforms })}${st.box ? ` · ${t('Stellwerk')}` : ''}</small></span>
        ${icon('ph-caret-right', 'station__chev')}
      </span>
      <span class="station__lines">${st.lines.map((id) => lineBadge(D.lines[id])).join('')}</span>
      <span class="station__staff">${icon('ph-megaphone-simple')}${st.staff.length
        ? `<span><b>Platform Staff:</b> ${st.staff.map((p) => esc(p.name)).join(', ')}</span>`
        : `<span class="muted">${t('Kein Platform Staff')}</span>`}</span>
      ${next ? `<span class="station__next">${icon('ph-clock')}<span>${t('Nächster Zug')}: <b>${hhmm(next.time + next.tr.delay)}</b> ${esc(next.tr.line.name)} ${next.last ? t('aus {from}', { from: esc(next.tr.from) }) : t('nach {to}', { to: esc(next.tr.to) })}</span></span>` : ''}
    </button>`;
  }
  // Kommende Züge an einem Bahnhof: Abfahrten, am Endbahnhof Ankünfte
  function departures(m, st, limit = 12, within = 90, back = 0) {
    const now = m.now;
    const out = [];
    st.lines.filter((id) => m.s.lines.includes(id)).forEach((lineId) => {
      const L = D.lines[lineId];
      const end = lineEnd(L);
      [0, 1].forEach((dir) => {
        const j = (dir ? [...L.stops].reverse() : L.stops).findIndex(([name]) => name === st.name);
        const off = dir ? end - L.stops[L.stops.length - 1 - j][1] : L.stops[j][1];
        tripsBetween(lineId, dir, now - off - MAX_DELAY - 2 - back, now - off + within).forEach((tr) => {
          const stop = tr.stops[j];
          const last = j === tr.stops.length - 1;
          const time = last ? stop.arr : stop.dep;
          if (time + tr.delay < now - 0.5 - back || time > now + within) return;
          const s2 = tripState(tr, now);
          out.push({
            tr, j, time, last, gone: time + tr.delay < now - 0.5,
            here: (s2.phase === 'stop' || s2.phase === 'wait') && s2.i === j && !last, gleis: gleisOf(st, tr),
          });
        });
      });
    });
    // Wie am Bahnhof: nach Fahrplanzeit, bei gleicher Zeit nach der erwarteten
    const sorted = out.sort((a, b) => a.time - b.time || a.tr.delay - b.tr.delay);
    // Frühere Züge zusätzlich zur Anzahl der kommenden
    return sorted.slice(0, limit + sorted.filter((d) => d.gone).length);
  }

  function renderServerDetail() {
    if (liveMode()) { renderLiveDetail(); return; }
    const s = serverById(state.serverId);
    const head = $('[data-sd-head]');
    const body = $('[data-sd-body]');
    const back = `<a class="back-link" href="#/server">${icon('ph-arrow-left')}${t('Alle Server')}</a>`;
    if (!s) {
      head.innerHTML = `${back}<h1 class="appbar__value">${t('Server nicht gefunden')}</h1>`;
      body.innerHTML = `<p class="empty">${t('Diesen Server gibt es nicht mehr. Vielleicht wurde er gerade geschlossen.')}</p>`;
      return;
    }
    const m = serverModel(s);
    const full = s.players >= s.max;
    const typeName = { public: t('Öffentlich'), event: t('Event'), training: t('Training'), vip: 'VIP' }[s.type];
    const tab = state.sdTab;
    const tabBtn = (id, ic, label, n) => `<button type="button" role="tab" aria-selected="${tab === id}" data-sd-tab="${id}">${icon(ic)}${label}<span class="head-tabs__n">${n}</span></button>`;
    head.innerHTML = `${back}
      <div class="appbar">
        <div class="appbar__title">
          <span class="appbar__label"><span class="live-dot"></span>${t('Live')} · ${esc(s.region)} · v${esc(s.version)} · ${typeName}</span>
          <h1 class="appbar__value">${esc(t(s.name))}<button class="sd-copy" type="button" data-copy="${esc(s.id)}" aria-label="${esc(t('Server-ID kopieren'))}" title="${esc(t('Server-ID kopieren'))}">${icon('ph-copy')}</button></h1>
        </div>
        <div class="appbar__actions">${full
          ? `<button class="btn btn--soft btn--sm" type="button" disabled>${t('Voll')}</button>`
          : `<a class="btn btn--primary btn--sm" href="${esc(joinUrl(s))}" target="_blank" rel="noopener">${icon('phf-play')}${t('Beitreten')}</a>`}</div>
      </div>
      <p class="sd-net">${icon('ph-path')}${esc(t(s.network))}</p>
      <div class="head-tabs head-tabs--fill" role="tablist" aria-label="${esc(t('Ansicht'))}">
        ${tabBtn('trains', 'ph-train', t('Züge'), m.trains.length)}
        ${tabBtn('players', 'ph-users-three', t('Spieler'), m.players.length)}
        ${tabBtn('stations', 'ph-signpost', t('Stationen'), m.stations.length)}
      </div>`;

    const stats = `<div class="stat-row stat-row--4">
      ${statKachel('spieler', t('Spieler'), `${s.players}/${s.max}`)}
      ${statKachel('zug', t('Züge unterwegs'), m.trains.length)}
      ${statKachel('uhr', t('Laufzeit'), uptime(s.uptime))}
      ${statKachel('echtzeit', 'Ping', `${s.ping} ms`)}
    </div>`;
    let content = '';
    if (tab === 'trains') {
      const cats = CATS.filter((c) => s.lines.some((id) => D.lines[id].cat === c.id));
      if (!cats.some((c) => c.id === state.sdCat)) state.sdCat = 'all';
      const list = m.trains.filter((tr) => state.sdCat === 'all' || tr.line.cat === state.sdCat);
      content = `<div class="chips chips--scroll chips--block" role="group" aria-label="${esc(t('Zuggattung'))}">
          <button class="chip${state.sdCat === 'all' ? ' is-active' : ''}" type="button" data-sd-cat="all">${t('Alle')} · ${m.trains.length}</button>
          ${cats.map((c) => `<button class="chip${state.sdCat === c.id ? ' is-active' : ''}" type="button" data-sd-cat="${c.id}">${c.name} · ${m.trains.filter((tr) => tr.line.cat === c.id).length}</button>`).join('')}
        </div>
        <div class="train-grid">${list.length ? list.map((tr) => trainCard(m, tr)).join('') : `<p class="empty">${t('Gerade ist kein Zug dieser Gattung unterwegs.')}</p>`}</div>`;
    } else if (tab === 'players') {
      const roles = roleCounts(m.players);
      if (!roles.some(([r]) => r === state.sdRole)) state.sdRole = 'all';
      const groups = roles.filter(([r]) => state.sdRole === 'all' || r === state.sdRole);
      content = `<div class="chips chips--scroll chips--block" role="group" aria-label="${esc(t('Rolle'))}">
          <button class="chip${state.sdRole === 'all' ? ' is-active' : ''}" type="button" data-sd-role="all">${t('Alle')} · ${m.players.length}</button>
          ${roles.map(([r, n]) => `<button class="chip${state.sdRole === r ? ' is-active' : ''}" type="button" data-sd-role="${esc(r)}">${esc(r)} · ${n}</button>`).join('')}
        </div>
        ${groups.map(([r, n]) => `<section class="pgroup">
          <h2 class="pgroup__title"><i style="--rc:${roleRank(r).color}"></i>${esc(r)}<small>${esc(t(ROLE_LABEL[r]))} · ${n}</small></h2>
          <ul class="player-list">${m.players.filter((p) => p.role === r).map(playerRow).join('')}</ul>
        </section>`).join('')}`;
    } else {
      content = `<div class="station-grid">${m.stations.map((st) => stationCard(m, st)).join('')}</div>`;
    }
    body.innerHTML = stats + content;
  }

  // Fahrzeug: Nummer (Baureihe-Ordnungsnummer-Prüfziffer), Stromsystem und Geschwindigkeit
  const POLAND = /Rzepin|Poznań|Konin|Kutno|Warszawa/;
  function checkDigit(digits) {
    let sum = 0;
    [...digits].reverse().forEach((d, i) => { const v = +d * (i % 2 ? 1 : 2); sum += v > 9 ? v - 9 : v; });
    return (10 - (sum % 10)) % 10;
  }
  function vehicleOf(tr) {
    const T = D.trainTypes[tr.line.train] || { series: '000', vmax: 120, power: 'ac' };
    const serial = String(1 + (hash(tr.id) % 99)).padStart(3, '0');
    return { ...T, id: `${T.series}-${serial}-${checkDigit(T.series + serial)}` };
  }
  function powerText(tr, veh) {
    if (veh.power === 'diesel') return t('Diesel');
    if (veh.power === 'dc750') return `${fmt(750)} V DC`;
    if (veh.power === 'multi') {
      // Mehrsystemlok: in Polen 3.000 V Gleichstrom, Systemwechsel hinter Frankfurt (Oder)
      const st = tr.st;
      const a = POLAND.test(tr.stops[st.i].name);
      const b = POLAND.test(tr.stops[Math.min(st.i + 1, tr.stops.length - 1)].name);
      if (st.phase === 'run' ? (a && b) || (a !== b && (b ? st.seg > 0.4 : st.seg < 0.6)) : a) return `${fmt(3000)} V DC`;
    }
    return `${fmt(15000)} V AC`;
  }
  function speedOf(tr, veh) {
    const st = tr.st;
    if (!st || st.phase !== 'run') return 0;
    const cruise = veh.vmax * (0.72 + (hash(`${tr.id}#${st.i}`) % 25) / 100);
    return Math.max(4, Math.round(cruise * Math.min(1, Math.sin(Math.PI * st.seg) * 1.8)));
  }

  // Dialoge: Fahrtverlauf eines Zuges und kommende Züge an einem Bahnhof
  function tripView(id) {
    const s = serverById(state.serverId);
    const base = tripById(id);
    if (!s || !base) return `<p class="muted">${t('Diese Fahrt gibt es nicht mehr.')}</p>`;
    const m = serverModel(s);
    const live = m.trains.find((x) => x.id === id);
    const tr = live || Object.assign(base, { st: tripState(base, m.now), crew: {}, riders: [] });
    const st = tr.st;
    const veh = vehicleOf(tr);
    const lastI = tr.stops.length - 1;

    // Oben: wer fährt den Zug (ohne Hintergrund)
    const driver = tr.crew.Driver;
    const dr = driver && roleRank(driver.role);
    const head = driver
      ? `<header class="tv-user">
          <span class="avatar-ring tv-user__ring" style="--rc:${dr.color}">${avatar(driver.name)}</span>
          <span class="tv-user__text"><h3>${esc(driver.name)}</h3><span class="tv-badge" style="--rc:${dr.color}">${esc(t(dr.label))}</span></span>
        </header>`
      : `<header class="tv-user">
          <span class="avatar-ring tv-user__ring" style="--rc:var(--line-2)"><span class="tv-user__ai">${icon('ph-robot')}</span></span>
          <span class="tv-user__text"><h3>${live ? t('KI') : t('Noch offen')}</h3><span class="tv-badge tv-badge--muted">${esc(live ? t(rankOf('Qualified Driver').label) : st.phase === 'done' ? t('Diese Fahrt ist beendet.') : t('Die Besatzung steht kurz vor der Abfahrt fest.'))}</span></span>
        </header>`;

    const status = st.phase === 'done' ? t('Angekommen') : st.phase === 'wait'
      ? t('Abfahrt in {n} Min.', { n: Math.max(0, Math.ceil(tr.stops[0].dep - st.at)) }) : trainWhere(m, tr);
    const unit = `<section class="tv-card tv-unit">
        <div class="tv-unit__row">
          <div class="tv-unit__main"><span class="tv-label">${t('Einheit')}</span>${lineBadge(tr.line)}
            <b class="tv-unit__dest">${t('nach {to}', { to: esc(tr.to) })}</b><small>${esc(tr.no)} · ${esc(tr.line.train)}</small></div>
          <div class="tv-unit__id"><span class="tv-label">ID</span><code>${veh.id}</code></div>
        </div>
        <div class="tv-unit__facts">
          <span>${icon('ph-lightning', 'tv-ic tv-ic--power')}<b>${powerText(tr, veh)}</b></span>
          <span>${icon('ph-gauge', 'tv-ic tv-ic--speed')}<b>${t('{n} km/h', { n: speedOf(tr, veh) })}</b></span>
        </div>
        <p class="tv-unit__status">${icon(st.phase === 'run' ? 'ph-train' : 'ph-map-pin')}<span>${esc(status)}</span>${delayHtml(tr.delay)}</p>
        ${tr.crew.Conductor || tr.riders.length ? `<div class="train__crew">${tr.crew.Conductor ? crewHtml(tr.crew.Conductor, 'Conductor') : ''}
          ${tr.riders.length ? `<span class="crew crew--riders">${icon('ph-users-three')}${riders(tr.riders.length)}</span>` : ''}</div>` : ''}
      </section>`;

    // Reiseplan wie im DB Navigator: Start und Ziel mit Gleis-Schild, dazwischen die Zwischenhalte (ein- und ausblendbar).
    // Die Linie ist bis zur aktuellen Position dunkel, der Zug fährt als roter Punkt mit.
    const mids = lastI - 1;
    const open = state.tripMid || mids < 1;
    const progress = st.phase === 'done' ? 1 : st.phase === 'wait' ? 0 : Math.max(0, Math.min(1, st.progress));
    const fillOf = (i) => (st.phase === 'done' || i < st.i ? 1 : i === st.i && st.phase === 'run' ? st.seg : 0);
    const marker = (fill, top) => (fill > 0 && fill < 1 ? `<span class="tl__train" style="top:calc(${top}px + ${(fill * 100).toFixed(1)}%)">${icon('ph-train')}</span>` : '');
    const row = (i, kind) => {
      const stop = tr.stops[i];
      const station = m.stationMap.get(stop.name);
      const g = gleisOf(station, tr);
      const ph = stopPhase(tr, i);
      const time = kind === 'end' ? stop.arr : stop.dep;
      const fill = kind === 'end' ? 0 : kind === 'start' ? +(progress > 0) : fillOf(i);
      const people = station ? [...station.signallers.map((p) => [p, 'Signaller']), ...station.staff.map((p) => [p, 'Platform Staff'])] : [];
      const dot = kind === 'end' ? icon(st.phase === 'done' ? 'phf-map-pin' : 'ph-map-pin', 'tl__pin') : `<i class="tl__dot${kind === 'start' ? ' tl__dot--start' : ''}"></i>`;
      return `<li class="tl__row tl__row--${kind} is-${ph}">
        <span class="tl__time"><b>${hhmm(time)}</b><small class="${tr.delay ? 'is-late' : 'is-ok'}">${hhmm(time + tr.delay)}</small></span>
        <span class="tl__rail" style="--fill:${fill.toFixed(3)}">${dot}${kind === 'mid' ? marker(fill, 12) : ''}</span>
        <span class="tl__body">
          <span class="tl__head">${stationBtn(stop.name)}${glHtml(g, kind !== 'mid')}</span>
          ${ph === 'here' || g.changed ? `<span class="tl__notes">${ph === 'here' ? `<small class="tl__note">${t('Zug steht hier')}</small>` : ''}${g.changed ? `<small class="tl__note tl__note--gl">${t('Gleiswechsel – planmäßig Gl. {n}', { n: g.plan })}</small>` : ''}</span>` : ''}
          ${people.length ? `<span class="tl__chips">${people.map(([p, role]) => `<span class="tl-chip" style="--rc:${rankOf(role).color}">${avatar(p.name)}<span>${role}: <b>${esc(p.name)}</b></span></span>`).join('')}</span>` : ''}
        </span>
      </li>`;
    };
    // Abschnitt mit der Linie zwischen Start und erstem Zwischenhalt (eingeklappt: bis zum Ziel)
    const legFill = open ? fillOf(0) : progress;
    const leg = `<li class="tl__row tl__row--leg">
        <span class="tl__time"></span>
        <span class="tl__rail" style="--fill:${legFill.toFixed(3)}">${marker(legFill, 0)}</span>
        <span class="tl__body">
          <span class="tl-leg">${lineChip(tr.line)}<b>${t('nach {to}', { to: esc(tr.to) })}</b></span>
          ${mids ? `<button class="tl-toggle" type="button" data-trip-mid aria-expanded="${open}">${open ? t('Zwischenhalte ausblenden') : mids === 1 ? t('1 Zwischenhalt anzeigen') : t('{n} Zwischenhalte anzeigen', { n: mids })}${icon('ph-caret-down')}</button>` : ''}
        </span>
      </li>`;
    const dur = Math.max(0, Math.round(tr.stops[lastI].arr - tr.stops[0].dep));
    const rows = [row(0, 'start'), leg, ...(open ? tr.stops.slice(1, -1).map((x, k) => row(k + 1, 'mid')) : []), row(lastI, 'end')];
    return `<div class="tv">
      ${head}
      ${unit}
      <section class="tv-card tv-line">
        <header class="rp-head">
          <h4>${esc(tr.from)} <span aria-hidden="true">→</span> ${esc(tr.to)}</h4>
          <p>${t('Heute')} <i aria-hidden="true">•</i> ${t('Dauer: {d}', { d: `${Math.floor(dur / 60)}:${String(dur % 60).padStart(2, '0')}` })} <i aria-hidden="true">•</i> ${t('0 Umstiege')}</p>
        </header>
        <ol class="tl">${rows.join('')}</ol>
      </section>
      <p class="sheet-note">${t('Oben die Zeit laut Fahrplan, darunter die erwartete Zeit. Tippe auf einen Bahnhof für die Abfahrten dort.')}</p>
    </div>`;
  }
  // Abfahrtstafel eines Bahnhofs (wie im DB Navigator): Filter nach Zuggattung, früher/später blättern
  const BOARD_GROUPS = [
    { id: 'fern', label: 'Fernverkehr', cats: ['ice', 'ec', 'ic'] },
    { id: 'regio', label: 'Regional', cats: ['ire', 're', 'rb'] },
    { id: 's', label: 'S-Bahn', cats: ['s'] },
  ];
  function stationView(name) {
    const s = serverById(state.serverId);
    const m = s && serverModel(s);
    const st = m && m.stationMap.get(name);
    if (!st) return `<p class="muted">${t('Diesen Bahnhof gibt es auf diesem Server nicht.')}</p>`;
    if (state.board.name !== name) state.board = { name, cat: 'all', back: 0, more: 0 };
    const b = state.board;
    const cats = st.lines.filter((id) => m.s.lines.includes(id)).map((id) => D.lines[id].cat);
    const groups = BOARD_GROUPS.filter((g) => g.cats.some((c) => cats.includes(c)));
    if (!groups.some((g) => g.id === b.cat)) b.cat = 'all';
    const group = BOARD_GROUPS.find((g) => g.id === b.cat);
    const list = departures(m, st, 500, 90 + b.more * 5, b.back).filter((d) => !group || group.cats.includes(d.tr.line.cat));
    let left = 12 + b.more;
    const shown = list.filter((d) => d.gone || left-- > 0);
    const crew = (ic, label, people, extra, none) => `<div class="sb-crew__row">
        <span class="sb-crew__label">${icon(ic)}${label}</span>
        ${people.length ? `<span class="tl__chips">${people.map((p) => `<span class="tl-chip" style="--rc:${rankOf(p.role).color}">${avatar(p.name)}<span><b>${esc(p.name)}</b>${extra(p) ? ` · ${extra(p)}` : ''}</span></span>`).join('')}</span>`
          : `<small class="muted">${none}</small>`}
      </div>`;
    const row = (d) => {
      const tr = d.tr;
      const via = tr.stops.slice(d.j + 1, -1).slice(0, 3).map((x) => x.name).join(' · ');
      const note = d.gone ? (d.last ? t('Angekommen') : t('Abgefahren'))
        : d.here ? `<b>${t('Steht am Gleis')}</b>` : d.last ? t('Endet hier') : via ? esc(t('Über {via}', { via })) : esc(tr.no);
      return `<li><button class="sb-row${d.gone ? ' is-gone' : ''}" type="button" data-trip="${esc(tr.id)}">
          <span class="sb-row__time"><b>${hhmm(d.time)}</b><b class="${tr.delay ? 'is-late' : 'is-ok'}">${hhmm(d.time + tr.delay)}</b></span>
          <span class="sb-row__main">
            <span class="sb-row__line">${lineChip(tr.line)}<b>${esc(d.last ? t('Von {from}', { from: tr.from }) : t('Nach {to}', { to: tr.to }))}</b></span>
            ${d.gleis.changed && !d.gone ? `<small class="sb-row__warn">${icon('ph-info')}${t('Gleiswechsel, statt Gl. {p}', { p: d.gleis.plan })}</small>` : ''}
            <small class="sb-row__note">${note}</small>
          </span>
          ${glHtml(d.gleis, false)}
        </button></li>`;
    };
    return `<div class="sb">
      <header class="sb-head">
        <span class="sb-head__ic">${icon('ph-signpost')}</span>
        <span class="sb-head__text"><h3>${esc(st.name)}</h3><small>${t('{n} Gleise', { n: st.platforms })}${st.box ? ` · ${t('Stellwerk')}` : ''} · ${t('Stand {time}', { time: hhmm(Math.floor(m.now)) })}</small></span>
      </header>
      <div class="sb-crew">
        ${crew('ph-megaphone-simple', 'Platform Staff', st.staff, tracksText, t('Gerade niemand – die Abfertigung übernimmt die KI.'))}
        ${st.box ? crew('ph-traffic-signal', t('Stellwerk'), st.signallers, () => '', t('Nicht besetzt – die KI stellt die Fahrstraßen.')) : ''}
      </div>
      ${groups.length > 1 ? `<div class="sb-tabs" role="tablist" aria-label="${esc(t('Zuggattung'))}">
        <button type="button" role="tab" aria-selected="${b.cat === 'all'}" data-board-cat="all">${t('Alle')}</button>
        ${groups.map((g) => `<button type="button" role="tab" aria-selected="${b.cat === g.id}" data-board-cat="${g.id}">${esc(t(g.label))}</button>`).join('')}
      </div>` : ''}
      ${b.back < 120 ? `<button class="sb-more" type="button" data-board-earlier>${icon('ph-caret-down', 'is-up')}${t('Früher')}</button>` : ''}
      ${shown.length ? `<ol class="sb-list">${shown.map(row).join('')}</ol>` : `<p class="sb-empty">${t('In den nächsten 90 Minuten fährt hier kein Zug.')}</p>`}
      ${b.more < 48 && list.length > shown.length ? `<button class="sb-more" type="button" data-board-later>${icon('ph-caret-down')}${t('Später')}</button>` : ''}
    </div>`;
  }

  // ---------- Trainings ----------
  // Der Wochenplan aus data.js wird für zwei Wochen ausgerollt.
  // Uhrzeit (ms) → Tag und Minuten in deutscher Zeit
  function berlinOf(ms) {
    const p = {};
    berlinFmt.formatToParts(new Date(ms)).forEach((x) => { p[x.type] = x.value; });
    const day = Math.floor(Date.UTC(+p.year, +p.month - 1, +p.day) / 864e5);
    return { day, abs: day * 1440 + (+p.hour % 24) * 60 + +p.minute };
  }
  // Datum und Uhrzeit in deutscher Zeit → ms (auch bei Sommer-/Winterzeit)
  function berlinToEpoch(date, time) {
    const [y, mo, d] = date.split('-').map(Number);
    const [h, mi] = time.split(':').map(Number);
    const want = Math.floor(Date.UTC(y, mo - 1, d) / 864e5) * 1440 + h * 60 + mi;
    let guess = Date.UTC(y, mo - 1, d, h, mi);
    for (let i = 0; i < 2; i++) guess -= (berlinOf(guess).abs - want) * 60000;
    return guess;
  }
  // Titel kommt immer aus dem Rang („Qualified Driver Training“) – niemand wählt ihn selbst (wie backend/trainingsort.js)
  const trainingsTitel = (type) => `${type} Training`;
  function remoteTrainings() {
    return (remote.trainings || []).map((x) => {
      const b = berlinOf(x.start);
      return {
        id: x.id, type: x.type, title: trainingsTitel(x.type), host: x.host, hostName: x.hostName, hostAvatar: x.hostAvatar, hostId: x.hostId, ort: x.ort || null, slots: x.slots, taken: 0, dur: x.dur, text: x.text,
        helpers: Array.isArray(x.helpers) ? x.helpers : [],
        day: b.day, start: b.abs, end: b.abs + x.dur, time: hhmm(b.abs), req: reqFor(x.type),
        img: (typeOf(x.type) || {}).img || 'training.svg', color: rankOf(x.type).color, remote: true,
      };
    });
  }
  function trainingsList({ all = false } = {}) {
    const now = berlinNow();
    const types = myTrainingTypes();
    const out = apiReady() ? remoteTrainings() : [];
    for (let week = 0; week < (apiReady() ? 0 : 2); week++) {
      D.trainings.forEach((tn, i) => {
        const [hh, mm] = tn.time.split(':').map(Number);
        const day = now.day + tn.day + week * 7;
        const start = day * 1440 + hh * 60 + mm;
        const id = `${i}-${day}`;
        const taken = week === 0 ? tn.taken : Math.max(0, tn.taken - 3 - (i % 3));
        out.push(Object.assign({}, tn, {
          id, day, start, end: start + tn.dur, title: trainingsTitel(tn.type),
          ort: { status: i % 3 === 0 ? 'subgame' : 'folgt', name: i % 3 === 0 ? 'Trainingsgelände' : null },
          taken: Math.min(tn.slots, taken),
          req: reqFor(tn.type),
          img: (typeOf(tn.type) || {}).img || 'training.svg',
          color: rankOf(tn.type).color,
        }));
      });
    }
    return out
      .filter((tn) => tn.end > now.abs && (all || !types || types.includes(tn.type)))
      .sort((a, b) => a.start - b.start);
  }
  const findTraining = (id) => trainingsList({ all: true }).find((tn) => tn.id === id);
  const isLocked = (tn) => rankIdx(state.rank) < rankIdx(tn.req);
  function trainingState(tn) {
    const free = tn.slots - tn.taken;
    if (isLocked(tn)) return { cls: 'lock', text: t('ab {rank}', { rank: tn.req }), level: 'warn' };
    if (free <= 0) return { cls: 'bad', text: t('Voll'), level: 'bad' };
    if (free <= 2) return { cls: 'warn', text: t('{n} frei', { n: free }), level: 'warn' };
    return { cls: 'ok', text: t('{n} frei', { n: free }), level: 'ok' };
  }

  // Trainingsserver: öffnet 15 Minuten vor Beginn und schließt mit dem Ende des Trainings
  const SERVER_OPENS = 15;
  function serverStatus(tn) {
    const now = berlinNow().abs;
    const opens = tn.start - SERVER_OPENS;
    if (now >= opens && now < tn.end) return { cls: 'open', text: t('Server offen'), open: true };
    if (now < opens && opens - now <= 60) return { cls: 'soon', text: t('Öffnet in {n} Min.', { n: opens - now }), open: false };
    return { cls: 'closed', text: t('Geschlossen'), open: false };
  }
  const serverPill = (tn) => {
    const ss = serverStatus(tn);
    return `<span class="server-pill server-pill--${ss.cls}"><i></i>${ss.text}</span>`;
  };

  function nextStepHTML(heading) {
    const next = nextRank(state.rank);
    if (!next && mayTrain()) {
      return `<article class="promo-card">
        <img class="promo-card__img" src="assets/img/group.svg" alt="" loading="lazy">
        <div class="promo-card__body">
          <${heading}>${t('Du bildest jetzt selbst aus')}</${heading}>
          <p>${t('Als {rank} kannst du Trainings für eine Rolle anbieten – die Spieler werden auf Wunsch rechtzeitig benachrichtigt.', { rank: esc(state.rank) })}</p>
          <button class="btn btn--primary promo-card__btn" type="button" data-open="training-new">${icon('ph-plus')}${t('Training anbieten')}</button>
        </div>
      </article>`;
    }
    if (!next) {
      return `<article class="promo-card">
        <img class="promo-card__img" src="assets/img/group.svg" alt="" loading="lazy">
        <div class="promo-card__body">
          <${heading}>${t('Alle Ausbildungen geschafft')}</${heading}>
          <p>${t('Du hast den höchsten Rang erreicht. Als Supervisor kannst du jetzt selbst Trainings leiten.')}</p>
          <a class="btn btn--primary promo-card__btn" href="#/karriere/supervisor">${icon('ph-briefcase')}${t('Als Supervisor bewerben')}</a>
        </div>
      </article>`;
    }
    const type = typeOf(next.name);
    const tn = trainingsList({ all: true }).find((x) => x.type === next.name);
    let when = t('Noch kein {type}-Training geplant.', { type: next.name });
    if (tn) {
      const today = berlinNow().day;
      const vars = { type: next.name, time: tn.time, day: dayName(tn.day) };
      when = tn.day === today ? t('{type}-Training heute um {time} Uhr.', vars)
        : tn.day === today + 1 ? t('{type}-Training morgen um {time} Uhr.', vars)
          : t('{type}-Training am {day} um {time} Uhr.', vars);
    }
    return `<article class="promo-card">
      <img class="promo-card__img" src="assets/img/${type.img}" alt="" loading="lazy">
      <div class="promo-card__body">
        <${heading}>${t('Dein nächster Schritt: {rank}', { rank: esc(next.name) })}</${heading}>
        <p>${esc(when)} ${tn ? t('Der Server öffnet {n} Minuten vorher.', { n: SERVER_OPENS }) : t('Aktiviere die Glocke, dann sagen wir Bescheid.')}</p>
      </div>
      ${tn
        ? `<button class="btn btn--primary promo-card__btn" type="button" data-detail="${tn.id}">${t('Details')}</button>`
        : `<button class="btn btn--primary promo-card__btn" type="button" data-bell>${t('Erinnern')}</button>`}
    </article>`;
  }
  function renderNextSteps() {
    const home = $('[data-next-step="home"]');
    const full = $('[data-next-step="full"]');
    if (state.page === 'home' && home) home.innerHTML = nextStepHTML('h3');
    if (state.page === 'trainings' && full) full.innerHTML = nextStepHTML('h2');
  }

  const bellBtn = (tn, cls) => {
    const on = isReminded(tn);
    return `<button class="${cls}" type="button" data-remind="${tn.id}" aria-pressed="${on}" aria-label="${esc(on ? t('Benachrichtigung aus') : t('Benachrichtigen, wenn der Server öffnet'))}">${icon(on ? 'phf-bell-ringing' : 'ph-bell')}</button>`;
  };
  // Leitung des Trainings: Profilbild und daneben der Name
  const hostHtml = (tn, cls = '') => `<span class="host ${cls}">${tn.hostAvatar
    ? `<span class="avatar"><img src="${esc(tn.hostAvatar)}" alt="" referrerpolicy="no-referrer"></span>` : avatar(tn.host)}<span class="host__name"><b>${esc(tn.hostName || tn.host)}</b>${tn.hostName && tn.hostName !== tn.host ? `<small>@${esc(tn.host)}</small>` : ''}</span></span>`;
  // Ort des Trainings: Sub-Game der Leitung (live), zuletzt bekannter Ort oder „Ort folgt“
  function ortPill(tn) {
    const o = tn.ort || { status: 'folgt' };
    if (o.status === 'subgame') return `<span class="tg-ort tg-ort--live"><i></i>${esc(o.name || t('Sub-Game der Leitung'))}</span>`;
    if (o.status === 'zuletzt') return `<span class="tg-ort">${window.symbol('ort')}${esc(o.name || t('Sub-Game der Leitung'))}</span>`;
    return `<span class="tg-ort tg-ort--folgt">${window.symbol('ort')}${t('Ort folgt')}</span>`;
  }
  const ortText = (tn) => {
    const o = tn.ort || { status: 'folgt' };
    if (o.status === 'subgame') return t('{ort} – die Leitung ist gerade dort.', { ort: o.name || t('Sub-Game der Leitung') });
    if (o.status === 'zuletzt') return t('{ort} – zuletzt war die Leitung dort.', { ort: o.name || t('Sub-Game der Leitung') });
    return t('Steht fest, sobald die Leitung in ihrem Sub-Game ist. Du musst nichts tun.');
  };
  // Bild je Rang (wie bei den Neuigkeiten liegt es hinter der Karte)
  const tgBild = (tn) => `<span class="neuigkeit-bild" aria-hidden="true"><img src="assets/img/${esc(tn.img)}" alt="" loading="lazy" data-ohne-copyright></span>`;
  const tgWann = (tn) => `${tn.day === berlinNow().day ? t('Heute') : tn.day === berlinNow().day + 1 ? t('Morgen') : dayName(tn.day)} · ${t('{time} Uhr', { time: `${tn.time}–${hhmm(tn.end)}` })}`;
  const tgRang = (type) => `<span class="tg-rang" style="--rc:${rankOf(type).color}">[${esc(rankOf(type).prefix)}] ${esc(type)}</span>`;
  const tgPlaetze = (tn) => {
    const st = trainingState(tn);
    return `<span class="tg-plaetze tg-plaetze--${st.cls}">${window.symbol(st.cls === 'lock' ? 'schloss' : 'gruppe')}${st.cls === 'lock' ? esc(st.text) : tn.remote ? t('max. {n}', { n: tn.slots }) : `${tn.taken}/${tn.slots}`}</span>`;
  };
  // Link „Beitreten“: startet immer das HAUPTSPIEL mit der Trainings-ID. Dort wird geprüft und weiter teleportiert.
  const trainingJoinUrl = (tn) => (placeId
    ? `https://www.roblox.com/games/start?placeId=${placeId}&launchData=${encodeURIComponent(JSON.stringify({ training: tn.id }))}`
    : D.links.play);

  // Bildkarte (wie die Neuigkeiten-Karten): Rang, Zeit, Titel, Leitung, Ort, Plätze, Glocke
  function tcard(tn) {
    const ss = serverStatus(tn);
    return `<article class="tg-karte${ss.open ? ' ist-offen' : ''}" style="--rc:${tn.color}">
      <button class="neuigkeit neuigkeit-mit-bild tg-karte-flaeche" type="button" data-detail="${tn.id}" aria-label="${esc(t(tn.title))}, ${esc(tgWann(tn))}">
        ${tgBild(tn)}
        <span class="tg-karte-oben">${tgRang(tn.type)}${serverPill(tn)}</span>
        <span class="neuigkeit-datum">${esc(tgWann(tn))}</span>
        <span class="neuigkeit-titel">${esc(t(tn.title))}</span>
        <span class="tg-karte-leitung">${hostHtml(tn, 'host--sm')}</span>
        <span class="tg-karte-fuss">${ortPill(tn)}${tgPlaetze(tn)}</span>
        ${window.symbol('pfeil', 'kachel-pfeil')}
      </button>
      ${bellBtn(tn, 'tg-karte-glocke')}
    </article>`;
  }

  // Große Karte „Als Nächstes“: mit Countdown und Knopf „Beitreten“
  function tgNaechstesHtml(tn) {
    const ss = serverStatus(tn);
    const locked = isLocked(tn);
    const bis = tn.start - berlinNow().abs;
    const countdown = bis <= 0 ? t('läuft gerade') : bis < 60 ? t('beginnt in {n} Min.', { n: bis }) : bis < 1440 ? t('beginnt in {h} Std. {m} Min.', { h: Math.floor(bis / 60), m: bis % 60 }) : relTime(tn.start);
    const beitreten = ss.open && !locked
      ? `<a class="knopf knopf-rot" href="${esc(trainingJoinUrl(tn))}" target="_blank" rel="noopener">${window.symbol('abspielen')}<span>${t('Beitreten')}</span></a>`
      : `<button class="knopf knopf-rot" type="button" disabled>${window.symbol(locked ? 'schloss' : 'abspielen')}<span>${locked ? t('Gesperrt') : t('Beitreten ab {time} Uhr', { time: hhmm(tn.start - SERVER_OPENS) })}</span></button>`;
    return `<article class="tg-gross" style="--rc:${tn.color}">
      ${tgBild(tn)}
      <div class="tg-gross-inhalt">
        <span class="tg-karte-oben">${tgRang(tn.type)}${serverPill(tn)}</span>
        <span class="neuigkeit-datum">${esc(tgWann(tn))}</span>
        <h3>${esc(t(tn.title))}</h3>
        <p class="tg-gross-countdown">${window.symbol('uhr')}<b>${esc(countdown)}</b></p>
        <div class="tg-gross-fakten">${hostHtml(tn, 'host--sm')}${ortPill(tn)}${tgPlaetze(tn)}</div>
        <div class="tg-gross-knoepfe">
          ${beitreten}
          <button class="knopf knopf-umrandet" type="button" data-detail="${tn.id}"><span>${t('Details')}</span>${window.symbol('pfeil')}</button>
          ${bellBtn(tn, 'symbol-knopf tg-gross-glocke')}
        </div>
      </div>
    </article>`;
  }

  /* ---------------------------------------------------------------------
     THEORIE FÜR DEN NÄCHSTEN RANG (trainings.html, Bereich data-theorie)
     Gleicher Stand wie im Spiel: Wer in Roblox besteht, ist hier bestanden – und umgekehrt.
     Fragen, Bewertung (mit KI-Prüfung für Text-Antworten) und Sperre kommen vom Backend (backend/theory.js).
     Nicht bestanden = genau 4 Tage gesperrt, ab der Sekunde des Absendens.
     --------------------------------------------------------------------- */
  const theorie = { geladen: false, laedt: false, status: null, quiz: null, ergebnis: null, fehler: null, sendet: false };

  async function ladeTheorie(neu = false) {
    if (!apiReady() || !sessionToken() || theorie.laedt || (theorie.geladen && !neu)) return;
    theorie.laedt = true;
    try {
      theorie.status = await api('/api/theory');
      theorie.fehler = null;
    } catch (e) {
      theorie.fehler = e.status === 401 ? null : 'offline';
    }
    theorie.geladen = true;
    theorie.laedt = false;
    renderTheorie();
  }

  // 25.12.2026, 14:03:27 – sekundengenau (deutsche Zeit)
  const datumSek = (ms) => new Intl.DateTimeFormat(locale, {
    timeZone: 'Europe/Berlin', weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).format(ms);
  // 3 T 04:12:09 – Rest bis zum Ende der Sperre
  function restZeit(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    const d = Math.floor(s / 86400);
    const hms = [Math.floor((s % 86400) / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, '0')).join(':');
    return d ? `${t('{n} T', { n: d })} ${hms}` : hms;
  }

  // Eine Frage als Formularfeld – je nach Art: runde Knöpfe, Kästchen, Auswahlliste, Textfeld, Zahl
  function frageHtml(f, i) {
    const name = `f${i + 1}`;
    const kopf = `<legend class="theorie-frage-kopf"><span class="theorie-nr">${t('Frage {n}', { n: i + 1 })}</span><span class="theorie-punkte">${t('{n} Punkte', { n: f.punkte })}</span><b>${esc(f.text)}</b></legend>`;
    let feld = '';
    if (f.typ === 'auswahl' || f.typ === 'wahrfalsch') {
      feld = `<div class="theorie-optionen${f.typ === 'wahrfalsch' ? ' theorie-optionen-zwei' : ''}">${f.optionen.map((o, k) => `<label class="theorie-option"><input type="radio" name="${name}" value="${k + 1}"><span>${esc(o)}</span></label>`).join('')}</div>`;
    } else if (f.typ === 'mehrfach') {
      feld = `<p class="theorie-hinweis">${t('Mehrere Antworten können richtig sein.')}</p><div class="theorie-optionen">${f.optionen.map((o, k) => `<label class="theorie-option"><input type="checkbox" name="${name}" value="${k + 1}"><span>${esc(o)}</span></label>`).join('')}</div>`;
    } else if (f.typ === 'liste') {
      feld = `<select class="feld-eingabe" name="${name}"><option value="">${t('Bitte wählen …')}</option>${f.optionen.map((o, k) => `<option value="${k + 1}">${esc(o)}</option>`).join('')}</select>`;
    } else if (f.typ === 'zahl') {
      feld = `<span class="theorie-zahl"><input class="feld-eingabe" type="text" inputmode="decimal" name="${name}" autocomplete="off" maxlength="20" placeholder="${t('Zahl')}">${f.einheit ? `<span>${esc(f.einheit)}</span>` : ''}</span>`;
    } else {
      feld = `<input class="feld-eingabe" type="text" name="${name}" autocomplete="off" maxlength="200" placeholder="${t('Deine Antwort')}"><p class="theorie-hinweis">${t('Die KI-Prüfung erkennt kleine Tippfehler und passende Stichworte.')}</p>`;
    }
    return `<fieldset class="theorie-frage" data-frage="${i + 1}" data-typ="${f.typ}">${kopf}${feld}</fieldset>`;
  }

  // Was die KI bei Text- und Zahl-Antworten erkannt hat
  const KI_TEXT = {
    genau: 'KI-Prüfung: genau richtig',
    tippfehler: 'KI-Prüfung: kleiner Tippfehler erkannt – als richtig gewertet',
    stichworte: 'KI-Prüfung: passende Stichworte erkannt – als richtig gewertet',
    falsch: 'KI-Prüfung: passt nicht zur gesuchten Antwort',
    leer: 'KI-Prüfung: keine Antwort',
  };

  function theorieInhalt() {
    const kopf = (titel, text = '') => `<div class="abschnitt-kopf"><h2>${titel}</h2></div>${text ? `<p class="abschnitt-text">${text}</p>` : ''}`;
    if (!apiReady()) return '';
    if (!sessionToken()) {
      return `${kopf(t('Deine Theorie'))}<div class="hinweis-kasten"><h2>${window.symbol('schloss')} ${t('Mit Roblox anmelden')}</h2>
        <p>${t('Melde dich an, um die Theorie für deinen nächsten Rang zu machen. Dein Stand ist derselbe wie im Spiel.')}</p>
        <button class="knopf knopf-rot" type="button" data-open="profile">${t('Mit Roblox anmelden')}</button></div>`;
    }
    if (theorie.fehler) return `${kopf(t('Deine Theorie'))}<p class="leer-hinweis">${t('Die Theorie ist gerade nicht erreichbar. Versuch es gleich noch einmal.')}</p>`;
    const s = theorie.status;
    if (!s) return `${kopf(t('Deine Theorie'))}<div class="lade-kreisel"></div>`;
    if (s.fertig) return `${kopf(t('Deine Theorie'))}<div class="info-streifen">${t('Du hast alle Trainings bis Signaller geschafft.')}</div>`;
    const ziel = rankOf(s.zielName);
    const titel = t('Theorie für {rank}', { rank: s.zielName });
    const quelle = s.quelle === 'roblox' ? t('im Spiel') : s.quelle === 'web' ? t('hier auf der Webseite') : '';

    // Ergebnis gerade abgeschickt: Prozent, je Frage richtig/falsch und was die KI erkannt hat
    if (theorie.ergebnis) {
      const r = theorie.ergebnis;
      const zeilen = r.fragen.map((f) => `<li class="${f.richtig ? 'ist-richtig' : 'ist-falsch'}">${window.symbol(f.richtig ? 'haken' : 'schliessen')}<span>${t('Frage {n}', { n: f.nr })}${f.ki ? `<small>${t(KI_TEXT[f.ki] || '')}</small>` : ''}</span></li>`).join('');
      return `${kopf(titel)}<div class="formular-kasten theorie-ergebnis ${r.bestanden ? 'ist-bestanden' : 'ist-gesperrt'}">
        <p class="theorie-prozent"><b>${r.prozent} %</b> ${t('von {g} % nötig', { g: Math.round(r.grenze * 100) })}</p>
        <h3>${r.bestanden ? t('Bestanden! Weiter geht es mit dem praktischen Training.') : t('Leider nicht bestanden.')}</h3>
        ${r.bestanden ? '' : `<p>${t('Nächster Versuch ab {date}', { date: `<b>${datumSek(r.bis)}</b>` })} · ${t('noch')} <b data-sperre-bis="${r.bis}">${restZeit(r.bis - Date.now())}</b></p>`}
        <ul class="theorie-auswertung">${zeilen}</ul>
        <button class="knopf" type="button" data-theorie-fertig>${t('Weiter')}</button>
      </div>`;
    }

    // Fragebogen läuft
    if (theorie.quiz) {
      const q = theorie.quiz;
      return `${kopf(titel, t('{n} Fragen · mindestens {g} % zum Bestehen · bei „nicht bestanden“ genau 4 Tage Pause', { n: q.fragen.length, g: Math.round(q.grenze * 100) }))}
        <form class="formular-kasten theorie-formular" data-theorie-form novalidate>
          ${q.fragen.map(frageHtml).join('')}
          <p class="theorie-fehlt" data-theorie-fehlt hidden></p>
          <div class="theorie-knoepfe">
            <button class="knopf knopf-rot" type="submit"${theorie.sendet ? ' disabled' : ''}>${theorie.sendet ? t('Wird geprüft …') : t('Antworten abschicken')}</button>
            <button class="knopf knopf-umrandet" type="button" data-theorie-abbrechen>${t('Später weitermachen')}</button>
          </div>
        </form>`;
    }

    // Status: Anforderungen (aus dem Spiel), dann offen / bestanden / gesperrt
    const anf = s.anforderungen || {};
    const anfListe = anf.bekannt
      ? `<ul class="theorie-anforderungen">${anf.liste.map((a) => `<li class="${a.ok ? 'ist-richtig' : 'ist-falsch'}">${window.symbol(a.ok ? 'haken' : 'uhr')}<span>${esc(a.text)}${a.anzeige ? `<small>${esc(a.anzeige)}</small>` : ''}</span></li>`).join('')}</ul>`
      : `<p>${t('Öffne einmal das Trainings-Menü im Spiel – dann prüft das Spiel deine Anforderungen (Gruppe, XP, Spielzeit) und meldet sie hierher.')}</p>`;
    let stand;
    if (s.status === 'bestanden') {
      stand = `<div class="theorie-stand ist-bestanden">${window.symbol('haken')}<p><b>${t('Theorie bestanden')}${s.prozent != null ? ` (${s.prozent} %)` : ''}</b><small>${datumSek(s.am)}${quelle ? ` · ${quelle}` : ''}</small></p></div>
        <p>${t('Als Nächstes kommt das praktische Training. Im Spiel bekommst du deine Nummer in der Warteschlange und dein Training.')}</p>`;
    } else if (s.status === 'sperre') {
      stand = `<div class="theorie-stand ist-gesperrt">${window.symbol('uhr')}<p><b>${t('Nicht bestanden')}${s.prozent != null ? ` (${s.prozent} %)` : ''}${quelle ? ` · ${quelle}` : ''}</b>
        <small>${t('Nächster Versuch ab {date}', { date: datumSek(s.bis) })}</small></p><span class="theorie-countdown" data-sperre-bis="${s.bis}">${restZeit(s.bis - Date.now())}</span></div>`;
    } else if (!anf.ok) {
      stand = `<div class="theorie-stand">${window.symbol('schloss')}<p><b>${t('Erst die Anforderungen erfüllen')}</b><small>${t('Danach kannst du die Theorie hier oder im Spiel machen.')}</small></p></div>`;
    } else {
      stand = `<div class="theorie-stand ist-offen">${window.symbol('bearbeiten')}<p><b>${t('Theorie offen')}</b><small>${t('{n} Fragen · mindestens {g} % · hier oder im Spiel', { n: s.fragen, g: Math.round(s.grenze * 100) })}</small></p>
        <button class="knopf knopf-rot" type="button" data-theorie-start>${t('Theorie starten')}${window.symbol('pfeil')}</button></div>`;
    }
    // Danach: die kommenden Trainings für den nächsten Rang
    const naechste = trainingsList().filter((tn) => tn.type === s.zielName).slice(0, 3);
    return `${kopf(titel, t('Dein Weg zu {rank}: Anforderungen → Theorie → praktisches Training.', { rank: `<b style="color:${ziel.color}">[${ziel.prefix}] ${esc(s.zielName)}</b>` }))}
      <div class="theorie-kasten">
        <div class="formular-kasten theorie-status">
          <h3>${t('Dein Status')}</h3>
          ${stand}
          <h3>${t('Anforderungen')}</h3>
          ${anfListe}
        </div>
        <div class="theorie-trainings">
          <h3>${t('Deine nächsten Trainings')}</h3>
          ${naechste.length ? naechste.map(tcard).join('') : `<p class="leer-hinweis">${t('Gerade ist kein Training für {rank} geplant.', { rank: esc(s.zielName) })}</p>`}
        </div>
      </div>`;
  }

  function renderTheorie() {
    const platz = $('[data-theorie]');
    if (!platz) return;
    platz.innerHTML = theorieInhalt();
    platz.hidden = !platz.innerHTML;
    // Eingaben wiederherstellen (nach neu Zeichnen, z. B. Sprache gewechselt)
    if (theorie.quiz && theorie.antworten) fuelleTheorie(platz.querySelector('[data-theorie-form]'), theorie.antworten);
  }

  // Antworten aus dem Formular lesen: { "1": 2, "2": [1, 3], "3": "Bremsprobe" }
  function leseTheorie(form) {
    const antworten = {};
    let fehlt = 0;
    form.querySelectorAll('[data-frage]').forEach((fs) => {
      const nr = fs.dataset.frage;
      const typ = fs.dataset.typ;
      let wert = null;
      if (typ === 'mehrfach') {
        const l = [...fs.querySelectorAll('input:checked')].map((x) => Number(x.value));
        wert = l.length ? l : null;
      } else if (typ === 'auswahl' || typ === 'wahrfalsch') {
        const x = fs.querySelector('input:checked');
        wert = x ? Number(x.value) : null;
      } else if (typ === 'liste') {
        const v = fs.querySelector('select').value;
        wert = v ? Number(v) : null;
      } else {
        const v = fs.querySelector('input').value.trim();
        wert = v || null;
      }
      fs.classList.toggle('fehlt', wert === null);
      if (wert === null) fehlt += 1;
      else antworten[nr] = wert;
    });
    return { antworten, fehlt };
  }
  function fuelleTheorie(form, antworten) {
    if (!form) return;
    Object.entries(antworten).forEach(([nr, wert]) => {
      const fs = form.querySelector(`[data-frage="${nr}"]`);
      if (!fs) return;
      const typ = fs.dataset.typ;
      if (typ === 'mehrfach') fs.querySelectorAll('input').forEach((x) => { x.checked = wert.includes(Number(x.value)); });
      else if (typ === 'auswahl' || typ === 'wahrfalsch') fs.querySelectorAll('input').forEach((x) => { x.checked = Number(x.value) === wert; });
      else if (typ === 'liste') fs.querySelector('select').value = String(wert);
      else fs.querySelector('input').value = wert;
    });
  }

  const THEORIE_FEHLER = {
    requirements: 'Erfülle zuerst die Anforderungen im Spiel.',
    locked: 'Die Theorie ist noch gesperrt.',
    passed: 'Du hast die Theorie schon bestanden.',
    quiz_changed: 'Der Fragebogen hat sich geändert – bitte neu starten.',
  };
  async function starteTheorie() {
    try {
      theorie.quiz = await api('/api/theory/start', { method: 'POST', body: { lang: lang === 'de' ? 'de' : 'en' } });
      // Gleicher Versuch wie vorhin („Später weitermachen“): Antworten behalten, sonst leer anfangen
      if (theorie.antwortenFuer !== theorie.quiz.id) theorie.antworten = {};
      theorie.antwortenFuer = theorie.quiz.id;
    } catch (e) {
      toast(t(THEORIE_FEHLER[e.message] || 'Die Theorie ist gerade nicht erreichbar. Versuch es gleich noch einmal.'));
      ladeTheorie(true);
    }
    renderTheorie();
    const form = $('[data-theorie-form]');
    if (form) form.scrollIntoView({ block: 'start' });
  }
  async function sendeTheorie(form) {
    const { antworten, fehlt } = leseTheorie(form);
    theorie.antworten = antworten;
    const hinweis = form.querySelector('[data-theorie-fehlt]');
    if (fehlt) {
      hinweis.hidden = false;
      hinweis.textContent = t('Bitte beantworte alle Fragen ({n} noch offen).', { n: fehlt });
      const erste = form.querySelector('.fehlt');
      if (erste) erste.scrollIntoView({ block: 'center' });
      return;
    }
    theorie.sendet = true;
    renderTheorie();
    try {
      theorie.ergebnis = await api('/api/theory/submit', { method: 'POST', body: { id: theorie.quiz.id, antworten } });
      theorie.quiz = null;
      theorie.antworten = null;
    } catch (e) {
      toast(t(THEORIE_FEHLER[e.message] || 'Die Theorie ist gerade nicht erreichbar. Versuch es gleich noch einmal.'));
      if (e.message === 'quiz_changed') theorie.quiz = null;
    }
    theorie.sendet = false;
    renderTheorie();
    ladeTheorie(true);
    const platz = $('[data-theorie]');
    if (platz) platz.scrollIntoView({ block: 'start' });
  }

  // Klicks und Absenden im Theorie-Bereich
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-theorie-start]')) starteTheorie();
    else if (e.target.closest('[data-theorie-abbrechen]')) {
      const form = $('[data-theorie-form]');
      if (form) theorie.antworten = leseTheorie(form).antworten;
      theorie.quiz = null;
      renderTheorie();
      toast(t('Deine Antworten bleiben gespeichert, bis du die Seite schließt.'));
    } else if (e.target.closest('[data-theorie-fertig]')) {
      theorie.ergebnis = null;
      renderTheorie();
    }
  });
  document.addEventListener('submit', (e) => {
    const form = e.target.closest('form[data-theorie-form]');
    if (!form) return;
    e.preventDefault();
    if (!theorie.sendet) sendeTheorie(form);
  });
  // Sperre: Restzeit jede Sekunde neu – bei 0 wird die Theorie wieder geöffnet
  setInterval(() => {
    $$('[data-sperre-bis]').forEach((el) => {
      const rest = Number(el.dataset.sperreBis) - Date.now();
      el.textContent = restZeit(rest);
      if (rest <= 0 && !theorie.laedt) { theorie.ergebnis = null; ladeTheorie(true); }
    });
  }, 1000);

  // Filter der Trainings-Seite: Zeitraum (alle, heute, morgen, 7 Tage) und – fürs Team – Rang
  function tgPasst(tn, f, heute) {
    if (f === 'alle') return true;
    if (f === 'heute') return tn.day === heute;
    if (f === 'morgen') return tn.day === heute + 1;
    if (f === 'woche') return tn.day < heute + 7;
    return tn.type === f;
  }
  function renderTrainings() {
    const now = berlinNow();
    const list = trainingsList();
    const me = rankOf(state.rank);

    // A. Kopf: eigener Rang, Glocke, „Training anbieten“
    const rankName = $('[data-rank-name]');
    rankName.textContent = me.name;
    rankName.title = me.name;
    const dot = $('[data-rank-dot]');
    if (dot) { dot.style.setProperty('--rc', me.color); dot.textContent = me.prefix; }
    $$('[data-can-train]').forEach((b) => { b.hidden = !mayTrain(); });
    const bell = $('[data-bell]');
    bell.setAttribute('aria-pressed', String(state.bell));
    bell.classList.toggle('is-on', !!state.bell);
    const types = myTrainingTypes();

    // B. Als Nächstes
    $('[data-tg-naechstes]').innerHTML = list.length
      ? tgNaechstesHtml(list[0])
      : `<div class="tg-leer">${window.symbol(types && !types.length ? 'hakenKreis' : 'kalender')}<div><b>${types && !types.length ? t('Für deinen Rang gibt es keine weiteren Trainings.') : t('Gerade ist kein Training geplant.')}</b><span>${t('Mit „Erinnerungen“ sagen wir dir Bescheid, sobald es ein neues gibt.')}</span></div></div>`;

    // D. Filter + Bildkarten
    const filter = [['alle', t('Alle')], ['heute', t('Heute')], ['morgen', t('Morgen')], ['woche', t('7 Tage')]];
    if (!types) TRAINING_TYPES.forEach((x) => filter.push([x, x]));
    if (!filter.some(([k]) => k === state.tgFilter)) state.tgFilter = 'alle';
    $('[data-tg-filter]').innerHTML = filter.map(([k, label]) => {
      const n = list.filter((tn) => tgPasst(tn, k, now.day)).length;
      return `<button class="tg-chip" type="button" data-tg-filter-wahl="${esc(k)}" aria-pressed="${state.tgFilter === k}">${esc(label)}<small>${n}</small></button>`;
    }).join('');
    const gezeigt = list.filter((tn) => tgPasst(tn, state.tgFilter, now.day));
    $('[data-tg-liste-titel]').textContent = !types ? t('Kommende Trainings') : types.length ? t('Kommende {type}-Trainings', { type: types[0] }) : t('Keine weiteren Trainings');
    $('[data-tg-anzahl]').textContent = t('{n} Trainings', { n: gezeigt.length });
    $('[data-tg-raster]').innerHTML = gezeigt.length
      ? gezeigt.map(tcard).join('')
      : `<div class="tg-leer">${window.symbol('kalender')}<div><b>${t('In diesem Zeitraum ist kein Training geplant.')}</b><span>${t('Wähle oben einen anderen Zeitraum.')}</span></div></div>`;

    // F. Ausbildungsweg: Ausbildungsränge bis Signaller, danach das Team
    const cur = rankIdx(state.rank);
    const path = RANKS.filter((r) => !r.staff);
    $('[data-rank-ladder]').innerHTML = path.map((r) => {
      const i = rankIdx(r.name);
      return `<li class="${i === cur ? 'ist-jetzt' : i < cur ? 'ist-fertig' : ''}" style="--rc:${r.color}">
        <span class="tg-weg-punkt">${i < cur ? window.symbol('haken') : esc(r.prefix)}</span>
        <b>${esc(r.name)}</b><small>${esc(t(r.label))}</small>${i === cur ? `<em>${t('Du bist hier')}</em>` : ''}</li>`;
    }).join('') + `<li class="${cur >= rankIdx('Junior Supervisor') ? 'ist-fertig' : ''} ist-team"><span class="tg-weg-punkt">${window.symbol('gruppe')}</span><b>${t('Team')}</b><small>${t('ab Junior Supervisor über die Karriere')}</small></li>`;

    renderNextSteps();
  }

  // ---------- Neuigkeiten ----------
  // Kategorien (wie backend/content.js → NEWS_CATS): Name im Filter, Farbe des Schilds
  const NEWS_CATS = [
    ['update', 'Updates', 'Update', '#1E2A78'], ['event', 'Events', 'Event', '#EC0016'], ['community', 'Community', 'Community', '#2E8B57'],
    ['strecke', 'Neue Strecken', 'Strecke', '#0F7B8A'], ['fahrzeug', 'Neue Züge', 'Fahrzeug', '#7A3FC7'], ['training', 'Trainings', 'Training', '#D97706'],
    ['team', 'Team & Stellen', 'Team', '#2563EB'], ['wartung', 'Wartung', 'Wartung', '#64748B'], ['gewinnspiel', 'Gewinnspiele', 'Gewinnspiel', '#DB2777'],
    ['hinweis', 'Wichtig', 'Hinweis', '#B45309'],
  ];
  const newsCat = (id) => NEWS_CATS.find((c) => c[0] === id) || NEWS_CATS[0];
  const catTag = (n) => `<span class="cat-tag" style="--cc:${newsCat(n.cat)[3]}">${esc(t(n.tag || newsCat(n.cat)[2]))}</span>`;
  const newsDate = (n) => dtf({ day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(n.date.length > 10 ? n.date : `${n.date}T00:00:00Z`));
  function newsCard(n) {
    return `<button class="ncard" type="button" data-news-open="${esc(n.id)}">
      <div class="ncard__img"><img src="${esc(newsImage(n))}" alt="" loading="lazy" referrerpolicy="no-referrer">${n.video ? `<span class="ncard__play" aria-label="${esc(t('Mit Video'))}">${icon('phf-play')}</span>` : ''}</div>
      <div class="ncard__body">
        <h3>${esc(t(n.title))}</h3>
        <div class="ncard__foot">${catTag(n)}<span>${newsDate(n)}</span></div>
      </div>
    </button>`;
  }
  function renderNewsPage() {
    // Filter: Alle und jede Kategorie, in der es Neuigkeiten gibt (die gewählte bleibt sichtbar)
    const used = new Set(newsItems().map((n) => n.cat));
    const tabs = $('[data-news-tabs]');
    if (tabs) {
      tabs.innerHTML = [['all', 'Alle'], ...NEWS_CATS.filter((c) => used.has(c[0]) || c[0] === state.newsCat)]
        .map(([id, label]) => `<button class="auswahl-knopf${state.newsCat === id ? ' aktiv' : ''}" type="button" role="tab" aria-selected="${state.newsCat === id}" data-news-cat="${id}">${esc(t(label))}</button>`).join('');
    }
    $$('[data-can-pr]').forEach((b) => { b.hidden = !mayNews(); });
    const list = newsItems().filter((n) => state.newsCat === 'all' || n.cat === state.newsCat);
    // Alle Neuigkeiten als Karten im Raster (drei nebeneinander, wie bei der MVB)
    $('[data-news-feed]').innerHTML = list.length
      ? list.map(newsKarte).join('')
      : `<p class="leer-hinweis">${t('Hier gibt es noch keine Neuigkeiten.')}</p>`;
  }

  // ---------- Karriere ----------
  // Stelle offen? Mit Backend legt das Public Relations Department das fest (auch mit Zeitraum), sonst data.js
  const jobState = (job) => (apiReady() ? remote.jobs[job.id] || null : null);
  function jobOpen(job, at = Date.now()) {
    const s = jobState(job);
    if (!s) return job.open;
    if (s.limit && (s.received || 0) >= s.limit) return false;
    if (s.from && at < s.from) return false;
    if (s.to && at > s.to) return false;
    return s.open !== false || !!(s.closedAt && at < s.closedAt);
  }
  const fmtWhen = (ms) => new Intl.DateTimeFormat(locale, { timeZone: 'Europe/Berlin', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(ms);
  function jobStatus(job) {
    const s = jobState(job);
    if (s && s.limit && (s.received || 0) >= s.limit) return `<span class="pill pill--bad">${t('Voll')}</span>`;
    if (jobOpen(job)) return `<span class="pill pill--ok">${icon('ph-check')}${s && s.to ? t('Offen bis {date}', { date: fmtWhen(s.to) }) : t('Offen')}</span>`;
    if (s && s.from && Date.now() < s.from && s.open !== false) return `<span class="pill pill--warn">${icon('ph-clock')}${t('Öffnet am {date}', { date: fmtWhen(s.from) })}</span>`;
    return `<span class="pill pill--bad">${t('Geschlossen')}</span>`;
  }
  // Wer angefangen hat, als die Stelle offen war, darf noch absenden (12 Stunden lang)
  const applyStarts = () => store.get('tsg-apply-start', {});
  const startedRecently = (job) => { const ts = applyStarts()[job.id]; return !!ts && Date.now() - ts < 12 * 3600000 && jobOpen(job, ts); };
  function markApplyStart(job) {
    const all = applyStarts();
    if (!startedRecently(job)) { all[job.id] = Date.now(); store.set('tsg-apply-start', all); }
  }
  // Zeit (ms) ↔ Feld „Datum und Uhrzeit“ in deutscher Zeit
  const toLocalInput = (ms) => { if (!ms) return ''; const b = berlinOf(ms); return `${dateOf(b.day).toISOString().slice(0, 10)}T${hhmm(b.abs)}`; };
  const fromLocalInput = (v) => (v ? berlinToEpoch(v.slice(0, 10), v.slice(11, 16)) : null);
  // Auf der Seite einer Stelle: kurze Verwaltung mit „Bearbeiten“
  function jobAdmin(job) {
    if (mayPR() && !canBackend()) {
      return `<section class="cbox admin-strip"><span class="admin-strip__ic">${icon('ph-gear-six')}</span><div><b>${t('Verwaltung')}</b><small>${t('Geht, sobald der App-Server verbunden ist.')}</small></div>
        <button class="btn btn--soft btn--sm" type="button" data-open="backend-setup">${t('Einrichten')}</button></section>`;
    }
    if (!canPR()) return '';
    const st = jobStats(job);
    return `<section class="cbox admin-strip"><span class="admin-strip__ic">${icon('ph-gear-six')}</span>
      <div><b>${t('Verwaltung')}</b><small>${esc(jobLine(job))} · ${t('{n} Bewerbungen', { n: st.total })}</small></div>
      <button class="btn btn--primary btn--sm" type="button" data-job-edit="${esc(job.id)}">${icon('ph-pencil-simple')}${t('Bearbeiten')}</button></section>`;
  }
  // ---------- Stellen verwalten (ab Public Relations Department) ----------
  // Je Stelle: offen/geschlossen, Zeitraum (mit Vorlagen), Höchstzahl an Bewerbungen, „Dringend gesucht“,
  // Hinweis für Bewerber, Zahlen zu den Bewerbungen und ein Verlauf, wer was geändert hat.
  const untilText = (ms) => {
    const min = Math.round((ms - Date.now()) / 60000);
    if (min < 60) return t('noch {n} Min.', { n: Math.max(1, min) });
    if (min < 2880) return t('noch {n} Std.', { n: Math.round(min / 60) });
    return t('noch {n} Tage', { n: Math.round(min / 1440) });
  };
  const jobFull = (s) => !!(s && s.limit && (s.received || 0) >= s.limit);
  function jobStats(job) {
    const apps = (review.list || []).filter((a) => a.job === job.id);
    const scored = apps.filter((a) => a.total);
    return {
      total: apps.length, fresh: apps.filter((a) => a.status === 'new').length,
      passed: apps.filter((a) => a.status === 'passed').length, failed: apps.filter((a) => a.status === 'failed').length,
      avg: scored.length ? Math.round((scored.reduce((sum, a) => sum + a.score / a.total, 0) / scored.length) * 100) : null,
    };
  }
  function jobLine(job) {
    const s = jobState(job) || {};
    if (jobFull(s)) return t('Voll – {n} Bewerbungen erreicht', { n: s.limit });
    if (jobOpen(job)) return s.to ? t('Offen bis {date} · {left}', { date: fmtWhen(s.to), left: untilText(s.to) }) : t('Offen ohne Enddatum');
    if (s.from && Date.now() < s.from && s.open !== false) return t('Öffnet am {date} · {left}', { date: fmtWhen(s.from), left: untilText(s.from) });
    return s.closedAt ? t('Geschlossen seit {date}', { date: fmtWhen(s.closedAt) }) : t('Geschlossen');
  }
  function jobLineShort(job) {
    const s = jobState(job) || {};
    if (jobFull(s)) return t('Höchstzahl erreicht');
    if (jobOpen(job)) return s.to ? untilText(s.to) : t('ohne Enddatum');
    if (s.from && Date.now() < s.from && s.open !== false) return untilText(s.from);
    return s.closedAt ? t('seit {date}', { date: fmtWhen(s.closedAt) }) : '';
  }
  function manageCard(job) {
    const s = jobState(job) || {};
    const st = jobStats(job);
    const isOpen = s.open !== undefined ? s.open !== false : job.open;
    const stat = (n, label, cls = '') => `<div class="jm-stat ${cls}"><b>${n}</b><span>${label}</span></div>`;
    return `<article class="jm-card${jobOpen(job) ? ' is-open' : ''}">
      <header class="jm-card__head">
        <div class="jm-card__title"><h3>${esc(t(job.title))}</h3><span>${icon('ph-users-three')}${t('Team {name}', { name: t(job.team) })}</span></div>
        <label class="switch" title="${esc(t('Bewerbungen offen'))}"><input type="checkbox" role="switch" data-job-toggle="${esc(job.id)}"${isOpen ? ' checked' : ''} aria-label="${esc(t('Bewerbungen offen'))}"><span class="toggle__ui" aria-hidden="true"></span></label>
      </header>
      <p class="jm-card__line">${jobStatus(job)}<span>${esc(jobLineShort(job))}</span></p>
      ${s.urgent || s.note ? `<div class="jm-card__tags">${s.urgent ? `<span class="pill pill--bad">${icon('ph-lightning')}${t('Dringend gesucht')}</span>` : ''}${s.note ? `<span class="pill pill--info">${icon('ph-info')}${t('Hinweis aktiv')}</span>` : ''}</div>` : ''}
      <div class="jm-stats">${stat(st.total, t('gesamt'))}${stat(st.fresh, t('neu'), st.fresh ? 'is-new' : '')}${stat(st.passed, t('bestanden'), 'is-ok')}${stat(st.avg === null ? '–' : `${st.avg} %`, t('Ø Ergebnis'))}</div>
      ${s.limit ? `<div class="jm-limit"><div class="jm-limit__row"><span>${t('Plätze')}</span><b>${t('{a} von {b}', { a: s.received || 0, b: s.limit })}</b></div><i><span style="width:${Math.min(100, ((s.received || 0) / s.limit) * 100)}%"></span></i></div>` : ''}
      <div class="jm-card__actions">
        <button class="btn btn--primary btn--sm" type="button" data-job-edit="${esc(job.id)}">${icon('ph-pencil-simple')}${t('Bearbeiten')}</button>
        <button class="btn btn--soft btn--sm" type="button" data-job-apps="${esc(job.id)}">${icon('ph-file-text')}${t('Bewerbungen')}${st.fresh ? `<span class="count-badge">${st.fresh}</span>` : ''}</button>
        <a class="btn btn--soft btn--sm" href="#/karriere/${esc(job.id)}">${icon('ph-eye')}${t('Ansehen')}</a>
      </div>
      ${s.updatedBy ? `<p class="jm-card__by">${t('Zuletzt geändert von {name} · {date}', { name: esc(s.updatedBy), date: fmtWhen(s.updated) })}</p>` : ''}
    </article>`;
  }
  function careerManage() {
    const back = `<a class="back-link" href="#/karriere">${icon('ph-arrow-left')}${t('Karriere')}</a>`;
    if (!canPR()) return `${back}<div class="cbox">${mayPR() ? backendSetupHtml() : `<p class="lead">${t('Stellen verwalten kann das Public Relations Department und höher.')}</p>`}</div>`;
    const open = D.jobs.filter((x) => jobOpen(x)).length;
    const fresh = review.list ? review.list.filter((a) => a.status === 'new').length : 0;
    return `${back}
      <section class="cbox jm-intro">
        <h2>${t('Stellen <em>verwalten</em>')}</h2>
        <p class="lead">${t('Öffnen und schließen, Zeiträume und Plätze festlegen, dringende Stellen hervorheben – alles auf einen Blick.')}</p>
        <div class="jm-summary">
          <div><b>${open}</b><span>${t('offen')}</span></div>
          <div><b>${D.jobs.length - open}</b><span>${t('geschlossen')}</span></div>
          <a href="#/karriere/pruefen"><b>${fresh}</b><span>${t('neue Bewerbungen')}</span></a>
        </div>
      </section>
      <div class="jm-list">${D.jobs.map(manageCard).join('')}</div>`;
  }
  // Dialog „Stelle bearbeiten“
  function jobEditView(id) {
    const job = D.jobs.find((x) => x.id === id);
    if (!job || !canPR()) return `<p class="muted">${t('Diese Stelle gibt es nicht.')}</p>`;
    const s = jobState(job) || {};
    const isOpen = s.open !== undefined ? s.open !== false : job.open;
    const preset = s.from || s.to ? 'custom' : 'none';
    const chip = (val, label) => `<label class="pick"><input type="radio" name="preset" value="${val}"${preset === val ? ' checked' : ''}><span>${label}</span></label>`;
    return `<form class="cform job-edit" data-job-form="${esc(job.id)}" novalidate>
      <div class="job-edit__title"><b>${esc(t(job.title))}</b><span>${esc(jobLine(job))}</span></div>
      <label class="toggle"><span class="toggle__text"><b>${t('Bewerbungen offen')}</b><small>${t('Aus = sofort geschlossen. Wer gerade schreibt, darf trotzdem noch absenden.')}</small></span>
        <input type="checkbox" role="switch" name="open"${isOpen ? ' checked' : ''}><span class="toggle__ui" aria-hidden="true"></span></label>
      <fieldset class="f"><legend class="f__label">${t('Zeitraum')}</legend>
        <div class="pick-grid">${chip('none', t('Ohne Ende'))}${chip('7', t('7 Tage'))}${chip('14', t('14 Tage'))}${chip('30', t('30 Tage'))}${chip('custom', t('Eigene Zeit'))}</div>
        <div class="job-edit__custom">
          <div class="f"><label class="f__label" for="je-from">${t('Offen ab (optional)')}</label><input id="je-from" name="from" type="datetime-local" value="${toLocalInput(s.from)}"></div>
          <div class="f"><label class="f__label" for="je-to">${t('Offen bis')}</label><input id="je-to" name="to" type="datetime-local" value="${toLocalInput(s.to)}"></div>
        </div>
        <small class="f__hint">${t('Deutsche Zeit. Danach schließt die Stelle von selbst – wer vorher angefangen hat, kann noch absenden.')}</small>
      </fieldset>
      <div class="f"><label class="f__label" for="je-limit">${t('Höchstzahl an Bewerbungen')}</label>
        <input id="je-limit" name="limit" type="number" inputmode="numeric" min="0" max="500" value="${s.limit || 0}">
        <small class="f__hint">${t('0 = unbegrenzt. Ist sie erreicht, schließt die Stelle automatisch. Bisher eingegangen: {n}.', { n: s.received || 0 })}</small>
        ${s.received ? `<label class="check"><input type="checkbox" name="resetCount"><span>${t('Zähler auf 0 zurücksetzen')}</span></label>` : ''}
      </div>
      <label class="toggle"><span class="toggle__text"><b>${t('Dringend gesucht')}</b><small>${t('Die Stelle bekommt ein auffälliges Abzeichen und steht oben.')}</small></span>
        <input type="checkbox" role="switch" name="urgent"${s.urgent ? ' checked' : ''}><span class="toggle__ui" aria-hidden="true"></span></label>
      <div class="f"><label class="f__label" for="je-note">${t('Hinweis für Bewerber (optional)')}</label>
        <textarea id="je-note" name="note" maxlength="200" rows="2" placeholder="${esc(t('z. B. Wir suchen vor allem Builder für die Strecke nach Warschau.'))}">${esc(s.note || '')}</textarea></div>
      <button class="btn btn--primary btn--lg btn--block" type="submit">${icon('ph-check')}${t('Speichern')}</button>
      ${(s.log || []).length ? `<div class="job-edit__log"><h4>${t('Verlauf')}</h4><ul>${s.log.map((l) => `<li><b>${esc(l.text)}</b><small>${esc(l.by)} · ${fmtWhen(l.at)}</small></li>`).join('')}</ul></div>` : ''}
    </form>`;
  }
  function jobBody(job, patch = {}) {
    const s = jobState(job) || {};
    return { open: s.open !== undefined ? s.open !== false : job.open, from: s.from || null, to: s.to || null, limit: s.limit || 0, note: s.note || '', urgent: !!s.urgent, ...patch };
  }
  async function putJob(id, body, msg) {
    try {
      await api(`/api/jobs/${encodeURIComponent(id)}`, { method: 'PUT', body });
      await loadContent();
      if (state.page === 'karriere') renderCareer();
      if (msg) toast(msg);
      return true;
    } catch (e) {
      toast(errorText(e));
      if (state.page === 'karriere') renderCareer();
      return false;
    }
  }
  async function saveJobForm(form) {
    const id = form.dataset.jobForm;
    const f = new FormData(form);
    const preset = f.get('preset');
    let from = null;
    let to = null;
    if (preset === 'custom') {
      from = fromLocalInput(f.get('from'));
      to = fromLocalInput(f.get('to'));
      if (from && to && to <= from) { toast(t('„Offen bis“ muss nach „Offen ab“ liegen.')); return; }
    } else if (preset && preset !== 'none') to = Date.now() + +preset * 86400000;
    const body = {
      open: !!f.get('open'), from, to, limit: Math.max(0, Math.min(500, Math.round(+f.get('limit') || 0))),
      urgent: !!f.get('urgent'), note: String(f.get('note') || '').trim(), resetCount: !!f.get('resetCount'),
    };
    const btn = $('button[type="submit"]', form);
    btn.disabled = true;
    if (await putJob(id, body, t('Gespeichert'))) closeModal();
    else btn.disabled = false;
  }

  // Skript nachladen (Übersetzungen)
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = () => { s.remove(); reject(new Error(src)); };
      document.head.appendChild(s);
    });
  }
  // ---------- Karriereportal: Stellen wie eine Abfahrtstafel, Stellenseite, Bewerbung in drei kurzen Schritten ----------
  // Nur wenige Fragen: Über dich (Kontakt, Rang, Spielzeit), sechs Antworten, Überblick und Absenden.
  const SINCE = ['Weniger als 1 Monat', '1–3 Monate', '3–6 Monate', '6–12 Monate', 'Mehr als 1 Jahr'];
  const HOURS = [['Unter 2 Std.', 2], ['2–5 Std.', 4], ['5–10 Std.', 7], ['Über 10 Std.', 10]];
  // Je Stelle eine eigene Frage
  const JOB_QUESTION = {
    'game-developer': 'Was hast du schon in Roblox Studio oder mit Lua gebaut?',
    'map-builder': 'Welchen Bahnhof oder welche Strecke würdest du gern bauen – und warum?',
    moderator: 'Ein Spieler beleidigt andere im Chat. Wie gehst du vor?',
    supervisor: 'Wie läuft ein gutes Training bei dir ab?',
    'social-media': 'Welche Idee hast du für unseren nächsten Clip?',
  };
  const APPLY_STEPS = [
    { title: 'Über dich', text: 'Damit wir dich im Spiel, auf Discord und per E-Mail erreichen.' },
    { title: 'Deine Antworten', text: 'Sechs kurze Fragen – ehrlich und in eigenen Worten.' },
    { title: 'Absenden', text: 'Schau noch einmal drüber und schick deine Bewerbung ab.' },
  ];
  // Die Fragen aus Schritt 2 (ohne Bereich), in dieser Reihenfolge auch im Überblick und für das Team
  function applyQuestions(job) {
    return [
      { key: 'motivation', type: 'long', q: t('Warum möchtest du Teil des Teams werden?'), min: 40, placeholder: t('Erzähl uns, was dich antreibt') },
      { key: 'experience', type: 'long', q: t('Welche Erfahrung bringst du für diese Stelle mit?'), min: 30, placeholder: t('Beschreibe kurz deine Erfahrung') },
      { key: 'job', type: 'long', q: t(JOB_QUESTION[job.id] || 'Was würdest du als Erstes anpacken?'), min: 20, placeholder: t('Deine Antwort') },
      { key: 'hours', type: 'hours', q: t('Wie viel Zeit hast du pro Woche?') },
      { key: 'days', type: 'days', q: t('An welchen Tagen bist du meistens da?') },
      { key: 'link', type: 'link', q: t('Möchtest du uns etwas zeigen?'), optional: true },
    ];
  }
  const dataField = (name) => `data-field="${esc(name)}"`;

  function jobFacts(job) {
    const n = applyQuestions(job).length;
    return `<dl class="cr-facts">
        <div><dt>${t('Dauer')}</dt><dd>${t('ca. 5 Minuten')}</dd></div>
        <div><dt>${t('Fragen')}</dt><dd>${n}</dd></div>
        <div><dt>${t('Antwort')}</dt><dd>${t('innerhalb von 7 Tagen')}</dd></div>
      </dl>`;
  }
  function crStatus(job) {
    const s = jobState(job);
    if (jobFull(s)) return `<span class="cr-status cr-status--bad"><i></i>${t('Voll')}</span>`;
    if (jobOpen(job)) return `<span class="cr-status cr-status--ok"><i></i>${s && s.to ? t('Offen bis {date}', { date: fmtWhen(s.to) }) : t('Offen')}</span>`;
    if (s && s.from && Date.now() < s.from && s.open !== false) return `<span class="cr-status cr-status--soon"><i></i>${t('Öffnet am {date}', { date: fmtWhen(s.from) })}</span>`;
    return `<span class="cr-status"><i></i>${t('Geschlossen')}</span>`;
  }
  function jobRow(job) {
    const s = jobState(job) || {};
    const open = jobOpen(job);
    const applied = state.applications[job.id];
    // Eine Zeile der Pfeil-Liste: Titel, darunter Status und Team, rechts der Pfeil
    return `<li><a class="${open ? '' : 'is-closed'}" href="#/karriere/${job.id}">
        <span>${esc(t(job.title))}<small>${crStatus(job)}${s.urgent && open ? ` · ${t('Dringend gesucht')}` : ''}${applied ? ` · ${t('Beworben')}` : ''} · ${esc(t(job.text))}</small></span>
        ${window.symbol('pfeil')}
      </a></li>`;
  }
  // Ab Public Relations Department: Zugang zu Prüfen und Verwalten
  // Seitenkopf wie bei der MVB: Brotkrumen, Überschrift, Einleitung
  function crKopf(titel, text, krumen = []) {
    const weg = [`<a href="index.html">${t('Startseite')}</a>`, ...krumen.map(([href, name]) => `<a href="${href}">${esc(name)}</a>`), `<span>${esc(titel)}</span>`];
    return `<div class="seitenbreite seitenkopf">
        <nav class="brotkrumen" aria-label="${esc(t('Brotkrumen'))}">${weg.join('<span>›</span>')}</nav>
        <h1>${esc(titel)}</h1>
        ${text ? `<p class="einleitung">${text}</p>` : ''}
      </div>`;
  }
  // Symbol für jedes Team (Überschrift der Gruppe)
  const TEAM_SYMBOL = { 'Betrieb & Ausbildung': 'zug', Leitung: 'stern', Management: 'koffer', Moderation: 'schild', Entwicklung: 'terminal', Development: 'terminal', Community: 'gruppe', Support: 'sprechblase' };
  function careerStaff() {
    if (!mayPR()) return '';
    const open = D.jobs.filter((x) => jobOpen(x)).length;
    const fresh = review.list ? review.list.filter((a) => a.status === 'new').length : 0;
    // Kasten „Für das Team“ (ab PRD): Pfeil-Liste wie bei der MVB
    return `<aside class="hinweis-kasten abschnitt">
        <h2>${window.symbol('schluessel')} ${t('Für das Team')}</h2>
        <ul class="pfeil-liste">
          <li><a href="#/karriere/pruefen"><span>${t('Bewerbungen prüfen')}<small>${fresh ? t('{n} neu', { n: fresh }) : t('Alles geprüft')}</small></span>${window.symbol('pfeil')}</a></li>
          <li><a href="#/karriere/verwalten"><span>${t('Stellen verwalten')}<small>${t('{a} von {b} offen', { a: open, b: D.jobs.length })}</small></span>${window.symbol('pfeil')}</a></li>
        </ul>
      </aside>`;
  }
  function careerList() {
    const open = D.jobs.filter((x) => jobOpen(x)).length;
    const sortJobs = (list) => list.slice().sort((a, b) => (jobOpen(b) - jobOpen(a)) || (!!(jobState(b) || {}).urgent - !!(jobState(a) || {}).urgent));
    const teams = [...new Set(D.jobs.map((j) => j.team))];
    // Jede Gruppe als Überschrift mit Symbol und Pfeil-Liste darunter (wie karriere.html der MVB)
    const groups = teams.map((team) => {
      const jobs = sortJobs(D.jobs.filter((j) => j.team === team));
      return `<section class="abschnitt stoerungs-gruppe">
          <h2>${window.symbol(TEAM_SYMBOL[team] || 'koffer')}${esc(t(team))}</h2>
          <ul class="pfeil-liste">${jobs.map(jobRow).join('')}</ul>
        </section>`;
    }).join('');
    return `${crKopf(t('Karriere bei Train Sim Germany'), t('Train Sim Germany wird von einem Team aus der Community gebaut und betrieben. Such dir eine Stelle aus – du bewirbst dich direkt hier auf der Seite.'))}
      <div class="seitenbreite">
        <div class="abschnitt-kopf karriere-kopf">
          <p class="info-streifen">${open === 1 ? t('Gerade ist 1 Stelle offen.') : t('Gerade sind {n} Stellen offen.', { n: open })}</p>
          <a class="knopf knopf-rot" data-link="discord" href="${esc(D.links.discord)}" target="_blank" rel="noopener">${window.symbol('sprechblase')}${t('Fragen auf Discord')}</a>
        </div>
        ${careerStaff()}
        ${groups}
        <aside class="hinweis-kasten abschnitt">
          <h2>${window.symbol('info')} ${t('So läuft es ab')}</h2>
          <ul class="pfeil-liste">
            <li><span class="pfeil-liste-text">${t('Du suchst dir eine Stelle aus und liest Aufgaben und Anforderungen in Ruhe durch.')}</span></li>
            <li><span class="pfeil-liste-text">${t('Die Bewerbung hat drei Teile: ein paar Angaben zu dir, sechs kurze Fragen und ein letzter Blick, bevor du sie abschickst.')}</span></li>
            <li><span class="pfeil-liste-text">${t('Das Team liest jede Bewerbung und meldet sich innerhalb von 7 Tagen – per Benachrichtigung, E-Mail und auf Discord.')}</span></li>
          </ul>
        </aside>
      </div>`;
  }
  function careerDetail(job) {
    const app = state.applications[job.id];
    const st = jobState(job);
    let action;
    if (app) {
      action = `<div class="cr-note cr-note--ok">${icon('ph-check')}<span>${t('Du hast dich am {date} beworben.', { date: fmtDate(app.at) })}</span></div>
        <a class="site-btn site-btn--brand site-btn--block" href="#/karriere/${job.id}/bewerbung">${t('Deine Bewerbung ansehen')}${icon('ph-arrow-right')}</a>`;
    } else if (!jobOpen(job)) {
      const soon = st && st.from && Date.now() < st.from && st.open !== false;
      action = `<div class="cr-note cr-note--bad">${icon('ph-info')}<span>${jobFull(st) ? t('Alle Plätze sind vergeben – es sind genug Bewerbungen eingegangen.') : soon ? t('Bewerbungen sind ab {date} möglich.', { date: fmtWhen(st.from) }) : t('Diese Stelle ist gerade geschlossen. Schau bald wieder vorbei oder frag auf unserem Discord nach.')}</span></div>
        <a class="site-btn site-btn--ghost site-btn--block" href="${esc(D.links.discord)}" target="_blank" rel="noopener">${icon('si-discord')}${t('Zum Discord')}</a>`;
    } else {
      action = `<a class="knopf knopf-rot knopf-volle-breite" href="#/karriere/${job.id}/bewerben">${t('Jetzt bewerben')}${window.symbol('pfeil')}</a>
        ${st && st.to ? `<p class="cr-side__small">${t('Bewerbungen sind bis {date} möglich ({left}).', { date: fmtWhen(st.to), left: untilText(st.to) })}</p>` : ''}
        ${st && st.limit ? `<p class="cr-side__small">${t('Noch {n} Plätze frei.', { n: Math.max(0, st.limit - (st.received || 0)) })}</p>` : ''}`;
    }
    if (st && st.note) action = `<div class="cr-note">${icon('ph-info')}<span><b>${t('Hinweis vom Team')}:</b> ${esc(st.note)}</span></div>${action}`;
    const list = (items) => `<ul class="cr-list">${items.map((x) => `<li>${esc(t(x))}</li>`).join('')}</ul>`;
    const areas = job.areas
      ? `<section class="cr-sec"><h2>${t('Bereiche')}</h2><ul class="cr-areas">${job.areas.map((a) => `<li style="--rc:${rankOf(a).color}"><i></i>${esc(a)}</li>`).join('')}</ul></section>`
      : '';
    return `${crKopf(t(job.title), esc(t(job.text)), [['karriere.html', t('Karriere')]])}
      <div class="seitenbreite">
        <p class="datum-zeile">${crStatus(job)}${st && st.urgent && jobOpen(job) ? ` · ${t('Dringend gesucht')}` : ''} · ${t('Team {name}', { name: esc(t(job.team)) })}</p>
        <div class="stellen-aufbau">
          <div class="stellen-kasten uebernommener-text">
            <h2 class="stellen-abschnitt-titel">${t('Deine Aufgaben')}</h2>${list(job.tasks)}
            <h2 class="stellen-abschnitt-titel">${t('Das bringst du mit')}</h2>${list(job.needs)}
            ${areas}
          </div>
          <aside class="stellen-kasten">
            <h2>${t('Interesse?')}</h2>
            ${jobFacts(job)}
            <div class="cr-side__action">${action}</div>
            ${jobAdmin(job)}
          </aside>
        </div>
      </div>`;
  }

  // Bereiche bis zum eigenen Rang sind wählbar, die anderen sind ausgegraut mit Hinweis
  function areasHtml(job, rank, chosen) {
    const mine = rankIdx(rank);
    const any = job.areas.some((a) => mine >= rankIdx(a));
    return `<div class="cr-pick cr-pick--areas">${job.areas.map((a) => {
      const ok = mine >= rankIdx(a);
      return `<label class="cr-opt${ok ? '' : ' is-locked'}" style="--rc:${rankOf(a).color}"${ok ? '' : ` title="${esc(t('Du brauchst mindestens den Rang {rank}.', { rank: a }))}"`}>
          <input type="radio" name="area" value="${esc(a)}"${ok ? '' : ' disabled'}${ok && a === chosen ? ' checked' : ''}>
          <span><i></i>${esc(a)}${ok ? '' : `<small>${t('Ab Rang {rank}', { rank: esc(a) })}</small>`}</span>
        </label>`;
    }).join('')}</div>
      <span class="f__hint">${any
        ? t('Du kannst dich für jeden Bereich bis zu deinem Rang bewerben (gerade: <b>{rank}</b>).', { rank: esc(rank) })
        : t('Für den Supervisor brauchst du mindestens den Rang Qualified Driver.')}</span>`;
  }
  function questionHtml(q, n, total) {
    const head = `<span class="cr-q__no">${t('Frage {n} von {total}', { n, total })}${q.optional ? ` · ${t('freiwillig')}` : ''}</span><span class="cr-q__text">${esc(q.q)}</span>`;
    const name = `q:${q.key}`;
    const id = `cr-${q.key}`;
    if (q.type === 'long') {
      return `<div class="cr-q f" ${dataField(name)} data-q="long" data-min="${q.min}"><label class="cr-q__head" for="${id}">${head}</label>
          <textarea id="${id}" name="${esc(name)}" rows="4" placeholder="${esc(q.placeholder)}"></textarea>
          <span class="cr-q__count" data-count="${q.min}">0 / ${q.min}</span></div>`;
    }
    if (q.type === 'hours') {
      return `<fieldset class="cr-q f" ${dataField(name)} data-q="single"><legend class="cr-q__head">${head}</legend>
          <div class="cr-pick">${HOURS.map(([label], i) => `<label class="cr-opt"><input type="radio" name="${esc(name)}" value="${i}"><span>${esc(t(label))}</span></label>`).join('')}</div></fieldset>`;
    }
    if (q.type === 'days') {
      return `<fieldset class="cr-q f" ${dataField(name)} data-q="multi"><legend class="cr-q__head">${head}</legend>
          <div class="cr-pick cr-pick--days">${[0, 1, 2, 3, 4, 5, 6].map((d) => `<label class="cr-opt"><input type="checkbox" name="${esc(name)}" value="${d}"><span>${esc(dayShort(d))}</span></label>`).join('')}</div></fieldset>`;
    }
    return `<div class="cr-q f" ${dataField(name)} data-q="link"><label class="cr-q__head" for="${id}">${head}</label>
        <div class="write">${icon('ph-link')}<input id="${id}" name="${esc(name)}" type="url" inputmode="url" autocomplete="url" spellcheck="false" placeholder="https://…"></div>
        <span class="f__hint">${t('Zum Beispiel ein Video, ein Spiel, Screenshots oder dein Portfolio.')}</span></div>`;
  }
  function careerApply(job) {
    const rankOpts = RANKS.map((r) => `<option value="${esc(r.name)}"${r.name === state.rank ? ' selected' : ''}>${esc(r.name)} · ${esc(t(r.label))}</option>`).join('');
    const qs = applyQuestions(job);
    const field = (name, label, input) => `<div class="cr-field f" ${dataField(name)}><label class="f__label" for="ap-${name}">${label}</label>${input}</div>`;
    return `<div class="seitenbreite cr-apply" data-apply-top>
        <aside class="cr-apply__side">
          <nav class="brotkrumen" aria-label="${esc(t('Brotkrumen'))}"><a href="index.html">${t('Startseite')}</a><span>›</span><a href="karriere.html">${t('Karriere')}</a><span>›</span><a href="#/karriere/${job.id}">${esc(t(job.title))}</a></nav>
          <h1 class="cr-apply__title">${t('Bewerbung')}<small>${esc(t(job.title))}</small></h1>
          <ol class="cr-steps" data-steps>${APPLY_STEPS.map((s, i) => `<li${i === 0 ? ' class="is-active" aria-current="step"' : ''}><span class="cr-steps__no">${t('Teil {n}', { n: i + 1 })}</span><b>${t(s.title)}</b><small>${t(s.text)}</small></li>`).join('')}</ol>
        </aside>
        <form class="cr-form" data-apply="${job.id}" data-step="1" novalidate>
          <section class="cr-step" data-step-box="1">
            <h2 class="cr-step__title">${t(APPLY_STEPS[0].title)}</h2>
            <div class="cr-grid">
              ${field('roblox', t('Roblox-Benutzername'), `<input id="ap-roblox" name="roblox" autocomplete="username" value="${esc(state.profile ? state.profile.username : D.me.username)}" placeholder="${esc(t('Dein Roblox-Benutzername'))}"${state.profile && state.profile.oauth ? ' readonly' : ''}>`)}
              ${field('discord', t('Discord-Benutzername'), `<input id="ap-discord" name="discord" autocomplete="off" placeholder="${esc(t('z. B. lokfuehrer_max'))}">`)}
              ${field('email', t('E-Mail-Adresse'), `<input id="ap-email" name="email" type="email" inputmode="email" autocomplete="email" placeholder="${esc(t('name@beispiel.de'))}">`)}
              ${field('rank', t('Dein aktueller Rang'), `<div class="select"><select id="ap-rank" name="rank">${rankOpts}</select>${icon('ph-caret-down')}</div>`)}
            </div>
            <fieldset class="cr-q f" ${dataField('since')} data-q="single"><legend class="f__label">${t('Du spielst seit')}</legend>
              <div class="cr-pick cr-pick--seg">${SINCE.map((x) => `<label class="cr-opt"><input type="radio" name="since" value="${esc(x)}"><span>${esc(t(x))}</span></label>`).join('')}</div></fieldset>
          </section>
          <section class="cr-step" data-step-box="2" hidden>
            <h2 class="cr-step__title">${t(APPLY_STEPS[1].title)}</h2>
            <p class="cr-step__text">${t('Ehrlich und in eigenen Worten – es gibt keine falschen Antworten.')}</p>
            ${job.areas ? `<fieldset class="cr-q f" ${dataField('area')}><legend class="cr-q__head"><span class="cr-q__no">${t('Bereich')}</span><span class="cr-q__text">${t('In welchem Bereich möchtest du Trainings leiten?')}</span></legend><div data-areas>${areasHtml(job, state.rank, null)}</div></fieldset>` : ''}
            ${qs.map((q, i) => questionHtml(q, i + 1, qs.length)).join('')}
          </section>
          <section class="cr-step" data-step-box="3" hidden>
            <h2 class="cr-step__title">${t(APPLY_STEPS[2].title)}</h2>
            <p class="cr-step__text">${t(APPLY_STEPS[2].text)}</p>
            <div class="cr-review" data-apply-review></div>
            <div class="f" ${dataField('confirm')}><label class="confirm"><input type="checkbox" name="confirm"><span>${t('Ich habe alle Angaben ehrlich gemacht und kenne die Regeln von Train Sim Germany.')}</span></label></div>
            <p class="cr-side__small">${apiReady() && loginReady() ? t('Die Bewerbung geht mit deinem Roblox-Konto direkt an das Team.') : t('Demo: Die Bewerbung wird noch nicht verschickt, sondern nur auf diesem Gerät gespeichert.')}</p>
          </section>
          <div class="cr-form__nav">
            <button class="cr-back" type="button" data-step-prev hidden>${icon('ph-arrow-left')}${t('Zurück')}</button>
            <button class="site-btn cr-next" type="button" data-step-next>${t('Weiter')}${icon('ph-arrow-right')}</button>
            <button class="site-btn site-btn--brand" type="submit" hidden>${t('Bewerbung senden')}${icon('ph-paper-plane-tilt')}</button>
          </div>
        </form>
      </div>`;
  }
  function careerDone(job, app) {
    const stage = app.status === 'passed' || app.status === 'failed' ? 2 : 1;
    const result = app.status === 'passed' ? `<div class="cr-note cr-note--ok">${icon('ph-trophy')}<span><b>${t('Bestanden – herzlichen Glückwunsch!')}</b></span></div>`
      : app.status === 'failed' ? `<div class="cr-note cr-note--bad">${icon('ph-info')}<span><b>${t('Diesmal leider nicht bestanden. Du kannst dich später noch einmal bewerben.')}</b></span></div>` : '';
    const track = [t('Gesendet'), t('Wird geprüft'), t('Ergebnis')];
    const rows = [[t('Stelle'), t(job.title)], ...(app.area ? [[t('Bereich'), app.area]] : []), [t('Rang'), app.rank], ['Discord', app.discord],
      ...(app.email ? [[t('E-Mail'), app.email]] : []), [t('Gesendet'), fmtDate(app.at)]];
    return `<div class="site-wrap site-wrap--narrow cr-done">
        <nav class="cr-crumbs" aria-label="${esc(t('Brotkrumen'))}"><a href="#/karriere">${t('Karriere')}</a><span aria-hidden="true">/</span><a href="#/karriere/${job.id}">${esc(t(job.title))}</a></nav>
        <p class="cr-done__sent">${icon('ph-check-circle')}${t('Bewerbung gesendet')}</p>
        <h1 class="cr-done__title">${t('Danke, {name}.', { name: esc(app.roblox) })}</h1>
        <p class="site-head__lead">${t('Wir schauen uns deine Bewerbung an und melden uns innerhalb von 7 Tagen.')}</p>
        <ol class="cr-track" aria-label="${esc(t('Stand'))}">${track.map((x, i) => `<li class="${i < stage ? 'is-done' : i === stage ? 'is-now' : ''}"${i === stage ? ' aria-current="step"' : ''}><span>${x}</span></li>`).join('')}</ol>
        ${result}
        ${app.mailed && app.email ? `<p class="cr-side__small">${icon('ph-envelope-simple')} ${t('Eine Kopie mit allen Angaben ging an {email}.', { email: `<b>${esc(app.email)}</b>` })}</p>` : ''}
        <dl class="cr-dl">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
        <div class="cr-done__actions">
          <a class="site-btn site-btn--ghost" href="#/karriere/${job.id}">${icon('ph-arrow-left')}${t('Zurück zur Stelle')}</a>
          ${app.sent ? '' : `<button class="site-btn site-btn--ghost" type="button" data-apply-reset="${job.id}">${t('Bewerbung zurückziehen')}</button>`}
        </div>
        ${app.sent ? `<p class="cr-side__small">${t('Die Bewerbung ist beim Team angekommen. Zurückziehen kannst du sie über Discord.')}</p>` : ''}
      </div>`;
  }
  // Verwalten und Prüfen behalten ihren Aufbau, stehen aber im Rahmen der Webseite
  const staffWrap = (html) => `<div class="site-wrap site-wrap--narrow cr-staffpage">${html}</div>`;
  function renderCareer() {
    const el = $('[data-career]');
    if (state.jobId === 'verwalten') {
      el.innerHTML = staffWrap(careerManage());
      ensureReviewData();
      return;
    }
    if (state.jobId === 'pruefen') {
      el.innerHTML = staffWrap(mayPR() && !canBackend() ? `<a class="back-link" href="#/karriere">${icon('ph-arrow-left')}${t('Karriere')}</a><div class="cbox">${backendSetupHtml()}</div>`
        : canPR() ? (state.reviewId ? reviewDetail() : reviewList())
        : `<div class="cbox"><p class="lead">${t('Bewerbungen prüfen kann das Public Relations Department und höher, wenn es mit Roblox angemeldet ist.')}</p>
          <a class="btn-line btn-line--outline" href="#/karriere">${icon('ph-arrow-left')}${t('Zurück zu den Jobs')}</a></div>`);
      ensureReviewData();
      return;
    }
    const job = D.jobs.find((x) => x.id === state.jobId);
    const app = job && state.applications[job.id];
    // „Jetzt bewerben“ nach dem Schließen: zurück zur Stelle (wer schon angefangen hat, darf weiterschreiben)
    if (job && state.jobApply && !app && !jobOpen(job) && !startedRecently(job)) state.jobApply = false;
    if (canPR() && !review.list) ensureReviewData();
    if (!job) el.innerHTML = careerList();
    else if (state.jobView === 'mine' && app) el.innerHTML = careerDone(job, app);
    else if (!state.jobApply) el.innerHTML = careerDetail(job);
    else if (app) el.innerHTML = careerDone(job, app);
    else {
      markApplyStart(job);
      el.innerHTML = careerApply(job);
      entwurfEinsetzen(job.id);
    }
  }

  // ---------- Bewerbung als Entwurf (wie bei der MVB) ----------
  // Alles, was man ins Formular schreibt, wird nebenbei auf dem Gerät gespeichert.
  // Lädt man die Seite neu oder kommt später wieder, steht der Text noch da. Nach dem Absenden wird er gelöscht.
  const entwurfSchluessel = (jobId) => `tsg-bewerbung-entwurf-${jobId}`;
  function entwurfSpeichern(form) {
    const werte = {};
    Array.from(form.elements).forEach((feld) => {
      if (!feld.name || feld.type === 'file' || feld.type === 'submit') return;
      if (feld.type === 'checkbox' || feld.type === 'radio') {
        if (!werte[feld.name]) werte[feld.name] = [];
        if (feld.checked) werte[feld.name].push(feld.value);
      } else werte[feld.name] = feld.value;
    });
    store.set(entwurfSchluessel(form.dataset.apply), { werte, gespeichert: Date.now() });
  }
  function entwurfEinsetzen(jobId) {
    const form = $(`form[data-apply="${jobId}"]`);
    const entwurf = store.get(entwurfSchluessel(jobId), null);
    if (!form || !entwurf || !entwurf.werte) return;
    // Entwürfe älter als 30 Tage verwerfen
    if (Date.now() - entwurf.gespeichert > 30 * 86400000) { entwurfLoeschen(jobId); return; }
    Array.from(form.elements).forEach((feld) => {
      const wert = entwurf.werte[feld.name];
      if (wert === undefined || feld.type === 'file') return;
      if (feld.type === 'checkbox' || feld.type === 'radio') feld.checked = Array.isArray(wert) && wert.includes(feld.value);
      else if (!feld.value) feld.value = wert;
    });
  }
  function entwurfLoeschen(jobId) {
    try { localStorage.removeItem(entwurfSchluessel(jobId)); } catch (e) { /* kein Speicher */ }
  }
  // Bei jeder Eingabe im Bewerbungsformular den Entwurf speichern
  ['input', 'change'].forEach((art) => document.addEventListener(art, (e) => {
    const form = e.target.closest && e.target.closest('form[data-apply]');
    if (form) entwurfSpeichern(form);
  }));

  // Prüft die Felder eines Schritts (oder alle); liefert { feld: Meldung }
  function applyErrors(form, step = 0) {
    const job = D.jobs.find((x) => x.id === form.dataset.apply);
    const f = form.elements;
    const val = (name) => (f[name] ? String(f[name].value || '').trim() : '');
    const errors = {};
    if (!step || step === 1) {
      if (!/^[A-Za-z0-9_]{3,20}$/.test(val('roblox'))) errors.roblox = t('Bitte gib einen gültigen Roblox-Namen ein (3–20 Zeichen: Buchstaben, Zahlen, _).');
      if (!/^([a-z0-9_.]{2,32}|.{2,32}#\d{4})$/i.test(val('discord'))) errors.discord = t('Bitte gib deinen Discord-Namen ein, z. B. lokfuehrer_max.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val('email'))) errors.email = t('Bitte gib eine gültige E-Mail-Adresse ein, z. B. name@beispiel.de.');
      if (!form.querySelector('input[name="since"]:checked')) errors.since = t('Bitte wähle aus, seit wann du spielst.');
    }
    if (!step || step === 2) {
      if (job.areas && !form.querySelector('input[name="area"]:checked')) {
        errors.area = job.areas.some((a) => rankIdx(val('rank')) >= rankIdx(a)) ? t('Bitte wähle einen Bereich.') : t('Für den Supervisor brauchst du mindestens den Rang Qualified Driver.');
      }
      applyQuestions(job).forEach((q) => {
        const name = `q:${q.key}`;
        if (q.type === 'long' && val(name).length < q.min) errors[name] = t('Bitte schreib etwas mehr, mindestens {n} Zeichen.', { n: q.min });
        else if (q.type === 'hours' && !form.querySelector(`input[name="${name}"]:checked`)) errors[name] = t('Bitte wähle eine Antwort.');
        else if (q.type === 'days' && !form.querySelector(`input[name="${name}"]:checked`)) errors[name] = t('Bitte wähle mindestens eine Antwort.');
        else if (q.type === 'link' && val(name)) {
          try { const u = new URL(val(name)); if (!/^https?:$/.test(u.protocol)) throw new Error(); } catch (e) { errors[name] = t('Bitte gib einen gültigen Link ein (beginnt mit https://).'); }
        }
      });
    }
    if ((!step || step === 3) && !f.confirm.checked) errors.confirm = t('Bitte bestätige deine Angaben.');
    return errors;
  }
  function showFieldError(field, msg, id) {
    field.classList.add('has-error');
    field.insertAdjacentHTML('beforeend', `<span class="f__error" id="${id}">${icon('ph-info')}${esc(msg)}</span>`);
    const input = $('input, select, textarea', field);
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', id);
  }
  function clearFieldError(field) {
    field.classList.remove('has-error');
    const er = $('.f__error', field);
    if (er) er.remove();
    $$('[aria-invalid]', field).forEach((x) => { x.removeAttribute('aria-invalid'); x.removeAttribute('aria-describedby'); });
  }
  // Fehler anzeigen und zum ersten springen; true = alles in Ordnung
  function applyCheck(form, step) {
    const errors = applyErrors(form, step);
    $$('.f.has-error', form).forEach(clearFieldError);
    Object.entries(errors).forEach(([name, msg], i) => { const field = $(`[data-field="${CSS.escape(name)}"]`, form); if (field) showFieldError(field, msg, `err-${i}`); });
    const first = Object.keys(errors)[0];
    if (!first) return true;
    const field = $(`[data-field="${CSS.escape(first)}"]`, form);
    if (field) {
      field.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'center' });
      $('input:not([disabled]), select, textarea', field)?.focus({ preventScroll: true });
    }
    return false;
  }
  // Antworten lesen: [{ key, q, a }] für den Überblick und das Team
  function readAnswers(form, job) {
    const f = form.elements;
    return applyQuestions(job).map((q) => {
      const name = `q:${q.key}`;
      let a;
      if (q.type === 'hours') { const x = form.querySelector(`input[name="${name}"]:checked`); a = x ? t(HOURS[+x.value][0]) : ''; }
      else if (q.type === 'days') a = $$(`input[name="${name}"]:checked`, form).map((x) => dayShort(+x.value)).join(', ');
      else a = String(f[name].value || '').trim();
      return { key: q.key, q: q.q, a };
    });
  }
  function applyGo(form, step) {
    const job = D.jobs.find((x) => x.id === form.dataset.apply);
    form.dataset.step = step;
    $$('[data-step-box]', form).forEach((box) => { box.hidden = +box.dataset.stepBox !== step; });
    $$('[data-steps] li').forEach((li, i) => {
      li.classList.toggle('is-active', i + 1 === step);
      li.classList.toggle('is-done', i + 1 < step);
      if (i + 1 === step) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
    $('[data-step-prev]', form).hidden = step === 1;
    $('[data-step-next]', form).hidden = step === 3;
    $('button[type="submit"]', form).hidden = step !== 3;
    if (step === 3) {
      const d = new FormData(form);
      const rows = [[t('Roblox'), d.get('roblox')], ['Discord', d.get('discord')], [t('E-Mail'), d.get('email')], [t('Rang'), d.get('rank')], [t('Du spielst seit'), t(d.get('since') || '')],
        ...(d.get('area') ? [[t('Bereich'), d.get('area')]] : [])];
      $('[data-apply-review]', form).innerHTML = `<dl class="cr-dl">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v || '–')}</dd></div>`).join('')}</dl>
        <ol class="cr-answers">${readAnswers(form, job).map((x) => `<li><b>${esc(x.q)}</b><p>${esc(x.a || '–')}</p></li>`).join('')}</ol>
        <button class="cr-back" type="button" data-step-to="2">${icon('ph-pencil-simple')}${t('Antworten bearbeiten')}</button>`;
    }
    const top = $('[data-apply-top]');
    if (top) window.scrollTo({ top: Math.max(0, top.getBoundingClientRect().top + window.scrollY - ($('#kopfbereich') ? $('#kopfbereich').getBoundingClientRect().bottom : 0) - 24), behavior: reducedMotion() ? 'auto' : 'smooth' });
  }
  async function submitApplication(form) {
    const id = form.dataset.apply;
    for (const step of [1, 2, 3]) {
      if (!Object.keys(applyErrors(form, step)).length) continue;
      if (+form.dataset.step !== step) applyGo(form, step);
      applyCheck(form, step);
      return;
    }
    // Mit Backend: nur angemeldet (das Team sieht dann dein echtes Roblox-Konto)
    const viaBackend = apiReady() && loginReady();
    if (viaBackend && !sessionToken()) {
      toast(t('Bitte melde dich zuerst mit Roblox an.'));
      openModal('profile');
      return;
    }
    const data = new FormData(form);
    const job = D.jobs.find((x) => x.id === id);
    const area = data.get('area');
    const list = readAnswers(form, job);
    const by = (key) => (list.find((x) => x.key === key) || {}).a || '';
    const hoursPick = form.querySelector('input[name="q:hours"]:checked');
    const days = $$('input[name="q:days"]:checked', form).map((x) => dayShort(+x.value));
    const report = list.filter((x) => x.a || x.key !== 'link').map((x) => ({ q: x.q, a: x.a || '–', ok: null }));
    const app = {
      roblox: data.get('roblox').trim(), discord: data.get('discord').trim(), email: data.get('email').trim(),
      since: data.get('since'), rank: data.get('rank'), area: area || null,
      answers: Object.fromEntries(list.map((x) => [x.key, x.a])), score: 0, total: 0, count: list.length,
      experience: by('experience'), activity: hoursPick ? HOURS[+hoursPick.value][1] : 0, days, at: Date.now(),
    };
    if (viaBackend) {
      const btn = $('button[type="submit"]', form);
      const label = btn.innerHTML;
      btn.disabled = true;
      btn.textContent = t('Wird gesendet …');
      try {
        await api('/api/applications', {
          method: 'POST',
          body: {
            job: id, jobTitle: job.title, area: app.area, discord: app.discord, email: app.email, since: app.since, rank: app.rank,
            experience: app.experience, activity: app.activity, days: app.days, score: 0, total: 0, lang, answers: report,
            count: list.length, startedAt: applyStarts()[id] || Date.now(),
          },
        }).then((own) => Object.assign(app, { id: own.id, status: own.status, mailed: own.mailed }));
        app.sent = true;
        review.at = 0;
      } catch (e) {
        btn.disabled = false;
        btn.innerHTML = label;
        toast(e.status === 429 ? t('Du hast dich gerade erst beworben. Bitte versuch es morgen noch einmal.')
          : e.status === 401 ? t('Bitte melde dich zuerst mit Roblox an.')
            : e.status === 503 ? t('Bewerbungen sind gerade nicht möglich. Bitte versuch es später noch einmal.')
              : t('Die Bewerbung konnte nicht gesendet werden. Bitte versuch es noch einmal.'));
        return;
      }
    }
    state.applications[id] = app;
    store.set('tsg-applications', state.applications);
    entwurfLoeschen(id);
    toast(t('Bewerbung gesendet'));
    renderCareer();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Eigene Statistik aus dem Spiel (backend/game.js → pstats). Was noch nicht passiert ist, steht auf 0.
  const mine = { data: null, at: 0, busy: false };
  async function loadMyStats(force = false) {
    if (!apiReady() || !sessionToken() || mine.busy || (!force && Date.now() - mine.at < 60000)) return;
    mine.busy = true;
    try { mine.data = await api('/api/me/stats'); } catch (e) { /* bleibt bei 0 */ }
    mine.busy = false;
    mine.at = Date.now();
    if (modalView && modalView.name === 'stats') refreshModal();
  }
  // Bestandene Trainings = Ränge mit Training bis zum eigenen Rang
  const trainingsPassed = () => RANKS.slice(0, rankIdx(state.rank) + 1).filter((r) => typeOf(r.name)).length;
  function myStats() {
    loadMyStats();
    const s = { minutes: 0, trips: 0, km: 0, punctual: 0, routes: {}, vehicles: {}, days: {}, first: null, last: null, ...(mine.data || {}) };
    const now = berlinNow();
    const monday = now.day - ((dateOf(now.day).getUTCDay() + 6) % 7);
    const week = Array.from({ length: 7 }, (_, i) => {
      const day = monday + i;
      return { label: wdShort(day), today: day === now.day, min: s.days[dateOf(day).toISOString().slice(0, 10)] || 0 };
    });
    const groups = [
      { key: 'fern', title: t('Fernverkehr'), cat: 'ice', cats: ['ice', 'ec', 'ic'] },
      { key: 'regio', title: t('Regio'), cat: 're', cats: ['ire', 're', 'rb'] },
      { key: 'sbahn', title: t('S-Bahn'), cat: 's', cats: ['s'] },
    ].map((g) => {
      const rows = D.trains.filter((x) => g.cats.includes(x.cat)).map((x) => ({ label: x.name, value: s.vehicles[x.id] || 0 })).sort((a, b) => b.value - a.value);
      return { ...g, rows, total: rows.reduce((n, r) => n + r.value, 0) };
    });
    const routes = D.routes.map((r) => ({ route: r, value: s.routes[r.no] || 0 })).sort((a, b) => b.value - a.value);
    const fav = routes[0] && routes[0].value ? routes[0].route : null;
    return {
      week, groups, routes, trips: s.trips,
      tiles: [
        { ic: 'ph-train', label: t('Kilometer'), value: countHtml(s.km, 'km', 'my-km') },
        { ic: 'ph-path', label: t('Fahrten'), value: countHtml(s.trips, 'fmt', 'my-trips') },
        { ic: 'ph-clock', label: t('Pünktlichkeit'), value: countHtml(s.trips ? (s.punctual / s.trips) * 100 : 0, 'pct', 'my-punct') },
        { ic: 'ph-timer', label: t('Spielzeit'), value: t('{n} Std.', { n: nf1.format(Math.round(s.minutes / 6) / 10) }) },
        { ic: 'ph-calendar-blank', label: t('Trainings'), value: t('{n} bestanden', { n: fmt(trainingsPassed()) }) },
        { ic: 'ph-user-plus', label: t('Dabei seit'), value: s.first ? dtf({ month: 'short', year: 'numeric' }).format(new Date(s.first)) : '–' },
        { ic: 'ph-game-controller', label: t('Zuletzt gespielt'), value: s.last ? agoText(s.last) : '–' },
        { ic: 'ph-heart', label: t('Lieblingsstrecke'), value: fav ? `${routeNo(fav)}${esc(t(fav.title))}` : '–', wide: true },
      ],
    };
  }

  // ---------- Einstellungen ----------
  const themeMode = () => document.documentElement.getAttribute('data-theme') || 'system';
  function setTheme(mode, { quiet = false } = {}) {
    try {
      if (mode === 'system') localStorage.removeItem('tsg-theme'); else localStorage.setItem('tsg-theme', mode);
    } catch (e) { /* Speicher nicht verfügbar */ }
    if (mode === 'system') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', mode);
    farbschemaSetzen();
    if (state.page === 'einstellungen') renderSettings();
    if (quiet) return;
    settingsChanged();
    toast(mode === 'system' ? t('Darstellung folgt jetzt deinem Gerät') : t('Darstellung: {mode}', { mode: mode === 'dark' ? t('Dunkel') : t('Hell') }));
  }
  // Farben umschalten: variables.css liest <html data-farbschema="hell"> bzw. "dunkel"
  function farbschemaSetzen() {
    const modus = themeMode();
    const dunkel = modus === 'system' ? matchMedia('(prefers-color-scheme: dark)').matches : modus === 'dark';
    document.documentElement.setAttribute('data-farbschema', dunkel ? 'dunkel' : 'hell');
    if (window.tsgFarbschemaZeigen) window.tsgFarbschemaZeigen();
  }
  // Ändert sich die Einstellung des Geräts, wechseln die Farben mit (nur bei „wie Gerät“)
  if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => farbschemaSetzen());
  // Sprache wählen: 'auto' (Gerätesprache) oder ein Sprachcode
  async function setLanguage(setting, { start = false } = {}) {
    const code = setting === 'auto' ? deviceLang() : setting;
    if (code !== 'de' && !(window.TSG_I18N && window.TSG_I18N[code])) {
      try { await loadScript(`assets/js/i18n/${code}.js`); } catch (e) { /* offline: Sprache bleibt */ }
    }
    const ok = code === 'de' || (window.TSG_I18N && window.TSG_I18N[code]);
    if (!ok && !start) { toast(t('Diese Sprache ist gerade nicht erreichbar.')); return; }
    if (!start) { store.set('tsg-lang', setting); settingsChanged(); }
    lang = ok ? code : 'de';
    dict = lang === 'de' ? {} : window.TSG_I18N[lang];
    setLocale();
    document.documentElement.lang = lang;
    translateStatic();
    const tz = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', timeZoneName: 'short' }).formatToParts(new Date()).find((x) => x.type === 'timeZoneName');
    $$('[data-tz]').forEach((el) => { el.textContent = t(tz ? tz.value : 'MEZ'); });
    if (start) return;
    renderMe();
    RENDER[state.page]();
    bind();
    document.title = TITLES[state.page] || 'Train Sim Germany';
    refreshModal();
  }
  // Fester Text aus index.html: beim ersten Aufruf merken, danach immer vom deutschen Original übersetzen
  let staticText = null;
  const STATIC_ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
  function translateStatic() {
    if (!staticText) {
      staticText = { nodes: [], attrs: [] };
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => (/[A-Za-zÄÖÜäöüß]/.test(n.nodeValue) && !n.parentElement.closest('script, style, [data-bind], [data-clock], [data-clock-full], [data-tz], [data-no-t]')
          ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
      });
      while (walker.nextNode()) staticText.nodes.push({ node: walker.currentNode, text: walker.currentNode.nodeValue });
      STATIC_ATTRS.forEach((a) => $$(`[${a}]`).forEach((el) => { if (!el.closest('[data-no-t]')) staticText.attrs.push({ el, a, text: el.getAttribute(a) }); }));
    }
    staticText.nodes.forEach(({ node, text }) => {
      const m = text.match(/^(\s*)([\s\S]*?)(\s*)$/);
      node.nodeValue = m[1] + t(m[2]) + m[3];
    });
    staticText.attrs.forEach(({ el, a, text }) => el.setAttribute(a, t(text)));
  }
  const langName = (code) => { try { return new Intl.DisplayNames([locale], { type: 'language' }).of(code); } catch (e) { return ''; } };
  // Sprache als Dropdown: Knopf mit Flagge, darunter die Liste (Pfeiltasten, Esc, Klick daneben schließt)
  const langFlag = (code) => (code === 'auto'
    ? `<span class="flag flag--auto">${icon('ph-device-mobile')}</span>`
    : `<img class="flag" src="assets/img/flags/${langOf(code).flag}.svg" alt="" width="32" height="24">`);
  function renderLangPicker() {
    const box = $('[data-lang-picker]');
    if (!box) return;
    const setting = langSetting();
    const name = (code) => (code === 'auto' ? t('Automatisch') : langOf(code).name);
    const sub = (code) => (code === 'auto' ? t('Wie dein Gerät – gerade: {name}', { name: langOf(deviceLang()).name }) : code === lang ? '' : langName(code));
    const text = (code) => `<span class="dropdown__text"><b>${esc(name(code))}</b>${sub(code) ? `<small>${esc(sub(code))}</small>` : ''}</span>`;
    box.innerHTML = `<button class="dropdown__btn" type="button" aria-haspopup="listbox" aria-expanded="false" aria-controls="lang-list" aria-label="${esc(t('Sprache'))}: ${esc(name(setting))}" data-lang-toggle>
        ${langFlag(setting)}${text(setting)}${icon('ph-caret-down', 'dropdown__chev')}
      </button>
      <div class="dropdown__list" id="lang-list" role="listbox" aria-label="${esc(t('Sprache'))}" hidden>
        ${['auto', ...LANGS.map((l) => l.code)].map((code) => `<button type="button" role="option" tabindex="-1" aria-selected="${setting === code}" data-lang-set="${code}">
          ${langFlag(code)}${text(code)}${setting === code ? icon('ph-check', 'dropdown__check') : ''}</button>`).join('')}
      </div>`;
  }
  function langMenu(open, { focus = true } = {}) {
    const box = $('[data-lang-picker]');
    if (!box) return;
    const btn = $('[data-lang-toggle]', box);
    const list = $('.dropdown__list', box);
    if (!btn || !list) return;
    if (open === list.hidden) {
      list.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
      box.classList.toggle('is-open', open);
    }
    // Liste ganz sichtbar machen (nicht unter der Leiste unten)
    if (open) list.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    if (!focus) return;
    if (open) ($('[aria-selected="true"]', list) || $('[role="option"]', list)).focus({ preventScroll: true });
    else btn.focus();
  }

  // ---------- Privatsphäre ----------
  // Beides ist standardmäßig aus. Später werden die Werte mit dem Roblox-Konto auf dem Server gespeichert.
  const privacy = () => ({ profile: false, stats: false, ...store.get('tsg-privacy', {}) });
  const statsPublic = () => { const pv = privacy(); return pv.profile && pv.stats; };
  function renderPrivacy() {
    const box = $('[data-privacy]');
    if (!box) return;
    const pv = privacy();
    const row = (key, title, text, on, off, note) => `<label class="toggle${off ? ' is-disabled' : ''}">
        <span class="toggle__text"><b>${title}</b><small>${text}</small>${note ? `<small class="toggle__note">${icon('ph-info')}${note}</small>` : ''}</span>
        <input type="checkbox" role="switch" data-privacy-set="${key}"${on ? ' checked' : ''}${off ? ' disabled' : ''}>
        <span class="toggle__ui" aria-hidden="true"></span>
      </label>`;
    box.innerHTML = row('profile', t('Profil öffentlich'), t('Andere Spieler sehen deinen Roblox-Namen, dein Profilbild und deinen Rang.'), pv.profile)
      + row('stats', t('Zeige meine Statistik öffentlich an'), t('Andere sehen deine Fahrten, Kilometer, Pünktlichkeit und Spielzeit.'), pv.profile && pv.stats, !pv.profile,
        pv.profile ? '' : t('Geht nur, wenn dein Profil öffentlich ist.'));
  }
  async function setPrivacy(key, on) {
    const before = privacy();
    const pv = { ...before, [key]: on };
    store.set('tsg-privacy', pv);
    renderPrivacy();
    // Angemeldet: im Backend speichern, damit andere es sehen bzw. nicht mehr sehen
    if (sessionToken()) {
      try {
        store.set('tsg-privacy', (await api('/api/me/privacy', { method: 'PUT', body: pv })).privacy);
      } catch (e) {
        store.set('tsg-privacy', before);
        renderPrivacy();
        toast(t('Das hat nicht geklappt. Bitte versuch es noch einmal.'));
        return;
      }
    }
    refreshModal();
    if (key === 'profile') toast(on ? t('Dein Profil ist jetzt öffentlich') : t('Dein Profil ist jetzt privat'));
    else toast(on ? t('Deine Statistik ist jetzt öffentlich') : t('Deine Statistik sieht jetzt nur du'));
  }
  // Hinweis im Profil- und Statistik-Dialog
  const visibilityNote = (on, onText, offText) => `<p class="vis-note">${icon(on ? 'ph-eye' : 'ph-lock')}<span>${on ? onText : offText}</span><a href="#/einstellungen">${t('Ändern')}</a></p>`;
  function renderSettings() {
    // Eine Seite: Themes (Hell, Dunkel, Automatisch) und Präferenzen (was öffentlich ist)
    renderPrivacy();
    $$('[data-theme-set]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.themeSet === themeMode())));
    if (!$('[data-settings-account]')) return;
    const p = state.profile;
    const r = rankOf(state.rank);
    $('[data-settings-account]').innerHTML = `${ringHTML(p, r, 'avatar-ring--lg')}
      <div class="set-account__who"><b>${p ? esc(p.displayName || p.username) : t('Nicht verbunden')}</b><small>${p ? `@${esc(p.username)}` : t('Verbinde dein Roblox-Konto für Name und Profilbild.')}</small></div>
      <button class="btn ${p ? 'btn--soft' : 'btn--primary'}" type="button" data-open="profile">${p ? t('Profil') : loginReady() ? t('Anmelden') : t('Verbinden')}</button>`;
  }

  // ---------- Profil (Kopfzeile, Tab-Leiste, Menü) ----------
  function avatarInner(p) {
    if (p && p.avatar) return `<img src="${esc(p.avatar)}" alt="" referrerpolicy="no-referrer">`;
    if (p) return `<b>${esc(initials(p.username))}</b>`;
    return icon('phf-user');
  }
  const ringHTML = (p, rank, cls) => `<span class="avatar-ring ${cls}" style="--rc:${rank.color}"><span class="avatar-img">${avatarInner(p)}</span></span>`;
  const rankPill = (rank, extra = '') => `<span class="rank-pill" style="--rc:${rank.color}">[${esc(rank.prefix)}]${extra}</span>`;
  function renderMe() {
    const r = rankOf(state.rank);
    const p = state.profile;
    $$('[data-me-rank]').forEach((el) => {
      el.textContent = `[${r.prefix}]`;
      el.style.setProperty('--rc', r.color);
      el.title = r.name;
    });
    $$('[data-me-ring]').forEach((el) => el.style.setProperty('--rc', r.color));
    $$('[data-me-avatar]').forEach((el) => { el.innerHTML = avatarInner(p); });
    $$('.me').forEach((b) => b.setAttribute('aria-label', p ? t('Profil von {name}', { name: p.displayName || p.username }) : t('Profil öffnen und mit Roblox verbinden')));
    renderNavAccount();
  }
  // Öffentliches Roblox-Profil laden (Name, Anzeigename, Profilbild)
  async function fetchRoblox(name) {
    const api = D.roblox;
    const res = await fetch(`${api.usersApi}/v1/usernames/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usernames: [name], excludeBannedUsers: true }),
    });
    if (!res.ok) throw new Error('Roblox nicht erreichbar');
    const user = ((await res.json()).data || [])[0];
    if (!user) return null;
    let avatarUrl = null;
    try {
      const thumb = await fetch(`${api.thumbnailsApi}/v1/users/avatar-headshot?userIds=${user.id}&size=150x150&format=Png&isCircular=false`);
      const img = ((await thumb.json()).data || [])[0];
      if (img && img.state === 'Completed') avatarUrl = img.imageUrl;
    } catch (e) { /* ohne Profilbild weiter */ }
    return { userId: user.id, username: user.name, displayName: user.displayName, avatar: avatarUrl };
  }
  async function connectRoblox(form) {
    const input = form.elements.username;
    const field = input.closest('.f');
    const btn = $('button[type="submit"]', form);
    const name = input.value.trim();
    clearFieldError(field);
    if (!/^[A-Za-z0-9_]{3,20}$/.test(name)) {
      showFieldError(field, t('Bitte gib einen gültigen Roblox-Namen ein (3–20 Zeichen: Buchstaben, Zahlen, _).'), 'err-rbx');
      input.focus();
      return;
    }
    const label = btn.innerHTML;
    btn.disabled = true;
    btn.textContent = t('Wird verbunden …');
    let profile = null;
    let offline = false;
    try { profile = await fetchRoblox(name); } catch (e) { offline = true; }
    if (!offline && !profile) {
      btn.disabled = false;
      btn.innerHTML = label;
      showFieldError(field, t('Diesen Roblox-Namen gibt es nicht.'), 'err-rbx');
      input.focus();
      return;
    }
    state.profile = profile || { userId: null, username: name, displayName: name, avatar: null };
    store.set('tsg-profile', state.profile);
    renderMe();
    closeModal();
    toast(offline ? t('Verbunden als {name} – Profilbild gerade nicht erreichbar', { name }) : t('Verbunden als {name}', { name: state.profile.displayName }));
  }

  // ---------- Roblox-Login (OAuth 2.0 mit PKCE) ----------
  // Einrichtung: nur die Client-ID in assets/js/config.js eintragen. Die Anmeldung läuft direkt mit Roblox
  // (PKCE, kein Client-Secret nötig). Ohne Client-ID bleibt die Demo mit dem Roblox-Namen.
  // Der Rang kommt aus der Rolle in der Roblox-Gruppe; wer nicht in der Gruppe ist, ist [G] Guest.
  const CFG = window.TSG_CONFIG || {};
  const RBX = CFG.roblox || {};
  const OAUTH = 'https://apis.roblox.com/oauth';
  const clientId = () => String(RBX.clientId || '').trim();
  const loginReady = () => !!clientId();
  // Ohne Angabe: Adresse der Seite ohne index.html, z. B. https://name.github.io/Train-Sim-Germany/
  const redirectUri = () => RBX.redirectUri || seitenBasis();
  const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const fromB64url = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
  const randomKey = (n = 32) => b64url(crypto.getRandomValues(new Uint8Array(n)));
  async function robloxLogin() {
    if (!window.crypto || !crypto.subtle) { toast(t('Die Anmeldung geht nur über eine sichere Verbindung (https).')); return; }
    const verifier = randomKey(48);
    const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
    // back = Seite, auf die es nach der Anmeldung zurückgeht (Datei und Teil hinter #)
    const login = { verifier, state: randomKey(), nonce: randomKey(), back: (location.pathname.split('/').pop() || 'index.html') + location.hash };
    try { sessionStorage.setItem('tsg-oauth', JSON.stringify(login)); } catch (e) { toast(t('Anmeldung fehlgeschlagen. Bitte versuch es noch einmal.')); return; }
    const q = new URLSearchParams({
      client_id: clientId(), redirect_uri: redirectUri(), scope: 'openid profile',
      response_type: 'code', state: login.state, nonce: login.nonce, code_challenge: challenge, code_challenge_method: 'S256',
    });
    location.assign(`${OAUTH}/v1/authorize?${q}`);
  }
  async function headshot(userId) {
    try {
      const res = await fetch(`${D.roblox.thumbnailsApi}/v1/users/avatar-headshot?userIds=${encodeURIComponent(userId)}&size=150x150&format=Png&isCircular=false`);
      const img = ((await res.json()).data || [])[0];
      return img && img.state === 'Completed' ? img.imageUrl : null;
    } catch (e) { return null; }
  }
  // Rückkehr von Roblox (?code=…&state=…): liefert den Hinweis für den Toast oder null
  let loginZurueck = '';
  async function oauthCallback() {
    const q = new URLSearchParams(location.search);
    if (!q.has('code') && !q.has('error')) return null;
    let login = null;
    try { login = JSON.parse(sessionStorage.getItem('tsg-oauth')); sessionStorage.removeItem('tsg-oauth'); } catch (e) { /* kein Speicher */ }
    // Code und state aus der Adresse entfernen. Die Seite vor der Anmeldung merken (dorthin geht es danach zurück).
    history.replaceState(null, '', location.pathname);
    loginZurueck = (login && login.back) || '';
    const failed = t('Anmeldung fehlgeschlagen. Bitte versuch es noch einmal.');
    if (q.has('error')) return q.get('error') === 'access_denied' ? t('Anmeldung abgebrochen') : failed;
    if (!login || q.get('state') !== login.state || !loginReady()) return failed;
    try {
      const form = (data) => ({ method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(data) });
      const res = await fetch(`${OAUTH}/v1/token`, form({ grant_type: 'authorization_code', code: q.get('code'), code_verifier: login.verifier, client_id: clientId() }));
      if (!res.ok) throw new Error('token');
      const tok = await res.json();
      const claims = tok.id_token ? JSON.parse(new TextDecoder().decode(fromB64url(tok.id_token.split('.')[1]))) : {};
      if (claims.nonce && claims.nonce !== login.nonce) throw new Error('nonce');
      const me = await fetch(`${OAUTH}/v1/userinfo`, { headers: { Authorization: `Bearer ${tok.access_token}` } });
      if (!me.ok) throw new Error('userinfo');
      const info = await me.json();
      if (!info.sub) throw new Error('profile');
      // Den Refresh-Token braucht die App nicht: gleich wieder ungültig machen
      if (tok.refresh_token) fetch(`${OAUTH}/v1/token/revoke`, form({ token: tok.refresh_token, client_id: clientId() })).catch(() => {});
      state.profile = {
        userId: String(info.sub), username: info.preferred_username || info.name, displayName: info.nickname || info.name || info.preferred_username,
        avatar: info.picture || (await headshot(info.sub)), oauth: true,
      };
      store.set('tsg-profile', state.profile);
      await syncGroupRank({ force: true });
      // Mit Backend: dort anmelden (für Bewerbungen, Privatsphäre und Push-Benachrichtigungen)
      if (apiReady() && tok.id_token) {
        try {
          const r = await api('/auth/session', { method: 'POST', body: { id_token: tok.id_token } });
          store.set('tsg-session', r.session);
          applyMe(r);
        } catch (e) { /* Backend nicht erreichbar: Login gilt trotzdem in der App */ }
      }
      return 'ok';
    } catch (e) {
      return failed;
    }
  }

  // ---------- Rang aus der Roblox-Gruppe ----------
  // Rolle → Rang über das Kürzel („[QD] Qualified Driver“, „[J-SV] Junior Supervisor“) oder den Namen.
  // Nicht in der Gruppe = Guest [G]. Unbekannte Rolle in der Gruppe = Learning Driver.
  function rankFromRole(role) {
    // Testkonten (Bots, z. B. „[AT] Alpha Test Accounts“) zählen nicht als Rang
    if (!role || /alpha\s*test|^\s*\[\s*at\s*\]/i.test(String(role.name || ''))) return 'Guest';
    const name = String(role.name || '').toLowerCase();
    const prefix = ((name.match(/^\s*\[\s*([^\]]+?)\s*\]/) || name.match(/^\s*([a-z-]{1,5})\s*[|:]/) || [])[1] || '').replace(/\s+/g, '');
    const byPrefix = prefix && RANKS.find((r) => r.prefix.toLowerCase() === prefix);
    const byName = RANKS.slice().sort((x, y) => y.name.length - x.name.length).find((r) => name.includes(r.name.toLowerCase()));
    return (byPrefix || byName || rankOf('Learning Driver')).name;
  }
  // Rolle öffentlich bei Roblox abfragen (über den Proxy aus data.js, Roblox selbst erlaubt das nicht aus dem Browser)
  async function syncGroupRank({ force = false } = {}) {
    const p = state.profile;
    if (!p || !p.oauth || !RBX.groupId) return;
    // Angemeldet mit Backend: der Rang kommt vom Backend (/api/me). Der Proxy ist dafür zu unzuverlässig –
    // eine leere oder gedrosselte Antwort darf niemanden zum Gast machen.
    if (apiReady() && sessionToken()) { await loadMe(); return; }
    const last = store.get('tsg-group', null);
    if (!force && last && last.userId === p.userId && Date.now() - last.at < 10 * 60000) return;
    try {
      const res = await fetch(`${D.roblox.groupsApi}/v2/users/${encodeURIComponent(p.userId)}/groups/roles`);
      if (!res.ok) throw new Error('groups');
      const json = await res.json();
      if (!json || !Array.isArray(json.data)) throw new Error('groups'); // keine echte Antwort: alten Rang behalten
      const hit = json.data.find((x) => String(x.group && x.group.id) === String(RBX.groupId));
      const role = hit ? { name: hit.role.name, rank: hit.role.rank } : null;
      store.set('tsg-group', { userId: p.userId, role, rank: rankFromRole(role), at: Date.now() });
      applyGroupRank();
    } catch (e) { /* offline: der letzte Rang bleibt */ }
  }
  function applyGroupRank() {
    const g = store.get('tsg-group', null);
    const p = state.profile;
    state.rankFromGroup = !!(g && p && p.oauth && g.userId === p.userId && rankIdx(g.rank) >= 0);
    state.groupRole = state.rankFromGroup ? g.role : null;
    if (state.rankFromGroup && state.rank !== g.rank) {
      state.rank = g.rank;
      store.set('tsg-rank', g.rank);
      state.trainingDay = null;
    }
  }

  // ---------- Backend (optional): Bewerbungen, Privatsphäre, Push-Benachrichtigungen ----------
  // Die App kennt nur die Adresse (config.js → api). Ohne Backend läuft alles auf dem Gerät.
  const API = String(CFG.api || '').trim().replace(/\/+$/, '');
  const apiReady = () => !!API;
  const sessionToken = () => store.get('tsg-session', null);
  async function api(path, { method = 'GET', body, raw, type } = {}) {
    const headers = {};
    const token = sessionToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (raw) headers['Content-Type'] = type;
    const res = await fetch(API + path, { method, headers, body: raw || (body === undefined ? undefined : JSON.stringify(body)) });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && token) {
      // Sitzung ungültig: nicht still weitermachen, sondern einmal deutlich sagen, was zu tun ist
      store.set('tsg-session', null);
      if (!api.hinweis) { api.hinweis = true; toast(t('Deine Anmeldung ist abgelaufen. Bitte melde dich neu mit Roblox an.')); }
    }
    if (!res.ok) throw Object.assign(new Error(data.error || 'api'), { status: res.status });
    return data;
  }
  async function loadMe() {
    if (!apiReady() || !sessionToken()) return;
    try {
      applyMe(await api('/api/me'));
      safeRender();
      // Benachrichtigungen an, aber dieses Gerät noch nicht mit dem Konto verbunden (z. B. nach dem Login)
      const ns = notifyState();
      if (ns.on && state.profile && ns.linked !== state.profile.userId) linkPush();
    } catch (e) { /* offline */ }
  }
  function applyMe(me) {
    if (me.privacy) store.set('tsg-privacy', me.privacy);
    // Rang aus der Gruppe, vom Backend geprüft
    if (me.rank && state.profile && state.profile.oauth) {
      store.set('tsg-group', { userId: state.profile.userId, role: me.groupRole || null, rank: me.rank, at: Date.now() });
      applyGroupRank();
    }
    // Eigene Bewerbungen (auch von anderen Geräten)
    (me.applications || []).forEach((a) => {
      const old = state.applications[a.job];
      if (!old || old.at <= a.at) state.applications[a.job] = { ...(old || {}), ...a, sent: true };
    });
    store.set('tsg-applications', state.applications);
    // Einstellungen: neuerer Stand gewinnt
    if (me.settings && (me.settings.updatedAt || 0) > settingsAt()) applySettings(me.settings);
    else if (!me.settings || settingsAt() > (me.settings.updatedAt || 0)) pushSettings();
  }
  function signedOut(msg) {
    store.set('tsg-session', null);
    store.set('tsg-group', null);
    if (state.profile && state.profile.oauth) { state.profile = null; store.set('tsg-profile', null); }
    state.rankFromGroup = false;
    state.groupRole = null;
    renderMe();
    RENDER[state.page]();
    refreshModal();
    if (msg) toast(msg);
  }

  // Neu zeichnen, ohne offene Formulare (Bewerbung, Training, Neuigkeit) zu stören
  function safeRender() {
    renderMe();
    if (!(state.page === 'karriere' && state.jobApply)) RENDER[state.page]();
    if (modalView && !['training-new', 'news-new', 'news-edit'].includes(modalView.name)) refreshModal();
    bind();
  }
  const errorText = (e) => (e.status === 403 ? t('Dafür fehlt dir der Rang.')
    : e.status === 401 ? t('Bitte melde dich erneut mit Roblox an.')
      : e.status === 413 ? t('Die Datei ist zu groß.')
        : e.status === 409 ? t('Diese Stelle ist inzwischen geschlossen.')
          : /ueberschneidung/.test(e.message || '') ? t('Zu dieser Zeit leitest du schon ein anderes Training.')
            : /too_many/.test(e.message || '') ? t('Du hast schon 10 kommende Trainings. Lösche erst ein altes.')
              : t('Das hat nicht geklappt. Bitte versuch es noch einmal.'));

  // ---------- Rechte (aus der Rolle in der Roblox-Gruppe, das Backend prüft sie noch einmal) ----------
  const isMine = (id) => !!(state.profile && state.profile.oauth && String(state.profile.userId) === String(id));
  const canBackend = () => apiReady() && !!sessionToken() && state.rankFromGroup;
  const canTrain = () => canBackend() && rankIdx(state.rank) >= rankIdx('Supervisor');
  const canPR = () => canBackend() && rankIdx(state.rank) >= rankIdx('Public Relations Department');
  // Mit Roblox angemeldet, aber das Backend kennt die Sitzung nicht mehr (abgelaufen oder auf einem anderen Gerät abgemeldet)
  const needsReLogin = () => apiReady() && !!(state.profile && state.profile.oauth) && !sessionToken();
  // Darf es laut Rang? Dann sind die Knöpfe sichtbar – auch wenn das Backend noch fehlt (dann kommt die Anleitung)
  // oder die Sitzung weg ist (dann kommt „Bitte neu anmelden“ mit Anmelde-Knopf statt gar nichts).
  const isTeam = (min) => (state.rankFromGroup || needsReLogin()) && rankIdx(state.rank) >= rankIdx(min);
  const mayTrain = () => isTeam('Supervisor');
  const mayPR = () => isTeam('Public Relations Department');
  // Neuigkeiten schreiben: das Public Relations Department (seine Aufgabe) und alle Ränge ÜBER Project Engineer
  // (Operation Manager, Community Director, Chief Engineer). Das Backend prüft das noch einmal (backend/bot.js).
  const newsRang = () => state.rank === 'Public Relations Department' || rankIdx(state.rank) >= rankIdx('Operation Manager');
  const canNews = () => canBackend() && newsRang();
  const mayNews = () => (state.rankFromGroup || needsReLogin()) && newsRang();
  const BACKEND_GUIDE = 'https://github.com/Loris6/Train-Sim-Germany/blob/main/backend/README.md';
  function backendSetupHtml() {
    const r = rankOf(state.rank);
    const reLogin = apiReady() && !sessionToken();
    return `<div class="setup">
      <span class="setup__ic">${icon('ph-hard-drives')}</span>
      <h3>${reLogin ? t('Bitte neu anmelden') : t('Der App-Server fehlt noch')}</h3>
      <p>${reLogin ? t('Deine Anmeldung beim Server ist abgelaufen. Melde dich einmal neu mit Roblox an, dann kannst du wieder Trainings und Neuigkeiten erstellen.')
        : t('Als {rank} darfst du das. Damit Trainings, Neuigkeiten und Bewerbungen bei allen ankommen, braucht die App ihren Server (Backend). Er ist noch nicht verbunden.', { rank: `<b>[${esc(r.prefix)}] ${esc(r.name)}</b>` })}</p>
      ${reLogin ? `<button class="btn btn--primary btn--lg btn--block" type="button" data-roblox-login>${icon('ph-sign-in')}${t('Mit Roblox anmelden')}</button>` : `<ol class="setup__steps">
        <li>${t('Bei Cloudflare ein kostenloses Konto anlegen und einen API-Token erstellen.')}</li>
        <li>${t('Auf GitHub unter Settings → Secrets die Werte CLOUDFLARE_API_TOKEN und CLOUDFLARE_ACCOUNT_ID eintragen.')}</li>
        <li>${t('Unter Actions „Backend veröffentlichen“ starten – die Adresse wird automatisch eingetragen.')}</li>
      </ol>
      <a class="btn btn--primary btn--lg btn--block" href="${BACKEND_GUIDE}" target="_blank" rel="noopener">${icon('ph-arrow-square-out')}${t('Anleitung öffnen')}</a>`}
    </div>`;
  }

  // ---------- Inhalte aus dem Backend: Trainings, Neuigkeiten, Stellen ----------
  const remote = { trainings: null, news: null, jobs: {} };
  if (apiReady()) {
    const c = store.get('tsg-content', null);
    if (c) Object.assign(remote, { trainings: c.trainings || [], news: c.news || [], jobs: c.jobs || {} });
  }
  async function loadContent({ render = true } = {}) {
    if (!apiReady()) return;
    try {
      const c = await api('/api/content');
      Object.assign(remote, { trainings: c.trainings || [], news: c.news || [], jobs: c.jobs || {} });
      store.set('tsg-content', c);
      if (render) safeRender();
    } catch (e) { /* offline: letzter Stand bleibt */ }
  }

  // Beim Öffnen einer Seite frische Inhalte holen (höchstens alle 20 Sekunden), ohne offene Formulare zu stören
  let freshAt = 0;
  function refreshOnEnter(page) {
    if (!apiReady() || Date.now() - freshAt < 20000) return;
    freshAt = Date.now();
    Promise.all([loadContent({ render: false }), page === 'karriere' ? loadMe() : null]).then(() => {
      if (state.page !== page || !modal.hidden || (page === 'karriere' && state.jobApply)) return;
      RENDER[page]();
    });
  }

  // ---------- Trainings anbieten (ab Supervisor) ----------
  const TRAINING_TYPES = D.trainingTypes.map((x) => x.name);
  function trainingForm() {
    if (mayTrain() && !canBackend()) return backendSetupHtml();
    if (!canTrain()) return `<p class="muted">${t('Trainings anbieten können Supervisor und höher, wenn sie mit Roblox angemeldet sind.')}</p>`;
    const today = dateOf(berlinNow().day).toISOString().slice(0, 10);
    return `<form class="cform" data-training-new novalidate>
      <fieldset class="f"><legend class="f__label">${t('Für welche Rolle? (genau eine)')}</legend>
        <div class="role-pick">${TRAINING_TYPES.map((r, i) => `<label class="role-pick__opt" style="--rc:${rankOf(r).color}">
          <input type="radio" name="type" value="${esc(r)}"${i ? '' : ' checked'}><span><i></i>[${esc(rankOf(r).prefix)}] ${esc(r)}</span></label>`).join('')}</div>
      </fieldset>
      <!-- Titel und Leitung stehen fest: Titel = Rang, Leitung = du -->
      <div class="tg-form-fest">
        <div><small>${t('Titel (automatisch)')}</small><b data-tn-titel>${esc(trainingsTitel(TRAINING_TYPES[0]))}</b></div>
        <div><small>${t('Leitung (automatisch)')}</small><b>${esc(state.profile ? (state.profile.displayName || state.profile.username || '') : '')}</b></div>
        <div><small>${t('Ort (automatisch)')}</small><b>${t('Das Sub-Game, in dem du zum Training bist')}</b></div>
      </div>
      <div class="cform__row">
        <div class="f"><label class="f__label" for="tn-date">${t('Datum')}</label><input id="tn-date" name="date" type="date" min="${today}" value="${today}"></div>
        <div class="f"><label class="f__label" for="tn-time">${t('Uhrzeit (deutsche Zeit)')}</label><input id="tn-time" name="time" type="time" value="18:00"></div>
      </div>
      <div class="cform__row">
        <div class="f"><label class="f__label" for="tn-dur">${t('Dauer')}</label><div class="select"><select id="tn-dur" name="dur">${[30, 45, 60, 90, 120].map((m) => `<option value="${m}"${m === 60 ? ' selected' : ''}>${t('{m} Min.', { m })}</option>`).join('')}</select>${icon('ph-caret-down')}</div></div>
        <div class="f"><label class="f__label" for="tn-slots">${t('Plätze')}</label><input id="tn-slots" name="slots" type="number" inputmode="numeric" min="1" max="50" value="12"></div>
      </div>
      <div class="f"><label class="f__label" for="tn-helpers">${t('Supervisors (optional)')}</label><input id="tn-helpers" name="helpers" maxlength="140" autocomplete="off" spellcheck="false" placeholder="${esc(t('Roblox-Namen, mit Komma getrennt'))}"></div>
      <div class="f"><label class="f__label" for="tn-text">${t('Beschreibung (optional)')}</label><textarea id="tn-text" name="text" maxlength="500" rows="3" placeholder="${esc(t('Was lernen die Teilnehmer?'))}"></textarea></div>
      <button class="btn btn--primary btn--lg btn--block" type="submit">${icon('ph-plus')}${t('Training anbieten')}</button>
      <p class="sheet-note">${t('Löschen kannst du nur deine eigenen Trainings.')}</p>
    </form>`;
  }
  async function submitTraining(form) {
    const f = new FormData(form);
    if (!f.get('date') || !f.get('time')) { toast(t('Bitte Datum und Uhrzeit angeben.')); return; }
    const start = berlinToEpoch(f.get('date'), f.get('time'));
    if (start < Date.now()) { toast(t('Der Termin liegt in der Vergangenheit.')); return; }
    const btn = $('button[type="submit"]', form);
    btn.disabled = true;
    try {
      await api('/api/trainings', { method: 'POST', body: {
        type: f.get('type'), start, dur: +f.get('dur'), slots: +f.get('slots'), text: f.get('text').trim(),
        helpers: String(f.get('helpers') || '').split(/[\s,;]+/).map((x) => x.replace(/^@/, '')).filter(Boolean),
      } });
      closeModal();
      toast(t('Training angeboten'));
      await loadContent();
    } catch (e) {
      btn.disabled = false;
      toast(errorText(e));
    }
  }
  async function deleteTraining(id) {
    if (!window.confirm(t('Dieses Training wirklich löschen?'))) return;
    try {
      await api(`/api/trainings/${encodeURIComponent(id)}`, { method: 'DELETE' });
      closeModal();
      toast(t('Training gelöscht'));
      await loadContent();
    } catch (e) { toast(errorText(e)); }
  }

  // ---------- Neuigkeiten erstellen (ab Public Relations Department) ----------
  const NEWS_BUTTONS = {
    discord: { name: 'Discord', icon: 'si-discord', label: 'Auf Discord diskutieren', url: () => D.links.discord },
    youtube: { name: 'YouTube', icon: 'si-youtube', label: 'Auf YouTube ansehen', url: () => '' },
    roblox: { name: 'Roblox', icon: 'phf-play', label: 'Jetzt spielen', url: () => D.links.play },
    link: { name: 'Weiterleitung (Link)', icon: 'ph-arrow-square-out', label: 'Mehr erfahren', url: () => '' },
  };
  const newsBtnRow = (b = null) => `<div class="nbtn-row" data-nbtn>
      <div class="select"><select name="btype" aria-label="${esc(t('Art des Buttons'))}">${Object.entries(NEWS_BUTTONS).map(([k, x]) => `<option value="${k}"${b && b.type === k ? ' selected' : ''}>${esc(t(x.name))}</option>`).join('')}</select>${icon('ph-caret-down')}</div>
      <input name="blabel" maxlength="40" placeholder="${esc(t('Text, z. B. {label}', { label: t(NEWS_BUTTONS.discord.label) }))}" value="${esc(b ? b.label : t(NEWS_BUTTONS.discord.label))}">
      <input name="burl" type="url" inputmode="url" placeholder="https://…" value="${esc(b ? b.url : D.links.discord)}">
      <button class="round-btn" type="button" data-nbtn-del aria-label="${esc(t('Button entfernen'))}">${icon('ph-x')}</button>
    </div>`;
  // n = vorhandene Neuigkeit zum Bearbeiten (sonst neu)
  function newsForm(n = null) {
    if (mayNews() && !canBackend()) return backendSetupHtml();
    if (!canNews()) return `<p class="muted">${t('Neuigkeiten schreiben können das Public Relations Department und alle Ränge über Project Engineer, wenn sie mit Roblox angemeldet sind.')}</p>`;
    const m = (n && n.media) || {};
    const kind = m.type || '';
    const cat = n ? newsCat(n.cat)[0] : 'update';
    return `<form class="cform" data-news-new${n ? ` data-news-id="${esc(n.id)}"` : ''} novalidate>
      <div class="f"><label class="f__label" for="nw-title">${t('Titel')}</label><input id="nw-title" name="title" maxlength="120" value="${esc(n ? n.title : '')}"></div>
      <div class="f"><label class="f__label" for="nw-text">${t('Text')}</label><textarea id="nw-text" name="text" maxlength="4000" rows="5">${esc(n ? n.text : '')}</textarea></div>
      <fieldset class="f"><legend class="f__label">${t('Kategorie')}</legend><div class="cat-pick">${NEWS_CATS
        .map(([v, , label, color]) => `<label class="cat-pick__item" style="--cc:${color}"><input type="radio" name="cat" value="${v}"${v === cat ? ' checked' : ''}><span><i aria-hidden="true"></i>${esc(t(label))}</span></label>`).join('')}</div></fieldset>
      <div class="f"><label class="f__label" for="nw-tag">${t('Tag')}</label><input id="nw-tag" name="tag" maxlength="30" value="${esc(n ? n.tag || '' : '')}" placeholder="${esc(t('z. B. Update 2.6'))}"></div>
      <fieldset class="f"><legend class="f__label">${t('Foto oder Video? (Pflicht)')}</legend>
        <div class="seg seg--big">
          <label><input type="radio" name="media" value="image"${kind === 'image' ? ' checked' : ''}><span>${icon('ph-image')}${t('Foto')}</span></label>
          <label><input type="radio" name="media" value="video"${kind === 'video' ? ' checked' : ''}><span>${icon('phf-play')}${t('Video')}</span></label>
        </div>
        <div class="media-in" data-media-in="image"${kind === 'image' ? '' : ' hidden'}>
          <label class="upload"><input type="file" name="file" accept="image/*"><span data-upload-label>${icon('ph-image')}${kind === 'image' ? t('Anderes Foto auswählen') : t('Foto auswählen')}</span></label>
          <img class="upload__preview" data-upload-preview alt=""${kind === 'image' && m.url ? ` src="${esc(m.url)}"` : ' hidden'}>
          <input name="imageUrl" type="url" inputmode="url" value="${esc(kind === 'image' ? m.url || '' : '')}" placeholder="${esc(t('oder Link zu einem Bild (https://…)'))}">
        </div>
        <div class="media-in" data-media-in="video"${kind === 'video' ? '' : ' hidden'}>
          <input name="videoUrl" type="url" inputmode="url" value="${esc(kind === 'video' ? m.url || '' : '')}" placeholder="${esc(t('YouTube-Link oder Link zu einer .mp4-Datei'))}">
        </div>
      </fieldset>
      <fieldset class="f"><legend class="f__label">${t('Buttons (höchstens 2)')}</legend>
        <div class="nbtns" data-nbtns>${n ? (n.buttons || []).map((b) => newsBtnRow(b)).join('') : ''}</div>
        <button class="btn-text" type="button" data-nbtn-add${n && (n.buttons || []).length >= 2 ? ' hidden' : ''}>${icon('ph-plus')}${t('Button hinzufügen')}</button>
      </fieldset>
      <button class="btn btn--primary btn--lg btn--block" type="submit">${icon(n ? 'ph-check' : 'ph-paper-plane-tilt')}${n ? t('Änderungen speichern') : t('Veröffentlichen')}</button>
      <p class="sheet-note">${n ? t('Datum und Autor bleiben gleich, die Neuigkeit wird als „bearbeitet“ markiert.') : t('Bearbeiten und löschen kannst du nur deine eigenen Neuigkeiten.')}</p>
    </form>`;
  }
  // Foto verkleinern (höchstens 1600 px, JPEG), damit es schnell lädt
  async function shrinkImage(file, max = 1600) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = url; });
      const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * scale));
      c.height = Math.max(1, Math.round(img.naturalHeight * scale));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return await new Promise((resolve) => c.toBlob(resolve, 'image/jpeg', 0.82));
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  async function submitNews(form) {
    const f = new FormData(form);
    const old = form.dataset.newsId ? (remote.news || []).find((x) => x.id === form.dataset.newsId) || null : null;
    const title = f.get('title').trim();
    const text = f.get('text').trim();
    const kind = f.get('media');
    if (!title || !text) { toast(t('Bitte Titel und Text ausfüllen.')); return; }
    if (!kind) { toast(t('Bitte angeben, ob es ein Foto oder ein Video ist.')); return; }
    const buttons = $$('[data-nbtn]', form).map((row) => ({
      type: $('[name="btype"]', row).value, label: $('[name="blabel"]', row).value.trim(), url: $('[name="burl"]', row).value.trim(),
    }));
    if (buttons.some((b) => !/^https?:\/\//.test(b.url))) { toast(t('Jeder Button braucht einen Link (https://…).')); return; }
    const btn = $('button[type="submit"]', form);
    btn.disabled = true;
    try {
      const media = { type: kind };
      if (kind === 'image') {
        const file = f.get('file');
        if (file && file.size) {
          btn.textContent = t('Foto wird hochgeladen …');
          const up = await api('/api/media', { method: 'POST', raw: await shrinkImage(file), type: 'image/jpeg' });
          Object.assign(media, { url: up.url, mediaId: up.id });
        } else {
          media.url = f.get('imageUrl').trim();
          // Beim Bearbeiten: das schon hochgeladene Foto behalten
          if (old && old.media && old.media.mediaId && media.url === old.media.url) media.mediaId = old.media.mediaId;
        }
      } else media.url = f.get('videoUrl').trim();
      if (!media.url) throw Object.assign(new Error('media'), { status: 400, msg: kind === 'image' ? t('Bitte ein Foto auswählen oder einen Bild-Link angeben.') : t('Bitte einen Video-Link angeben.') });
      const body = { title, text, cat: f.get('cat'), tag: f.get('tag').trim(), media, buttons };
      if (old) await api(`/api/news/${encodeURIComponent(old.id)}`, { method: 'PUT', body });
      else await api('/api/news', { method: 'POST', body });
      closeModal();
      toast(old ? t('Änderungen gespeichert') : t('Neuigkeit veröffentlicht'));
      await loadContent();
    } catch (e) {
      btn.disabled = false;
      btn.innerHTML = old ? `${icon('ph-check')}${t('Änderungen speichern')}` : `${icon('ph-paper-plane-tilt')}${t('Veröffentlichen')}`;
      toast(e.msg || (e.message === 'video_url' ? t('Das ist kein YouTube- oder Video-Link.') : errorText(e)));
    }
  }
  async function deleteNews(id) {
    if (!window.confirm(t('Diese Neuigkeit wirklich löschen?'))) return;
    try {
      await api(`/api/news/${encodeURIComponent(id)}`, { method: 'DELETE' });
      closeModal();
      toast(t('Neuigkeit gelöscht'));
      await loadContent();
    } catch (e) { toast(errorText(e)); }
  }
  // Neuigkeiten: mit Backend die echten, sonst die Beispiele aus data.js
  function newsItems() {
    if (!apiReady() || !remote.news) return D.news;
    return remote.news.map((x) => ({
      ...x, remote: true,
      image: x.media && x.media.type === 'image' ? x.media.url : null,
      video: x.media && x.media.type === 'video' ? x.media.url : null,
      poster: x.media && x.media.poster,
    }));
  }
  const newsImage = (n) => {
    if (n.image) return n.image;
    if (n.img) return `assets/img/${n.img}`;
    // Keine Bilder von YouTube laden (keine Einbettungen) – eigenes Vorschaubild oder Platzhalter
    return n.poster || 'assets/img/play.svg';
  };
  function newsButtons(n) {
    const list = n.buttons && n.buttons.length ? n.buttons : [{ type: 'discord', url: D.links.discord }];
    return list.map((b) => {
      const k = NEWS_BUTTONS[b.type] || NEWS_BUTTONS.link;
      const cls = b.type === 'discord' ? 'btn--discord' : b.type === 'roblox' ? 'btn--primary' : 'btn--outline';
      return `<a class="btn ${cls} btn--block btn--lg" href="${esc(b.url)}" target="_blank" rel="noopener">${icon(k.icon)}${esc(b.label || t(k.label))}</a>`;
    }).join('');
  }

  // ---------- Bewerbungen prüfen (ab Public Relations Department) ----------
  const review = { list: null, at: 0, apps: {}, filter: 'new', job: 'all', answers: 'all', busy: false };
  async function ensureReviewData() {
    if (!canPR() || review.busy) return;
    const id = state.reviewId;
    const needList = !review.list || Date.now() - review.at > 30000;
    const needApp = id && !review.apps[id];
    if (!needList && !needApp) return;
    review.busy = true;
    try {
      if (needList) { review.list = (await api('/api/applications')).applications || []; review.at = Date.now(); }
      if (needApp) review.apps[id] = await api(`/api/applications/${encodeURIComponent(id)}`).catch(() => ({ error: true }));
    } catch (e) {
      review.list = review.list || [];
      review.at = Date.now();
    } finally {
      review.busy = false;
    }
    if (state.page === 'karriere' && !state.jobApply) renderCareer();
  }
  const statusPill = (a) => (a.status === 'passed' ? `<span class="pill pill--ok">${icon('ph-check')}${t('Bestanden')}</span>`
    : a.status === 'failed' ? `<span class="pill pill--bad">${t('Nicht bestanden')}</span>` : `<span class="pill pill--warn">${t('Neu')}</span>`);
  const scorePct = (a) => (a.total ? Math.round((a.score / a.total) * 100) : null);
  const jobTitleOf = (a) => { const j = D.jobs.find((x) => x.id === a.job); return t(j ? j.title : a.jobTitle || a.job); };
  const personImg = (a, cls = '') => (a.avatar ? `<span class="avatar ${cls}"><img src="${esc(a.avatar)}" alt="" referrerpolicy="no-referrer"></span>` : avatar(a.username, cls));
  function reviewList() {
    const back = `<a class="back-link" href="#/karriere">${icon('ph-arrow-left')}${t('Karriere')}</a>`;
    if (!review.list) return `${back}<div class="cbox"><p class="lead">${t('Bewerbungen werden geladen …')}</p></div>`;
    const all = review.list;
    const count = (st) => all.filter((a) => a.status === st).length;
    const jobs = [...new Set(all.map((a) => a.job))];
    const shown = all.filter((a) => (review.filter === 'all' || a.status === review.filter) && (review.job === 'all' || a.job === review.job));
    const ready = all.filter((a) => a.status === 'passed' && !a.sentAt);
    const chip = (attr, val, cur, label) => `<button class="chip${cur === val ? ' is-active' : ''}" type="button" ${attr}="${esc(val)}">${label}</button>`;
    return `${back}
      <div class="cbox">
        <h2>${t('Bewerbungen <em>prüfen</em>')}</h2>
        <p class="lead">${t('Öffne eine Bewerbung, sieh dir alle Antworten an und entscheide: bestanden oder nicht. Die Bestandenen schickst du unten gesammelt an Discord.')}</p>
        <div class="chips chips--scroll">${chip('data-rv-filter', 'new', review.filter, `${t('Neu')} · ${count('new')}`)}${chip('data-rv-filter', 'passed', review.filter, `${t('Bestanden')} · ${count('passed')}`)}${chip('data-rv-filter', 'failed', review.filter, `${t('Nicht bestanden')} · ${count('failed')}`)}${chip('data-rv-filter', 'all', review.filter, `${t('Alle')} · ${all.length}`)}</div>
        ${jobs.length > 1 ? `<div class="chips chips--scroll rv-jobs">${chip('data-rv-job', 'all', review.job, t('Alle Stellen'))}${jobs.map((j) => chip('data-rv-job', j, review.job, esc(jobTitleOf({ job: j })))).join('')}</div>` : ''}
      </div>
      <div class="rv-list">${shown.length ? shown.map((a) => `<a class="rv-row" href="#/karriere/pruefen/${esc(a.id)}">
          ${personImg(a)}
          <span class="rv-row__main"><b>${esc(a.displayName || a.username)}</b><small>@${esc(a.username)} · ${esc(jobTitleOf(a))}${a.area ? ` – ${esc(a.area)}` : ''} · ${fmtDate(a.at)}</small></span>
          <span class="rv-row__side">${scorePct(a) !== null ? `<b class="rv-score">${scorePct(a)} %</b>` : ''}${statusPill(a)}${a.sentAt ? `<small>${icon('si-discord')}${t('gesendet')}</small>` : ''}</span>
        </a>`).join('') : `<p class="empty">${t('Keine Bewerbungen in dieser Ansicht.')}</p>`}</div>
      <section class="cbox rv-send">
        <h3>${icon('si-discord')}${t('Bestandene an Discord senden')}</h3>
        ${ready.length ? `<p>${t('Diese Spieler haben bestanden und wurden noch nicht verkündet. Entferne den Haken bei allen, die du (noch) nicht senden willst.')}</p>
          <ul class="rv-pick">${ready.map((a) => `<li><label><input type="checkbox" name="announce" value="${esc(a.id)}" checked>${personImg(a, 'avatar--sm')}<span><b>${esc(a.displayName || a.username)}</b><small>${esc(jobTitleOf(a))}${a.area ? ` – ${esc(a.area)}` : ''}</small></span></label></li>`).join('')}</ul>
          <button class="btn-line" type="button" data-announce>${icon('ph-paper-plane-tilt')}${t('Ausgewählte an Discord senden')}</button>`
          : `<p class="muted">${t('Gerade gibt es keine bestandenen Bewerbungen, die noch nicht gesendet wurden.')}</p>`}
      </section>`;
  }
  // Ergebnis als Ring (Prozent der bewerteten Fragen)
  function scoreRing(pctv) {
    const r = 34;
    const c = 2 * Math.PI * r;
    const color = pctv >= 70 ? 'var(--ok)' : pctv >= 50 ? 'var(--warn)' : 'var(--bad)';
    return `<svg class="rv-ring" viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="${r}" fill="none" stroke="var(--line)" stroke-width="8"/>
      <circle cx="40" cy="40" r="${r}" fill="none" stroke="${color}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${(c * pctv) / 100} ${c}" transform="rotate(-90 40 40)"/>
      <text x="40" y="45" text-anchor="middle" font-size="17" font-weight="800" fill="currentColor">${pctv}%</text></svg>`;
  }
  function reviewDetail() {
    const back = `<a class="back-link" href="#/karriere/pruefen">${icon('ph-arrow-left')}${t('Alle Bewerbungen')}</a>`;
    const a = review.apps[state.reviewId];
    if (!a) return `${back}<div class="cbox"><p class="lead">${t('Bewerbung wird geladen …')}</p></div>`;
    if (a.error) return `${back}<div class="cbox"><p class="lead">${t('Diese Bewerbung gibt es nicht (mehr).')}</p></div>`;
    const pctv = scorePct(a);
    const answers = a.answers || [];
    const nOk = answers.filter((x) => x.ok === true).length;
    const nBad = answers.filter((x) => x.ok === false).length;
    const nOpen = answers.length - nOk - nBad;
    const shown = answers.map((x, i) => [x, i]).filter(([x]) => review.answers === 'all' || (review.answers === 'bad' ? x.ok === false : review.answers === 'ok' ? x.ok === true : x.ok == null));
    const fact = (ic, k, v) => `<div class="rv-fact"><span class="rv-fact__ic">${icon(ic)}</span><span><small>${k}</small><b>${v}</b></span></div>`;
    const chip = (val, label) => `<button class="chip${review.answers === val ? ' is-active' : ''}" type="button" data-rv-answers="${val}">${label}</button>`;
    const sent = a.notifiedStatus ? `<p class="rv-sent">${icon('ph-paper-plane-tilt')}<span>${t('Ergebnis gesendet: {status}', { status: a.notifiedStatus === 'passed' ? '✅ PASSED' : '❌ FAILED' })}${a.reviewedBy ? ` · ${t('von {name}', { name: esc(a.reviewedBy) })}` : ''}</span></p>` : '';
    return `${back}
      <article class="rv-detail">
        <section class="cbox rv-hero">
          <div class="rv-hero__top">${personImg(a, 'avatar--lg')}
            <div class="rv-hero__who"><h2>${esc(a.displayName || a.username)}</h2><p>@${esc(a.username)}</p></div>
            ${statusPill(a)}</div>
          <div class="rv-hero__job">${icon('ph-briefcase')}<span>${esc(jobTitleOf(a))}${a.area ? ` – ${esc(a.area)}` : ''}</span><small>${fmtDate(a.at)}</small></div>
          ${pctv !== null ? `<div class="rv-score-box">${scoreRing(pctv)}<div><b>${t('{a} von {b} richtig', { a: a.score, b: a.total })}</b>
            <span class="rv-legend"><span><i class="is-ok"></i>${nOk} ${t('richtig')}</span><span><i class="is-bad"></i>${nBad} ${t('falsch')}</span><span><i></i>${nOpen} ${t('offen')}</span></span></div></div>` : ''}
          <div class="rv-hero__actions">
            <a class="btn btn--soft btn--sm" href="https://www.roblox.com/users/${encodeURIComponent(a.sub)}/profile" target="_blank" rel="noopener">${icon('ph-arrow-square-out')}${t('Roblox-Profil')}</a>
          </div>
        </section>
        <section class="cbox rv-facts">
          ${fact('si-discord', 'Discord', esc(a.discord || '–'))}
          ${fact('ph-envelope-simple', t('E-Mail'), esc(a.email || '–'))}
          ${fact('ph-clock', t('Spielt seit'), esc(t(a.since || '–')))}
          ${fact('ph-seal-check', t('Rang (angegeben)'), esc(a.rank || '–'))}
          ${fact('ph-users-three', t('Rolle in der Gruppe'), esc(a.groupRole ? a.groupRole.name : t('nicht in der Gruppe')))}
          ${fact('ph-calendar-blank', t('Freie Tage'), esc((a.days || []).join(', ') || '–'))}
          ${a.activity ? `<div class="rv-fact rv-fact--wide"><span class="rv-fact__ic">${icon('ph-chart-line-up')}</span><span><small>${t('Aktivität')}</small><b>${a.activity} / 10</b><i class="rv-bar"><span style="width:${a.activity * 10}%"></span></i></span></div>` : ''}
        </section>
        ${a.experience ? `<section class="cbox"><h3 class="rv-sub">${t('Erfahrung')}</h3><p class="rv-text">${esc(a.experience)}</p></section>` : ''}
        <section class="cbox">
          <h3 class="rv-sub">${t('Fragen und Antworten')}<span>${answers.length}</span></h3>
          <div class="chips">${chip('all', `${t('Alle')} · ${answers.length}`)}${nBad ? chip('bad', `${t('Falsch')} · ${nBad}`) : ''}${chip('ok', `${t('Richtig')} · ${nOk}`)}${nOpen ? chip('open', `${t('Offen')} · ${nOpen}`) : ''}</div>
          <ol class="rv-answers">${shown.map(([x, i]) => `<li class="${x.ok === true ? 'is-ok' : x.ok === false ? 'is-bad' : ''}">
            <span class="rv-mark" aria-label="${x.ok === true ? esc(t('richtig')) : x.ok === false ? esc(t('falsch')) : esc(t('nicht bewertet'))}">${x.ok === true ? icon('ph-check') : x.ok === false ? icon('ph-x') : '–'}</span>
            <div><small>${t('Frage {n}', { n: i + 1 })}</small><b>${esc(x.q)}</b><p>${esc(x.a || '–')}</p></div></li>`).join('') || `<li class="rv-empty">${t('Keine Fragen in dieser Ansicht.')}</li>`}</ol>
        </section>
        ${sent}
        <div class="rv-actions">
          <p>${t('Ergebnis an {name} senden', { name: `<b>${esc(a.username)}</b>` })}</p>
          <button class="btn btn--ok btn--lg" type="button" data-review="passed" aria-pressed="${a.status === 'passed'}">${icon('ph-check')}${t('Bestanden')}</button>
          <button class="btn btn--danger btn--lg" type="button" data-review="failed" aria-pressed="${a.status === 'failed'}">${icon('ph-x')}${t('Nicht bestanden')}</button>
        </div>
        ${a.sentAt ? `<p class="f__note">${icon('si-discord')}${t('Am {date} an Discord gesendet.', { date: fmtDate(a.sentAt) })}</p>` : ''}
      </article>`;
  }
  async function setReview(status) {
    const id = state.reviewId;
    const app = review.apps[id];
    // Das Ergebnis geht sofort an den Bewerber (Benachrichtigung, E-Mail)
    if (app && app.notifiedStatus !== status && !confirm(status === 'passed'
      ? t('{name} als BESTANDEN werten? Das Ergebnis wird sofort per Benachrichtigung und E-Mail gesendet.', { name: app.username })
      : t('{name} als NICHT BESTANDEN werten? Das Ergebnis wird sofort per Benachrichtigung und E-Mail gesendet.', { name: app.username }))) return;
    try {
      const sum = await api(`/api/applications/${encodeURIComponent(id)}`, { method: 'PUT', body: { status } });
      if (review.apps[id]) Object.assign(review.apps[id], { status: sum.status, notifiedStatus: sum.notified, reviewedBy: sum.reviewedBy });
      if (review.list) review.list = review.list.map((x) => (x.id === id ? sum : x));
      toast(status === 'passed' ? t('✅ Bestanden – Ergebnis gesendet') : t('❌ Nicht bestanden – Ergebnis gesendet'));
      // Weiter zur nächsten neuen Bewerbung
      const next = review.list && review.list.find((x) => x.status === 'new');
      if (next) gehe(`#/karriere/pruefen/${next.id}`);
      else gehe('#/karriere/pruefen');
    } catch (e) { toast(errorText(e)); }
  }
  async function announceSelected() {
    const ids = $$('input[name="announce"]:checked').map((x) => x.value);
    if (!ids.length) { toast(t('Bitte mindestens einen Spieler auswählen.')); return; }
    try {
      const r = await api('/api/applications/announce', { method: 'POST', body: { ids } });
      toast(t('{n} Spieler auf Discord beglückwünscht', { n: r.sent }));
      review.list = null;
      ensureReviewData();
    } catch (e) {
      toast(e.status === 503 ? t('Im Backend fehlt noch der zweite Discord-Webhook (DISCORD_RESULTS_WEBHOOK_URL).') : errorText(e));
    }
  }

  // ---------- Team-Liste: alle ab Junior Supervisor aus der Roblox-Gruppe ----------
  // Mit Backend kommt die Liste von /api/staff, sonst direkt von Roblox. 30 Minuten im Browser gemerkt.
  const teamDaten = { staff: null, staffAt: 0 };
  const loadingHtml = () => `<p class="leer-hinweis">${t('Wird geladen …')}</p>`;
  // Jede Person nur einmal (mit ihrem höchsten Rang)
  function uniqueStaff(list) {
    const byId = new Map();
    (list || []).forEach((p) => {
      const id = String(p.userId);
      const had = byId.get(id);
      const avatar = (had && had.avatar) || p.avatar || null;
      byId.set(id, { ...(!had || rankIdx(p.rank) > rankIdx(had.rank) ? p : had), userId: id, avatar });
    });
    return [...byId.values()];
  }
  async function loadStaff() {
    if (teamDaten.staff && Date.now() - teamDaten.staffAt < 30 * 60000) return;
    const cached = store.get('tsg-staff3', null);
    if (!teamDaten.staff && cached && Date.now() - cached.at < 30 * 60000) { teamDaten.staff = uniqueStaff(cached.list); teamDaten.staffAt = cached.at; return; }
    try {
      let list;
      if (apiReady()) list = (await api('/api/staff')).staff;
      else {
        const R = D.roblox;
        const j = (u) => fetch(u).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))));
        const roles = ((await j(`${R.groupsApi}/v1/groups/${RBX.groupId}/roles`)).roles || [])
          .map((r) => ({ ...r, rankName: rankFromRole(r) })).filter((r) => r.rank > 0 && rankIdx(r.rankName) >= rankIdx('Junior Supervisor'));
        list = [];
        for (const r of roles) {
          const res = await j(`${R.groupsApi}/v1/groups/${RBX.groupId}/roles/${r.id}/users?limit=100&sortOrder=Asc`);
          (res.data || []).forEach((u) => list.push({ userId: String(u.userId), username: u.username, displayName: u.displayName || u.username, rank: r.rankName, role: r.name }));
        }
        list = uniqueStaff(list);
        for (let i = 0; i < list.length; i += 100) {
          const part = list.slice(i, i + 100);
          const r = await j(`${R.thumbnailsApi}/v1/users/avatar-headshot?userIds=${part.map((x) => x.userId).join(',')}&size=150x150&format=Png&isCircular=false`).catch(() => ({ data: [] }));
          (r.data || []).forEach((img) => { const p = part.find((x) => x.userId === String(img.targetId)); if (p && img.state === 'Completed') p.avatar = img.imageUrl; });
        }
      }
      list = uniqueStaff(list);
      teamDaten.staff = list;
      teamDaten.staffAt = Date.now();
      store.set('tsg-staff3', { at: teamDaten.staffAt, list });
    } catch (e) {
      teamDaten.staff = teamDaten.staff || (cached && cached.list) || [];
      teamDaten.staffAt = Date.now() - 25 * 60000;
    }
  }

  // ---------- Private Server (aus dem Spiel gemeldet) ----------
  const ps = { list: null, at: 0, busy: false };
  async function loadPservers(force = false) {
    if (ps.busy || (!force && ps.list && Date.now() - ps.at < 20000)) return;
    if (!apiReady()) { ps.list = { mine: [], visible: [] }; return; }
    ps.busy = true;
    try { ps.list = await api('/api/pservers'); } catch (e) { ps.list = ps.list || { mine: [], visible: [] }; } finally { ps.busy = false; ps.at = Date.now(); }
    if (state.page === 'server' && !state.serverId) { renderPservers(); renderServers(); }
  }
  function pserverCard(p) {
    const status = p.online ? `<span class="status status--ok">${t('Online')} · ${p.players}/${p.max}</span>` : `<span class="status">${t('Offline')}</span>`;
    const why = p.join === 'roblox' ? t('Beitreten nur über Roblox') : t('Noch kein Link hinterlegt');
    const join = p.canJoin && p.link ? `<a class="btn btn--primary btn--sm" href="${esc(p.link)}" target="_blank" rel="noopener">${icon('phf-play')}${t('Beitreten')}</a>`
      : `<span class="ps-note">${icon(p.join === 'roblox' ? 'ph-lock' : 'ph-info')}${why}</span>`;
    return `<article class="ps-card">
      <div class="ps-card__head"><span class="ps-card__ic">${icon('ph-cell-signal-high')}</span>
        <span class="ps-card__name"><b>${esc(p.name)}</b><small>${t('Privater Server')}${p.ownerName ? ` · ${t('von {name}', { name: esc(p.ownerName) })}` : ''}${!p.online && p.lastSeen ? ` · ${t('zuletzt {when}', { when: fmtWhen(p.lastSeen) })}` : ''}</small></span>${status}</div>
      <div class="ps-card__tags">${p.join === 'app' ? `<span class="pill pill--info">${icon('phf-play')}${t('Beitritt über die App')}</span>` : `<span class="pill">${icon('ph-lock')}${t('Beitritt über Roblox')}</span>`}</div>
      <div class="ps-card__foot">${join}
        ${p.mine ? `<button class="btn btn--soft btn--sm" type="button" data-pserver-edit="${esc(p.id)}">${icon('ph-gear-six')}${t('Einstellungen')}</button>` : ''}</div>
    </article>`;
  }
  // Private Server stehen als Karten in der Serverliste; hier nur der Hinweis, wenn es noch keinen gibt
  function renderPservers() {
    const box = $('[data-pservers]');
    if (!box) return;
    if (!apiReady()) { box.innerHTML = ''; return; }
    if (!ps.list) { loadPservers(); box.innerHTML = ''; return; }
    const any = ps.list.mine.length || ps.list.visible.length;
    box.innerHTML = !any && sessionToken() ? `<section class="ps-sec"><p class="ps-empty">${icon('ph-info')}<span>${t('Hast du einen privaten Server? Starte ihn einmal in Roblox – dann erscheint er hier und bleibt dauerhaft stehen. Du kannst ihn benennen und festlegen, ob man über die App oder nur über Roblox beitritt.')}</span></p></section>` : '';
  }
  // Bearbeiten in Abschnitten: Vorschau oben, darunter Name, Beitritt, Sichtbarkeit und Spiel
  // Link zum privaten Server (nur nötig für „Über die App“)
  const linkField = (value = '') => `<div class="f"><label class="f__label" for="ps-link">${t('Link zum privaten Server')}</label>
      <input id="ps-link" name="link" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(value)}" placeholder="https://www.roblox.com/share?code=…&type=Server">
      <small class="f__hint">${t('In Roblox beim privaten Server auf „Konfigurieren“ → „Link erstellen“ und hier einfügen. Nur nötig für „Über die App“.')}</small></div>`;
  // Zustand eines privaten Servers als kurzer Text
  const psState = (p) => (p.online ? t('Online · {a}/{b} Spieler', { a: p.players, b: p.max }) : p.lastSeen ? t('Offline · zuletzt {when}', { when: fmtWhen(p.lastSeen) }) : t('Offline'));
  function pserverForm(id) {
    const p = ps.list && ps.list.mine.find((x) => x.id === id);
    if (!p) return `<p class="muted">${t('Diesen Server gibt es nicht oder er gehört dir nicht.')}</p>`;
    const card = (name, value, cur, ic, title, text) => `<label class="pe-opt"><input type="radio" name="${name}" value="${value}"${value === cur ? ' checked' : ''}><span>${icon(ic)}<b>${title}</b><small>${text}</small></span></label>`;
    const seg = (value, label) => `<label class="pe-seg__item"><input type="radio" name="show" value="${value}"${(p.show || 'public') === value ? ' checked' : ''}><span>${label}</span></label>`;
    const sec = (no, title, text, inner) => `<section class="pe-sec"><header class="pe-sec__head"><span class="pe-sec__no">${no}</span><div><h3>${title}</h3>${text ? `<p>${text}</p>` : ''}</div></header>${inner}</section>`;
    return `<form class="pe-form" data-pserver-form="${esc(p.id)}" novalidate>
      <div class="pe-preview">
        <span class="pe-preview__ic">${icon('ph-lock')}</span>
        <div class="pe-preview__text"><b data-pe-name>${esc(p.name)}</b><small><span class="sv-card__live${p.online ? '' : ' is-off'}"><i></i>${psState(p)}</span></small></div>
        <button class="sv-card__id" type="button" data-copy="${esc(p.id)}" title="${esc(t('Server-ID kopieren'))}">#${esc(shortId(p.id))}${icon('ph-copy')}</button>
      </div>
      ${sec('01', t('Name'), t('So heißt der Server in der App und auf der Server-Seite.'), `<div class="f"><label class="sr-only" for="ps-name">${t('Name in der App')}</label><input id="ps-name" name="name" maxlength="50" value="${esc(p.name)}" data-pe-input></div>`)}
      ${sec('02', t('Beitritt'), t('Wie kommen Spieler auf deinen Server?'), `<div class="pe-opts">
          ${card('join', 'app', p.join === 'app' ? 'app' : 'roblox', 'phf-play', t('Über die App'), t('„Beitreten“ in der App mit deinem Link zum privaten Server'))}
          ${card('join', 'roblox', p.join === 'app' ? 'app' : 'roblox', 'ph-lock', t('Nur über Roblox'), t('Freunde und Einladungen direkt in Roblox'))}
        </div>
        <div class="pe-link" data-pe-link${p.join === 'app' ? '' : ' hidden'}>${linkField(p.link || '')}</div>`)}
      ${sec('03', t('Sichtbarkeit'), t('Wer sieht den Server in der App?'), `<div class="pe-seg" role="radiogroup" aria-label="${esc(t('Wer sieht den Server in der App?'))}">${seg('public', t('Alle'))}${seg('members', t('Mitglieder'))}${seg('owner', t('Nur ich'))}</div>`)}
      ${sec('04', t('Im Spiel'), '', `<div class="f"><label class="f__label" for="ps-welcome">${t('Begrüßung im Spiel')}</label><textarea id="ps-welcome" name="welcome" rows="2" maxlength="300" placeholder="${esc(t('z. B. Willkommen auf unserem Server!'))}">${esc(p.welcome || '')}</textarea></div>`)}
      <p class="pe-note">${t('Der Server übernimmt die Einstellungen beim nächsten Abgleich (spätestens nach 30 Sekunden). Für die Begrüßung im Spiel braucht das Spiel das Skript TSGAppSync.')}</p>
      <div class="pe-save"><button class="site-btn site-btn--brand site-btn--block" type="submit">${icon('ph-check')}${t('Speichern')}</button></div>
    </form>`;
  }

  // ---------- Spieler: alle, die gerade im Spiel sind (von A bis Z) ----------
  // Mit Backend kommt die Liste von /api/players/online (Name, Profilbild, Rang in der Gruppe, Rolle im Spiel,
  // Zugfahrt). Ohne Backend zeigt die Seite die Spieler der Demo-Server.
  const pl = { liste: null, at: 0, busy: false, suche: '', data: {} };
  const playerPic = (p, cls = '') => (p && p.avatar
    ? `<span class="avatar avatar--img ${cls}" aria-hidden="true"><img src="${esc(p.avatar)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"></span>`
    : avatar((p && (p.username || p.displayName)) || '?', cls));
  const tripCat = (tr) => { const L = lineByName(tr.line); return L ? L.cat : catOfTrain(tr.veh) || 're'; };
  // Name, nach dem sortiert wird (Anzeigename, sonst Roblox-Name)
  const spielerName = (x) => String(x.displayName || x.username || x.name || '');

  async function ladeSpielerOnline(force = false) {
    if (pl.busy || (!force && pl.liste && Date.now() - pl.at < 25000)) return;
    pl.busy = true;
    if (apiReady()) {
      try {
        const r = await api('/api/players/online');
        pl.liste = r.players || [];
        pl.liste.forEach((x) => { pl.data[x.userId] = { ...x, at: Date.now() }; });
      } catch (e) { pl.liste = pl.liste || []; }
    } else {
      // Demo: Spieler der Beispiel-Server aus data.js
      pl.liste = D.servers.flatMap((s) => serverModel(s).players.map((x) => ({
        userId: '', username: x.name, displayName: x.name, rank: null, role: x.role,
        trip: x.train ? { line: x.train.line.name, dest: x.train.to } : null,
      })));
    }
    pl.busy = false;
    pl.at = Date.now();
    if (state.page === 'spieler') renderPlayers();
  }
  // „vor 5 Min.“, „vor 2 Std.“ – sonst Datum und Uhrzeit
  function agoText(ms) {
    const min = Math.round((Date.now() - ms) / 60000);
    if (min < 1) return t('gerade eben');
    if (min < 60) return t('vor {n} Min.', { n: min });
    if (min < 24 * 60) return t('vor {n} Std.', { n: Math.round(min / 60) });
    return fmtWhen(ms);
  }
  // Zugfahrt eines Spielers für das Fenster (Server-Seite): Linie, Zug, Ziel, nächster Halt
  async function loadStatus(ids, done) {
    if (!apiReady() || !ids.length) return;
    try {
      const r = await api('/api/players/status', { method: 'POST', body: { ids } });
      r.players.forEach((x) => { pl.data[x.userId] = { ...(pl.data[x.userId] || {}), ...x, at: Date.now() }; });
    } catch (e) { /* alter Stand bleibt */ }
    if (done) done();
  }

  // Eine Zeile: Profilbild, Name, @Name, Rang, Rolle im Spiel und – falls unterwegs – die Zugfahrt
  function spielerZeile(x) {
    const r = x.rank ? rankOf(x.rank) : null;
    const tr = x.trip;
    const fahrt = tr ? `<span class="spieler-fahrt"><span class="line line--${tripCat(tr)}">${esc(tr.line || tr.train || '')}</span>${tr.dest ? t('nach {to}', { to: esc(tr.dest) }) : t('unterwegs')}</span>` : '';
    const inhalt = `${playerPic(x, 'avatar--lg')}
        <span class="spieler-text"><b>${esc(spielerName(x))}</b><small>${x.username ? `@${esc(x.username)}` : ''}${x.role ? ` · ${esc(t(x.role))}` : ''}</small>${fahrt}</span>
        ${r ? `<span class="spieler-rang">${rankPill(r)}<small>${esc(t(r.name))}</small></span>` : ''}`;
    return x.userId
      ? `<li><button class="spieler-zeile" type="button" data-player="${esc(x.userId)}">${inhalt}${window.symbol('pfeil')}</button></li>`
      : `<li><div class="spieler-zeile">${inhalt}</div></li>`;
  }

  function renderPlayers() {
    const body = $('[data-players]');
    if (!body) return;
    if (!pl.liste) { ladeSpielerOnline(); body.innerHTML = loadingHtml(); return; }
    // Von A bis Z (Groß-/Kleinschreibung egal, Umlaute richtig einsortiert)
    const sortiert = [...pl.liste].sort((a, b) => spielerName(a).localeCompare(spielerName(b), 'de', { sensitivity: 'base' }));
    const q = norm(pl.suche.trim());
    const treffer = q ? sortiert.filter((x) => norm(`${spielerName(x)} ${x.username || ''} ${x.rank || ''}`).includes(q)) : sortiert;
    // Nach dem ersten Buchstaben gruppieren (A, B, C …)
    const gruppen = [];
    treffer.forEach((x) => {
      const b = (norm(spielerName(x)).charAt(0) || '#').toUpperCase();
      const buchstabe = /[A-Z]/.test(b) ? b : '#';
      if (!gruppen.length || gruppen[gruppen.length - 1][0] !== buchstabe) gruppen.push([buchstabe, []]);
      gruppen[gruppen.length - 1][1].push(x);
    });
    // Suchfeld nur einmal bauen (sonst verschwindet beim Aktualisieren, was man gerade tippt)
    if (!$('[data-spieler-suche]', body)) {
      body.innerHTML = `<div class="abschnitt-kopf spieler-kopf">
          <p class="info-streifen" data-spieler-anzahl></p>
          <label class="feld spieler-suche"><span class="nur-fuer-bildschirmleser">${t('Spieler suchen')}</span>
            <input class="feld-eingabe" type="search" data-spieler-suche placeholder="${esc(t('Name oder Rang suchen'))}" autocomplete="off"></label>
        </div>
        <div data-spieler-liste></div>`;
    }
    $('[data-spieler-anzahl]', body).textContent = sortiert.length === 1 ? t('1 Spieler gerade im Spiel') : t('{n} Spieler gerade im Spiel', { n: fmt(sortiert.length) });
    $('[data-spieler-liste]', body).innerHTML = !sortiert.length
      ? `<p class="leer-hinweis">${t('Gerade ist niemand im Spiel.')}</p>`
      : !treffer.length ? `<p class="leer-hinweis">${t('Niemand gefunden.')}</p>`
        : gruppen.map(([b, liste]) => `<section class="spieler-gruppe"><h2 class="spieler-buchstabe">${b}</h2><ul class="spieler-liste">${liste.map(spielerZeile).join('')}</ul></section>`).join('');
  }

  // Fenster eines Spielers: Bild, Name, Rang und die Zugfahrt mit den weiteren Halten
  function playerView(id) {
    const p = pl.data[id];
    if (!p || Date.now() - (p.at || 0) > 30000) loadStatus([id], () => { if (modalView && modalView.name === 'player' && modalView.arg === id) refreshModal(); });
    if (!p) return loadingHtml();
    const tr = p.trip;
    const r = p.rank ? rankOf(p.rank) : null;
    const trip = tr ? `<section class="trip-box">
        <div class="trip-box__head"><span class="line line--${tripCat(tr)}">${esc(tr.line || tr.train || '')}</span>
          <span><b>${tr.dest ? t('nach {to}', { to: esc(tr.dest) }) : t('unterwegs')}</b><small>${[tr.train, trainName(tr.veh)].filter(Boolean).map(esc).join(' · ')}</small></span></div>
        ${tr.next ? `<p class="train__now">${icon('ph-map-pin')}<span>${t('Nächster Halt')}: <b>${esc(tr.next)}</b></span></p>` : ''}
        ${liveStopsHtml(tr)}
      </section>`
      : `<p class="leer-hinweis">${t('Gerade keine Zugfahrt.')}</p>`;
    return `<div class="profile-box profile-box--player">
        <span class="pbig">${playerPic(p, 'avatar--xl')}</span>
        <h3>${esc(p.displayName || p.username || id)}</h3>
        ${p.username ? `<p>@${esc(p.username)}</p>` : ''}
        ${r ? `<p>${rankPill(r)} ${esc(t(r.name))}</p>` : ''}
      </div>
      ${trip}`;
  }

  // ---------- Saison-Design: Halloween, Weihnachten, Neujahr, Ostern ----------
  // Nur in der passenden Zeit (deutsche Zeit) und nur, wenn es in den Einstellungen an ist.
  function easterSunday(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return Math.floor(Date.UTC(y, month - 1, day) / 864e5);
  }
  function seasons(y) {
    const day = (mo, d, yy = y) => Math.floor(Date.UTC(yy, mo - 1, d) / 864e5);
    const easter = easterSunday(y);
    return [
      { id: 'newyear', name: t('Neujahr'), from: day(12, 27, y - 1), to: day(1, 6) },
      { id: 'easter', name: t('Ostern'), from: easter - 7, to: easter + 1 },
      { id: 'halloween', name: t('Halloween'), from: day(10, 17), to: day(11, 2) },
      { id: 'christmas', name: t('Weihnachten'), from: day(12, 1), to: day(12, 26) },
      { id: 'newyear', name: t('Neujahr'), from: day(12, 27), to: day(1, 6, y + 1) },
    ];
  }
  function seasonNow() {
    const now = berlinNow();
    return seasons(now.y).find((s) => now.day >= s.from && now.day <= s.to) || null;
  }
  function seasonNext() {
    const now = berlinNow();
    return [...seasons(now.y), ...seasons(now.y + 1)].filter((s) => s.from > now.day).sort((a, b) => a.from - b.from)[0] || null;
  }
  const SEASON_ART = {
    halloween: ['<svg viewBox="0 0 64 32"><path d="M32 10c2-4 4-6 4-6l2 5c6-4 14-4 20 1-5 0-8 3-9 7-4-2-8-1-10 3-2-3-5-4-7-3-2-1-5 0-7 3-2-4-6-5-10-3-1-4-4-7-9-7 6-5 14-5 20-1l2-5s2 2 4 6z" fill="currentColor"/></svg>',
      '<svg viewBox="0 0 32 32"><path d="M16 7c-1-3 1-5 3-5" stroke="#3b6b2a" stroke-width="2.4" fill="none" stroke-linecap="round"/><ellipse cx="16" cy="19" rx="13" ry="11" fill="#F27405"/><path d="M16 8c-4 3-4 19 0 22M16 8c4 3 4 19 0 22M8 10c-4 5-4 14 0 19M24 10c4 5 4 14 0 19" stroke="#C25700" stroke-width="1.4" fill="none"/></svg>'],
    christmas: ['<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="#fff"/></svg>'],
    newyear: ['<svg viewBox="0 0 24 24"><path d="M12 1l2.6 8.4L23 12l-8.4 2.6L12 23l-2.6-8.4L1 12l8.4-2.6z" fill="#E2B33C"/></svg>'],
    easter: ['<svg viewBox="0 0 24 30"><ellipse cx="12" cy="16" rx="10" ry="13" fill="#F6C5D3"/><path d="M2.5 14c4 2 6-2 9.5 0s5.5 2 9.5 0M2.5 19c4 2 6-2 9.5 0s5.5 2 9.5 0" stroke="#7CC4A6" stroke-width="2" fill="none"/></svg>',
      '<svg viewBox="0 0 24 30"><ellipse cx="12" cy="16" rx="10" ry="13" fill="#FCE38A"/><circle cx="8" cy="12" r="2" fill="#9AB8F0"/><circle cx="15" cy="17" r="2" fill="#9AB8F0"/><circle cx="9" cy="21" r="2" fill="#9AB8F0"/></svg>'],
  };
  function applySeason() {
    const root = document.documentElement;
    // Wie bei der MVB: keine Saison-Themes (Schnee, Fledermäuse …) und keine fallenden Bilder
    delete root.dataset.skin;
    delete root.dataset.season;
    const alt = $('[data-season-fx]');
    if (alt) alt.remove();
    if (root) return;
    const skin = typeof activeSkin === 'function' ? activeSkin() : null;
    if (skin) root.dataset.skin = skin; else delete root.dataset.skin;
    // Fallende Fledermäuse, Schnee …: zum Theme, sonst zur Saison
    const now = fx.season ? seasonNow() : null;
    const s = skin ? { id: skin === 'winter' ? 'christmas' : 'halloween' } : now;
    const old = $('[data-season-fx]');
    if (!s) { delete root.dataset.season; if (old) old.remove(); return; }
    if (root.dataset.season === s.id && old) return;
    root.dataset.season = s.id;
    if (old) old.remove();
    const layer = document.createElement('div');
    layer.className = 'season-fx';
    layer.dataset.seasonFx = '';
    layer.setAttribute('aria-hidden', 'true');
    const art = SEASON_ART[s.id];
    const n = s.id === 'christmas' ? 26 : 10;
    for (let i = 0; i < n; i++) {
      const el = document.createElement('i');
      el.innerHTML = art[i % art.length];
      el.style.setProperty('--x', `${Math.round(Math.random() * 100)}%`);
      el.style.setProperty('--d', `${(s.id === 'christmas' ? 9 : 14) + Math.random() * 10}s`);
      el.style.setProperty('--delay', `${-Math.random() * 20}s`);
      el.style.setProperty('--s', `${s.id === 'christmas' ? 4 + Math.random() * 6 : 16 + Math.random() * 16}px`);
      layer.appendChild(el);
    }
    document.body.appendChild(layer);
  }
  function setSeason(on, { quiet = false } = {}) {
    fx.season = !!on;
    store.set('tsg-season', fx.season);
    applySeason();
    if (!quiet) settingsChanged();
    renderSeasonSettings();
  }
  function renderSeasonSettings() {
    const box = $('[data-season-set]');
    if (!box) return;
    const now = seasonNow();
    const next = seasonNext();
    const range = (s) => `${dtf({ day: 'numeric', month: 'short' }).format(dateOf(s.from))} – ${dtf({ day: 'numeric', month: 'short' }).format(dateOf(s.to))}`;
    box.innerHTML = `<label class="toggle">
        <span class="toggle__text"><b>${t('Saison-Design')}</b><small>${now ? t('Gerade: {name} ({range})', { name: now.name, range: range(now) }) : next ? t('Gerade keine Saison. Als Nächstes: {name} ab {date}', { name: next.name, date: dtf({ day: 'numeric', month: 'long' }).format(dateOf(next.from)) }) : ''}</small>
          <small class="toggle__note">${icon('ph-info')}${t('Halloween, Weihnachten, Neujahr und Ostern – automatisch zur passenden Zeit.')}</small></span>
        <input type="checkbox" role="switch" data-season-toggle${fx.season ? ' checked' : ''}><span class="toggle__ui" aria-hidden="true"></span>
      </label>`;
  }

  // ---------- Einstellungen: Hauptliste und Unterseiten (#/einstellungen/<bereich>) ----------
  // Jede Zeile öffnet eine eigene Seite mit allem, was zu ihr gehört – z. B. „Privatsphäre“ → alle Schalter dazu.
  const SET_PAGES = [
    { group: 'Konto', items: [
      { id: 'konto', ic: 'ph-link', label: 'Roblox-Konto' },
      { id: 'privacy', ic: 'ph-shield-check', label: 'Privatsphäre' },
      { id: 'benachrichtigungen', ic: 'ph-bell', label: 'Benachrichtigungen' },
    ] },
    { group: 'App', items: [
      { id: 'darstellung', ic: 'ph-palette', label: 'Darstellung' },
      { id: 'app-symbol', ic: 'ph-squares-four', label: 'App-Symbol' },
      { id: 'bewegung', ic: 'ph-play', label: 'Bewegung & Haptik' },
      { id: 'sprache', ic: 'ph-globe', label: 'Sprache' },
      { id: 'app', ic: 'ph-download-simple', label: 'App installieren' },
    ] },
    { group: 'Info', items: [
      { id: 'rechtliches', ic: 'ph-file-text', label: 'Rechtliches' },
    ] },
  ];
  const setPage = (id) => SET_PAGES.flatMap((g) => g.items).find((x) => x.id === id) || null;
  function setValue(id) {
    if (id === 'darstellung') return { system: t('Wie das Gerät'), light: t('Hell'), dark: t('Dunkel') }[themeMode()];
    if (id === 'themes') return t(SKINS.find((x) => x.id === fx.skin).name);
    if (id === 'app-symbol') return t((APP_ICONS.find((x) => x.id === fx.icon) || APP_ICONS[0]).name);
    if (id === 'sprache') { const l = langSetting(); return l === 'auto' ? t('Automatisch') : l.toUpperCase(); }
    if (id === 'konto') return state.profile ? `@${state.profile.username}` : t('Nicht verbunden');
    return '';
  }
  function renderSettingsNav() {
    const sub = state.settingsSub;
    const page = sub ? setPage(sub) : null;
    const box = $('[data-settings]');
    if (!box) return;
    box.dataset.sub = page ? sub : '';
    $$('[data-set-sec]', box).forEach((sec) => { sec.hidden = !page || sec.dataset.setSec !== sub; });
    const head = $('[data-settings-head]');
    if (head) {
      head.innerHTML = page
        ? `<a class="set-back" href="#/einstellungen" aria-label="${esc(t('Zurück zu den Einstellungen'))}">${icon('ph-arrow-left')}</a><div class="appbar__title"><span class="appbar__label">${t('Einstellungen')}</span><h1 class="appbar__value">${esc(t(page.label))}</h1></div>`
        : `<div class="appbar__title"><span class="appbar__label">App</span><h1 class="appbar__value">${t('Einstellungen')}</h1></div>`;
    }
    const menu = $('[data-settings-menu]');
    menu.hidden = !!page;
    if (page) return;
    const p = state.profile;
    const r = rankOf(state.rank);
    menu.innerHTML = `<button class="set-me" type="button" data-open="profile">${ringHTML(p, r, 'avatar-ring--lg')}<span><b>${p ? esc(p.displayName || p.username) : t('Gast')}</b><small>${p ? `@${esc(p.username)}` : t('Mit Roblox anmelden')}</small></span>${rankPill(r)}${icon('ph-caret-right', 'set-row__chev')}</button>
      ${SET_PAGES.map((g) => `<div class="set-group"><h2>${esc(t(g.group))}</h2><div class="set-list">${g.items.map((x) => `<a class="set-row" href="${x.href || `#/einstellungen/${x.id}`}">
        <span class="set-row__ic">${icon(x.ic)}</span><span class="set-row__label">${esc(t(x.label))}</span><span class="set-row__val">${esc(setValue(x.id) || '')}</span>${icon('ph-caret-right', 'set-row__chev')}</a>`).join('')}</div></div>`).join('')}`;
  }

  // ---------- Themes: ganzes Design statt nur Hell/Dunkel ----------
  // auto = zur Saison (Halloween, Weihnachten), sonst Standard. Halloween: Nachthimmel, Mond, Spinnweben, Fledermäuse,
  // Kürbis-Farben und eine kleine Animation bei jedem Tippen auf einen Knopf.
  const SKINS = [
    { id: 'auto', name: 'Automatisch', desc: 'Zur Saison das passende Theme, sonst Standard' },
    { id: 'standard', name: 'Standard', desc: 'Hell oder dunkel wie unter „Darstellung“' },
    { id: 'halloween', name: 'Halloween', desc: 'Nachthimmel, Spinnweben, Fledermäuse und Kürbisse' },
    { id: 'winter', name: 'Winter', desc: 'Verschneit, mit Lichterkette und Schneeflocken' },
  ];
  fx.skin = SKINS.some((x) => x.id === store.get('tsg-skin', 'auto')) ? store.get('tsg-skin', 'auto') : 'auto';
  function activeSkin() {
    if (fx.skin === 'standard') return null;
    if (fx.skin !== 'auto') return fx.skin;
    const s = fx.season ? seasonNow() : null;
    return s && s.id === 'halloween' ? 'halloween' : s && s.id === 'christmas' ? 'winter' : null;
  }
  function setSkin(id, { quiet = false } = {}) {
    if (!SKINS.some((x) => x.id === id)) return;
    fx.skin = id;
    store.set('tsg-skin', id);
    applySeason();
    if (!quiet) { settingsChanged(); haptic('select'); toast(t('Theme: {name}', { name: t(SKINS.find((x) => x.id === id).name) })); }
    if (state.page === 'einstellungen') renderSettings();
  }
  function renderSkinPicker() {
    const box = $('[data-skin-picker]');
    if (!box) return;
    const now = activeSkin();
    box.innerHTML = SKINS.map((x) => `<button type="button" class="skin-card skin-card--${x.id}" data-skin-set="${x.id}" aria-pressed="${fx.skin === x.id}">
        <span class="skin-card__preview" aria-hidden="true"><i></i><i></i><i></i><b></b></span>
        <span class="skin-card__text"><b>${esc(t(x.name))}${x.id === 'auto' && now ? ` · ${esc(t(SKINS.find((k) => k.id === now).name))}` : ''}</b><small>${esc(t(x.desc))}</small></span>
      </button>`).join('');
  }
  // Kleine Animation beim Tippen (nur mit Theme und Animationen an)
  const SKIN_POP = {
    halloween: ['🦇', '🎃', '👻', '🕸️', '🍬'],
    winter: ['❄️', '✨', '❄️', '⭐'],
  };
  document.addEventListener('pointerdown', (e) => {
    const skin = document.documentElement.dataset.skin;
    if (!skin || !SKIN_POP[skin] || reducedMotion()) return;
    const btn = e.target.closest('button, .btn, a.btn, [role="tab"], .set-row');
    if (!btn) return;
    const list = SKIN_POP[skin];
    for (let i = 0; i < 5; i++) {
      const el = document.createElement('span');
      el.className = 'skin-pop';
      el.textContent = list[(Math.random() * list.length) | 0];
      el.style.left = `${e.clientX}px`;
      el.style.top = `${e.clientY}px`;
      el.style.setProperty('--dx', `${Math.round((Math.random() - 0.5) * 140)}px`);
      el.style.setProperty('--dy', `${Math.round(-40 - Math.random() * 90)}px`);
      el.style.setProperty('--rot', `${Math.round((Math.random() - 0.5) * 120)}deg`);
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 900);
    }
  }, { passive: true });

  // ---------- App-Symbol: Varianten des Zeichens, als Favicon und für „Zum Home-Bildschirm“ ----------
  const APP_ICONS = [
    { id: 'standard', name: 'Standard', bg: '#FFFFFF', body: '#E3001B', win: '#1B1F27', s1: '#1B1F27', s2: '#FFC400', rail: '#8A909A' },
    { id: 'dunkel', name: 'Dunkel', bg: '#0F1217', body: '#E3001B', win: '#2A2F3A', s1: '#2A2F3A', s2: '#FFC400', rail: '#555B66' },
    { id: 'rot', name: 'Rot', bg: '#E3001B', body: '#FFFFFF', win: '#1B1F27', s1: '#1B1F27', s2: '#FFC400', rail: '#FFFFFF' },
    { id: 'nacht', name: 'Nacht', bg: '#0C1A3A', body: '#4F8CFF', win: '#0C1A3A', s1: '#0C1A3A', s2: '#FFFFFF', rail: '#6E83B5' },
    { id: 'halloween', name: 'Halloween', bg: '#1A0F2A', body: '#FF7A1A', win: '#2B1740', s1: '#2B1740', s2: '#A6FF4D', rail: '#8C6BB5' },
    { id: 'winter', name: 'Winter', bg: '#EAF4FF', body: '#2E6FD8', win: '#13294B', s1: '#13294B', s2: '#FFFFFF', rail: '#9DB8D8' },
    { id: 'gold', name: 'Gold', bg: '#111111', body: '#E2B33C', win: '#111111', s1: '#111111', s2: '#FFF3C4', rail: '#8A7A4A' },
    { id: 'gruen', name: 'Grün', bg: '#FFFFFF', body: '#408335', win: '#1B1F27', s1: '#1B1F27', s2: '#FFC400', rail: '#8A909A' },
  ];
  fx.icon = APP_ICONS.some((x) => x.id === store.get('tsg-appicon', 'standard')) ? store.get('tsg-appicon', 'standard') : 'standard';
  const appIconSvg = (v, rx = 0) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="${rx}" fill="${v.bg}"/><g transform="translate(66 168.6) scale(.95)"><defs><clipPath id="c${v.id}"><path d="M56 24H248C316 24 366 64 394 134C400 150 390 168 372 168H28C16 168 9 157 12 146L46 32C48 27 51 24 56 24Z"/></clipPath></defs><path d="M56 24H248C316 24 366 64 394 134C400 150 390 168 372 168H28C16 168 9 157 12 146L46 32C48 27 51 24 56 24Z" fill="${v.body}"/><g clip-path="url(#c${v.id})"><path d="M68 54H262C304 56 340 78 362 110H68C61 110 56 105 56 98V66C56 59 61 54 68 54Z" fill="${v.win}"/><rect x="0" y="126" width="400" height="12" fill="${v.s1}"/><rect x="0" y="144" width="400" height="12" fill="${v.s2}"/></g><rect x="34" y="188" width="362" height="11" rx="5.5" fill="${v.rail}"/><rect x="2" y="188" width="20" height="11" rx="5.5" fill="${v.rail}"/></g></svg>`;
  async function iconPng(v, size) {
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(appIconSvg(v))}`;
    await img.decode();
    const cv = document.createElement('canvas');
    cv.width = size;
    cv.height = size;
    cv.getContext('2d').drawImage(img, 0, 0, size, size);
    return cv.toDataURL('image/png');
  }
  async function applyAppIcon() {
    const v = APP_ICONS.find((x) => x.id === fx.icon) || APP_ICONS[0];
    const touch = $('link[data-app-icon]');
    const fav = $('link[data-app-favicon]');
    if (v.id === 'standard') {
      if (touch) touch.href = 'assets/icons/apple-touch-icon.png';
      if (fav) fav.href = 'assets/icons/favicon-32.png';
      const svgFav = $('link[rel="icon"][type="image/svg+xml"]');
      if (svgFav) svgFav.href = 'assets/img/favicon.svg';
      return;
    }
    try {
      if (touch) touch.href = await iconPng(v, 180);
      if (fav) fav.href = await iconPng(v, 64);
      const svgFav = $('link[rel="icon"][type="image/svg+xml"]');
      if (svgFav) svgFav.href = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(appIconSvg(v, 112))}`;
    } catch (e) { /* Symbol bleibt */ }
  }
  function setAppIcon(id) {
    if (!APP_ICONS.some((x) => x.id === id)) return;
    fx.icon = id;
    store.set('tsg-appicon', id);
    applyAppIcon();
    settingsChanged();
    haptic('select');
    toast(t('App-Symbol: {name}', { name: t(APP_ICONS.find((x) => x.id === id).name) }));
    if (state.page === 'einstellungen') renderSettings();
  }
  function renderIconPicker() {
    const box = $('[data-icon-picker]');
    if (!box) return;
    box.innerHTML = `<div class="icon-grid">${APP_ICONS.map((v) => `<button type="button" class="icon-opt" data-icon-set="${v.id}" aria-pressed="${fx.icon === v.id}">
        <span class="icon-opt__img">${appIconSvg(v, 112)}</span><span>${esc(t(v.name))}</span></button>`).join('')}</div>
      <p class="set-note">${icon('ph-info')}<span>${t('Das Symbol gilt sofort im Browser-Tab. Auf dem Home-Bildschirm übernimmt das Gerät es, wenn du die App neu hinzufügst (iPhone/iPad: Teilen → „Zum Home-Bildschirm“). Installierte Android-Apps behalten ihr Symbol, bis sie neu installiert werden.')}</span></p>`;
  }

  // ---------- Echte Zahlen: Gruppe, Spiel, Discord ----------
  const inviteCode = (String(D.links.discord).match(/discord\.(?:gg|com\/invite)\/([\w-]+)/) || [])[1];
  function applyStats(s) {
    const st = D.stats;
    ['groupMembers', 'visits', 'favorites', 'discordMembers', 'discordOnline'].forEach((k) => { if (Number.isFinite(s[k])) st[k] = s[k]; });
    // Roblox verbirgt Besuche bei privaten bzw. nicht freigegebenen Spielen: dann zählt das Backend selbst – jede
    // Roblox-Nutzer-ID nur einmal (wer zehnmal beitritt, ist ein Besuch)
    st.restricted = !!s.restricted;
    if (s.counted && Number.isFinite(s.counted.players) && (st.restricted || !Number.isFinite(s.visits))) st.visits = s.counted.players;
    if (Number.isFinite(s.playing)) { st.online = s.playing; state.online = s.playing; state.liveOnline = true; }
    if (Array.isArray(s.roles)) {
      const counts = {};
      s.roles.forEach((r) => {
        if (!r.rank || /^[-–\s]+$/.test(r.name)) return; // Gast-Rolle und Trennlinien
        const k = rankFromRole(r);
        counts[k] = (counts[k] || 0) + (r.memberCount || 0);
      });
      RANKS.forEach((r) => { if (!r.guest && counts[r.name] != null) r.members = counts[r.name]; });
    }
    state.liveStats = true;
  }
  async function browserStats() {
    const R = D.roblox;
    const out = {};
    const j = (u) => fetch(u).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))));
    await Promise.allSettled([
      RBX.groupId && j(`${R.groupsApi}/v1/groups/${RBX.groupId}`).then((g) => { out.groupMembers = g.memberCount; }),
      RBX.groupId && j(`${R.groupsApi}/v1/groups/${RBX.groupId}/roles`).then((r) => { out.roles = r.roles; }),
      placeId && j(`${R.apisApi}/universes/v1/places/${placeId}/universe`).then((u) => Promise.allSettled([
        j(`${R.gamesApi}/v1/games?universeIds=${u.universeId}`).then((g) => { const x = (g.data || [])[0]; if (x) Object.assign(out, { playing: x.playing, visits: x.visits, favorites: x.favoritedCount }); }),
        j(`${R.gamesApi}/v1/games/${u.universeId}/favorites/count`).then((f) => { if (Number.isFinite(f.favoritesCount)) out.favorites = f.favoritesCount; }),
      ])),
      inviteCode && j(`${R.discordApi}/invites/${inviteCode}?with_counts=true`)
        .then((x) => Object.assign(out, { discordMembers: x.approximate_member_count, discordOnline: x.approximate_presence_count })),
    ]);
    return out;
  }
  async function loadStats() {
    let s = {};
    if (apiReady()) { try { s = await api('/api/stats'); } catch (e) { /* weiter ohne Backend */ } }
    // Fehlt dem Backend eine Zahl (Roblox hat abgelehnt), fragt die App selbst über roproxy.com
    if (['groupMembers', 'discordMembers', 'visits', 'favorites', 'playing'].some((k) => s[k] == null)) {
      const b = await browserStats();
      Object.keys(b).forEach((k) => { if (s[k] == null) s[k] = b[k]; });
    }
    if (Object.keys(s).some((k) => k !== 'at' && s[k] != null)) {
      store.set('tsg-live', { ...s, at: Date.now() });
      applyStats(s);
      safeRender();
    }
  }
  { const cached = store.get('tsg-live', null); if (cached) applyStats(cached); }

  // ---------- Einstellungen auf allen Geräten (mit Backend und Roblox-Login) ----------
  const settingsAt = () => store.get('tsg-settings-at', 0);
  const currentSettings = () => ({
    theme: themeMode(), lang: langSetting(), bell: state.bell, remind: [...remind.ids], remindOff: [...remind.off], favs: [...state.favs],
    track: pl.track, haptics: fx.haptics, motion: fx.motion, season: fx.season, skin: fx.skin, icon: fx.icon, updatedAt: settingsAt(),
  });
  let settingsTimer = null;
  let applyingSettings = false;
  function settingsChanged() {
    if (applyingSettings) return;
    store.set('tsg-settings-at', Date.now());
    clearTimeout(settingsTimer);
    settingsTimer = setTimeout(pushSettings, 600);
  }
  async function pushSettings() {
    if (!apiReady() || !sessionToken()) return;
    try { await api('/api/me/settings', { method: 'PUT', body: currentSettings() }); } catch (e) { /* später nochmal */ }
  }
  async function applySettings(s) {
    applyingSettings = true;
    try {
      store.set('tsg-settings-at', s.updatedAt || Date.now());
      if (s.theme && s.theme !== themeMode()) setTheme(s.theme, { quiet: true });
      state.bell = !!s.bell;
      store.set('tsg-bell', state.bell);
      remind.ids = new Set(s.remind || []);
      remind.off = new Set(s.remindOff || []);
      saveRemind();
      state.favs = new Set(s.favs || []);
      store.set('tsg-favs', [...state.favs]);
      if (Array.isArray(s.track)) { pl.track = s.track.filter((x) => /^\d{1,20}$/.test(x)); store.set('tsg-track', pl.track); }
      if (typeof s.haptics === 'boolean') setHaptics(s.haptics, { quiet: true });
      if (typeof s.motion === 'boolean') setMotion(s.motion, { quiet: true });
      if (typeof s.season === 'boolean') setSeason(s.season, { quiet: true });
      if (s.skin && s.skin !== fx.skin) setSkin(s.skin, { quiet: true });
      if (s.icon && s.icon !== fx.icon) { fx.icon = s.icon; store.set('tsg-appicon', s.icon); applyAppIcon(); }
      if (Array.isArray(s.wish)) store.set('tsg-wish', s.wish);
      if (s.lang && s.lang !== langSetting()) await setLanguage(s.lang);
    } finally {
      applyingSettings = false;
    }
  }

  // ---------- Auswahl-Sheets ----------
  const modal = $('[data-modal]');
  let modalView = null;
  // ---------- Suche (Lupe oben, wie bei der MVB) ----------
  // Durchsucht Seiten, Strecken, Neuigkeiten und Stellen. Gibt die Treffer als Liste (HTML) zurück.
  const SUCH_SEITEN = [
    ['index.html', 'Startseite', 'haus'], ['netz.html', 'Unser Netz', 'netz'], ['server.html', 'Server', 'server'],
    ['trainings.html', 'Trainings', 'training'], ['spieler.html', 'Spieler', 'spieler'], ['neuigkeiten.html', 'Neuigkeiten', 'zeitung'],
    ['karriere.html', 'Karriere', 'koffer'], ['team.html', 'Das Team', 'gruppe'],
    ['statistiken.html', 'Statistiken', 'diagramm'], ['faq.html', 'Häufige Fragen', 'frage'], ['einstellungen.html', 'Einstellungen', 'zahnrad'],
  ];
  function sucheTreffer(eingabe) {
    const q = norm(String(eingabe || '').trim());
    const passt = (...texte) => !q || texte.some((x) => norm(String(x || '')).includes(q));
    const zeile = (href, titel, klein, sym) => `<li><a href="${href}">${window.symbol(sym)}<span>${esc(titel)}${klein ? `<small>${esc(klein)}</small>` : ''}</span>${window.symbol('pfeil')}</a></li>`;
    const gruppen = [];
    const seiten = SUCH_SEITEN.filter(([, name]) => passt(name, t(name)));
    if (seiten.length) gruppen.push([t('Seiten'), seiten.map(([href, name, sym]) => zeile(href, t(name), '', sym))]);
    if (q) {
      const strecken = D.routes.filter((r) => passt(r.no, r.line, r.from, r.to)).slice(0, 6);
      if (strecken.length) gruppen.push([t('Strecken'), strecken.map((r) => zeile(`netz.html#/${encodeURIComponent(r.no)}`, `${r.line} · ${r.from} – ${r.to}`, r.no, 'karte'))]);
      const news = newsItems().filter((n) => passt(n.title, t(n.title), n.text)).slice(0, 5);
      if (news.length) gruppen.push([t('Neuigkeiten'), news.map((n) => zeile(seitenLink(newsHref(n)), t(n.title), newsDate(n), 'zeitung'))]);
      const stellen = D.jobs.filter((j) => passt(j.title, t(j.title), j.team)).slice(0, 5);
      if (stellen.length) gruppen.push([t('Stellen'), stellen.map((j) => zeile(`karriere.html#/${encodeURIComponent(j.id)}`, t(j.title), t(j.team || ''), 'koffer'))]);
    }
    if (!gruppen.length) return `<p class="empty">${t('Nichts gefunden. Frag doch den TSG-Assistenten.')}</p>`;
    return gruppen.map(([titel, liste]) => `<h3 class="suche-gruppe">${esc(titel)}</h3><ul class="pfeil-liste">${liste.join('')}</ul>`).join('');
  }

  const VIEWS = {
    suche: {
      title: () => t('Suche'),
      render: () => `<label class="feld suche-feld"><span class="feld-beschriftung">${t('Wonach suchst du?')}</span>
          <input class="feld-eingabe" type="search" data-suche-eingabe placeholder="${esc(t('Seite, Strecke, Neuigkeit …'))}" autocomplete="off"></label>
        <div class="suche-treffer" data-suche-treffer>${sucheTreffer('')}</div>`,
    },
    profile: {
      title: () => t('Profil'),
      render: () => {
        const p = state.profile;
        const r = rankOf(state.rank);
        if (!p && loginReady()) {
          return `<div class="profile-box">
              ${ringHTML(null, r, 'avatar-ring--xl')}
              <h3>${t('Mit Roblox anmelden')}</h3>
              <p>${t('Du wirst zu Roblox weitergeleitet und bestätigst dort die Anmeldung. Wir erhalten nur deinen Namen, Anzeigenamen und dein Profilbild – nie dein Passwort.')}</p>
            </div>
            <div class="sheet-actions">
              <button class="btn btn--primary btn--lg btn--block" type="button" data-roblox-login>${icon('ph-sign-in')}${t('Mit Roblox anmelden')}</button>
            </div>
            <p class="sheet-note">${t('Mit der Anmeldung akzeptierst du die {terms} und die {privacy}.', {
              terms: `<a href="terms.html">${t('Nutzungsbedingungen')}</a>`, privacy: `<a href="privacy.html">${t('Datenschutzerklärung')}</a>`,
            })}</p>`;
        }
        if (!p) {
          return `<div class="profile-box">
              ${ringHTML(null, r, 'avatar-ring--xl')}
              <h3>${t('Mit Roblox verbinden')}</h3>
              <p>${t('Dein Roblox-Name und dein Profilbild erscheinen dann oben in der Kopfzeile, unten in der Leiste und im Menü.')}</p>
            </div>
            <form class="connect" data-connect novalidate>
              <div class="f"><label class="f__label" for="rbx-name">${t('Roblox-Benutzername')}</label><input id="rbx-name" name="username" autocomplete="username" placeholder="${esc(t('z. B. {name}', { name: D.me.username }))}"></div>
              <button class="btn btn--primary btn--lg btn--block" type="submit">${icon('ph-link')}${t('Verbinden')}</button>
              <p class="sheet-note">${t('Es wird nur dein öffentliches Roblox-Profil geladen – kein Passwort, kein Login.')}</p>
            </form>`;
        }
        return `<div class="profile-box">
            ${ringHTML(p, r, 'avatar-ring--xl')}
            <h3>${esc(p.displayName || p.username)}</h3>
            <p>@${esc(p.username)}</p>
            <button class="rank-pill rank-pill--btn" type="button" data-open="rank" style="--rc:${r.color}">[${esc(r.prefix)}] ${esc(r.name)}${icon('ph-caret-down')}</button>
          </div>
          ${p.oauth && RBX.groupId ? `<p class="group-note">${icon('ph-users-three')}<span>${state.groupRole
            ? t('Rolle in der Roblox-Gruppe: {role}', { role: `<b>${esc(state.groupRole.name)}</b>` })
            : state.rankFromGroup ? t('Du bist noch nicht in der Roblox-Gruppe und bist deshalb Gast.') : t('Deine Rolle in der Roblox-Gruppe wird geladen …')}</span>${!state.groupRole && state.rankFromGroup ? `<a href="${esc(D.links.group)}" target="_blank" rel="noopener">${t('Beitreten')}</a>` : ''}</p>` : ''}
          ${visibilityNote(privacy().profile, t('Dein Profil ist öffentlich.'), t('Dein Profil ist privat.'))}
          <div class="sheet-actions">
            <button class="btn btn--primary btn--lg btn--block" type="button" data-open="stats">${icon('ph-chart-line-up')}${t('Meine Statistik')}</button>
            ${p.userId ? `<a class="btn btn--outline btn--lg btn--block" href="https://www.roblox.com/users/${encodeURIComponent(p.userId)}/profile" target="_blank" rel="noopener">${icon('ph-arrow-square-out')}${t('Roblox-Profil ansehen')}</a>` : ''}
            <button class="btn btn--soft btn--lg btn--block" type="button" data-disconnect>${p.oauth ? t('Abmelden') : t('Verbindung trennen')}</button>
          </div>`;
      },
    },
    stats: {
      title: () => t('Meine Statistik'),
      render: () => {
        const p = state.profile;
        const r = rankOf(state.rank);
        const st = myStats();
        const max = Math.max(...st.week.map((d) => d.min), 1);
        return `<div class="mystats">
          <div class="mystats__head">${ringHTML(p, r, 'avatar-ring--lg')}<div><b>${esc(p ? p.displayName || p.username : D.me.username)}</b>${rankPill(r, ` ${esc(r.name)}`)}</div></div>
          ${visibilityNote(statsPublic(), t('Deine Statistik ist öffentlich.'), t('Deine Statistik sieht nur du.'))}
          <dl class="mystats__grid">
            ${st.tiles.map((x) => `<div${x.wide ? ' class="is-wide"' : ''}><dt>${icon(x.ic)}${x.label}</dt><dd>${x.value}</dd></div>`).join('')}
          </dl>
          ${st.groups.map((g) => `<section class="mystats__block">
            <h4 class="mystats__title"><span class="mystats__dot" style="--c:var(--c-${g.cat})"></span>${g.title}<small>${t('{n} Fahrten', { n: fmt(g.total) })}</small></h4>
            <p class="mystats__sub">${t('Deine meistgefahrenen Züge')}</p>
            <div class="hbars" style="--viz:var(--c-${g.cat})">${hbarList(g.rows, t('Fahrten'))}</div>
          </section>`).join('')}
          <section class="mystats__block">
            <h4 class="mystats__title"><span class="mystats__dot"></span>${t('Alle Strecken')}<small>${t('{n} Fahrten', { n: fmt(st.trips) })}</small></h4>
            <p class="mystats__sub">${t('Wie oft du jede Strecke gefahren bist')}</p>
            <ol class="rank-list rank-list--compact">${routeList(st.routes, st.routes[0] ? st.routes[0].value : 0)}</ol>
          </section>
          <h4 class="mystats__title">${t('Diese Woche gespielt')}</h4>
          <div class="week-bars">${st.week.map((d) => `<div class="week-bars__col${d.today ? ' is-today' : ''}"><span class="week-bars__val">${nf1.format(Math.round(d.min / 6) / 10)} h</span><span class="week-bars__bar"><i style="height:${Math.max(4, (d.min / max) * 100)}%"></i></span><span class="week-bars__day">${d.label}</span></div>`).join('')}</div>
          <p class="sheet-note">${t('Alle Werte kommen direkt aus dem Spiel. Was noch nicht passiert ist, steht auf 0.')}</p>
          <div class="sheet-actions"><button class="btn btn--soft btn--lg btn--block" type="button" data-open="profile">${icon('ph-arrow-left')}${t('Zurück zum Profil')}</button></div>
        </div>`;
      },
    },
    rank: {
      title: () => t('Dein Rang'),
      render: () => `<div class="opt-list" role="radiogroup" aria-label="${esc(t('Rang wählen'))}">${RANKS.map((r) => `
        <button class="opt" type="button" role="radio" aria-checked="${r.name === state.rank}" data-rank="${r.name}"${state.rankFromGroup ? ' disabled' : ''}>
          ${rankPill(r)}<span><b>${esc(r.name)}</b><small>${esc(t(r.label))} · ${esc(t(r.desc))}</small></span>
          ${r.name === state.rank ? icon('ph-check') : ''}
        </button>`).join('')}</div>
        <p class="sheet-note">${state.rankFromGroup ? t('Dein Rang kommt automatisch aus der Roblox-Gruppe.') : t('Demo: Später wird dein Rang automatisch aus der Roblox-Gruppe übernommen.')}</p>`,
    },
    date: {
      title: () => t('Trainingsdatum wählen'),
      render: () => {
        const now = berlinNow();
        const list = trainingsList();
        const days = Array.from({ length: 14 }, (_, i) => now.day + i);
        return `<div class="date-grid">
          ${days.slice(0, 7).map((d) => `<span class="date-grid__wd">${wdShort(d)}</span>`).join('')}
          ${days.map((d) => `<button class="date-cell${list.some((tn) => tn.day === d) ? ' has-trainings' : ''}" type="button" aria-pressed="${d === state.trainingDay}" data-pick-day="${d}" aria-label="${dayName(d, { long: true })}">${dateOf(d).getUTCDate()}<i></i></button>`).join('')}
        </div>
        <p class="sheet-note">${t('Rote Punkte zeigen Tage mit Trainings.')}</p>`;
      },
    },
    player: {
      title: () => t('Spieler'),
      render: (id) => playerView(id),
    },
    'server-players': {
      title: () => t('Alle Spieler'),
      render: (id) => serverPeopleView(id),
    },
    trip: {
      title: () => t('Fahrtverlauf'),
      render: (id) => tripView(id),
    },
    station: {
      title: () => t('Abfahrten'),
      render: (name) => stationView(name),
    },
    // Privater Server: Einstellungen des Besitzers
    pserver: {
      title: () => t('Privater Server'),
      render: (id) => pserverForm(id),
    },
    // Foto in groß
    photo: {
      title: () => t('Foto'),
      render: (src) => `<div class="photo-view"><img src="${esc(src)}" alt=""><a class="btn btn--soft btn--block" href="${esc(src)}" target="_blank" rel="noopener">${icon('ph-download-simple')}${t('Original öffnen')}</a></div>`,
    },
    news: {
      title: () => t('Neuigkeit'),
      hero: true,
      render: (id) => {
        const n = newsItems().find((x) => String(x.id) === String(id));
        if (!n) return `<p class="muted">${t('Diese Neuigkeit gibt es nicht mehr.')}</p>`;
        return `<div class="detail">
          ${mediaHtml(n)}
          <div class="detail__top">${catTag(n)}<span class="tag">${newsDate(n)}</span>${n.author ? `<span class="tag">${icon('ph-pencil-simple')}${esc(n.author)}</span>` : ''}${n.edited ? `<span class="tag">${t('bearbeitet')}</span>` : ''}</div>
          <h3>${esc(t(n.title))}</h3>
          <p class="detail__text">${esc(t(n.text))}</p>
          <div class="btn-stack">${newsButtons(n)}
            ${n.remote && isMine(n.authorId) ? `<button class="btn btn--soft btn--block btn--lg" type="button" data-news-edit="${esc(n.id)}">${icon('ph-pencil-simple')}${t('Bearbeiten')}</button>
            <button class="btn btn--danger btn--block btn--lg" type="button" data-news-del="${esc(n.id)}">${icon('ph-trash')}${t('Neuigkeit löschen')}</button>` : ''}</div>
        </div>`;
      },
    },
    training: {
      title: () => t('Training'),
      hero: true,
      render: (id) => {
        const tn = findTraining(id);
        if (!tn) return `<p class="muted">${t('Dieses Training ist bereits vorbei.')}</p>`;
        const st = trainingState(tn);
        const type = typeOf(tn.type);
        const ss = serverStatus(tn);
        const locked = isLocked(tn);
        // „Beitreten“ ist nur aktiv, solange der Trainingsserver offen ist (15 Min. vorher bis zum Ende)
        const action = ss.open && !locked
          ? `<a class="btn btn--primary btn--lg btn--block" href="${esc(trainingJoinUrl(tn))}" target="_blank" rel="noopener">${window.symbol('abspielen')}${t('Beitreten')}</a>`
          : `<button class="btn btn--primary btn--lg btn--block" type="button" disabled>${window.symbol(locked ? 'schloss' : 'abspielen')}${t('Beitreten')}</button>`;
        const hint = locked ? '' : ss.open
          ? t('Roblox startet zuerst das Hauptspiel. Dort siehst du „Teleport wird vorbereitet“ – nach der Prüfung landest du bei der Leitung.')
          : t('„Beitreten“ geht ab {n} Minuten vor Beginn.', { n: SERVER_OPENS });
        return `<div class="detail tg-detail">
          <div class="tg-detail-bild" style="--rc:${tn.color}">${tgBild(tn)}<span class="tg-karte-oben">${tgRang(tn.type)}${serverPill(tn)}</span></div>
          <h3>${esc(t(tn.title))}</h3>
          <p>${esc(tn.text || (type ? t(type.text) : ''))}</p>
          <dl>
            <div><dt>${window.symbol('kalender')}${t('Datum')}</dt><dd>${dayName(tn.day, { long: true })}</dd></div>
            <div><dt>${window.symbol('uhr')}${t('Uhrzeit')}</dt><dd>${t('{time} Uhr', { time: `${tn.time} – ${hhmm(tn.end)}` })} · ${esc(relTime(tn.start))}</dd></div>
            <div><dt>${window.symbol('ort')}${t('Ort')}</dt><dd>${ortPill(tn)}<small class="tg-detail-klein">${esc(ortText(tn))}</small></dd></div>
            <div><dt>${window.symbol('person')}${t('Leitung')}</dt><dd>${hostHtml(tn, 'host--sm')}</dd></div>
            ${tn.helpers && tn.helpers.length ? `<div><dt>${window.symbol('gruppe')}${t('Supervisors')}</dt><dd>${tn.helpers.map(esc).join(', ')}</dd></div>` : ''}
            <div><dt>${window.symbol('sitzplatz')}${t('Plätze')}</dt><dd>${tn.remote ? t('max. {n}', { n: tn.slots }) : t('{a}/{b} Plätze', { a: tn.taken, b: tn.slots })}</dd></div>
          </dl>
          ${locked ? `<div class="lock">${window.symbol('schloss')}<span>${t('Für dieses Training brauchst du mindestens den Rang {rank}. Dein Rang: {mine}.', { rank: esc(tn.req), mine: esc(state.rank) })}</span></div>` : ''}
          ${action}
          <button class="btn btn--remind btn--lg btn--block" type="button" data-remind="${tn.id}" aria-pressed="${isReminded(tn)}">${window.symbol('glocke')}${isReminded(tn) ? t('Benachrichtigung an') : t('Benachrichtigen, wenn der Server öffnet')}</button>
          ${hint ? `<p class="sheet-note join-hint">${hint}</p>` : ''}
          ${tn.remote && isMine(tn.hostId) ? `<button class="btn btn--danger btn--lg btn--block" type="button" data-training-del="${esc(tn.id)}">${window.symbol('muelleimer')}${t('Training löschen')}</button>` : ''}
        </div>`;
      },
    },
    'training-new': {
      title: () => t('Training anbieten'),
      render: () => trainingForm(),
    },
    'news-new': {
      title: () => t('Neuigkeit erstellen'),
      render: () => newsForm(),
    },
    'news-edit': {
      title: () => t('Neuigkeit bearbeiten'),
      render: (id) => {
        const n = (remote.news || []).find((x) => x.id === id);
        return n && isMine(n.authorId) ? newsForm(n) : `<p class="muted">${t('Diese Neuigkeit gibt es nicht mehr.')}</p>`;
      },
    },
    'job-edit': {
      title: () => t('Stelle bearbeiten'),
      render: (id) => jobEditView(id),
    },
    'backend-setup': {
      title: () => t('App-Server'),
      render: () => backendSetupHtml(),
    },
  };
  // Bild oder Video oben in der Detailansicht. video: YouTube-Link oder eigene Datei (assets/video/…)
  const youtubeId = (url) => {
    const m = String(url || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/);
    return m ? m[1] : null;
  };
  // ---------- Videoplayer in DB-Farben ----------
  // Eigene Bedienung statt der des Browsers: großer Play-Knopf, Fortschritt in DB-Rot, Zeit, Ton, Tempo,
  // Bild-in-Bild und Vollbild. Beim Abspielen blendet sich die Leiste nach kurzer Zeit aus.
  function videoPlayer(src, { poster = '', cls = '' } = {}) {
    const pip = typeof document !== 'undefined' && document.pictureInPictureEnabled;
    return `<div class="vp ${cls}" data-vp tabindex="0" aria-label="${esc(t('Videoplayer'))}">
      <video class="vp__video" src="${esc(src)}"${poster ? ` poster="${esc(poster)}"` : ''} playsinline preload="metadata"></video>
      <button class="vp__big" type="button" data-vp-play aria-label="${esc(t('Abspielen'))}"><span>${icon('phf-play')}</span></button>
      <span class="vp__spin" aria-hidden="true"></span>
      <div class="vp__bar">
        <div class="vp__track" data-vp-seek role="slider" tabindex="0" aria-label="${esc(t('Position im Video'))}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
          <i class="vp__buf"></i><i class="vp__fill"></i><i class="vp__knob"></i><span class="vp__tip" data-vp-tip>0:00</span>
        </div>
        <div class="vp__row">
          <button class="vp__btn vp__btn--play" type="button" data-vp-play aria-label="${esc(t('Abspielen'))}">${icon('phf-play')}</button>
          <button class="vp__btn" type="button" data-vp-skip="-10" aria-label="${esc(t('10 Sekunden zurück'))}">${icon('ph-rewind')}</button>
          <button class="vp__btn" type="button" data-vp-skip="10" aria-label="${esc(t('10 Sekunden vor'))}">${icon('ph-fast-forward')}</button>
          <span class="vp__time"><b data-vp-cur>0:00</b><span>/</span><span data-vp-dur>0:00</span></span>
          <span class="vp__gap"></span>
          <button class="vp__btn" type="button" data-vp-mute aria-label="${esc(t('Ton aus'))}">${icon('ph-speaker-high')}</button>
          <button class="vp__btn vp__btn--text" type="button" data-vp-speed aria-label="${esc(t('Tempo'))}">1×</button>
          ${pip ? `<button class="vp__btn vp__btn--pip" type="button" data-vp-pip aria-label="${esc(t('Bild im Bild'))}">${icon('ph-image')}</button>` : ''}
          <button class="vp__btn" type="button" data-vp-full aria-label="${esc(t('Vollbild'))}">${icon('ph-corners-out')}</button>
        </div>
      </div>
    </div>`;
  }
  const vpTime = (sec) => {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const x = String(Math.floor(sec % 60)).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`;
  };
  const VP_SPEEDS = [1, 1.25, 1.5, 2, 0.75];
  function vpSync(box) {
    const v = $('video', box);
    const d = v.duration || 0;
    const pct = d ? (v.currentTime / d) * 100 : 0;
    box.style.setProperty('--vp-p', `${pct}%`);
    let buf = 0;
    try { if (v.buffered.length) buf = (v.buffered.end(v.buffered.length - 1) / (d || 1)) * 100; } catch (e) { /* noch nichts geladen */ }
    box.style.setProperty('--vp-b', `${Math.min(100, buf)}%`);
    $('[data-vp-cur]', box).textContent = vpTime(v.currentTime);
    $('[data-vp-dur]', box).textContent = vpTime(d);
    const seek = $('[data-vp-seek]', box);
    seek.setAttribute('aria-valuenow', String(Math.round(pct)));
    seek.setAttribute('aria-valuetext', `${vpTime(v.currentTime)} / ${vpTime(d)}`);
  }
  function vpState(box) {
    const v = $('video', box);
    const playing = !v.paused && !v.ended;
    box.classList.toggle('is-playing', playing);
    box.classList.toggle('is-started', playing || v.currentTime > 0);
    $$('[data-vp-play]', box).forEach((b) => { b.setAttribute('aria-label', playing ? t('Pause') : t('Abspielen')); });
    $('.vp__btn--play', box).innerHTML = icon(playing ? 'phf-pause' : 'phf-play');
    $('.vp__big span', box).innerHTML = icon(v.ended ? 'ph-arrow-clockwise' : 'phf-play');
    const mute = $('[data-vp-mute]', box);
    mute.innerHTML = icon(v.muted || !v.volume ? 'ph-speaker-slash' : 'ph-speaker-high');
    mute.setAttribute('aria-label', v.muted ? t('Ton an') : t('Ton aus'));
    vpWake(box);
  }
  // Leiste ausblenden, wenn beim Abspielen eine Weile nichts passiert
  function vpWake(box) {
    box.classList.remove('is-idle');
    clearTimeout(box._idle);
    const v = $('video', box);
    if (!v.paused) box._idle = setTimeout(() => { if (!v.paused && !box.matches(':focus-within')) box.classList.add('is-idle'); }, 2600);
  }
  function vpToggle(box) {
    const v = $('video', box);
    if (v.paused || v.ended) v.play().catch(() => {}); else v.pause();
  }
  function vpSeekTo(box, clientX) {
    const v = $('video', box);
    const r = $('[data-vp-seek]', box).getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    if (v.duration) v.currentTime = f * v.duration;
    vpSync(box);
  }
  function vpFull(box) {
    const v = $('video', box);
    const fs = document.fullscreenElement || document.webkitFullscreenElement;
    if (fs) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    if (box.requestFullscreen) box.requestFullscreen().catch(() => {});
    else if (box.webkitRequestFullscreen) box.webkitRequestFullscreen();
    else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen();
  }
  function vpBind() {
    // Ereignisse des Videos (bubbeln nicht – deshalb in der Capture-Phase)
    ['play', 'pause', 'ended', 'volumechange'].forEach((type) => document.addEventListener(type, (e) => { const box = e.target.closest && e.target.closest('[data-vp]'); if (box) vpState(box); }, true));
    ['timeupdate', 'loadedmetadata', 'progress', 'durationchange'].forEach((type) => document.addEventListener(type, (e) => { const box = e.target.closest && e.target.closest('[data-vp]'); if (box) vpSync(box); }, true));
    document.addEventListener('waiting', (e) => { const box = e.target.closest && e.target.closest('[data-vp]'); if (box) box.classList.add('is-waiting'); }, true);
    ['playing', 'canplay'].forEach((type) => document.addEventListener(type, (e) => { const box = e.target.closest && e.target.closest('[data-vp]'); if (box) box.classList.remove('is-waiting'); }, true));
    document.addEventListener('click', (e) => {
      const box = e.target.closest('[data-vp]');
      if (!box) return;
      const v = $('video', box);
      const b = e.target.closest('button');
      if (e.target === v) { vpToggle(box); return; }
      if (!b) return;
      const ds = b.dataset;
      if ('vpPlay' in ds) {
        // Nur ein Video gleichzeitig
        $$('[data-vp] video').forEach((x) => { if (x !== v && !x.paused) x.pause(); });
        vpToggle(box);
      } else if (ds.vpSkip) { v.currentTime = Math.max(0, Math.min(v.duration || 0, v.currentTime + Number(ds.vpSkip))); vpSync(box); }
      else if ('vpMute' in ds) v.muted = !v.muted;
      else if ('vpSpeed' in ds) {
        const next = VP_SPEEDS[(VP_SPEEDS.indexOf(v.playbackRate) + 1) % VP_SPEEDS.length];
        v.playbackRate = next;
        b.textContent = `${String(next).replace('.', ',')}×`;
      } else if ('vpPip' in ds) {
        if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {});
        else v.requestPictureInPicture().catch(() => {});
      } else if ('vpFull' in ds) vpFull(box);
      vpWake(box);
    });
    document.addEventListener('dblclick', (e) => { const box = e.target.closest('[data-vp]'); if (box && e.target.tagName === 'VIDEO') vpFull(box); });
    // Fortschritt ziehen (Maus und Finger)
    let drag = null;
    document.addEventListener('pointerdown', (e) => {
      const seek = e.target.closest('[data-vp-seek]');
      if (!seek) return;
      drag = seek.closest('[data-vp]');
      drag.classList.add('is-seeking');
      seek.setPointerCapture(e.pointerId);
      vpSeekTo(drag, e.clientX);
    });
    document.addEventListener('pointermove', (e) => {
      const box = e.target.closest && e.target.closest('[data-vp]');
      if (box) vpWake(box);
      const seek = e.target.closest && e.target.closest('[data-vp-seek]');
      if (seek && !drag) {
        const v = $('video', seek.closest('[data-vp]'));
        const r = seek.getBoundingClientRect();
        const f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
        const tip = $('[data-vp-tip]', seek);
        tip.textContent = vpTime(f * (v.duration || 0));
        seek.style.setProperty('--vp-h', `${f * 100}%`);
      }
      if (drag) vpSeekTo(drag, e.clientX);
    });
    const end = () => { if (drag) { drag.classList.remove('is-seeking'); drag = null; } };
    document.addEventListener('pointerup', end);
    document.addEventListener('pointercancel', end);
    // Tastatur: Leertaste/K, Pfeile (±5 s), M (Ton), F (Vollbild)
    document.addEventListener('keydown', (e) => {
      const box = e.target.closest && e.target.closest('[data-vp]');
      if (!box || e.target.matches('input, textarea')) return;
      const v = $('video', box);
      const k = e.key.toLowerCase();
      if (k === ' ' || k === 'k') { if (e.target.tagName === 'BUTTON' && k === ' ') return; e.preventDefault(); vpToggle(box); }
      else if (k === 'arrowleft' || k === 'arrowright') { e.preventDefault(); v.currentTime = Math.max(0, Math.min(v.duration || 0, v.currentTime + (k === 'arrowleft' ? -5 : 5))); vpSync(box); }
      else if (k === 'm') v.muted = !v.muted;
      else if (k === 'f') vpFull(box);
      else return;
      vpWake(box);
    });
    document.addEventListener('fullscreenchange', () => {
      $$('[data-vp]').forEach((box) => {
        const on = document.fullscreenElement === box;
        box.classList.toggle('is-full', on);
        const b = $('[data-vp-full]', box);
        if (b) { b.innerHTML = icon(on ? 'ph-corners-in' : 'ph-corners-out'); b.setAttribute('aria-label', on ? t('Vollbild beenden') : t('Vollbild')); }
      });
    });
  }

  function mediaHtml(n) {
    // Bild: bekommt automatisch den ©-Kasten und die große Ansicht (bausteine.js Abschnitt 3)
    if (!n.video) return `<img class="artikel-bild" src="${esc(newsImage(n))}" alt="${esc(t(n.title))}" referrerpolicy="no-referrer">`;
    // Video: eigene Datei → eigener Player im TSG-Design (bausteine.js Abschnitt 4).
    // YouTube wird NICHT eingebettet: nur eine Karte mit Link, das Video öffnet sich auf YouTube.
    const yt = youtubeId(n.video);
    return yt
      ? `<a class="video-link-karte" href="https://www.youtube.com/watch?v=${esc(yt)}" target="_blank" rel="noopener">
          <span class="video-link-symbol">${window.symbol('abspielen')}</span>
          <span><b>${esc(t('Video auf YouTube ansehen'))}</b><small>${esc(t('Öffnet sich in einem neuen Tab'))}</small></span>
          ${window.symbol('pfeilExtern')}
        </a>`
      : `<div class="video-spieler" data-art="datei" data-quelle="${esc(n.video)}"></div>`;
  }
  // Wechsel zwischen Zug und Bahnhof im offenen Dialog: vorige Ansicht merken (Zurück-Knopf)
  let modalStack = [];
  const modalBody = (name, arg) => (modalStack.length
    ? `<button class="modal-back" type="button" data-modal-back>${icon('ph-arrow-left')}${esc(t('Zurück zu {name}', { name: modalTitle(modalStack[modalStack.length - 1]) }))}</button>` : '') + VIEWS[name].render(arg);
  const modalTitle = (v) => { const title = VIEWS[v.name].title; return typeof title === 'function' ? title(v.arg) : title; };
  let modalCloseTimer = null;
  function openModal(name, arg, { stack = false } = {}) {
    closeMenu();
    if (modalCloseTimer) { clearTimeout(modalCloseTimer); modalCloseTimer = null; modal.classList.remove('is-closing'); $('[data-modal-body]').innerHTML = ''; modal.hidden = true; }
    if (stack && !modal.hidden && modalView) modalStack.push(modalView);
    else if (!stack) modalStack = [];
    modalView = { name, arg };
    $('[data-modal-title]').textContent = modalTitle(modalView);
    $('[data-modal-body]').innerHTML = modalBody(name, arg);
    // Ansichten mit Bild/Video: Inhalt beginnt oben in der Rundung, Griff und Schließen liegen darüber
    $('[data-modal-panel]', modal).classList.toggle('is-hero', !!VIEWS[name].hero);
    $('[data-modal-panel]', modal).scrollTop = 0;
    modal.hidden = false;
    document.documentElement.style.overflow = 'hidden';
    countUp($('[data-modal-body]'));
    const focusable = $('[data-modal-body] input', modal) || $('[data-modal-body] button:not([disabled])', modal) || $('[data-modal-close]', modal);
    focusable.focus({ preventScroll: true });
  }
  function refreshModal() {
    if (modal.hidden || !modalView) return;
    $('[data-modal-title]').textContent = modalTitle(modalView);
    // Laufendes Video nicht neu laden
    if (!$('[data-modal-body] video')) $('[data-modal-body]').innerHTML = modalBody(modalView.name, modalView.arg);
    countUp($('[data-modal-body]'));
  }
  function closeModal() {
    if (modal.hidden || modalCloseTimer) return;
    $$('[data-modal-body] video', modal).forEach((v) => v.pause());
    modalView = null;
    modalStack = [];
    document.documentElement.style.overflow = '';
    const finish = () => {
      modalCloseTimer = null;
      modal.classList.remove('is-closing');
      $('[data-modal-body]').innerHTML = '';
      modal.hidden = true;
    };
    if (reducedMotion()) { finish(); return; }
    // Sheet gleitet nach unten weg
    modal.classList.add('is-closing');
    modalCloseTimer = setTimeout(finish, 190);
  }

  // ---------- Benachrichtigungen für Trainings ----------
  // Echte Benachrichtigungen des Systems (wie bei YouTube oder Gmail), sobald der Trainingsserver öffnet
  // (15 Minuten vor Beginn). Ist die App offen oder im Hintergrund, schickt sie die Benachrichtigung selbst.
  // Mit Backend (config.js → api) kommen sie per Web-Push auch, wenn die App geschlossen ist.
  // Glocke oben = alle Trainings für deinen nächsten Rang, Glocke auf der Karte = dieses Training.
  const remind = {
    ids: new Set(store.get('tsg-remind', [])), // einzeln eingeschaltet
    off: new Set(store.get('tsg-remind-off', [])), // trotz Glocke oben ausgeschaltet
    sent: new Set(store.get('tsg-notified', [])), // schon benachrichtigt
  };
  const saveRemind = () => {
    store.set('tsg-remind', [...remind.ids]);
    store.set('tsg-remind-off', [...remind.off]);
    store.set('tsg-notified', [...remind.sent].slice(-100));
  };
  function remindedIds() {
    const out = new Set(remind.ids);
    if (state.bell) trainingsList().forEach((tn) => { if (!remind.off.has(tn.id)) out.add(tn.id); });
    return out;
  }
  const isReminded = (tn) => remindedIds().has(tn.id);
  const notesSupported = () => 'Notification' in window && 'serviceWorker' in navigator;
  async function allowNotifications() {
    if (!notesSupported()) {
      toast(/iPhone|iPad|iPod/.test(navigator.userAgent)
        ? t('Auf dem iPhone: In Safari auf „Teilen“ → „Zum Home-Bildschirm“ tippen und die App von dort öffnen. Dann klappen Benachrichtigungen.')
        : t('Dein Browser unterstützt keine Benachrichtigungen.'));
      return false;
    }
    if (Notification.permission === 'granted') return true;
    if (Notification.permission === 'denied') {
      toast(t('Benachrichtigungen sind blockiert. Erlaube sie in den Einstellungen deines Browsers.'));
      return false;
    }
    if (await Notification.requestPermission() === 'granted') return true;
    toast(t('Ohne deine Erlaubnis können wir keine Benachrichtigungen senden.'));
    return false;
  }
  // Benachrichtigung über den Service Worker (geht auch auf Android); sonst direkt
  // Wie alle Benachrichtigungen der App: „Train Sim Germany“, darunter eine Linie, dann Betreff und Nachricht
  const NOTE_LINE = '━━━━━━━━━━━━━━━━';
  async function notify(subject, options) {
    const opts = { icon: 'assets/icons/icon-192.png', badge: 'assets/icons/badge-96.png', lang, ...options, body: [NOTE_LINE, subject, options.body].filter(Boolean).join('\n') };
    try {
      const reg = 'serviceWorker' in navigator && await navigator.serviceWorker.getRegistration();
      if (reg) { await reg.showNotification('Train Sim Germany', opts); return; }
    } catch (e) { /* weiter ohne Service Worker */ }
    try { new Notification('Train Sim Germany', opts); } catch (e) { /* nicht möglich */ }
  }
  const placeId = (String(D.links.play).match(/games\/(\d+)/) || [])[1];
  const trainingServer = (tn) => D.servers.find((x) => x.name === tn.server);
  const joinUrl = (s) => (placeId && s ? `https://www.roblox.com/games/start?placeId=${placeId}&gameInstanceId=${encodeURIComponent(s.id)}` : D.links.play);
  // Inhalt der Benachrichtigung, wenn der Server öffnet
  function trainingNote(tn) {
    return {
      id: tn.id,
      title: t('{type}-Training startet in {n} Minuten', { type: tn.type, n: SERVER_OPENS }),
      body: `${t(tn.title)} · ${t('{time} Uhr', { time: tn.time })}\n${t('Der Server „{server}“ ist jetzt offen. Leitung: {host}', { server: t(tn.server), host: tn.host })}`,
      tag: `training-${tn.id}`,
      url: new URL(seitenLink(`#/trainings?t=${encodeURIComponent(tn.id)}`), location.href).href,
      join: joinUrl(trainingServer(tn)),
      joinLabel: t('Beitreten'),
    };
  }
  const showTrainingNote = (n) => notify(n.title, { body: n.body, tag: n.tag, data: { url: n.url, join: n.join }, actions: [{ action: 'join', title: n.joinLabel }] });
  async function toggleReminder(id) {
    const tn = findTraining(id);
    if (!tn) return;
    const on = !isReminded(tn);
    if (on && !(await allowNotifications())) return;
    if (on) { remind.ids.add(id); remind.off.delete(id); } else { remind.ids.delete(id); if (state.bell) remind.off.add(id); }
    saveRemind();
    settingsChanged();
    renderReminders();
    if (on) {
      // Sofort eine echte Benachrichtigung als Bestätigung
      notify(t(tn.title), {
        body: t('Wir melden uns, wenn der Server für „{title}“ öffnet – {day}, {time} Uhr.', { title: t(tn.title), day: dayName(tn.day), time: hhmm(tn.start - SERVER_OPENS) }),
        tag: 'tsg-remind-confirm', data: { url: trainingNote(tn).url },
      });
      toast(t('Benachrichtigung für {title} an', { title: t(tn.title) }));
    } else toast(t('Benachrichtigung für {title} aus', { title: t(tn.title) }));
    syncPush();
  }
  async function toggleBell() {
    if (!state.bell && !(await allowNotifications())) return;
    state.bell = !state.bell;
    store.set('tsg-bell', state.bell);
    if (state.bell) remind.off.clear();
    saveRemind();
    settingsChanged();
    renderReminders();
    const next = nextRank(state.rank);
    if (state.bell) {
      notify('', {
        body: next ? t('Wir melden uns vor jedem {type}-Training, sobald der Server öffnet.', { type: next.name }) : t('Wir melden uns vor jedem Training, sobald der Server öffnet.'),
        tag: 'tsg-remind-confirm',
      });
    }
    toast(state.bell ? (next ? t('Benachrichtigungen an – wir melden uns vor {type}-Trainings', { type: next.name }) : t('Benachrichtigungen an')) : t('Benachrichtigungen aus'));
    syncPush();
    renderNotify();
  }
  function renderReminders() {
    $$('[data-bell]').forEach((b) => b.setAttribute('aria-pressed', String(state.bell)));
    if (state.page === 'trainings') renderTrainings();
    if (state.page === 'home') renderNextSteps();
    if (modalView && modalView.name === 'training') refreshModal();
  }
  // Jede Minute: fällige Benachrichtigungen zeigen (solange die App läuft) und Push-Liste abgleichen
  function remindersTick() {
    if (!notesSupported() || Notification.permission !== 'granted') return;
    const now = berlinNow().abs;
    trainingsList({ all: true }).filter(isReminded).forEach((tn) => {
      if (now >= tn.start - SERVER_OPENS && now < tn.start + 5 && !remind.sent.has(tn.id)) {
        remind.sent.add(tn.id);
        saveRemind();
        showTrainingNote(trainingNote(tn));
      }
    });
    syncPush();
  }
  // Web-Push über das Backend: Liste der kommenden Erinnerungen dort hinterlegen
  const epochOf = (abs) => Math.round(Date.now() / 1000 + (abs - berlinNow().absSec / 60) * 60);
  let pushBusy = false;
  async function syncPush() {
    if (!apiReady() || pushBusy || !notesSupported() || !('PushManager' in window) || Notification.permission !== 'granted') return;
    pushBusy = true;
    try {
      const now = berlinNow().abs;
      const list = trainingsList({ all: true }).filter((tn) => isReminded(tn) && tn.start - SERVER_OPENS > now)
        .map((tn) => ({ ...trainingNote(tn), at: epochOf(tn.start - SERVER_OPENS) }));
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub && !list.length) return;
      if (!sub) {
        const { publicKey } = await api('/api/push/key');
        sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromB64url(publicKey) });
      }
      const sig = JSON.stringify([sub.endpoint, lang, list.map((r) => [r.id, r.at])]);
      if (sig === store.get('tsg-push-sig', '')) return;
      await api('/api/push/reminders', { method: 'POST', body: { subscription: sub.toJSON(), reminders: list, lang } });
      store.set('tsg-push-sig', sig);
    } catch (e) {
      /* ohne Push: die Benachrichtigung kommt, solange die App offen ist */
    } finally {
      pushBusy = false;
    }
  }

  // ---------- Benachrichtigungen (Einstellungen): auch bei geschlossener App ----------
  // Das Gerät meldet sich beim Backend an; Ergebnisse von Bewerbungen und (fürs Team)
  // neue Anfragen kommen dann als echte Benachrichtigung des Systems. Gilt pro Gerät.
  const NOTIFY_KINDS = [
    ['applications', 'Bewerbungen', 'Ergebnis deiner Bewerbung (bestanden oder nicht).'],
    ['team', 'Team: neue Anfragen und Bewerbungen', 'Neue Anfragen in deinem Bereich, ab PRD auch neue Bewerbungen.'],
  ];
  const notifyState = () => store.get('tsg-notify', { on: false, prefs: { applications: true, team: true } });
  const pushSupported = () => notesSupported() && 'PushManager' in window;
  const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  async function pushSubscription(create = true) {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub && create) {
      const { publicKey } = await api('/api/push/key');
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromB64url(publicKey) });
    }
    return sub;
  }
  // Gerät mit dem angemeldeten Konto verbinden (nach dem Einschalten, nach dem Login, wenn sich etwas ändert)
  async function linkPush() {
    const ns = notifyState();
    if (!ns.on || !apiReady() || !sessionToken() || !pushSupported() || Notification.permission !== 'granted') return false;
    try {
      const sub = await pushSubscription();
      await api('/api/push/subscribe', { method: 'POST', body: { subscription: sub.toJSON(), prefs: ns.prefs, lang } });
      store.set('tsg-notify', { ...ns, endpoint: sub.endpoint, linked: state.profile && state.profile.userId });
      return true;
    } catch (e) {
      return false;
    }
  }
  async function unlinkPush() {
    const ns = notifyState();
    if (ns.endpoint && apiReady() && sessionToken()) await api('/api/push/unsubscribe', { method: 'POST', body: { endpoint: ns.endpoint } }).catch(() => {});
  }
  async function setNotify(on) {
    const ns = notifyState();
    if (on) {
      if (!pushSupported()) {
        toast(isIOS() && !standalone() ? t('Auf dem iPhone: In Safari auf „Teilen“ → „Zum Home-Bildschirm“ tippen und die App von dort öffnen. Dann klappen Benachrichtigungen.') : t('Dein Browser unterstützt keine Benachrichtigungen.'));
        renderNotify();
        return;
      }
      if (!await allowNotifications()) { renderNotify(); return; }
      store.set('tsg-notify', { ...ns, on: true });
      const linked = await linkPush();
      store.set('tsg-push-sig', '');
      syncPush();
      toast(linked ? t('Benachrichtigungen sind an – auch wenn die App geschlossen ist.')
        : sessionToken() ? t('Benachrichtigungen sind an.') : t('Benachrichtigungen sind an. Für Bewerbungen melde dich mit Roblox an.'));
    } else {
      await unlinkPush();
      try { const sub = await pushSubscription(false); if (sub) await sub.unsubscribe(); } catch (e) { /* schon weg */ }
      store.set('tsg-notify', { ...ns, on: false, endpoint: null });
      store.set('tsg-push-sig', '');
      toast(t('Benachrichtigungen sind aus.'));
    }
    renderNotify();
  }
  async function setNotifyKind(kind, on) {
    const ns = notifyState();
    store.set('tsg-notify', { ...ns, prefs: { ...ns.prefs, [kind]: on } });
    renderNotify();
    await linkPush();
  }
  async function testNotify() {
    if (!sessionToken() || !apiReady()) {
      notify('', { body: t('So sehen Benachrichtigungen aus.'), tag: 'test' });
      return;
    }
    try {
      const r = await api('/api/push/test', { method: 'POST', body: {} });
      toast(r.sent ? t('Probe gesendet – sie kommt gleich als Benachrichtigung.') : t('Dieses Gerät ist noch nicht angemeldet. Schalte die Benachrichtigungen einmal aus und wieder an.'));
    } catch (e) { toast(errorText(e)); }
  }
  function renderNotify() {
    const box = $('[data-notify]');
    if (!box) return;
    const ns = notifyState();
    const denied = 'Notification' in window && Notification.permission === 'denied';
    const on = ns.on && !denied && pushSupported() && Notification.permission === 'granted';
    const row = (attr, title, text, checked, off = false) => `<label class="toggle${off ? ' is-disabled' : ''}">
        <span class="toggle__text"><b>${title}</b><small>${text}</small></span>
        <input type="checkbox" role="switch" ${attr}${checked ? ' checked' : ''}${off ? ' disabled' : ''}>
        <span class="toggle__ui" aria-hidden="true"></span>
      </label>`;
    let note = '';
    if (!pushSupported()) note = isIOS() && !standalone() ? t('Auf dem iPhone/iPad gehen Benachrichtigungen nur in der installierten App: In Safari auf „Teilen“ → „Zum Home-Bildschirm“, dann die App von dort öffnen.') : t('Dein Browser unterstützt keine Benachrichtigungen.');
    else if (denied) note = t('Benachrichtigungen sind für diese Seite blockiert. Erlaube sie in den Einstellungen deines Geräts bzw. Browsers.');
    else if (on && !sessionToken()) note = t('Für Bewerbungen melde dich mit Roblox an – Trainings-Erinnerungen gehen auch so.');
    box.innerHTML = `${row('data-notify-set="on"', t('Benachrichtigungen erlauben'), t('Echte Benachrichtigungen auf diesem Gerät – auch wenn die App geschlossen ist.'), on, !pushSupported() || denied)}
      ${note ? `<p class="toggle__note notify-note">${icon('ph-info')}<span>${note}</span></p>` : ''}
      <div class="notify-kinds${on ? '' : ' is-off'}">
        ${NOTIFY_KINDS.filter(([k]) => k !== 'team' || mayTrain()).map(([k, title, text]) => row(`data-notify-kind="${k}"`, t(title), t(text), on && ns.prefs[k] !== false, !on)).join('')}
        ${row('data-bell', t('Trainings'), t('Wenn der Server eines Trainings für deinen nächsten Rang öffnet. Einzelne Trainings stellst du über die Glocke ein.'), on && state.bell, !on)}
      </div>
      ${on ? `<button class="btn btn--soft btn--block" type="button" data-notify-test>${icon('ph-bell')}${t('Probe-Benachrichtigung senden')}</button>` : ''}`;
  }

  // ---------- Tooltip & Toast ----------
  const tipEl = $('[data-tooltip]');
  function showTip(html, x, y) {
    tipEl.innerHTML = html;
    tipEl.hidden = false;
    const w = tipEl.offsetWidth;
    tipEl.style.left = `${Math.max(w / 2 + 8, Math.min(window.innerWidth - w / 2 - 8, x))}px`;
    tipEl.style.top = `${y}px`;
  }
  function hideTip() { tipEl.hidden = true; }
  document.addEventListener('pointerover', (e) => {
    const el = e.target.closest('[data-tip]');
    if (!el) return;
    const r = el.getBoundingClientRect();
    const fill = $('.hbar__fill', el);
    const fr = fill ? fill.getBoundingClientRect() : r;
    showTip(el.dataset.tip, fr.right - Math.min(24, fr.width / 2), r.top + 4);
  });
  document.addEventListener('pointerout', (e) => {
    const el = e.target.closest('[data-tip]');
    if (el && !el.contains(e.relatedTarget)) hideTip();
  });

  let toastTimer;
  let toastOutTimer;
  function toast(msg) {
    const el = $('[data-toast]');
    el.textContent = msg;
    el.hidden = false;
    el.classList.remove('is-out');
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    clearTimeout(toastTimer);
    clearTimeout(toastOutTimer);
    toastTimer = setTimeout(() => {
      el.classList.add('is-out');
      toastOutTimer = setTimeout(() => { el.hidden = true; el.classList.remove('is-out'); }, reducedMotion() ? 0 : 220);
    }, 2800);
  }


  // ---------- Konto in der Kopfleiste (Knopf #konto-knopf und Karte #konto-karte, wie bei der MVB) ----------
  // Öffnen und Schließen der Karte macht seite.js. Hier steht nur, WAS darin steht:
  //   Gast:        Klick auf den Knopf öffnet die Anmeldung mit Roblox.
  //   Angemeldet:  Knopf zeigt das eigene Profilbild, die Karte Name, Rang, Einstellungen, Statistiken, Abmelden.
  // symbole.html: Download nur für Chief Engineer (höchster Rang). Alle anderen sehen einen Hinweis.
  // Achtung: Das ist nur eine Sperre in der Anzeige – die Dateien selbst sind öffentlich.
  function symbolSeiteFreigeben() {
    const inhalt = $('[data-symbole-inhalt]');
    const gesperrt = $('[data-symbole-gesperrt]');
    if (!inhalt || !gesperrt) return;
    const darf = !!state.profile && rankIdx(state.rank) >= rankIdx('Chief Engineer');
    inhalt.hidden = !darf;
    gesperrt.hidden = darf;
  }
  function kontoKarteHtml() {
    const p = state.profile;
    if (!p) return '';
    const r = rankOf(state.rank);
    const eintrag = (href, sym, text, aktiv) => `<a href="${href}"${aktiv ? ' aria-current="page"' : ''}>${window.symbol(sym)}${esc(text)}</a>`;
    return `<div class="konto-kopf"><span class="konto-kopf-bild" style="--rc:${r.color}">${avatarInner(p)}</span><span class="konto-kopf-name"><b>${esc(p.displayName || p.username)}</b><small>@${esc(p.username)}</small></span>${rankPill(r)}</div>
      ${eintrag('einstellungen.html', 'zahnrad', t('Einstellungen'), HIER === 'einstellungen')}
      ${eintrag('statistiken.html', 'diagramm', t('Statistiken'), HIER === 'statistiken')}
      ${darfSymbole() ? eintrag('symbole.html', 'raster', t('Symbole herunterladen'), HIER === 'symbole') : ''}
      <hr>
      <button type="button" data-disconnect>${window.symbol('abmelden')}<span>${p.oauth ? t('Abmelden') : t('Trennen')}</span></button>`;
  }
  // Knopf in der Leiste: Person (Gast) bzw. eigenes Profilbild (angemeldet)
  function renderNavAccount() {
    const knopf = $('#konto-knopf');
    const karte = $('#konto-karte');
    symbolSeiteFreigeben();
    if (!knopf) return;
    const p = state.profile;
    if (!p) {
      knopf.innerHTML = window.symbol('person');
      knopf.setAttribute('aria-label', loginReady() ? t('Anmelden') : t('Verbinden'));
      knopf.classList.remove('konto-knopf-bild');
      if (karte) { karte.hidden = true; karte.innerHTML = ''; }
    } else {
      knopf.innerHTML = `<span class="konto-bild">${avatarInner(p)}</span>`;
      knopf.setAttribute('aria-label', t('Konto von {name}', { name: p.displayName || p.username }));
      knopf.classList.add('konto-knopf-bild');
      if (karte) karte.innerHTML = kontoKarteHtml();
    }
  }
  // Wird von seite.js beim Klick auf den Konto-Knopf aufgerufen. false = keine Karte öffnen.
  window.tsgKontoOeffnen = () => {
    if (!state.profile) { openModal('profile'); return false; }
    const karte = $('#konto-karte');
    if (karte) karte.innerHTML = kontoKarteHtml();
    return true;
  };
  // Nur der höchste Rang (Chief Engineer) sieht die Symbol-Seite
  const darfSymbole = () => !!state.profile && rankIdx(state.rank) >= rankIdx('Chief Engineer');

  // Lesezeit: rund 200 Wörter pro Minute, mindestens 1 Minute
  const readMinutes = (n) => Math.max(1, Math.round(String(t(n.text || '')).split(/\s+/).filter(Boolean).length / 200));
  const readText = (n) => t('{n} Min. Lesezeit', { n: readMinutes(n) });
  const newsHref = (n) => `#/news/${encodeURIComponent(n.id)}`;
  const excerpt = (s, n = 140) => { const v = String(s || ''); return v.length > n ? `${v.slice(0, n).replace(/\s+\S*$/, '')} …` : v; };
  const chipOf = (n) => `<span class="chip-cat" style="--cc:${newsCat(n.cat)[3]}">${esc(t(n.tag || newsCat(n.cat)[2]))}</span>`;
  // Neuigkeit als Karte: groß (Bild als Fläche) oder als Zeile mit Kategorie, Datum, Titel, Auszug
  function newsTile(n, kind = 'row') {
    if (kind === 'feature') {
      return `<a class="nr-feature" href="${newsHref(n)}">
        <img src="${esc(newsImage(n))}" alt="" loading="lazy" referrerpolicy="no-referrer">${n.video ? `<span class="nr-play">${icon('phf-play')}</span>` : ''}
        <span class="nr-feature__body"><span class="nr-meta">${chipOf(n)}<span>${newsDate(n)}</span><span>${readText(n)}</span></span>
          <b class="nr-feature__title">${esc(t(n.title))}</b><span class="nr-feature__text">${esc(excerpt(t(n.text), 110))}</span></span>
      </a>`;
    }
    if (kind === 'card') {
      return `<a class="nr-card" href="${newsHref(n)}">
        <span class="nr-card__img"><img src="${esc(newsImage(n))}" alt="" loading="lazy" referrerpolicy="no-referrer">${n.video ? `<span class="nr-play">${icon('phf-play')}</span>` : ''}</span>
        <span class="nr-meta">${chipOf(n)}<span>${newsDate(n)}</span></span>
        <b class="nr-card__title">${esc(t(n.title))}</b><span class="nr-card__text">${esc(excerpt(t(n.text)))}</span>
        <span class="nr-card__read">${icon('ph-clock')}${readText(n)}</span>
      </a>`;
    }
    return `<a class="nr-row" href="${newsHref(n)}"><span class="nr-meta">${chipOf(n)}<span>${newsDate(n)}</span><span>${readText(n)}</span></span>
      <b class="nr-row__title">${esc(t(n.title))}</b><span class="nr-row__text">${esc(excerpt(t(n.text)))}</span></a>`;
  }
  // Karte einer Neuigkeit: Bild (leicht durchsichtig, wächst beim Überfahren), Datum mit rotem Strich, Titel, Pfeil.
  // Das HTML baut neuigkeitKarte() aus bausteine.js (Abschnitt 2).
  const newsKarte = (n) => window.neuigkeitKarte({
    link: seitenLink(newsHref(n)), bild: newsImage(n), video: !!n.video,
    datum: newsDate(n), titel: t(n.title), text: excerpt(t(n.text), 120),
  });
  // Startseite: die drei neuesten Neuigkeiten als Karten
  function renderHomeNews() {
    const box = $('[data-home-news]');
    if (!box) return;
    const list = newsItems();
    box.innerHTML = list.length ? list.slice(0, 3).map(newsKarte).join('') : `<p class="leer-hinweis">${t('Hier gibt es noch keine Neuigkeiten.')}</p>`;
  }
  // Startseite: „Wichtige Hinweise“ = die nächsten Trainings und die neueste Neuigkeit
  function renderHomeHints() {
    const box = $('[data-home-hints]');
    if (!box) return;
    const zeilen = [];
    trainingsList({ all: true }).slice(0, 2).forEach((tn) => {
      zeilen.push(`<li><a href="trainings.html#/?t=${encodeURIComponent(tn.id)}"><span>${esc(t(tn.title || tn.type || 'Training'))}<small>${esc(relTime(tn.start))} · ${esc(tn.time || hhmm(tn.start))}</small></span>${window.symbol('pfeil')}</a></li>`);
    });
    const neu = newsItems()[0];
    if (neu) zeilen.push(`<li><a href="${seitenLink(newsHref(neu))}"><span>${esc(t(neu.title))}<small>${newsDate(neu)}</small></span>${window.symbol('pfeil')}</a></li>`);
    zeilen.push(`<li><a href="karriere.html"><span>${t('Offene Stellen im Team')}<small>${t('Bewerbung direkt hier auf der Seite')}</small></span>${window.symbol('pfeil')}</a></li>`);
    box.innerHTML = zeilen.join('');
  }
  // Startseite: Strecken im Netz (Linienzeichen, von – nach, Pfeil)
  function renderHomeRoutes() {
    const box = $('[data-home-routes]');
    if (!box) return;
    box.innerHTML = D.routes.slice(0, 6).map((r) => `<li><a href="netz.html#/${encodeURIComponent(r.no)}">${lineMark(r.cat, r.line)}<span>${esc(r.from)} – ${esc(r.to)}<small>${esc(r.no)}</small></span>${window.symbol('pfeil')}</a></li>`).join('');
  }
  // Startseite: Zahlen (ohne Animation)
  function renderHomeNumbers() {
    const box = $('[data-home-numbers]');
    if (!box) return;
    const s = D.stats;
    const items = [[s.groupMembers, t('Gruppenmitglieder'), 'gruppe'], [s.visits, t('Besuche'), 'tuer'], [Math.max(state.online || 0, (live.data && live.data.online) || 0), t('Gerade im Spiel'), 'spielkonsole']];
    box.innerHTML = items.map(([n, label, sym]) => `<li><span class="zahlen-symbol">${window.symbol(sym)}</span><span>${label}</span><b>${fmt(Math.round(n || 0))}</b></li>`).join('');
  }

  // Häufige Fragen
  const FAQ = [
    ['Was ist Train Sim Germany?', 'Train Sim Germany ist eine Bahnsimulation auf Roblox. Du fährst Züge nach Fahrplan, fertigst Bahnhöfe ab, begleitest Züge oder stellst im Stellwerk die Fahrstraßen – zusammen mit anderen Spielern auf denselben Servern.'],
    ['Brauche ich Roblox zum Spielen?', 'Ja. Roblox ist kostenlos und läuft auf PC, Mac, Handy, Tablet und Konsole. Über „Auf Roblox spielen“ kommst du direkt ins Spiel.'],
    ['Wie bekomme ich einen höheren Rang?', 'Tritt der Roblox-Gruppe bei – dann startest du als Learning Driver. Weitere Ränge wie Qualified Driver, Platform Staff, Conductor oder Signaller bekommst du in Trainings. Termine stehen unter „Trainings“.'],
    ['Was bringt mir die Anmeldung auf der Webseite?', 'Mit deinem Roblox-Konto siehst du deinen Rang, bekommst Erinnerungen an Trainings, siehst, wer gerade im Spiel ist, kannst dich bewerben und deine Statistik ansehen. Wir erhalten nie dein Passwort.'],
    ['Wie kann ich im Team mitmachen?', 'Offene Stellen findest du unter „Karriere“ – vom Supervisor bis zum Game Developer. Die Bewerbung läuft direkt hier auf der Webseite.'],
    ['Kostet das Spiel etwas?', 'Nein, Train Sim Germany ist kostenlos.'],
    ['Wo erfahre ich, was es Neues gibt?', 'Unter „Neuigkeiten“ und auf unserem Discord-Server. Dort kannst du auch Fragen stellen und das Team erreichen.'],
  ];
  function renderFaq(where) {
    const box = $(`[data-faq="${where}"]`);
    if (!box) return;
    box.innerHTML = FAQ.map(([q, a], i) => `<details class="faq__item"${where === 'home' && i === 0 ? ' open' : ''}>
        <summary><span>${esc(t(q))}</span><i class="faq__plus" aria-hidden="true"></i></summary>
        <div class="faq__a"><p>${esc(t(a))}</p></div>
      </details>`).join('');
  }

  function renderHome() {
    renderHomeRoutes();
    renderHomeHints();
    renderHomeNews();
    renderHomeNumbers();
    renderFaq('home');
  }

  // Netz: Kennzahlen, Linien als Bänder mit allen Halten, Strecken als Karten
  // ---------- Netz: Linien als Karten, jede Strecke mit eigener Seite (#/netz/R001) ----------
  // Zeichen der Linie (modern, flach): ein abgerundetes Schild in der Farbe der Zugart –
  // S-Bahn grün, Regionalverkehr DB-Rot, Fernverkehr dunkel. Links die Zugart (RE, S, ICE), rechts die Nummer.
  const lineKind = (cat) => (cat === 's' ? 's' : ['ice', 'ic', 'ec'].includes(cat) ? 'fv' : 'rv');
  const KIND_NAME = { s: 'S-Bahn', rv: 'Regionalverkehr', fv: 'Fernverkehr' };
  function lineMark(cat, name, cls = '') {
    const k = lineKind(cat);
    const text = String(name).replace(/\s+/g, '');
    const teile = text.match(/^([A-Za-z]+)(.*)$/) || [text, text, ''];
    return `<span class="lmark lmark--${k} ${cls}" title="${esc(t(KIND_NAME[k]))}"><span class="lmark__art">${esc(teile[1])}</span>${teile[2] ? `<span class="lmark__nr">${esc(teile[2])}</span>` : ''}</span>`;
  }
  const routeLine = (r) => (r.lineId && D.lines[r.lineId]) || Object.values(D.lines).find((L) => L.name === r.line) || null;
  const sameStop = (a, b) => a === b || a.startsWith(`${b} `) || b.startsWith(`${a} `);
  // Verlauf einer Strecke aus dem Fahrplan der Linie: Halte von Start bis Ziel mit Minuten ab Start (auch rückwärts)
  function routeCourse(r) {
    const L = routeLine(r);
    if (!L) return [];
    const i = L.stops.findIndex(([n]) => sameStop(n, r.from));
    const j = L.stops.findIndex(([n]) => sameStop(n, r.to));
    if (i < 0 || j < 0) return L.stops.map(([n, m]) => ({ name: n, min: m }));
    const seg = i <= j ? L.stops.slice(i, j + 1) : L.stops.slice(j, i + 1).reverse();
    const m0 = seg[0][1];
    return seg.map(([n, m]) => ({ name: n, min: Math.abs(m - m0) }));
  }
  const durText = (min) => (min >= 60 ? (min % 60 ? t('{h} h {m} min', { h: Math.floor(min / 60), m: min % 60 }) : t('{h} h', { h: min / 60 })) : t('{m} min', { m: min }));
  function routeVia(course) {
    if (course.length < 3) return '';
    const end = course[course.length - 1].min;
    const mid = course.slice(1, -1).reduce((best, x) => (Math.abs(x.min - end / 2) < Math.abs(best.min - end / 2) ? x : best));
    return mid.name;
  }
  function routeCard_alt(r) {
    const course = routeCourse(r);
    const end = course.length ? course[course.length - 1].min : 0;
    const via = routeVia(course);
    return `<a class="ln-card" href="#/netz/${esc(r.no)}" data-kind="${lineKind(r.cat)}">
      <span class="ln-card__head"><b class="ln-card__no">${esc(r.no)}</b>${lineMark(r.cat, r.line)}</span>
      <span class="ln-card__ends">
        <span><small>${t('Von')}</small><b>${esc(r.from)}</b></span>
        <span class="ln-card__to"><small>${t('Nach')}</small><b>${esc(r.to)}</b></span>
      </span>
      ${via ? `<span class="ln-card__via"><small>${t('Via')}</small><span>${esc(via)}</span></span>` : ''}
      <span class="ln-card__foot"><span class="ln-card__dur">${icon('ph-clock')}${durText(end)}</span><span class="ln-card__km">${fmt(r.km)} km</span><span class="ln-card__go">${t('Details ansehen')}</span></span>
    </a>`;
  }
  // Farbe einer Linie (Streifen der Karte): S-Bahn grün, Regionalverkehr grau, Fernverkehr schwarz
  const LINIENFARBE = { s: '#408335', rv: '#EC0016', fv: '#282D37' };
  // Strecken-Karte: oben Linienzeichen und Streckennummer, in der Mitte Start → Ziel mit kleiner Linie,
  // unten drei Fakten (Halte, Fahrzeit, km) und der Pfeil. Oben ein schmaler Balken in der Linienfarbe.
  function routeCard(r) {
    const course = routeCourse(r);
    const end = course.length ? course[course.length - 1].min : 0;
    return `<a class="linien-karte" href="#/netz/${esc(r.no)}" style="--linienfarbe:${LINIENFARBE[lineKind(r.cat)]}">
      <span class="linien-karte-kopf">${lineMark(r.cat, r.line)}<small class="linien-karte-nr">${esc(r.no)}</small></span>
      <span class="linien-karte-strecke"><span>${esc(r.from)}</span><span>${esc(r.to)}</span></span>
      <span class="linien-karte-fakten">
        <span>${window.symbol('haltestelle')}${t('{n} Halte', { n: course.length || '–' })}</span>
        <span>${window.symbol('uhr')}${durText(end)}</span>
        <span>${window.symbol('linie')}${fmt(r.km)} km</span>
      </span>
      ${window.symbol('pfeil', 'linien-karte-weiter')}
    </a>`;
  }
  const NET_FILTERS = [['all', 'Alle'], ['s', 'S-Bahn'], ['rv', 'Regionalverkehr'], ['fv', 'Fernverkehr']];
  function renderNet() {
    if (state.routeNo) { renderRoute(); return; }
    const lines = Object.values(D.lines);
    const stations = new Set(lines.flatMap((L) => L.stops.map(([n]) => n)));
    const km = D.routes.reduce((n, r) => n + (r.km || 0), 0);
    // Zahlen als Kacheln (Symbol, große Zahl, Beschriftung)
    const stats = $('[data-net-stats]');
    if (stats) {
      stats.innerHTML = [[D.routes.length, t('Strecken'), 'linie'], [lines.length, t('Linien'), 'netz'], [stations.size, t('Bahnhöfe'), 'haltestelle'], [km, t('Kilometer Strecke'), 'karte']]
        .map(([n, label, sym]) => `<div class="kachel kachel-zahl"><span class="kachel-symbol">${window.symbol(sym)}</span><h3>${fmt(n)}</h3><span class="kachel-text">${label}</span></div>`).join('');
    }
    const f = state.netFilter || 'all';
    const zahl = (id) => D.routes.filter((r) => id === 'all' || lineKind(r.cat) === id).length;
    const SYM = { all: 'ebenen', s: 'zug', rv: 'zug', fv: 'zug' };
    const fb = $('[data-net-filter]');
    if (fb) fb.innerHTML = NET_FILTERS.map(([id, label]) => `<button type="button" role="tab" aria-selected="${f === id}" data-net-filter-set="${id}">${window.symbol(SYM[id])}<span>${t(label)}</span><small>${zahl(id)}</small></button>`).join('');
    const box = $('[data-net-routes]');
    if (box) {
      const list = D.routes.filter((r) => f === 'all' || lineKind(r.cat) === f);
      box.innerHTML = list.map(routeCard).join('') || `<p class="leer-hinweis">${t('Keine Strecke in dieser Auswahl.')}</p>`;
    }
  }
  // Eine Strecke: Kopf mit Routennummer und Linie, Daten, dann Hin- und Rückfahrt mit allen Halten, Minuten und Spawnpunkten
  function renderRoute() {
    const box = $('[data-route]');
    if (!box) return;
    const r = D.routes.find((x) => x.no === state.routeNo);
    const krume = $('[data-route-krume]');
    if (!r) {
      box.innerHTML = `<p class="leer-hinweis">${t('Strecke nicht gefunden')}</p><p><a class="knopf" href="netz.html">${window.symbol('pfeilLinks')}${t('Alle Strecken')}</a></p>`;
      return;
    }
    if (krume) krume.textContent = `${r.no} · ${t(r.title)}`;
    const L = routeLine(r);
    const course = routeCourse(r);
    const end = course.length ? course[course.length - 1].min : 0;
    const spawns = new Map((r.spawns || []).map(([at, name]) => [at, name]));
    const spawnAt = (n) => [...spawns].find(([at]) => sameStop(n, at));
    const rueck = course.slice().reverse().map((x) => ({ name: x.name, min: end - x.min }));
    const k = lineKind(r.cat);
    const richtung = state.routeDir === 1 ? 1 : 0;
    const liste = richtung === 1 ? rueck : course;
    // Streckenband wie bei der MVB: Zeit | Band mit Punkt | Halt (Spawnpunkt darunter)
    const band = liste.map((x, i) => {
      const sp = spawnAt(x.name);
      const ende = i === 0 || i === liste.length - 1;
      return `<li class="${ende ? 'endhalt' : ''}${sp ? ' knoten' : ''}">
          <span class="strecke-zeit">${i === 0 ? t('ab') : `+${x.min}′`}</span>
          <span class="strecke-punkt" aria-hidden="true"></span>
          <span class="strecke-halt"><span class="strecke-name">${esc(x.name)}</span>${sp ? `<span class="strecke-umstiege">${window.symbol('depot')} ${t('Spawnpunkt')}: ${esc(sp[1])}</span>` : ''}</span>
        </li>`;
    }).join('');
    box.innerHTML = `<section class="linie-kopf" style="--linienfarbe:${LINIENFARBE[k]}">
        ${lineMark(r.cat, r.line, 'lmark--lg')}
        <div class="linie-kopf-text">
          <span class="linie-kopf-gruppe">${window.symbol('zug')}${t(KIND_NAME[k])} · ${esc(r.no)}</span>
          <h2>${esc(t(r.title))}</h2>
          <div class="linie-fakten">
            <span>${window.symbol('haltestelle')}${t('{n} Halte', { n: course.length || '–' })}</span>
            <span>${window.symbol('uhr')}${durText(end)}</span>
            <span>${window.symbol('linie')}${fmt(r.km)} km</span>
            ${L ? `<span>${window.symbol('echtzeit')}${t('alle {n} Min.', { n: L.every })}</span>` : ''}
          </div>
        </div>
        <div class="linie-kopf-knoepfe"><a class="knopf knopf-klein" href="netz.html">${window.symbol('pfeilLinks')}${t('Alle Strecken')}</a></div>
      </section>
      <div class="linie-spalten">
        <div class="linie-haupt">
          ${course.length ? `<div class="netz-schalter linie-richtungen" role="tablist" aria-label="${esc(t('Richtung'))}">
            ${[[0, course], [1, rueck]].map(([nr, l]) => `<button type="button" role="tab" aria-selected="${richtung === nr}" data-route-dir="${nr}">${window.symbol('pfeil')}<span>${esc(l[l.length - 1].name)}</span><small>${t('{n} Halte', { n: l.length })}</small></button>`).join('')}
          </div>
          <ol class="linien-strecke" style="--linienfarbe:${LINIENFARBE[k]}">${band}</ol>` : `<p class="leer-hinweis">${t('Für diese Strecke gibt es noch keinen Fahrplan.')}</p>`}
        </div>
        <aside class="linie-seitenleiste">
          <div class="hinweis-kasten">
            <h2>${window.symbol('info')} ${t('Über die Strecke')}</h2>
            <p>${t('{kind} von {from} nach {to}.', { kind: t(KIND_NAME[k]), from: `<b>${esc(r.from)}</b>`, to: `<b>${esc(r.to)}</b>` })}${L ? ` ${t('Gefahren wird mit dem {train}, alle {n} Minuten in jede Richtung.', { train: esc(L.train), n: L.every })}` : ''}</p>
            ${spawns.size ? `<p>${t('Spawnpunkte sind Depots und Abstellgleise, an denen Züge für diese Strecke ins Spiel kommen. Die Minuten zählen ab der Abfahrt am Start.')}</p>` : ''}
          </div>
        </aside>
      </div>`;
  }

  // Team: alle ab Supervisor aus der Roblox-Gruppe in drei Gruppen (Leitung, Manager, Aufsicht). Jede Karte: Bild auf
  // zartem Rot, Name, Rang und @Name.
  const TEAM_GROUPS = [
    ['Leitung', ['Chief Engineer', 'Community Director', 'Operation Manager', 'Project Engineer']],
    ['Manager', ['Public Relations Department', 'Signaller Manager', 'Conductor Manager', 'Platform Staff Manager', 'Driver Manager']],
    ['Aufsicht', ['Supervisor', 'Junior Supervisor']],
  ];
  function renderTeam() {
    const box = $('[data-team]');
    if (!box) return;
    if (!teamDaten.staff) { loadStaff().then(() => { if (state.page === 'entwickler') renderTeam(); }); box.innerHTML = loadingHtml(); return; }
    const list = teamDaten.staff;
    if (!list.length) { box.innerHTML = `<p class="leer-hinweis">${t('Gerade ist niemand im Team eingetragen.')}</p>`; return; }
    const known = new Set(TEAM_GROUPS.flatMap(([, ranks]) => ranks));
    const groups = TEAM_GROUPS.map(([title, ranks]) => [title, list.filter((p) => ranks.includes(p.rank)).sort((a, b) => rankIdx(b.rank) - rankIdx(a.rank))]);
    const rest = list.filter((p) => !known.has(p.rank));
    if (rest.length) groups.push(['Team', rest]);
    const SYM = { Leitung: 'stern', Manager: 'koffer', Aufsicht: 'auge', Team: 'gruppe' };
    // Jede Gruppe: Überschrift mit Symbol, darunter Karten (Profilbild, Name, Rang, @Name) – ohne Link (kein Steckbrief)
    box.innerHTML = groups.filter(([, l]) => l.length).map(([title, l]) => `<section class="abschnitt team-gruppe">
        <div class="abschnitt-kopf"><h2>${window.symbol(SYM[title] || 'gruppe')} ${esc(t(title))}</h2><span class="info-streifen">${l.length === 1 ? t('1 Person') : t('{n} Personen', { n: l.length })}</span></div>
        <ul class="spieler-liste team-liste">${l.map((p) => {
          const r = rankOf(p.rank);
          return `<li><div class="spieler-zeile">
            ${playerPic(p, 'avatar--lg')}
            <span class="spieler-text"><b>${esc(p.displayName || p.username)}</b><small>@${esc(p.username)}</small></span>
            <span class="spieler-rang">${rankPill(r)}<small>${esc(t(p.rank))}</small></span>
          </div></li>`;
        }).join('')}</ul>
      </section>`).join('');
  }

  // Neuigkeit als eigene Seite: Kategorie, großer Titel, Datum, Autor, Lesezeit, Bild/Video, Text, Knöpfe, Teilen
  function renderArticle() {
    const box = $('[data-article]');
    const krume = $('[data-article-krume]');
    const n = newsItems().find((x) => String(x.id) === String(state.newsId));
    const zurueck = `<p class="artikel-ende"><a class="knopf" href="neuigkeiten.html">${window.symbol('pfeilLinks')}${t('Alle Neuigkeiten')}</a></p>`;
    if (!n) {
      box.innerHTML = `<p class="leer-hinweis">${t('Diese Neuigkeit gibt es nicht mehr.')}</p>${zurueck}`;
      return;
    }
    if (krume) krume.textContent = excerpt(t(n.title), 60);
    document.title = `${t(n.title)} – Train Sim Germany`;
    const url = new URL(seitenLink(newsHref(n)), location.href).href;
    const share = [
      ['x', 'X', `https://x.com/intent/post?text=${encodeURIComponent(t(n.title))}&url=${encodeURIComponent(url)}`, 'si-x'],
      ['whatsapp', 'WhatsApp', `https://wa.me/?text=${encodeURIComponent(`${t(n.title)} ${url}`)}`, 'si-whatsapp'],
      ['reddit', 'Reddit', `https://www.reddit.com/submit?url=${encodeURIComponent(url)}&title=${encodeURIComponent(t(n.title))}`, 'si-reddit'],
      ['facebook', 'Facebook', `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`, 'si-facebook'],
    ];
    const others = newsItems().filter((x) => x.id !== n.id).slice(0, 3);
    // Aufbau wie eine Meldung der MVB: Datum, große Überschrift, Bild (mit ©), Text, Knopf zurück
    box.innerHTML = `<p class="datum-zeile">${newsDate(n)}${n.author ? ` · ${t('Von {name}', { name: esc(n.author) })}` : ''} · ${readText(n)}${n.edited ? ` · ${t('bearbeitet')}` : ''}</p>
      <h1 class="artikel-titel">${esc(t(n.title))}</h1>
      ${mediaHtml(n)}
      <div class="uebernommener-text">
        ${String(t(n.text)).split(/\n{2,}/).map((para) => `<p>${esc(para)}</p>`).join('')}
        <div class="artikel-knoepfe">${newsButtons(n)}</div>
      </div>
      ${n.remote && isMine(n.authorId) ? `<p class="artikel-knoepfe"><button class="knopf knopf-klein" type="button" data-news-edit="${esc(n.id)}">${window.symbol('bearbeiten')}${t('Bearbeiten')}</button><button class="knopf knopf-klein knopf-umrandet" type="button" data-news-del="${esc(n.id)}">${window.symbol('muelleimer')}${t('Löschen')}</button></p>` : ''}
      <div class="artikel-teilen"><b>${t('Beitrag teilen')}</b>
        ${share.map(([k, name, href, ic]) => `<a class="symbol-knopf" href="${esc(href)}" target="_blank" rel="noopener" aria-label="${esc(t('Auf {name} teilen', { name }))}" data-share="${k}">${icon(ic)}</a>`).join('')}
        <button class="symbol-knopf" type="button" data-copy="${esc(url)}" aria-label="${esc(t('Link kopieren'))}">${window.symbol('link')}</button>
        ${navigator.share ? `<button class="symbol-knopf" type="button" data-share-native="${esc(url)}" data-share-title="${esc(t(n.title))}" aria-label="${esc(t('Teilen'))}">${window.symbol('teilen')}</button>` : ''}
      </div>
      ${zurueck}
      ${others.length ? `<section class="abschnitt"><div class="abschnitt-kopf"><h2>${t('Weitere Neuigkeiten')}</h2><a class="knopf knopf-klein" href="neuigkeiten.html">${t('Alle Neuigkeiten')}</a></div>
        <div class="neuigkeiten-raster">${others.map(newsKarte).join('')}</div></section>` : ''}`;
  }

  // ---------- Bindings ----------
  function bind() {
    const s = D.stats;
    const values = {
      online: fmt(state.online), servers: fmt(s.servers), groupMembers: compact(s.groupMembers),
      discordOnline: compact(s.discordOnline), discordMembers: compact(s.discordMembers),
      visits: FORMATS.exact(s.visits), favorites: FORMATS.exact(s.favorites),
    };
    $$('[data-bind]').forEach((el) => { if (values[el.dataset.bind] != null) el.textContent = values[el.dataset.bind]; });
  }

  // ---------- Routing ----------
  const PAGES = ['home', 'trainings', 'news', 'server', 'spieler', 'karriere', 'statistiken', 'einstellungen', 'netz', 'faq', 'entwickler'];
  // Die App heißt überall nur „Train Sim Germany“
  const TITLES = Object.fromEntries(PAGES.map((p) => [p, 'Train Sim Germany']));
  const RENDER = {
    home() {
      renderHome();
      loadGameStats();
      if (liveMode()) loadLive();
    },
    news() { if (state.newsId) renderArticle(); else renderNewsPage(); },
    netz() { renderNet(); },
    faq() { renderFaq('page'); },
    entwickler() { renderTeam(); },
    karriere() { renderCareer(); },
    trainings() { renderTrainings(); renderTheorie(); ladeTheorie(); },
    server() {
      if (state.serverId) { renderServerDetail(); return; }
      $('[data-server-search]').value = state.serverQuery;
      renderServers();
      renderPservers();
    },
    spieler() { renderPlayers(); ladeSpielerOnline(); },
    statistiken() { renderStatsKpis(); renderChart(); renderBars(); loadGameStats(); },
    einstellungen() { renderSettings(); },
  };

  function route() {
    // Seiten ohne App-Inhalt (z. B. symbole.html): nur Kopf- und Fußbereich, nichts weiter zu zeichnen
    if (!SEITEN_DATEI[HIER]) { closeModal(); return; }
    // Teil hinter dem # (z. B. „abc“ bei server.html#/abc). Davor setzen wir den Namen dieser Seite.
    const hinten = location.hash.replace(/^#\/?/, '');
    // Alte Links auf die Startseite (index.html#/server/abc): zur richtigen Datei weiterleiten
    if (HIER === 'home' && hinten.split(/[/?]/)[0]) { location.replace(seitenLink(`#/${hinten}`)); return; }
    const raw = HIER === 'home' ? '' : `${HIER}${hinten ? `/${hinten}` : ''}`;
    const [path, query] = raw.split('?');
    const [first, sub, sub2] = path.split('/');
    const page = PAGES.includes(first) ? first : 'home';
    const jobId = page === 'karriere' ? (sub || null) : null;
    const jobApply = !!jobId && sub2 === 'bewerben';
    const jobView = !jobId ? null : jobId === 'pruefen' ? 'review' : jobId === 'verwalten' ? 'manage' : sub2 === 'bewerbung' ? 'mine' : jobApply ? 'apply' : 'detail';
    const reviewId = jobId === 'pruefen' ? (sub2 || null) : null;
    const serverId = page === 'server' && sub ? decodeURIComponent(sub) : null;
    const routeNo = page === 'netz' && sub ? decodeURIComponent(sub).toUpperCase() : null;
    // Neuigkeit als eigene Seite: #/news/<id>
    const newsId = page === 'news' && sub ? decodeURIComponent(sub) : null;
    const settingsSub = page === 'einstellungen' ? (sub || '') : '';
    const changed = page !== state.page || newsId !== state.newsId || jobId !== state.jobId || jobApply !== state.jobApply || serverId !== state.serverId || routeNo !== state.routeNo
      || jobView !== state.jobView || reviewId !== state.reviewId
      || settingsSub !== (state.settingsSub || '');
    if (page === 'server' && !serverId) loadPservers(true);
    // Server-Details beim Öffnen frisch laden (wer gerade in welchem Team ist)
    if (page === 'server' && liveMode()) { if (serverId) loadLiveDetail(serverId, serverId !== state.serverId && Date.now() - (live.detailAt[serverId] || 0) > 3000); else loadLive(); }
    if (reviewId !== state.reviewId) review.answers = 'all';
    // Liste beim Öffnen frisch laden (neue Bewerbungen von anderen Geräten)
    if (jobView === 'review' && !reviewId && state.jobView !== 'review') review.at = 0;
    if (serverId !== state.serverId) Object.assign(state, { sdTab: liveMode() ? 'players' : 'trains', sdCat: 'all', sdRole: 'all' });
    state.page = page;
    state.jobId = jobId;
    state.jobApply = jobApply;
    state.jobView = jobView;
    state.reviewId = reviewId;
    state.serverId = serverId;
    state.routeNo = routeNo;
    state.newsId = newsId;
    state.settingsSub = settingsSub;
    document.body.dataset.page = page;
    const view = serverId ? 'server-detail' : newsId ? 'news-article' : routeNo ? 'net-route' : page;

    $$('.page').forEach((p) => { p.hidden = p.dataset.page !== view; });
    $$('[data-nav]').forEach((a) => {
      if (a.dataset.nav === page) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.title = TITLES[page];
    closeMenu();
    closeModal();
    RENDER[page]();
    bind();
    if (changed) window.scrollTo({ top: 0, behavior: 'instant' });
    if (['home', 'karriere', 'trainings', 'news'].includes(page)) refreshOnEnter(page);
    // Aus einer Benachrichtigung: #/trainings?t=<id> öffnet das Training
    const openId = new URLSearchParams(query || '').get('t');
    if (page === 'trainings' && openId) {
      adresseErsetzen('#/trainings');
      if (findTraining(openId)) openModal('training', openId);
    }
  }

  // Teil hinter dem # hat sich geändert (z. B. anderer Server): Inhalt neu zeichnen – ohne Ladebildschirm
  function navigate() {
    if (window.tsgKartenSchliessen) window.tsgKartenSchliessen();
    route();
  }

  // ---------- Menü ----------
  const menu = $('[data-menu]');
  function openMenu() {
    if (!menu) return;
    if (menuCloseTimer) { clearTimeout(menuCloseTimer); menuCloseTimer = null; menu.classList.remove('is-closing'); }
    menu.hidden = false;
    document.body.classList.add('menu-open');
    $$('[data-menu-open]').forEach((b) => b.setAttribute('aria-expanded', 'true'));
    const first = $('.menu__nav a', menu);
    if (first) first.focus({ preventScroll: true });
  }
  let menuCloseTimer = null;
  function closeMenu() {
    if (!menu || menu.hidden || menuCloseTimer) return;
    document.body.classList.remove('menu-open');
    $$('[data-menu-open]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
    const finish = () => { menuCloseTimer = null; menu.classList.remove('is-closing'); menu.hidden = true; };
    if (reducedMotion()) { finish(); return; }
    menu.classList.add('is-closing');
    menuCloseTimer = setTimeout(finish, 200);
  }

  // ---------- Events ----------
  function events() {
    vpBind();
    $$('[data-link]').forEach((a) => { if (D.links[a.dataset.link]) a.href = D.links[a.dataset.link]; });
    $$('[data-me-name]').forEach((el) => { el.textContent = D.me.name; });

    

    $$('[data-menu-open]').forEach((b) => b.addEventListener('click', openMenu));
    $$('[data-menu-close]').forEach((b) => b.addEventListener('click', closeMenu));
    $$('[data-modal-close]').forEach((b) => b.addEventListener('click', closeModal));
    // Klick auf den dunklen Hintergrund (nicht aufs Fenster) schließt das Fenster
    modal?.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeMenu(); closeModal(); } });


    // Teilen über das System (Handy)
    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-share-native]');
      if (el) navigator.share({ title: el.dataset.shareTitle, url: el.dataset.shareNative }).catch(() => {});
    });

    // Suche: beim Tippen die Treffer neu zeigen
    document.addEventListener('input', (e) => {
      if (!e.target.matches('[data-suche-eingabe]')) return;
      const box = $('[data-suche-treffer]');
      if (box) box.innerHTML = sucheTreffer(e.target.value);
    });

    // Klicks, die überall vorkommen (Seiten und Sheets)
    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-open], [data-detail], [data-remind], [data-bell], [data-day], [data-pick-day], [data-rank], [data-fav], [data-theme-set], [data-lang-set], [data-skin-set], [data-icon-set]');
      if (!el) return;
      const ds = el.dataset;
      if (ds.skinSet) { setSkin(ds.skinSet); return; }
      if (ds.iconSet) { setAppIcon(ds.iconSet); return; }
      if (ds.open) openModal(ds.open);
      else if (ds.detail) openModal('training', ds.detail);
      else if (ds.remind) toggleReminder(ds.remind);
      else if ('bell' in ds) toggleBell();
      else if (ds.pickDay) { state.trainingDay = +ds.pickDay; closeModal(); renderTrainings(); }
      else if (ds.day) { state.trainingDay = +ds.day; renderTrainings(); }
      else if (ds.rank) {
        state.rank = ds.rank;
        store.set('tsg-rank', ds.rank);
        state.trainingDay = null;
        closeModal();
        renderTrainings();
        renderMe();
        const next = nextRank(ds.rank);
        toast(next ? t('Rang: {rank} – als Nächstes {next}', { rank: ds.rank, next: next.name }) : t('Rang: {rank}', { rank: ds.rank }));
      } else if (ds.themeSet) setTheme(ds.themeSet);
      else if (ds.langSet) {
        langMenu(false, { focus: false });
        setLanguage(ds.langSet).then(() => {
          const btn = $('[data-lang-toggle]');
          if (btn) btn.focus();
          toast(t('Sprache: {name}', { name: ds.langSet === 'auto' ? `${t('Automatisch')} (${langOf(lang).name})` : langOf(lang).name }));
        });
      }
      else if (ds.fav) {
        const name = ds.fav;
        if (state.favs.has(name)) state.favs.delete(name); else state.favs.add(name);
        store.set('tsg-favs', Array.from(state.favs));
        settingsChanged();
        el.setAttribute('aria-pressed', String(state.favs.has(name)));
        toast(state.favs.has(name) ? t('{name} gemerkt', { name: t(name) }) : t('{name} entfernt', { name: t(name) }));
      }
    });

    // Server-ID kopieren
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-copy]');
      if (!b) return;
      const done = () => toast(t('Server-ID kopiert'));
      if (navigator.clipboard) navigator.clipboard.writeText(b.dataset.copy).then(done, () => toast(b.dataset.copy));
      else toast(b.dataset.copy);
    });

    // Sprach-Dropdown
    document.addEventListener('click', (e) => {
      const box = $('[data-lang-picker]');
      const list = box && $('.dropdown__list', box);
      if (!list) return;
      if (e.target.closest('[data-lang-toggle]')) langMenu(list.hidden);
      else if (!box.contains(e.target)) langMenu(false, { focus: false });
    });
    document.addEventListener('keydown', (e) => {
      const box = e.target.closest && e.target.closest('[data-lang-picker]');
      if (!box) return;
      const opts = $$('[role="option"]', box);
      const i = opts.indexOf(e.target);
      if (e.target.matches('[data-lang-toggle]') && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); langMenu(true); return; }
      if (i < 0) return;
      const go = (k) => { e.preventDefault(); opts[(k + opts.length) % opts.length].focus(); };
      if (e.key === 'ArrowDown') go(i + 1);
      else if (e.key === 'ArrowUp') go(i - 1);
      else if (e.key === 'Home') go(0);
      else if (e.key === 'End') go(opts.length - 1);
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); langMenu(false); }
      else if (e.key === 'Tab') langMenu(false, { focus: false });
    });
    // Privatsphäre-Schalter
    document.addEventListener('change', (e) => {
      const sw = e.target.closest('[data-privacy-set]');
      if (sw) setPrivacy(sw.dataset.privacySet, sw.checked);
      const ns = e.target.closest('[data-notify-set]');
      if (ns) setNotify(ns.checked);
      const nk = e.target.closest('[data-notify-kind]');
      if (nk) setNotifyKind(nk.dataset.notifyKind, nk.checked);
      if (e.target.closest('[data-fx-motion]')) setMotion(e.target.checked);
      if (e.target.closest('[data-fx-haptics]')) setHaptics(e.target.checked);
      if (e.target.closest('[data-season-toggle]')) setSeason(e.target.checked);
    });
    document.addEventListener('click', (e) => { if (e.target.closest('[data-notify-test]')) testNotify(); });
    document.addEventListener('click', (e) => { const b = e.target.closest('[data-copy-script]'); if (b) copyGameScript(b); });

    // Server-Details: Tabs, Filter, Zug- und Bahnhofsdialog
    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-board-cat], [data-board-earlier], [data-board-later], [data-trip-mid], [data-sd-tab], [data-sd-cat], [data-sd-role], [data-trip], [data-station], [data-modal-back], [data-server-people], [data-player]');
      if (!el) return;
      const ds = el.dataset;
      const inModal = !!el.closest('[data-modal]');
      if (ds.boardCat) { state.board.cat = ds.boardCat; refreshModal(); }
      else if ('boardEarlier' in ds) { state.board.back = Math.min(120, state.board.back + 30); refreshModal(); }
      else if ('boardLater' in ds) { state.board.more += 12; refreshModal(); }
      else if ('tripMid' in ds) { state.tripMid = !state.tripMid; refreshModal(); }
      else if (ds.sdTab) { state.sdTab = ds.sdTab; renderServerDetail(); }
      else if (ds.sdCat) { state.sdCat = ds.sdCat; renderServerDetail(); }
      else if (ds.sdRole) { state.sdRole = ds.sdRole; renderServerDetail(); }
      else if (ds.trip) openModal('trip', ds.trip, { stack: inModal });
      else if (ds.station) openModal('station', ds.station, { stack: inModal });
      else if (ds.serverPeople) openModal('server-players', ds.serverPeople, { stack: inModal });
      else if (ds.player) openModal('player', ds.player, { stack: inModal });
      else if ('modalBack' in ds && modalStack.length) {
        const prev = modalStack.pop();
        modalView = prev;
        $('[data-modal-title]').textContent = modalTitle(prev);
        $('[data-modal-body]').innerHTML = modalBody(prev.name, prev.arg);
        $('[data-modal-panel]', modal).scrollTop = 0;
      }
    });

    // Karussell-Pfeile
    const rail = $('[data-rail="routes"]');
    const step = () => (rail && rail.firstElementChild ? rail.firstElementChild.offsetWidth + 14 : 240);
    if (rail) {
      $('[data-rail-prev="routes"]')?.addEventListener('click', () => rail.scrollBy({ left: -step() * 2, behavior: 'smooth' }));
      $('[data-rail-next="routes"]')?.addEventListener('click', () => rail.scrollBy({ left: step() * 2, behavior: 'smooth' }));
    }
    const tabs = $('[data-day-tabs]');
    $('[data-day-prev]')?.addEventListener('click', () => tabs.scrollBy({ left: -240, behavior: 'smooth' }));
    $('[data-day-next]')?.addEventListener('click', () => tabs.scrollBy({ left: 240, behavior: 'smooth' }));
    $('[data-all-toggle]')?.addEventListener('click', () => { state.showAll = !state.showAll; renderTrainings(); });
    // Training anbieten: Titel-Vorschau folgt der gewählten Rolle
    document.addEventListener('change', (e) => {
      if (!e.target.matches('[data-training-new] input[name="type"]')) return;
      const ziel = $('[data-tn-titel]');
      if (ziel) ziel.textContent = trainingsTitel(e.target.value);
    });
    // Trainings: Filter (Zeitraum, Rang)
    $('[data-tg-filter]')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-tg-filter-wahl]');
      if (!b) return;
      state.tgFilter = b.dataset.tgFilterWahl;
      renderTrainings();
    });

    // Netz: Richtung einer Strecke wechseln (Hin- und Rückfahrt)
    document.addEventListener('click', (e) => {
      const knopf = e.target.closest('[data-route-dir]');
      if (!knopf) return;
      state.routeDir = Number(knopf.dataset.routeDir);
      renderRoute();
    });
    // Spieler-Seite: Suchfeld filtert die Liste sofort
    document.addEventListener('input', (e) => {
      if (!e.target.matches('[data-spieler-suche]')) return;
      pl.suche = e.target.value;
      renderPlayers();
    });

    // Server
    $('[data-server-search]')?.addEventListener('input', (e) => { state.serverQuery = e.target.value; renderServers(); });
    $('[data-server-filter]')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-type]');
      if (!b) return;
      state.serverType = b.dataset.type;
      $$('[data-type]').forEach((x) => x.classList.toggle('is-active', x === b));
      renderServers();
    });

    // Statistiken
    $$('[data-range]').forEach((b) => b.addEventListener('click', () => {
      state.range = b.dataset.range;
      $$('[data-range]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
      renderChart();
    }));
    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => { if (state.page === 'statistiken') renderChart(); }, 120);
    });

    // Neuigkeiten & Karriere
    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-news-cat], [data-news-open], [data-apply-reset], [data-step-next], [data-step-prev], [data-step-to]');
      if (!el) return;
      const ds = el.dataset;
      if (ds.newsCat) {
        state.newsCat = ds.newsCat;
        renderNewsPage();
      } else if (ds.newsOpen) gehe(`#/news/${encodeURIComponent(ds.newsOpen)}`);
      else if ('stepNext' in ds || 'stepPrev' in ds || ds.stepTo) {
        const form = el.closest('form[data-apply]');
        const step = +form.dataset.step;
        if (ds.stepTo) applyGo(form, +ds.stepTo);
        else if ('stepPrev' in ds) applyGo(form, Math.max(1, step - 1));
        else if (applyCheck(form, step)) applyGo(form, Math.min(3, step + 1));
      }
      else if (ds.applyReset) {
        delete state.applications[ds.applyReset];
        store.set('tsg-applications', state.applications);
        toast(t('Bewerbung zurückgezogen'));
        if (state.jobApply) gehe(`#/karriere/${ds.applyReset}`);
        else renderCareer();
      }
    });

    document.addEventListener('input', (e) => {
      const target = e.target;
      const form = target.closest('form[data-apply]');
      if (!form) return;
      const field = target.closest('.f.has-error');
      if (field) clearFieldError(field);
      // Zeichen zählen, bis die Mindestlänge erreicht ist
      const q = target.closest('[data-q="long"]');
      const count = q && $('[data-count]', q);
      if (count) {
        const n = target.value.trim().length;
        count.textContent = n >= +count.dataset.count ? t('{n} Zeichen', { n }) : `${n} / ${count.dataset.count}`;
        count.classList.toggle('is-ok', n >= +count.dataset.count);
      }
    });
    // Enter in einem Feld blättert weiter statt abzusenden
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
      const form = e.target.closest('form[data-apply]');
      if (!form || +form.dataset.step === 3) return;
      e.preventDefault();
      const next = $('[data-step-next]', form);
      if (next) next.click();
    });
    document.addEventListener('change', (e) => {
      const form = e.target.closest('form[data-apply]');
      if (!form) return;
      const job = D.jobs.find((x) => x.id === form.dataset.apply);
      const field = e.target.closest('.f.has-error');
      if (field) clearFieldError(field);
      // Rang geändert: wählbare Bereiche neu anzeigen (alles bis zum eigenen Rang)
      if (e.target.name === 'rank' && job.areas) {
        const box = $('[data-areas]', form);
        const chosen = $('input[name="area"]:checked', box);
        box.innerHTML = areasHtml(job, e.target.value, chosen && chosen.value);
      }
    });

    // Privaten Server bearbeiten: Vorschau des Namens, Link-Feld nur bei „Über die App“
    document.addEventListener('input', (e) => {
      if (!e.target.matches('[data-pe-input]')) return;
      const name = $('[data-pe-name]', e.target.closest('form'));
      if (name) name.textContent = e.target.value.trim() || t('Privater Server');
    });
    document.addEventListener('change', (e) => {
      if (e.target.name !== 'join' || !e.target.closest('form[data-pserver-form]')) return;
      const box = $('[data-pe-link]', e.target.closest('form'));
      if (box) box.hidden = e.target.value !== 'app';
    });
    // Netz: Filter nach Art der Linie
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-net-filter-set]');
      if (!b) return;
      state.netFilter = b.dataset.netFilterSet;
      renderNet();
    });
    // Stellen verwalten
    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-job-edit], [data-job-apps], [data-rv-answers]');
      if (!el) return;
      const ds = el.dataset;
      if (ds.jobEdit) openModal('job-edit', ds.jobEdit);
      else if (ds.jobApps) { review.job = ds.jobApps; review.filter = 'all'; gehe('#/karriere/pruefen'); }
      else if (ds.rvAnswers) { review.answers = ds.rvAnswers; renderCareer(); }
    });
    document.addEventListener('change', (e) => {
      const sw = e.target.closest('[data-job-toggle]');
      if (!sw) return;
      const job = D.jobs.find((x) => x.id === sw.dataset.jobToggle);
      if (job) putJob(job.id, jobBody(job, { open: sw.checked }), sw.checked ? t('{name} ist jetzt offen', { name: t(job.title) }) : t('{name} ist jetzt geschlossen', { name: t(job.title) }));
    });
    // Bewerbungen prüfen
    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-rv-filter], [data-rv-job], [data-review], [data-announce]');
      if (!el) return;
      const ds = el.dataset;
      if (ds.rvFilter) { review.filter = ds.rvFilter; renderCareer(); }
      else if (ds.rvJob) { review.job = ds.rvJob; renderCareer(); }
      else if (ds.review) setReview(ds.review);
      else if ('announce' in ds) announceSelected();
    });

    // Trainings und Neuigkeiten erstellen/löschen
    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-training-del], [data-news-del], [data-news-edit], [data-nbtn-add], [data-nbtn-del]');
      if (!el) return;
      const ds = el.dataset;
      if (ds.trainingDel) deleteTraining(ds.trainingDel);
      else if (ds.newsEdit) openModal('news-edit', ds.newsEdit);
      else if (ds.newsDel) deleteNews(ds.newsDel);
      else if ('nbtnAdd' in ds) {
        const box = $('[data-nbtns]', el.closest('form'));
        if ($$('[data-nbtn]', box).length < 2) box.insertAdjacentHTML('beforeend', newsBtnRow());
        el.hidden = $$('[data-nbtn]', box).length >= 2;
      } else if ('nbtnDel' in ds) {
        const form = el.closest('form');
        el.closest('[data-nbtn]').remove();
        $('[data-nbtn-add]', form).hidden = false;
      }
    });
    document.addEventListener('change', (e) => {
      const form = e.target.closest('form[data-news-new]');
      if (!form) return;
      if (e.target.name === 'media') $$('[data-media-in]', form).forEach((x) => { x.hidden = x.dataset.mediaIn !== e.target.value; });
      if (e.target.name === 'btype') {
        // Text und Link passend zur Art vorschlagen, solange sie nicht selbst geändert wurden
        const row = e.target.closest('[data-nbtn]');
        const k = NEWS_BUTTONS[e.target.value];
        const label = $('[name="blabel"]', row);
        const url = $('[name="burl"]', row);
        if (!label.value || Object.values(NEWS_BUTTONS).some((b) => t(b.label) === label.value)) label.value = t(k.label);
        if (!url.value || Object.values(NEWS_BUTTONS).some((b) => b.url() && b.url() === url.value)) url.value = k.url();
      }
      if (e.target.name === 'file') {
        const file = e.target.files && e.target.files[0];
        const prev = $('[data-upload-preview]', form);
        if (file) { prev.src = URL.createObjectURL(file); prev.hidden = false; $('[data-upload-label]', form).textContent = file.name; }
      }
    });

    document.addEventListener('submit', (e) => {
      const jform = e.target.closest('form[data-job-form]');
      if (jform) { e.preventDefault(); saveJobForm(jform); return; }
      const psForm = e.target.closest('form[data-pserver-form]');
      if (psForm) {
        e.preventDefault();
        const f = psForm.elements;
        const body = {
          name: f.name.value, join: (psForm.querySelector('input[name="join"]:checked') || {}).value, link: f.link.value.trim(),
          show: (psForm.querySelector('input[name="show"]:checked') || {}).value || 'public',
          welcome: f.welcome.value,
        };
        const btn = $('button[type="submit"]', psForm);
        btn.disabled = true;
        api(`/api/pservers/${encodeURIComponent(psForm.dataset.pserverForm)}`, { method: 'PUT', body })
          .then(() => { toast(t('Gespeichert')); closeModal(); loadPservers(true); })
          .catch((err) => { btn.disabled = false; toast(err.message || t('Speichern fehlgeschlagen')); });
        return;
      }
      const tform = e.target.closest('form[data-training-new]');
      if (tform) { e.preventDefault(); submitTraining(tform); return; }
      const nform = e.target.closest('form[data-news-new]');
      if (nform) { e.preventDefault(); submitNews(nform); return; }
      const connect = e.target.closest('form[data-connect]');
      if (connect) { e.preventDefault(); connectRoblox(connect); return; }
      const form = e.target.closest('form[data-apply]');
      if (!form) return;
      e.preventDefault();
      submitApplication(form);
    });

    document.addEventListener('click', (e) => { if (e.target.closest('[data-roblox-login]')) robloxLogin(); });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('[data-disconnect]')) return;
      if (state.profile && state.profile.oauth) {
        // Dieses Gerät bekommt keine Nachrichten mehr für das Konto
        if (sessionToken()) unlinkPush().finally(() => api('/auth/logout', { method: 'POST' }).catch(() => {}).finally(() => signedOut(t('Abgemeldet'))));
        else signedOut(t('Abgemeldet'));
        return;
      }
      state.profile = null;
      store.set('tsg-profile', null);
      renderMe();
      if (state.page === 'einstellungen') renderSettings();
      refreshModal();
      toast(t('Verbindung zu Roblox getrennt'));
    });

    // App installieren (Chrome, Edge, Android); auf dem iPhone über „Zum Home-Bildschirm“
    let installEvent = null;
    const showInstall = (on) => $$('[data-install]').forEach((b) => { b.hidden = !on; });
    const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      installEvent = e;
      showInstall(true);
    });
    window.addEventListener('appinstalled', () => {
      installEvent = null;
      showInstall(false);
      toast(t('App installiert'));
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('[data-install]') || !installEvent) return;
      installEvent.prompt();
      installEvent.userChoice.finally(() => { installEvent = null; showInstall(false); });
    });
    if (/iPhone|iPad|iPod/.test(navigator.userAgent) && !standalone) $$('[data-install-ios]').forEach((el) => { el.hidden = false; });

    window.addEventListener('hashchange', navigate);
  }

  // ---------- Live-Takt ----------
  function tick() {
    const now = berlinNow();
    const clock = `${pad(now.h)}:${pad(now.m)}`;
    $$('[data-clock]').forEach((el) => { el.textContent = clock; });
    $$('[data-clock-full]').forEach((el) => { el.textContent = `${clock}:${pad(now.s)}`; });
    const ago = Math.round((Date.now() - state.updatedAt) / 1000);
    $$('[data-updated]').forEach((el) => { el.textContent = ago < 5 ? t('gerade eben') : t('vor {n} s', { n: ago }); });
  }

  let lastMinute = -1;
  function liveRefresh() {
    const now = berlinNow();
    if (now.abs === lastMinute && (Date.now() - state.updatedAt) < 20000) return;
    const minuteChanged = now.abs !== lastMinute;
    lastMinute = now.abs;
    state.updatedAt = Date.now();
    bind();
    // Echte Server und Spieler alle 30 Sekunden
    if (document.visibilityState === 'visible') {
      if (state.page === 'server' && liveMode()) { if (state.serverId) loadLiveDetail(state.serverId); else loadLive(); }
      if (state.page === 'spieler') ladeSpielerOnline(true);
      if (modalView && modalView.name === 'player' && pl.data[modalView.arg] && Date.now() - pl.data[modalView.arg].at > 30000) refreshModal();
      if (state.page === 'home' && liveMode()) loadLive();
    }
    if (!minuteChanged) return;
    if (['home', 'statistiken'].includes(state.page) && document.visibilityState === 'visible') loadGameStats();
    if (now.m === 0) applySeason();
    remindersTick();
    // Serverstatus der Trainings (offen / öffnet bald / geschlossen) jede Minute aktualisieren
    if (state.page === 'home') renderNextSteps();
    if (state.page === 'trainings' && modal.hidden) renderTrainings();
    if (modalView && modalView.name === 'training') refreshModal();
    if (state.page === 'server' && !liveMode()) {
      if (modal.hidden) RENDER.server();
      else if (modalView && (modalView.name === 'trip' || modalView.name === 'station')) refreshModal();
    }
  }

  // ---------- Für seite.js (Kopfleiste auf jeder Seite) ----------
  window.tsgThema = (modus) => setTheme(modus);
  window.tsgSprache = (code) => setLanguage(code).then(() => { if (window.tsgFarbschemaZeigen) window.tsgFarbschemaZeigen(); if (window.tsgSprachKnopfZeigen) window.tsgSprachKnopfZeigen(); });
  window.tsgT = (text) => t(text);
  // Die Suche in der Leiste (seite.js) holt ihre Treffer hier
  window.tsgSucheTreffer = (text) => sucheTreffer(text);

  // ---------- Für den TSG-Assistenten (assets/js/assistent.js und assets/ki/assistent.py) ----------
  // Der Assistent bekommt hier die aktuellen Daten der Seite (Trainings, Neuigkeiten, Strecken …)
  // und darf ein paar Dinge auslösen (Seite wechseln, Hell/Dunkel, Sprache).
  window.TSG_ASSISTENT = {
    kontext() {
      const r = rankOf(state.rank);
      return {
        seite: HIER,
        angemeldet: !!state.profile,
        name: state.profile ? (state.profile.displayName || state.profile.username) : '',
        rang: state.rank, rangKuerzel: r.prefix,
        online: Math.max(state.online || 0, (live.data && live.data.online) || 0),
        server: D.stats.servers || 0,
        mitglieder: D.stats.groupMembers || 0,
        darfTrainings: mayTrain(), darfNews: mayNews(),
        trainings: trainingsList({ all: true }).slice(0, 8).map((tn) => ({
          titel: t(tn.title || `${tn.type}-Training`), rang: tn.type, wann: `${relTime(tn.start)} · ${tn.time || hhmm(tn.start)} Uhr`,
          plaetze: `${tn.taken || 0}/${tn.slots}`, link: `trainings.html#/?t=${encodeURIComponent(tn.id)}`,
        })),
        news: newsItems().slice(0, 6).map((n) => ({ titel: t(n.title), datum: newsDate(n), text: excerpt(t(n.text), 220), link: seitenLink(newsHref(n)) })),
        strecken: D.routes.map((x) => ({ nr: x.no, linie: x.line, von: x.from, nach: x.to, km: x.km, dauer: x.dur, link: `netz.html#/${x.no}` })),
        stellen: D.jobs.map((j) => ({ titel: t(j.title), team: t(j.team), offen: jobOpen(j), link: `karriere.html#/${j.id}` })),
        raenge: D.ranks.map((x) => ({ name: x.name, kuerzel: x.prefix, bezeichnung: x.label, beschreibung: x.desc })),
        links: D.links,
      };
    },
    gehe: (link) => gehe(link),
    thema: (modus) => setTheme(modus),
    sprache: (code) => setLanguage(code),
    api: API,
    sitzung: () => sessionToken(),
  };

  // ---------- Start ----------
  // Offline-Fähigkeit als App (nur über http/https möglich)
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
  }
  $$('[data-year]').forEach((el) => { el.textContent = berlinNow().y; });
  let loginNote = null;
  applyGroupRank();
  setLanguage(langSetting(), { start: true }).then(async () => {
    loginNote = await oauthCallback();
    // Nach der Anmeldung zurück auf die Seite, auf der man vorher war (Hinweis für danach merken)
    const hierDatei = location.pathname.split('/').pop() || 'index.html';
    if (loginNote !== null && loginZurueck && loginZurueck.split('#')[0] !== hierDatei) {
      try { sessionStorage.setItem('tsg-login-note', loginNote); } catch (e) { /* ohne Hinweis */ }
      location.replace(loginZurueck);
      return 'weg';
    }
    if (loginNote === null) {
      try { loginNote = sessionStorage.getItem('tsg-login-note'); sessionStorage.removeItem('tsg-login-note'); } catch (e) { /* kein Speicher */ }
      if (loginNote) return;
    }
    if (loginNote === null) syncGroupRank().then(() => { renderMe(); if (state.page === 'trainings') renderTrainings(); });
  }).then((weiter) => {
    if (weiter === 'weg') return;
    events();
    renderMe();
    farbschemaSetzen();
    route();
    if (loginNote === 'ok' && state.profile) {
      const r = rankOf(state.rank);
      toast(state.rankFromGroup ? t('Angemeldet als {name} · Rang: [{prefix}] {rank}', { name: state.profile.displayName, prefix: r.prefix, rank: r.name })
        : t('Angemeldet als {name}', { name: state.profile.displayName }));
    } else if (loginNote) toast(loginNote);
    else if (needsReLogin()) toast(t('Deine Anmeldung ist abgelaufen. Bitte melde dich neu mit Roblox an.'));
    remindersTick();
    // Echte Daten: Inhalte und Einstellungen vom Backend, Zahlen von Roblox und Discord
    loadContent();
    loadMe();
    loadStats();
    let lastSync = Date.now();
    const sync = () => { lastSync = Date.now(); loadContent(); loadMe(); };
    setInterval(() => { if (document.visibilityState === 'visible') sync(); }, 120000);
    setInterval(loadStats, 600000);
    // Zurück in die App (z. B. auf einem anderen Gerät etwas geändert): gleich abgleichen
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - lastSync > 15000) sync(); });
    applySeason();
    applyAppIcon();
    tick();
    lastMinute = berlinNow().abs;
    setInterval(tick, 1000);
    setInterval(liveRefresh, 1000);
    // „Automatisch“: ändert sich die Gerätesprache, wechselt die Seite mit
    window.addEventListener('languagechange', () => { if (langSetting() === 'auto') setLanguage('auto'); });
  });
})();
