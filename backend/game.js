/*
 * Train Sim Germany – was gerade im Spiel passiert: laufende Server, wer was macht, Statistik
 *
 * Das Spiel (game/TSGAppSync.server.lua) meldet bei jedem Abgleich zusätzlich:
 *   activity: [{ userId, name, displayName, role, line, train, destination, nextStop, vehicle, station }]
 *             Rolle = Team im Spiel, der Rest kommt aus Attributen am Spieler (TSG_Line, TSG_Train, …)
 *   teams:    [{ name, color, order }]   Teams mit dem Attribut „Extern“ (Farbe = TeamColor, order = Zahl für die Reihenfolge)
 *             – so zeigt die App jede Rolle mit ihrer Farbe aus dem Spiel, auch leere Teams. Team mit order 2 = Abfertigung.
 *   trips:    [{ userId, route, vehicle, cat, km, delay }]   beendete Fahrten
 * Daraus entstehen die Server-Seite, „Spieler“ und die Statistik. Was das Spiel nicht meldet, bleibt bei 0.
 *
 *   game:servers     → { <jobId>: { at, since, players, max, version, private, privateId, online, who, teams, acc, flushed, place, main, placeName } }
 *                      place = placeId des Orts, main = Hauptspiel (true) oder Sub-Game (false)
 *   pstats:<userId>  → eigene Statistik { minutes, trips, km, punctual, routes, vehicles, days, first, last }
 *   gstats:<Tag>     → ein Tag (Berlin) { trips, km, punctual, cats, routes: { R001: { n, ok, km } } }
 *   gstats:total     → { trips, km, punctual, visits, players }   visits = Beitritte auf Servern, players = verschiedene Spieler
 *   game:teams       → letzter Stand der Teams aus dem Spiel { at, teams, names, script } (auch wenn gerade kein Server läuft)
 *   seen:<userId>    → 1, sobald jemand zum ersten Mal auf einem Server war (für „verschiedene Spieler“)
 *   hist:online      → [[Stunde seit 1970, höchste Spielerzahl], …] der letzten 31 Tage
 *   avatar:<userId>  → Profilbild (6 Std.)
 */
import { clip } from './lib.js';
import { usersApi, thumbsApi, getJson, groupRole } from './roblox.js';
import { pserverView } from './pservers.js';
import { ortAusMeldung } from './trainingsort.js';

const FRESH = 3 * 60000;
const FLUSH = 10 * 60000;
const PUNCTUAL = 6; // weniger als 6 Minuten Verspätung = pünktlich

