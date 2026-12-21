/* Train Sim Germany – Service Worker
   Die App funktioniert auch offline. Online wird immer zuerst das Netz gefragt,
   damit Änderungen an der Seite sofort ankommen. */
const CACHE = 'tsg-v41';
const SHELL = [
  './',
  'index.html',
  // Jede Seite ist eine eigene Datei (wie bei der MVB)
  'trainings.html',
  'server.html',
  'spieler.html',
  'statistiken.html',
  'neuigkeiten.html',
  'netz.html',
  'faq.html',
  'team.html',
  'karriere.html',
  'einstellungen.html',
  'symbole.html',
  'privacy.html',
  'terms.html',
  'manifest.webmanifest',
  // Aussehen: Bausteine der App, Farben und MVB-Design, eigene TSG-Teile
  'assets/css/systeme.css',
  'assets/css/systeme-seiten.css',
  'assets/css/variables.css',
  'assets/css/style.css',
  'assets/css/tsg.css',
  'assets/img/lines-bg.svg',
  'assets/img/logo-white.svg',
  'assets/css/icons.css',
  'assets/js/seite.js',
  'assets/js/bausteine.js',
  'assets/js/config.js',
  'assets/js/data.js',
  'assets/js/legal.js',
  'assets/js/symbole.js',
  'assets/js/symbol-download.js',
  'assets/js/app.js',
  'assets/js/assistent.js',
  'assets/ki/assistent.py',
  'assets/img/logo.svg',
  'assets/img/favicon.svg',
  'assets/icons/icon-192.png',
  'assets/icons/badge-96.png',
  'assets/fonts/rubik-latin-wght-normal.woff2',
  'assets/fonts/rubik-latin-ext-wght-normal.woff2',
  'assets/fonts/phosphor-regular.woff2',
  'assets/fonts/phosphor-fill.woff2',
  'assets/fonts/simple-icons.woff2',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  // Rückkehr vom Roblox-Login (?code=…) nicht zwischenspeichern
  if (url.search) return;
  // Videos werden in Teilen geladen (Range) und nicht zwischengespeichert
  if (req.headers.has('range') || req.destination === 'video') return;
  e.respondWith(fetch(req)
    .then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return res;
    })
    .catch(() => caches.match(req, { ignoreSearch: true })
      .then((hit) => hit || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});

// ---------- Benachrichtigungen (Web-Push vom Backend, auch wenn die App geschlossen ist) ----------
const LINE = '━━━━━━━━━━━━━━━━';

// Nachrichten von Personen: „[TSG] Name“, darunter die Nachricht.
// Alles andere: „Train Sim Germany“, darunter eine Linie, dann Betreff und Nachricht.
function shape(d) {
  if (d.style === 'person') return { title: d.title || 'Train Sim Germany', body: d.body || '' };
  const subject = d.title && d.title !== 'Train Sim Germany' ? d.title : '';
  return { title: 'Train Sim Germany', body: [LINE, subject, d.body].filter(Boolean).join('\n') };
}
function actionsOf(d) {
  if (Array.isArray(d.actions)) {
    return d.actions.filter((a) => a && a.action && a.title).slice(0, 2)
      .map((a) => ({ action: a.action, title: a.title, ...(a.type === 'text' ? { type: 'text', placeholder: a.placeholder || '' } : {}) }));
  }
  return d.join ? [{ action: 'join', title: d.joinLabel || 'Beitreten' }] : [];
}

// Jede Push-Nachricht wird eine echte Benachrichtigung des Geräts (Mitteilungszentrale, Sperrbildschirm) –
// auch wenn die App gerade offen ist. Die offene App aktualisiert nur still ihre Liste.
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    open.forEach((c) => c.postMessage({ type: 'tsg-push', tag: d.tag || '' }));
    const n = shape(d);
    await self.registration.showNotification(n.title, {
      body: n.body,
      icon: d.icon || 'assets/icons/icon-192.png',
      badge: 'assets/icons/badge-96.png',
      renotify: !!d.tag,
      timestamp: Date.now(),
      tag: d.tag || undefined,
      lang: d.lang || 'de',
      vibrate: d.style === 'person' ? [120, 60, 120] : [200],
      data: { url: d.url || './', join: d.join || null },
      actions: actionsOf(d),
    });
  })());
});

async function openUrl(url) {
  const target = new URL(url || './', self.registration.scope).href;
  const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const open = list.find((c) => c.url.startsWith(self.registration.scope));
  if (open) return open.focus().then((c) => (c && c.navigate ? c.navigate(target) : null));
  return self.clients.openWindow(target);
}

// Tippen auf die Benachrichtigung oder einen Knopf
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const data = e.notification.data || {};
  // „Beitreten“ startet Roblox (im richtigen Server)
  if (e.action === 'join' && data.join) {
    e.waitUntil(self.clients.openWindow(data.join));
    return;
  }
  e.waitUntil(openUrl(data.url));
});