// Rollen im Spiel, von unten nach oben
export const GAME_ROLES = ['Passenger', 'Learning Driver', 'Qualified Driver', 'Platform Staff', 'Conductor', 'Signaller', 'Supervisor'];
const ROLE_WORDS = [
  ['Supervisor', /supervisor|aufsicht|manager|director|engineer|public relations|moderat|admin/],
  ['Signaller', /signal|stellwerk|fahrdienst|dispatch/],
  ['Conductor', /conductor|zugbegleit|schaffner|guard/],
  ['Platform Staff', /platform|bahnsteig/],
  ['Learning Driver', /learning|trainee|azubi|ausbildung/],
  ['Qualified Driver', /driver|lokf|fahrer/],
];
export function gameRole(team) {
  const s = String(team || '').toLowerCase();
  const hit = ROLE_WORDS.find(([, re]) => re.test(s));
  return hit ? hit[0] : 'Passenger';
}
// Teams aus dem Spiel: Name, Farbe (#RRGGBB) und Zahl für die Reihenfolge (1 zuerst, ohne Zahl ans Ende); null = keine
export function cleanTeams(list) {
  if (!Array.isArray(list)) return null;
  const seen = new Set();
  const out = [];
  for (const x of list.slice(0, 40)) {
    const name = txt(x && x.name, 40);
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    const hex = String((x && x.color) || '').replace(/^#/, '');
    const order = Number(x && x.order);
    out.push({ name, color: /^[0-9a-f]{6}$/i.test(hex) ? `#${hex.toUpperCase()}` : null, order: x.order != null && Number.isFinite(order) ? Math.max(-999, Math.min(999, order)) : null });
  }
  // Noch kein Team mit „Extern“: wie bisher feste Rollen
  if (!out.length) return null;
  return out.sort((a, b) => (a.order ?? 1e9) - (b.order ?? 1e9) || a.name.localeCompare(b.name));
}
const cleanNames = (list) => (Array.isArray(list) ? [...new Set(list.slice(0, 60).map((x) => txt(x, 40)).filter(Boolean))] : null);
// Letzter bekannter Stand der Teams (für Server mit altem Skript und wenn gerade niemand spielt)
export async function knownTeams(store) {
  const k = await store.get('game:teams');
  return k && Array.isArray(k.teams) && k.teams.length ? k.teams : null;
}
// Besuche selbst zählen (Roblox zeigt sie für private oder nicht freigegebene Spiele nicht): jeder Beitritt auf einem
// Server = 1 Besuch, dazu verschiedene Spieler
async function countVisits(store, ids, t) {
  if (!ids.length) return;
  const day = dayKey(t);
  const g = (await store.get(`gstats:${day}`)) || { trips: 0, km: 0, punctual: 0, cats: {}, routes: {} };
  const total = (await store.get('gstats:total')) || { trips: 0, km: 0, punctual: 0 };
  g.visits = (g.visits || 0) + ids.length;
  total.visits = (total.visits || 0) + ids.length;
  for (const id of ids) {
    if (await store.get(`seen:${id}`)) continue;
    await store.put(`seen:${id}`, 1);
    total.players = (total.players || 0) + 1;
  }
  await store.put(`gstats:${day}`, g, { ttl: 40 * 86400 });
  await store.put('gstats:total', total);
}
// Team, dessen Spieler Bahnhöfe abfertigen (Attribut mit der Zahl 2)
export const DISPATCH_ORDER = 2;
const CATS = ['ice', 'ec', 'ic', 'ire', 're', 'rb', 's', 'g'];
const txt = (v, n) => clip(v, n).replace(/[\u0000-\u001f]/g, '').trim() || null;
const round1 = (n) => Math.round(n * 10) / 10;
export const dayKey = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));

// Was jeder Spieler gerade macht (nur Spieler, die auf diesem Server sind)
export function cleanWho(list, online) {
  const ok = new Set(online);
  const out = new Map();
  for (const a of (Array.isArray(list) ? list : []).slice(0, 200)) {
    const id = String((a && a.userId) || '');
    if (!ok.has(id) || out.has(id)) continue;
    out.set(id, {
      id, name: /^[A-Za-z0-9_]{2,20}$/.test(a.name || '') ? a.name : null, dn: txt(a.displayName, 32), role: gameRole(a.role), team: txt(a.role, 40),
      line: txt(a.line, 14), train: txt(a.train, 20), dest: txt(a.destination, 48), next: txt(a.nextStop, 48),
      veh: txt(a.vehicle, 32), at: txt(a.station, 48),
    });
  }
  online.forEach((id) => { if (!out.has(id)) out.set(id, { id, role: 'Passenger' }); });
  return [...out.values()];
}

// ---------- Eigene Statistik ----------
const emptyStats = () => ({ minutes: 0, trips: 0, km: 0, punctual: 0, routes: {}, vehicles: {}, days: {}, first: null, last: null });
async function updateStats(store, id, fn) {
  const s = { ...emptyStats(), ...((await store.get(`pstats:${id}`)) || {}) };
  fn(s);
  const keep = Object.keys(s.days).sort().slice(-14);
  s.days = Object.fromEntries(keep.map((k) => [k, s.days[k]]));
  await store.put(`pstats:${id}`, s, { ttl: 400 * 86400 });
}
// Spielzeit gutschreiben (wer den Server verlassen hat, alle 10 Minuten alle anderen)
async function flushTime(store, acc, ids, t) {
  for (const id of ids) {
    const sec = acc[id] || 0;
    delete acc[id];
    await updateStats(store, id, (s) => {
      const min = sec / 60;
      const d = dayKey(t);
      s.minutes = round1(s.minutes + min);
      if (min > 0) s.days[d] = round1((s.days[d] || 0) + min);
      s.first = s.first || t - sec * 1000;
      s.last = t;
    });
  }
}
export async function playerStats(store, id) {
  const s = await store.get(`pstats:${id}`);
  return s ? { ...emptyStats(), ...s } : emptyStats();
}

// Beendete Fahrten: eigene Statistik, Tag und Gesamt
function cleanTrips(list, catalog) {
  return (Array.isArray(list) ? list : []).slice(0, 100).map((x) => {
    const userId = String((x && x.userId) || '');
    if (!/^\d{1,20}$/.test(userId)) return null;
    const veh = txt(x.vehicle, 32);
    const train = veh && catalog.trains.find((c) => c.id === veh);
    const cat = CATS.includes(x.cat) ? x.cat : train ? train.cat : null;
    const route = /^R\d{3}$/.test(x.route || '') ? x.route : null;
    return { userId, veh, cat, route, km: Math.max(0, Math.min(2000, +x.km || 0)), delay: Math.max(0, Math.min(600, +x.delay || 0)) };
  }).filter(Boolean);
}
async function recordTrips(store, trips, t) {
  if (!trips.length) return;
  const day = dayKey(t);
  const g = (await store.get(`gstats:${day}`)) || { trips: 0, km: 0, punctual: 0, cats: {}, routes: {} };
  const total = (await store.get('gstats:total')) || { trips: 0, km: 0, punctual: 0 };
  for (const tr of trips) {
    const ok = tr.delay < PUNCTUAL;
    g.trips += 1; g.km = round1(g.km + tr.km); g.punctual += ok ? 1 : 0;
    total.trips += 1; total.km = round1(total.km + tr.km); total.punctual += ok ? 1 : 0;
    if (tr.cat) g.cats[tr.cat] = (g.cats[tr.cat] || 0) + 1;
    if (tr.route) {
      const r = g.routes[tr.route] || (g.routes[tr.route] = { n: 0, ok: 0, km: 0 });
      r.n += 1; r.ok += ok ? 1 : 0; r.km = round1(r.km + tr.km);
    }
    await updateStats(store, tr.userId, (s) => {
      s.trips += 1; s.km = round1(s.km + tr.km); s.punctual += ok ? 1 : 0;
      if (tr.route) s.routes[tr.route] = (s.routes[tr.route] || 0) + 1;
      if (tr.veh) s.vehicles[tr.veh] = (s.vehicles[tr.veh] || 0) + 1;
      s.first = s.first || t;
      s.last = t;
    });
  }
  await store.put(`gstats:${day}`, g, { ttl: 40 * 86400 });
  await store.put('gstats:total', total);
}

/*
 * Abgleich eines Servers: Stand speichern, Spielzeit zählen, Fahrten verbuchen.
 * servers = game:servers (wird hier geändert und vom Aufrufer gespeichert)
 */
export async function recordServer(store, servers, jobId, sv, body, online, catalog, t) {
  const prev = servers[jobId] || null;
  const acc = { ...((prev && prev.acc) || {}) };
  // Spielzeit seit dem letzten Abgleich (höchstens 2 Minuten, falls einer ausgefallen ist)
  if (prev) {
    const sec = Math.max(0, Math.min(120, (t - prev.at) / 1000));
    online.forEach((id) => { if ((prev.online || []).includes(id)) acc[id] = Math.round((acc[id] || 0) + sec); });
  }
  const left = prev ? (prev.online || []).filter((id) => !online.includes(id)) : [];
  const joined = online.filter((id) => !prev || !(prev.online || []).includes(id));
  let flushed = (prev && prev.flushed) || t;
  if (sv.closing) {
    await flushTime(store, acc, [...new Set([...online, ...left])], t);
    delete servers[jobId];
  } else {
    await flushTime(store, acc, left, t);
    if (t - flushed > FLUSH) { await flushTime(store, acc, online.filter((id) => acc[id]), t); flushed = t; }
    online.forEach((id) => { if (!(id in acc)) acc[id] = 0; });
    servers[jobId] = {
      at: t, since: (prev && prev.since) || t, players: Math.max(0, Math.round(+sv.players || online.length)), max: Math.max(0, Math.round(+sv.max || 0)),
      version: Math.round(+sv.version) || null, private: sv.private === true, privateId: sv.privateId ? clip(sv.privateId, 64) : null,
      online, who: cleanWho(body.activity, online), teams: cleanTeams(body.teams), script: Math.round(+sv.script) || null, acc, flushed,
      // Ort: placeId, Hauptspiel oder Sub-Game, Name des Orts (für Trainings, siehe trainingsort.js)
      ...ortAusMeldung(sv),
    };
  }
  // Was das Spiel zu Teams meldet, merken – auch leer (dann zeigt die App dem Team, woran es liegt)
  if (Array.isArray(body.teams) && !sv.closing) {
    // keys: was am Team hängt (Attribute, Werte-Objekte) – zeigt dem Team, warum z. B. die Zahl fehlt
    const keys = Object.fromEntries(body.teams.slice(0, 40).filter((x) => x && txt(x.name, 40)).map((x) => [txt(x.name, 40), cleanNames(x.keys) || []]));
    await store.put('game:teams', { at: t, teams: cleanTeams(body.teams) || [], names: cleanNames(body.teamNames) || [], keys, script: Math.round(+sv.script) || null, jobId });
  }
  await countVisits(store, sv.closing ? [] : joined, t);
  await recordTrips(store, cleanTrips(body.trips, catalog), t);
  // Wer kam, wer ging (mit Namen) – für Automationen in Server-Chats (chat.js → gameEvents)
  const names = new Map([...((prev && prev.who) || []), ...((servers[jobId] && servers[jobId].who) || [])].map((w) => [w.id, w]));
  const pick = (id) => { const w = names.get(id) || {}; return { id, name: w.name || null, dn: w.dn || null }; };
  return { joined: (sv.closing ? [] : joined).map(pick), left: (sv.closing ? [...new Set([...online, ...left])] : left).map(pick) };
}

// Server, die seit 10 Minuten nichts gemeldet haben: Spielzeit gutschreiben und entfernen
export async function dropStale(store, servers, t) {
  for (const [jobId, s] of Object.entries(servers)) {
    if (t - s.at < 600000) continue;
    await flushTime(store, s.acc || {}, Object.keys(s.acc || {}), s.at);
    delete servers[jobId];
  }
}

// ---------- Profilbilder und Namen von Roblox (zwischengespeichert) ----------
export async function robloxNames(store, env, ids) {
  return namesOf(store, env, ids);
}
export async function avatarsOf(store, env, ids) {
  const out = {};
  const miss = [];
  for (const id of [...new Set(ids.map(String))].filter((x) => /^\d{1,20}$/.test(x)).slice(0, 200)) {
    const v = await store.get(`avatar:${id}`);
    if (v) out[id] = v; else miss.push(id);
  }
  for (let i = 0; i < miss.length; i += 100) {
    try {
      const r = await getJson(`${thumbsApi(env)}/v1/users/avatar-headshot?userIds=${miss.slice(i, i + 100).join(',')}&size=150x150&format=Png&isCircular=false`);
      for (const x of r.data || []) {
        if (x.state !== 'Completed' || !x.imageUrl) continue;
        out[String(x.targetId)] = x.imageUrl;
        await store.put(`avatar:${x.targetId}`, x.imageUrl, { ttl: 6 * 3600 });
      }
    } catch (e) { /* ohne Bilder */ }
  }
  return out;
}
async function namesOf(store, env, ids) {
  const out = {};
  const miss = [];
  for (const id of ids) {
    const v = await store.get(`rbxname:${id}`);
    if (v) out[id] = v; else miss.push(id);
  }
  for (let i = 0; i < miss.length; i += 100) {
    try {
      const r = await getJson(`${usersApi(env)}/v1/users`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ userIds: miss.slice(i, i + 100).map(Number), excludeBannedUsers: false }),
      });
      for (const u of r.data || []) {
        const v = { username: u.name, displayName: u.displayName || u.name };
        out[String(u.id)] = v;
        await store.put(`rbxname:${u.id}`, v, { ttl: 86400 });
      }
    } catch (e) { /* ohne Namen */ }
  }
  return out;
}
// ---------- Für die App ----------
async function liveMap(store) {
  const all = (await store.get('game:servers')) || {};
  const t = Date.now();
  return Object.entries(all).filter(([, s]) => t - s.at < FRESH);
}
function roleCounts(who) {
  const roles = Object.fromEntries(GAME_ROLES.map((r) => [r, 0]));
  who.forEach((x) => { roles[x.role] = (roles[x.role] || 0) + 1; });
  return roles;
}
// Team zuerst (Supervisor … Passenger), sonst in der Reihenfolge des Spiels
const byRole = (who) => [...who].sort((a, b) => GAME_ROLES.indexOf(b.role) - GAME_ROLES.indexOf(a.role));
const person = (x) => ({ id: x.id, name: x.name || null, dn: x.dn || null, role: x.role, team: x.team || null, line: x.line || null, train: x.train || null, dest: x.dest || null, next: x.next || null, veh: x.veh || null, at: x.at || null });
// Züge auf dem Server: alles, was Fahrer mit Linie oder Zugnummer melden
function trainsOf(who) {
  const map = new Map();
  who.filter((x) => x.line || x.train).forEach((x) => {
    const key = x.train || `${x.line}>${x.dest || ''}`;
    if (!map.has(key)) map.set(key, { key, line: x.line, train: x.train, dest: x.dest, next: x.next, veh: x.veh, crew: [] });
    map.get(key).crew.push({ id: x.id, role: x.role, team: x.team || null });
  });
  return [...map.values()];
}
const pserverLite = (p) => (p ? { id: p.id, name: p.name, ownerName: p.ownerName, mine: p.mine, member: p.member, canJoin: p.canJoin, link: p.link, join: p.join, access: p.access } : null);

// Teams des Servers mit Spielerzahl (null = das Spiel meldet noch keine Teams, dann gelten die festen Rollen)
const sameTeam = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase();
function teamsOf(s, who, known) {
  const list = Array.isArray(s.teams) ? s.teams : known;
  if (!Array.isArray(list)) return null;
  return list.map((x) => ({ ...x, n: who.filter((w) => sameTeam(w.team, x.name)).length }));
}
// Reihenfolge der Teams: wer in einem gemeldeten Team ist, steht in dessen Reihenfolge, die anderen danach
function byTeam(who, teams) {
  const rank = (w) => { const i = teams.findIndex((x) => sameTeam(x.name, w.team)); return i < 0 ? 1e6 : i; };
  return [...who].sort((a, b) => rank(a) - rank(b));
}
function serverOut(jobId, s, p, full, known = null) {
  const who = s.who || (s.online || []).map((id) => ({ id, role: 'Passenger' }));
  const teams = teamsOf(s, who, known);
  const people = teams ? byTeam(who, teams) : byRole(who);
  return {
    id: jobId, private: !!s.private, players: s.players, max: s.max, version: s.version, since: s.since || s.at, at: s.at,
    roles: roleCounts(who), teams, trains: trainsOf(who).length, people: (full ? people : people.slice(0, 3)).map(person),
    ...(full ? { trainList: trainsOf(who) } : {}),
    ...(s.private ? { pserver: pserverLite(p) } : {}),
  };
}
async function visibleServers(store, user) {
  const cache = new Map();
  const out = [];
  for (const [jobId, s] of await liveMap(store)) {
    let p = null;
    if (s.private) {
      const rec = s.privateId ? await store.get(`pserver:${s.privateId}`) : null;
      p = rec ? await pserverView(store, rec, user, cache) : null;
      if (!p) { out.push({ jobId, s, hidden: true }); continue; }
    }
    out.push({ jobId, s, p });
  }
  return out;
}

// Auf welchem Server ist ein Spieler gerade (aus Sicht von viewer, z. B. für Einladungen)? null = nicht im Spiel
export async function serverOf(store, viewer, sub) {
  for (const x of await visibleServers(store, viewer)) {
    if (!(x.s.online || []).includes(sub)) continue;
    return x.hidden ? { id: x.jobId, private: true, hidden: true } : { id: x.jobId, private: !!x.s.private, pserver: pserverLite(x.p), players: x.s.players, max: x.s.max };
  }
  return null;
}

// Alle Teams über alle laufenden Server: Farbe und Reihenfolge vom zuletzt gemeldeten Server, Spieler zusammengezählt
function allTeams(list, known = null) {
  const map = new Map((known || []).map((x) => [x.name.toLowerCase(), { ...x, n: 0 }]));
  for (const s of [...list].sort((a, b) => a.at - b.at)) {
    const who = s.who || [];
    for (const x of s.teams || []) {
      const k = x.name.toLowerCase();
      const old = map.get(k);
      map.set(k, { name: x.name, color: x.color, order: x.order, n: (old ? old.n : 0) + who.filter((w) => sameTeam(w.team, x.name)).length });
    }
    // Server mit altem Skript: Spieler den bekannten Teams zuordnen
    if (!Array.isArray(s.teams)) {
      for (const [k, x] of map) x.n += who.filter((w) => w.team && w.team.toLowerCase() === k).length;
    }
  }
  return [...map.values()].sort((a, b) => (a.order ?? 1e9) - (b.order ?? 1e9) || a.name.localeCompare(b.name));
}
// Spieler je Rolle über alle Server (feste Rollen, aus dem Teamnamen abgeleitet) und je Teamname
function liveRoles(list) {
  const roles = Object.fromEntries(GAME_ROLES.map((r) => [r, 0]));
  const teams = {};
  list.forEach((s) => (s.who || []).forEach((w) => {
    roles[w.role] = (roles[w.role] || 0) + 1;
    if (w.team) teams[w.team] = (teams[w.team] || 0) + 1;
  }));
  return { roles, byTeam: teams };
}

// GET /api/servers – alle laufenden Server, die man sehen darf
export async function serversView(store, env, user) {
  const list = await visibleServers(store, user);
  const known = await knownTeams(store);
  const shown = list.filter((x) => !x.hidden).map((x) => serverOut(x.jobId, x.s, x.p, false, known))
    .sort((a, b) => a.private - b.private || b.players - a.players);
  const avatars = await avatarsOf(store, env, shown.flatMap((s) => s.people.map((x) => x.id)));
  return { servers: shown, avatars, teams: allTeams(list.map((x) => x.s), known), online: list.reduce((n, x) => n + (x.s.players || 0), 0), hidden: list.filter((x) => x.hidden).length, at: Date.now() };
}

// GET /api/servers/<jobId> – ein Server mit allen Spielern und Zügen
export async function serverDetail(store, env, user, jobId) {
  const hit = (await visibleServers(store, user)).find((x) => x.jobId === jobId && !x.hidden);
  if (!hit) throw Object.assign(new Error('not_found'), { status: 404 });
  const sv = serverOut(hit.jobId, hit.s, hit.p, true, await knownTeams(store));
  return { server: sv, avatars: await avatarsOf(store, env, sv.people.map((x) => x.id)) };
}

// POST /api/players/status { ids } – verfolgte Spieler: Name, Bild und ihre Zugfahrt (Linie, Zug, Ziel, nächster Halt).
// Mehr nicht: kein Server, keine Rolle, kein „zuletzt gesehen“. Fahrten auf versteckten privaten Servern bleiben verborgen.
export async function playersStatus(store, env, user, body) {
  const ids = [...new Set((Array.isArray(body.ids) ? body.ids : []).map(String))].filter((x) => /^\d{1,20}$/.test(x)).slice(0, 100);
  const where = new Map();
  for (const x of await visibleServers(store, user)) (x.s.who || []).forEach((w) => { if (ids.includes(w.id)) where.set(w.id, { ...x, w }); });
  const [names, avatars] = await Promise.all([namesOf(store, env, ids), avatarsOf(store, env, ids)]);
  const out = [];
  for (const id of ids) {
    const n = names[id] || {};
    const hit = where.get(id);
    const w = hit && !hit.hidden ? hit.w : null;
    out.push({
      userId: id, username: n.username || (w && w.name) || null, displayName: n.displayName || (w && w.dn) || n.username || null,
      avatar: avatars[id] || null, me: !!user && user.sub === id,
      trip: w && (w.line || w.train) ? { line: w.line || null, train: w.train || null, dest: w.dest || null, next: w.next || null, veh: w.veh || null } : null,
    });
  }
  return { players: out, at: Date.now() };
}

// GET /api/players/online – alle Spieler, die gerade im Spiel sind (Spieler-Seite, von A bis Z sortiert).
// Pro Spieler: Name, Profilbild, Rang in der Roblox-Gruppe, Rolle im Spiel und die Zugfahrt.
// Spieler auf versteckten privaten Servern stehen nicht in der Liste.
export async function playersOnline(store, env, user) {
  const seen = new Map();
  for (const x of await visibleServers(store, user)) {
    if (x.hidden) continue;
    (x.s.who || []).forEach((w) => { if (w && /^\d{1,20}$/.test(String(w.id)) && !seen.has(String(w.id))) seen.set(String(w.id), w); });
  }
  const ids = [...seen.keys()].slice(0, 200);
  const [names, avatars, ranks] = await Promise.all([namesOf(store, env, ids), avatarsOf(store, env, ids), ranksOf(store, env, ids)]);
  const players = ids.map((id) => {
    const w = seen.get(id);
    const n = names[id] || {};
    return {
      userId: id, username: n.username || w.name || null, displayName: n.displayName || w.dn || n.username || w.name || null,
      avatar: avatars[id] || null, rank: ranks[id] || null, role: w.role || null, team: w.team || null,
      trip: w.line || w.train ? { line: w.line || null, train: w.train || null, dest: w.dest || null, next: w.next || null, veh: w.veh || null } : null,
    };
  });
  players.sort((a, b) => String(a.displayName || a.username || '').localeCompare(String(b.displayName || b.username || ''), 'de', { sensitivity: 'base' }));
  return { players, at: Date.now() };
}

// Rang in unserer Roblox-Gruppe (z. B. „Supervisor“), 6 Stunden zwischengespeichert.
// Pro Aufruf höchstens 25 neue Abfragen bei Roblox – der Rest kommt beim nächsten Laden dazu.
async function ranksOf(store, env, ids) {
  const out = {};
  let fragen = 25;
  for (const id of ids) {
    const v = await store.get(`prank:${id}`);
    if (v) { out[id] = v === '-' ? null : v; continue; }
    if (fragen-- <= 0) continue;
    try {
      const r = await groupRole(env, id);
      const name = r && r.app !== 'Guest' ? r.app : null;
      out[id] = name;
      await store.put(`prank:${id}`, name || '-', { ttl: 6 * 3600 });
    } catch (e) { /* Roblox nicht erreichbar: ohne Rang anzeigen */ }
  }
  return out;
}

// GET /api/gamestats – Statistik aus dem Spiel (alles 0, solange nichts gemeldet wurde)
export async function gameStats(store) {
  const t = Date.now();
  const days = [];
  for (let i = 0; i < 7; i++) days.push(dayKey(t - i * 86400000));
  const week = { trips: 0, km: 0, punctual: 0, routes: {} };
  let today = null;
  for (const d of days) {
    const g = await store.get(`gstats:${d}`);
    if (!g) continue;
    if (d === days[0]) today = g;
    week.trips += g.trips; week.km = round1(week.km + g.km); week.punctual += g.punctual;
    Object.entries(g.routes || {}).forEach(([no, r]) => {
      const w = week.routes[no] || (week.routes[no] = { n: 0, ok: 0, km: 0 });
      w.n += r.n; w.ok += r.ok; w.km = round1(w.km + r.km);
    });
  }
  const live = await liveMap(store);
  const who = live.flatMap(([, s]) => s.who || []);
  return {
    today: today || { trips: 0, km: 0, punctual: 0, cats: {}, routes: {} },
    week, total: (await store.get('gstats:total')) || { trips: 0, km: 0, punctual: 0 },
    hours: (await store.get('hist:online')) || [],
    live: {
      servers: live.length, players: live.reduce((n, [, s]) => n + (s.players || 0), 0), trains: trainsOf(who).length,
      ...liveRoles(live.map(([, s]) => s)), teams: allTeams(live.map(([, s]) => s), await knownTeams(store)),
    },
    at: t,
  };
}

// Höchste Spielerzahl je Stunde (für das Diagramm „Spieler online“)
export async function recordOnline(store, n, t = Date.now()) {
  if (!Number.isFinite(n) || n < 0) return;
  const hour = Math.floor(t / 3600000);
  const h = (await store.get('hist:online')) || [];
  const last = h[h.length - 1];
  if (last && last[0] === hour) {
    if (n <= last[1]) return;
    last[1] = n;
  } else h.push([hour, n]);
  await store.put('hist:online', h.filter(([x]) => x > hour - 24 * 31));
}
export async function liveOnline(store) {
  return (await liveMap(store)).reduce((n, [, s]) => n + (s.players || 0), 0);
}
